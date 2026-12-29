from datetime import UTC, date, datetime, timedelta
from decimal import Decimal
from uuid import UUID

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.security import create_access_token, hash_password
from app.models import Gym, Membership, User
from app.models.role import UserRole
from app.services.membership_service import add_duration, gym_today


def register(client: TestClient, email: str) -> dict:
    response = client.post(
        "/api/v1/auth/register",
        json={
            "gym_name": f"{email.split('@')[0]} Fitness",
            "owner_full_name": "Membership Owner",
            "email": email,
            "phone": "+92 300 1234567",
            "password": "GymFlow-Secure-Password-12",
        },
    )
    assert response.status_code == 201
    return response.json()


def auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def member_payload(**values: object) -> dict:
    return {
        "full_name": "Ayesha Khan",
        "phone": "+92 300 1234567",
        "email": "ayesha@example.com",
        **values,
    }


def plan_payload(**values: object) -> dict:
    return {
        "name": "Monthly Plus",
        "duration_value": 1,
        "duration_unit": "months",
        "price": "5000.00",
        "registration_fee": "250.00",
        "included_features": ["Gym floor", "Locker room"],
        **values,
    }


def create_member(client: TestClient, headers: dict[str, str], **values: object) -> dict:
    response = client.post("/api/v1/members", headers=headers, json=member_payload(**values))
    assert response.status_code == 201
    return response.json()


def create_plan(client: TestClient, headers: dict[str, str], **values: object) -> dict:
    response = client.post("/api/v1/plans", headers=headers, json=plan_payload(**values))
    assert response.status_code == 201
    return response.json()


def assign(
    client: TestClient,
    headers: dict[str, str],
    member_id: str,
    plan_id: str,
    **values: object,
) -> dict:
    response = client.post(
        "/api/v1/memberships",
        headers=headers,
        json={"member_id": member_id, "plan_id": plan_id, **values},
    )
    assert response.status_code == 201, response.text
    return response.json()


@pytest.fixture
def gym_context(client: TestClient, register_payload: dict[str, str]) -> dict:
    owner = register(client, register_payload["email"])
    owner_headers = auth_headers(owner["access_token"])
    member = create_member(client, owner_headers)
    plan = create_plan(client, owner_headers)
    return {"owner": owner, "headers": owner_headers, "member": member, "plan": plan}


def test_assignment_snapshots_plan_and_calculates_calendar_expiry(
    client: TestClient,
    gym_context: dict,
    db_session: Session,
) -> None:
    context = gym_context
    created = assign(
        client,
        context["headers"],
        context["member"]["id"],
        context["plan"]["id"],
        agreed_price="4500.00",
        discount_amount="500.00",
        notes="Winter offer",
    )
    start_date = date.fromisoformat(created["start_date"])
    assert created["plan_name_snapshot"] == "Monthly Plus"
    assert created["duration_value_snapshot"] == 1
    assert created["duration_unit_snapshot"] == "months"
    assert created["end_date"] == add_duration(start_date, 1, "months").isoformat()
    assert created["agreed_price"] == "4500.00"
    assert created["registration_fee"] == "250.00"
    assert created["discount_amount"] == "500.00"
    assert created["total_amount"] == "4250.00"
    assert created["currency_snapshot"] == "PKR"
    assert created["status"] == "active"

    client.patch(
        f"/api/v1/plans/{context['plan']['id']}",
        headers=context["headers"],
        json={"name": "Renamed plan", "price": "9000.00", "duration_value": 3},
    )
    stored = db_session.scalar(select(Membership).where(Membership.id == UUID(created["id"])))
    assert stored is not None
    assert stored.plan_name_snapshot == "Monthly Plus"
    assert stored.agreed_price == Decimal("4500.00")
    assert stored.duration_value_snapshot == 1


def test_calendar_expiry_clamps_month_end_and_leap_years() -> None:
    assert add_duration(date(2024, 1, 31), 1, "months") == date(2024, 2, 29)
    assert add_duration(date(2025, 1, 31), 1, "months") == date(2025, 2, 28)
    assert add_duration(date(2024, 2, 29), 1, "years") == date(2025, 2, 28)
    assert gym_today(Gym(timezone="America/Los_Angeles"), datetime(2026, 12, 9, 7, 30, tzinfo=UTC)) == date(
        2026, 12, 8
    )


def test_rejects_missing_cross_tenant_and_inactive_members_or_plans(
    client: TestClient,
    gym_context: dict,
) -> None:
    context = gym_context
    second = register(client, "second-gym@example.com")
    second_headers = auth_headers(second["access_token"])
    second_member = create_member(client, second_headers, email="second-member@example.com")
    second_plan = create_plan(client, second_headers)

    missing_member = client.post(
        "/api/v1/memberships",
        headers=context["headers"],
        json={"member_id": second_member["id"], "plan_id": context["plan"]["id"]},
    )
    cross_gym_plan = client.post(
        "/api/v1/memberships",
        headers=context["headers"],
        json={"member_id": context["member"]["id"], "plan_id": second_plan["id"]},
    )
    client.patch(
        f"/api/v1/plans/{context['plan']['id']}",
        headers=context["headers"],
        json={"status": "inactive"},
    )
    inactive_plan = client.post(
        "/api/v1/memberships",
        headers=context["headers"],
        json={"member_id": context["member"]["id"], "plan_id": context["plan"]["id"]},
    )
    archived_plan = create_plan(client, context["headers"], name="To archive")
    client.delete(f"/api/v1/plans/{archived_plan['id']}", headers=context["headers"])
    archived_plan_assignment = client.post(
        "/api/v1/memberships",
        headers=context["headers"],
        json={"member_id": context["member"]["id"], "plan_id": archived_plan["id"]},
    )
    client.delete(f"/api/v1/members/{context['member']['id']}", headers=context["headers"])
    active_plan = create_plan(client, context["headers"], name="For inactive member")
    inactive_member_assignment = client.post(
        "/api/v1/memberships",
        headers=context["headers"],
        json={"member_id": context["member"]["id"], "plan_id": active_plan["id"]},
    )

    assert missing_member.status_code == 404
    assert cross_gym_plan.status_code == 404
    assert inactive_plan.status_code == 404
    assert archived_plan_assignment.status_code == 404
    assert inactive_member_assignment.status_code == 404


def test_database_rejects_cross_tenant_member_reference(
    client: TestClient,
    gym_context: dict,
    db_session: Session,
) -> None:
    context = gym_context
    other_gym = register(client, "database-tenant@example.com")
    other_member = create_member(
        client,
        auth_headers(other_gym["access_token"]),
        email="database-member@example.com",
    )
    with pytest.raises(IntegrityError):
        db_session.add(
            Membership(
                gym_id=UUID(context["owner"]["gym"]["id"]),
                member_id=UUID(other_member["id"]),
                plan_id=UUID(context["plan"]["id"]),
                plan_name_snapshot="Plan",
                duration_value_snapshot=1,
                duration_unit_snapshot="months",
                features_snapshot=[],
                start_date=date.today(),
                end_date=date.today() + timedelta(days=30),
                agreed_price=Decimal("100.00"),
                registration_fee=Decimal("0.00"),
                discount_amount=Decimal("0.00"),
                total_amount=Decimal("100.00"),
                currency_snapshot="PKR",
                status="active",
            )
        )
        db_session.flush()
    db_session.rollback()
    with pytest.raises(IntegrityError):
        db_session.add(
            Membership(
                gym_id=UUID(context["owner"]["gym"]["id"]),
                member_id=UUID(context["member"]["id"]),
                plan_id=UUID(create_plan(client, auth_headers(other_gym["access_token"]))["id"]),
                plan_name_snapshot="Plan",
                duration_value_snapshot=1,
                duration_unit_snapshot="months",
                features_snapshot=[],
                start_date=date.today(),
                end_date=date.today() + timedelta(days=30),
                agreed_price=Decimal("100.00"),
                registration_fee=Decimal("0.00"),
                discount_amount=Decimal("0.00"),
                total_amount=Decimal("100.00"),
                currency_snapshot="PKR",
                status="active",
            )
        )
        db_session.flush()
    db_session.rollback()


def test_invalid_discount_rejected(client: TestClient, gym_context: dict) -> None:
    context = gym_context
    response = client.post(
        "/api/v1/memberships",
        headers=context["headers"],
        json={
            "member_id": context["member"]["id"],
            "plan_id": context["plan"]["id"],
            "discount_amount": "5250.01",
        },
    )
    assert response.status_code == 422


def test_renewal_creates_separate_record_and_uses_previous_end_date(
    client: TestClient,
    gym_context: dict,
    db_session: Session,
) -> None:
    context = gym_context
    first = assign(client, context["headers"], context["member"]["id"], context["plan"]["id"])
    renew_response = client.post(
        f"/api/v1/memberships/{first['id']}/renew",
        headers=context["headers"],
        json={"plan_id": context["plan"]["id"], "agreed_price": "5100.00"},
    )

    assert renew_response.status_code == 201
    renewed = renew_response.json()
    assert renewed["id"] != first["id"]
    assert renewed["start_date"] == (date.fromisoformat(first["end_date"]) + timedelta(days=1)).isoformat()
    assert renewed["agreed_price"] == "5100.00"
    assert db_session.scalar(select(Membership).where(Membership.id == UUID(first["id"]))) is not None


def test_expired_membership_renewal_defaults_to_gym_local_today(
    client: TestClient,
    gym_context: dict,
    db_session: Session,
) -> None:
    context = gym_context
    created = assign(client, context["headers"], context["member"]["id"], context["plan"]["id"])
    membership = db_session.scalar(select(Membership).where(Membership.id == UUID(created["id"])))
    assert membership is not None
    gym = db_session.get(Gym, UUID(context["owner"]["gym"]["id"]))
    assert gym is not None
    today = gym_today(gym)
    membership.start_date = today - timedelta(days=40)
    membership.end_date = today - timedelta(days=2)
    db_session.commit()

    response = client.post(
        f"/api/v1/memberships/{created['id']}/renew",
        headers=context["headers"],
        json={"plan_id": context["plan"]["id"]},
    )

    assert response.status_code == 201
    today = gym_today(gym)
    assert response.json()["start_date"] == today.isoformat()
    future_start = today + timedelta(days=4)
    future_renewal = client.post(
        f"/api/v1/memberships/{created['id']}/renew",
        headers=context["headers"],
        json={"plan_id": context["plan"]["id"], "start_date": future_start.isoformat()},
    )
    assert future_renewal.status_code == 201
    assert future_renewal.json()["start_date"] == future_start.isoformat()
    db_session.expire_all()
    assert db_session.scalar(select(Membership).where(Membership.id == UUID(created["id"]))).status == "expired"


def test_pause_resume_extends_expiry_and_rejects_invalid_transitions(
    client: TestClient,
    gym_context: dict,
    db_session: Session,
) -> None:
    context = gym_context
    created = assign(client, context["headers"], context["member"]["id"], context["plan"]["id"])
    pause = client.post(
        f"/api/v1/memberships/{created['id']}/pause",
        headers=context["headers"],
        json={"reason": "Travel"},
    )
    assert pause.status_code == 200
    assert pause.json()["status"] == "paused"
    assert pause.json()["pause_reason"] == "Travel"
    repeated_pause = client.post(
        f"/api/v1/memberships/{created['id']}/pause",
        headers=context["headers"],
        json={},
    )
    assert repeated_pause.status_code == 409

    stored = db_session.scalar(select(Membership).where(Membership.id == UUID(created["id"])))
    assert stored is not None and stored.paused_at is not None
    stored.paused_at = datetime.now(UTC) - timedelta(days=3)
    original_end = stored.end_date
    db_session.commit()
    resume = client.post(f"/api/v1/memberships/{created['id']}/resume", headers=context["headers"])
    assert resume.status_code == 200
    assert resume.json()["status"] == "active"
    assert resume.json()["end_date"] == (original_end + timedelta(days=3)).isoformat()
    assert client.post(f"/api/v1/memberships/{created['id']}/resume", headers=context["headers"]).status_code == 409


def test_cancellation_preserves_record_and_rejects_repeat_cancellation(
    client: TestClient,
    gym_context: dict,
    db_session: Session,
) -> None:
    context = gym_context
    created = assign(client, context["headers"], context["member"]["id"], context["plan"]["id"])
    cancelled = client.post(
        f"/api/v1/memberships/{created['id']}/cancel",
        headers=context["headers"],
        json={"reason": "Member request"},
    )
    repeated = client.post(
        f"/api/v1/memberships/{created['id']}/cancel",
        headers=context["headers"],
        json={},
    )
    assert cancelled.status_code == 200
    assert cancelled.json()["status"] == "cancelled"
    assert repeated.status_code == 409
    assert db_session.scalar(select(Membership).where(Membership.id == UUID(created["id"]))) is not None


def test_membership_filters_stats_and_expiring_endpoint(
    client: TestClient,
    gym_context: dict,
    db_session: Session,
) -> None:
    context = gym_context
    expiring_plan = create_plan(
        client,
        context["headers"],
        name="One day",
        duration_value=1,
        duration_unit="days",
    )
    expiring = assign(
        client,
        context["headers"],
        context["member"]["id"],
        expiring_plan["id"],
        start_date=gym_today(
            db_session.get(Gym, UUID(context["owner"]["gym"]["id"]))
        ).isoformat(),
    )
    gym = db_session.get(Gym, UUID(context["owner"]["gym"]["id"]))
    assert gym is not None
    today = gym_today(gym)
    old = assign(
        client,
        context["headers"],
        context["member"]["id"],
        expiring_plan["id"],
    )
    old_member = db_session.scalar(select(Membership).where(Membership.id == UUID(old["id"])))
    assert old_member is not None
    old_member.start_date = today - timedelta(days=2)
    old_member.end_date = today - timedelta(days=1)
    db_session.commit()
    client.get("/api/v1/memberships/stats", headers=context["headers"])

    expired_rows = client.get("/api/v1/memberships?status=expired", headers=context["headers"])
    member_search = client.get("/api/v1/memberships?search=Ayesha", headers=context["headers"])
    plan_filter = client.get(f"/api/v1/memberships?plan_id={expiring_plan['id']}", headers=context["headers"])
    first_page = client.get("/api/v1/memberships?page=1&page_size=1", headers=context["headers"])
    sorted_rows = client.get(
        "/api/v1/memberships?sort_by=start_date&sort_order=asc",
        headers=context["headers"],
    )
    start_range = client.get(
        f"/api/v1/memberships?start_date_from={today.isoformat()}",
        headers=context["headers"],
    )
    stats = client.get("/api/v1/memberships/stats", headers=context["headers"]).json()
    expiring_response = client.get(
        "/api/v1/memberships/expiring?upcoming_days=7",
        headers=context["headers"],
    )

    assert expired_rows.json()["total"] == 1
    assert member_search.json()["total"] == 2
    assert plan_filter.json()["total"] == 2
    assert first_page.json()["total_pages"] == 2
    assert sorted_rows.json()["memberships"][0]["id"] == old["id"]
    assert start_range.json()["total"] == 1
    assert stats["expired_memberships"] == 1
    assert stats["active_memberships"] == 1
    assert stats["expiring_memberships"] == 1
    assert expiring_response.json()["total"] == 1
    assert expiring_response.json()["memberships"][0]["id"] == expiring["id"]


def test_role_permissions_and_unauthenticated_membership_requests(
    client: TestClient,
    gym_context: dict,
    db_session: Session,
    settings: Settings,
) -> None:
    context = gym_context
    assert client.get("/api/v1/memberships").status_code == 401
    assert client.get("/api/v1/memberships/stats").status_code == 401
    assert client.post("/api/v1/memberships", json={}).status_code == 401

    gym_id = UUID(context["owner"]["gym"]["id"])
    role_tokens: dict[UserRole, str] = {}
    for role in UserRole:
        user = User(
            gym_id=gym_id,
            full_name=f"{role.value.title()} Staff",
            email=f"{role.value}-member-role@example.com",
            phone="+92 300 1234567",
            password_hash=hash_password("test-password"),
            role=role,
        )
        db_session.add(user)
        db_session.flush()
        role_tokens[role] = create_access_token(
            subject=str(user.id),
            gym_id=str(gym_id),
            role=role.value,
            settings=settings,
        )
    db_session.commit()
    receptionist_headers = auth_headers(role_tokens[UserRole.RECEPTIONIST])
    assigned = client.post(
        "/api/v1/memberships",
        headers=receptionist_headers,
        json={"member_id": context["member"]["id"], "plan_id": context["plan"]["id"]},
    )
    assert assigned.status_code == 201

    for role in (UserRole.TRAINER, UserRole.ACCOUNTANT):
        role_headers = auth_headers(role_tokens[role])
        assert client.get("/api/v1/memberships", headers=role_headers).status_code == 200
        assert client.get("/api/v1/memberships/stats", headers=role_headers).status_code == 200
        assert client.post(
            "/api/v1/memberships",
            headers=role_headers,
            json={"member_id": context["member"]["id"], "plan_id": context["plan"]["id"]},
        ).status_code == 403
    assert client.post(
        f"/api/v1/memberships/{assigned.json()['id']}/pause",
        headers=receptionist_headers,
        json={},
    ).status_code == 403
    assert client.post(
        f"/api/v1/memberships/{assigned.json()['id']}/renew",
        headers=receptionist_headers,
        json={"plan_id": context["plan"]["id"]},
    ).status_code == 201
    manager_headers = auth_headers(role_tokens[UserRole.MANAGER])
    manager_membership = client.post(
        "/api/v1/memberships",
        headers=manager_headers,
        json={"member_id": context["member"]["id"], "plan_id": context["plan"]["id"]},
    ).json()
    assert client.post(
        f"/api/v1/memberships/{manager_membership['id']}/pause",
        headers=manager_headers,
        json={},
    ).status_code == 200


def test_membership_cannot_be_read_from_another_gym(client: TestClient, gym_context: dict) -> None:
    context = gym_context
    created = assign(client, context["headers"], context["member"]["id"], context["plan"]["id"])
    other_gym = register(client, "outsider@example.com")
    response = client.get(
        f"/api/v1/memberships/{created['id']}",
        headers=auth_headers(other_gym["access_token"]),
    )
    assert response.status_code == 404
