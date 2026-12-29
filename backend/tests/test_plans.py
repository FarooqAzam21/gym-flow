from decimal import Decimal
from uuid import UUID

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.security import create_access_token, hash_password
from app.models import Gym, MembershipPlan, User
from app.models.role import UserRole
from app.services.membership_plan_service import normalized_duration_days


def register(client: TestClient, email: str | dict[str, str]) -> dict:
    email_address = email["email"] if isinstance(email, dict) else email
    response = client.post(
        "/api/v1/auth/register",
        json={
            "gym_name": f"{email_address.split('@')[0]} Fitness",
            "owner_full_name": "Plan Owner",
            "email": email_address,
            "phone": "+92 300 1234567",
            "password": "GymFlow-Secure-Password-12",
        },
    )
    assert response.status_code == 201
    return response.json()


def headers(access_token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {access_token}"}


def plan_payload(**overrides: object) -> dict:
    return {
        "name": "Monthly Plus",
        "description": "Full gym access",
        "duration_value": 1,
        "duration_unit": "months",
        "price": "5000.00",
        "registration_fee": "250.00",
        "included_features": ["Gym floor", "Locker room"],
        "access_restrictions": "No guest access",
        **overrides,
    }


def create_plan(client: TestClient, auth_headers: dict[str, str], **overrides: object) -> dict:
    response = client.post("/api/v1/plans", headers=auth_headers, json=plan_payload(**overrides))
    assert response.status_code == 201
    return response.json()


def test_create_plan_uses_gym_currency_and_calendar_duration(
    client: TestClient,
    register_payload: dict[str, str],
    db_session: Session,
) -> None:
    gym = register(client, register_payload["email"])
    response = client.post(
        "/api/v1/plans",
        headers=headers(gym["access_token"]),
        json=plan_payload(duration_value=3, duration_unit="months", gym_id="caller-controlled"),
    )

    assert response.status_code == 201
    created = response.json()
    assert created["currency"] == "PKR"
    assert created["status"] == "active"
    assert created["duration_days"] == 91
    assert created["price"] == "5000.00"
    assert created["included_features"] == ["Gym floor", "Locker room"]
    stored = db_session.scalar(select(MembershipPlan).where(MembershipPlan.id == UUID(created["id"])))
    assert stored is not None
    assert stored.gym_id == UUID(gym["gym"]["id"])
    assert stored.price == Decimal("5000.00")


def test_duration_normalization_uses_calendar_year_and_units() -> None:
    assert normalized_duration_days(1, "days") == 1
    assert normalized_duration_days(1, "weeks") == 7
    assert normalized_duration_days(1, "months") == 31
    assert normalized_duration_days(3, "months") == 91
    assert normalized_duration_days(6, "months") == 182
    assert normalized_duration_days(1, "years") == 366
    assert normalized_duration_days(400, "years") == 146_097


def test_list_search_pagination_sorting_and_status_filter(client: TestClient, register_payload: dict[str, str]) -> None:
    gym = register(client, register_payload)
    auth_headers = headers(gym["access_token"])
    create_plan(client, auth_headers, name="Alpha Plan", price="100.00")
    inactive = create_plan(client, auth_headers, name="Beta Plan", price="200.00")
    response = client.patch(f"/api/v1/plans/{inactive['id']}", headers=auth_headers, json={"status": "inactive"})
    assert response.status_code == 200
    create_plan(client, auth_headers, name="Gamma Plan", price="300.00")

    first_page = client.get(
        "/api/v1/plans?search=plan&page=1&page_size=2&sort_by=name&sort_order=asc",
        headers=auth_headers,
    )
    second_page = client.get("/api/v1/plans?page=2&page_size=2", headers=auth_headers)
    inactive_only = client.get("/api/v1/plans?status=inactive", headers=auth_headers)
    search = client.get("/api/v1/plans?search=beta", headers=auth_headers)

    assert first_page.status_code == 200
    assert first_page.json()["total"] == 3
    assert first_page.json()["total_pages"] == 2
    assert [plan["name"] for plan in first_page.json()["plans"]] == ["Alpha Plan", "Beta Plan"]
    assert second_page.json()["page"] == 2
    assert len(second_page.json()["plans"]) == 1
    assert [plan["name"] for plan in inactive_only.json()["plans"]] == ["Beta Plan"]
    assert [plan["name"] for plan in search.json()["plans"]] == ["Beta Plan"]


def test_get_update_archive_and_statistics_are_tenant_scoped(
    client: TestClient,
    register_payload: dict[str, str],
) -> None:
    first = register(client, register_payload)
    second = register(client, {**register_payload, "email": "second-owner@example.com"})
    first_headers = headers(first["access_token"])
    second_headers = headers(second["access_token"])
    active_plan = create_plan(client, first_headers, name="Active plan")
    inactive_plan = create_plan(client, first_headers, name="Inactive plan")
    client.patch(
        f"/api/v1/plans/{inactive_plan['id']}",
        headers=first_headers,
        json={"status": "inactive"},
    )
    archived_plan = create_plan(client, first_headers, name="Archived plan")
    archived = client.delete(f"/api/v1/plans/{archived_plan['id']}", headers=first_headers)

    detail = client.get(f"/api/v1/plans/{active_plan['id']}", headers=first_headers)
    update = client.patch(
        f"/api/v1/plans/{active_plan['id']}",
        headers=first_headers,
        json={"duration_value": 1, "duration_unit": "years", "price": "6000.00"},
    )
    archived_default_list = client.get("/api/v1/plans", headers=first_headers)
    archived_included_list = client.get("/api/v1/plans?include_archived=true", headers=first_headers)
    stats = client.get("/api/v1/plans/stats", headers=first_headers).json()

    assert detail.status_code == 200
    assert update.status_code == 200
    assert update.json()["duration_days"] == 366
    assert update.json()["price"] == "6000.00"
    assert archived.status_code == 200
    assert archived.json()["archived_at"] is not None
    assert archived.json()["status"] == "inactive"
    assert len(archived_default_list.json()["plans"]) == 2
    assert len(archived_included_list.json()["plans"]) == 3
    assert stats["total_plans"] == 3
    assert stats["active_plans"] == 1
    assert stats["inactive_plans"] == 1
    assert stats["archived_plans"] == 1
    assert stats["most_recently_created_plan"]["id"] == archived_plan["id"]

    for method, path, body in (
        ("get", f"/api/v1/plans/{active_plan['id']}", None),
        ("patch", f"/api/v1/plans/{active_plan['id']}", {"name": "cross-tenant"}),
        ("delete", f"/api/v1/plans/{active_plan['id']}", None),
    ):
        response = getattr(client, method)(path, headers=second_headers, json=body) if body else getattr(
            client, method
        )(path, headers=second_headers)
        assert response.status_code == 404
    second_list = client.get("/api/v1/plans", headers=second_headers)
    assert second_list.json()["total"] == 0


@pytest.mark.parametrize(
    "overrides",
    [
        {"price": "-0.01"},
        {"price": "10000000000.00"},
        {"registration_fee": "-1"},
        {"duration_value": 0},
        {"duration_value": -2},
        {"duration_unit": "fortnights"},
        {"name": "   "},
        {"included_features": "not a list"},
    ],
)
def test_invalid_plan_fields_are_rejected(
    client: TestClient,
    register_payload: dict[str, str],
    overrides: dict[str, object],
) -> None:
    gym = register(client, register_payload)
    response = client.post(
        "/api/v1/plans",
        headers=headers(gym["access_token"]),
        json=plan_payload(**overrides),
    )
    assert response.status_code == 422


def test_roles_and_authentication(client: TestClient, register_payload: dict[str, str], db_session: Session, settings: Settings) -> None:
    gym_session = register(client, register_payload)
    owner_id = UUID(gym_session["user"]["id"])
    gym_id = UUID(gym_session["gym"]["id"])
    staff_tokens: dict[UserRole, str] = {}
    for role in UserRole:
        staff_user = User(
            gym_id=gym_id,
            full_name=f"{role.value.title()} User",
            email=f"{role.value}-staff@example.com",
            phone="+92 300 1234567",
            password_hash=hash_password("test-password"),
            role=role,
        )
        db_session.add(staff_user)
        db_session.flush()
        staff_tokens[role] = create_access_token(
            subject=str(staff_user.id),
            gym_id=str(gym_id),
            role=role.value,
            settings=settings,
        )
    db_session.commit()
    owner_token = create_access_token(
        subject=str(owner_id),
        gym_id=str(gym_id),
        role="owner",
        settings=settings,
    )

    assert client.get("/api/v1/plans").status_code == 401
    assert client.get("/api/v1/plans/stats").status_code == 401
    assert client.post("/api/v1/plans", json=plan_payload()).status_code == 401
    assert client.post("/api/v1/plans", headers=headers(owner_token), json=plan_payload()).status_code == 201

    manager_headers = headers(staff_tokens[UserRole.MANAGER])
    manager_plan = client.post("/api/v1/plans", headers=manager_headers, json=plan_payload(name="Manager plan"))
    assert manager_plan.status_code == 201
    for role in (UserRole.RECEPTIONIST, UserRole.TRAINER, UserRole.ACCOUNTANT):
        read_headers = headers(staff_tokens[role])
        assert client.get("/api/v1/plans", headers=read_headers).status_code == 200
        assert client.get("/api/v1/plans/stats", headers=read_headers).status_code == 200
        assert client.post("/api/v1/plans", headers=read_headers, json=plan_payload()).status_code == 403
        assert client.patch(
            f"/api/v1/plans/{manager_plan.json()['id']}",
            headers=read_headers,
            json={"name": "Forbidden edit"},
        ).status_code == 403
        assert client.delete(
            f"/api/v1/plans/{manager_plan.json()['id']}",
            headers=read_headers,
        ).status_code == 403


def test_archiving_does_not_remove_database_record(
    client: TestClient,
    register_payload: dict[str, str],
    db_session: Session,
) -> None:
    gym = register(client, register_payload)
    auth_headers = headers(gym["access_token"])
    created = create_plan(client, auth_headers)

    response = client.delete(f"/api/v1/plans/{created['id']}", headers=auth_headers)

    assert response.status_code == 200
    archived = db_session.scalar(select(MembershipPlan).where(MembershipPlan.id == UUID(created["id"])))
    assert archived is not None
    assert archived.archived_at is not None
