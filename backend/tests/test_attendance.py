from datetime import UTC, date, datetime, time, timedelta
from uuid import UUID

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.security import create_access_token, hash_password
from app.models import Attendance, Gym, GymMember, Membership, User
from app.models.role import UserRole
from app.services.membership_service import gym_today


def register(client: TestClient, email: str) -> dict:
    response = client.post(
        "/api/v1/auth/register",
        json={
            "gym_name": f"{email.split('@')[0]} Fitness",
            "owner_full_name": "Attendance Owner",
            "email": email,
            "phone": "+92 300 1234567",
            "password": "GymFlow-Secure-Password-12",
        },
    )
    assert response.status_code == 201, response.text
    return response.json()


def auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def create_member(client: TestClient, auth: dict[str, str], email: str) -> dict:
    response = client.post(
        "/api/v1/members",
        headers=auth,
        json={"full_name": "Ayesha Khan", "phone": "+92 300 1234567", "email": email},
    )
    assert response.status_code == 201, response.text
    return response.json()


def create_plan(client: TestClient, auth: dict[str, str]) -> dict:
    response = client.post(
        "/api/v1/plans",
        headers=auth,
        json={
            "name": "Monthly Plus",
            "duration_value": 1,
            "duration_unit": "months",
            "price": "5000.00",
            "included_features": [],
        },
    )
    assert response.status_code == 201, response.text
    return response.json()


def assign(client: TestClient, auth: dict[str, str], member_id: str, plan_id: str) -> dict:
    response = client.post(
        "/api/v1/memberships",
        headers=auth,
        json={"member_id": member_id, "plan_id": plan_id},
    )
    assert response.status_code == 201, response.text
    return response.json()


@pytest.fixture
def attendance_context(client: TestClient) -> dict:
    owner = register(client, "attendance-owner@example.com")
    auth = auth_headers(owner["access_token"])
    plan = create_plan(client, auth)
    member = create_member(client, auth, "attendance-member@example.com")
    membership = assign(client, auth, member["id"], plan["id"])
    return {
        "owner": owner,
        "auth": auth,
        "plan": plan,
        "member": member,
        "membership": membership,
    }


def check_in(client: TestClient, auth: dict[str, str], member_id: str, **fields: object):
    return client.post(
        "/api/v1/attendance/check-in",
        headers=auth,
        json={"member_id": member_id, **fields},
    )


def test_check_in_check_out_and_duplicate_open_session(client: TestClient, attendance_context: dict) -> None:
    context = attendance_context
    created = check_in(
        client,
        context["auth"],
        context["member"]["id"],
        check_in_method="qr_code",
        notes="Front desk",
    )
    assert created.status_code == 201, created.text
    body = created.json()
    assert body["status"] == "checked_in"
    assert body["membership_id"] == context["membership"]["id"]
    assert body["check_in_method"] == "qr_code"
    assert datetime.fromisoformat(body["check_in_at"].replace("Z", "+00:00")).utcoffset() == timedelta(0)
    assert body["gym_timezone"] == "Asia/Karachi"

    duplicate = check_in(client, context["auth"], context["member"]["id"])
    assert duplicate.status_code == 409
    assert "already checked in" in duplicate.json()["detail"].lower()
    current = client.get("/api/v1/attendance/current", headers=context["auth"])
    assert current.status_code == 200
    assert current.json()["total"] == 1

    checkout = client.post(
        "/api/v1/attendance/check-out",
        headers=context["auth"],
        json={"member_id": context["member"]["id"], "check_out_method": "barcode", "notes": "Leaving"},
    )
    assert checkout.status_code == 200, checkout.text
    assert checkout.json()["status"] == "checked_out"
    assert checkout.json()["check_out_method"] == "barcode"
    assert checkout.json()["checked_out_by"] == context["owner"]["user"]["id"]
    assert "Check-out: Leaving" in checkout.json()["notes"]
    assert client.get("/api/v1/attendance/current", headers=context["auth"]).json()["total"] == 0
    assert client.post(
        "/api/v1/attendance/check-out",
        headers=context["auth"],
        json={"member_id": context["member"]["id"]},
    ).status_code == 409


def test_check_in_requires_active_non_archived_member_and_current_membership(
    client: TestClient,
    attendance_context: dict,
    db_session: Session,
) -> None:
    context = attendance_context
    today = gym_today(db_session.get(Gym, UUID(context["owner"]["gym"]["id"])))
    cases = [
        ("inactive", "active", "Member is inactive."),
        ("archived", "active", "Member is archived."),
        ("active", "expired", "Membership has expired."),
        ("active", "paused", "Membership is paused."),
        ("active", "cancelled", "Membership is cancelled."),
        ("active", "future", "Membership has not started yet."),
    ]
    for index, (member_status, membership_status, expected_error) in enumerate(cases):
        member = create_member(client, context["auth"], f"attendance-case-{index}@example.com")
        membership = assign(client, context["auth"], member["id"], context["plan"]["id"])
        member_row = db_session.scalar(select(GymMember).where(GymMember.id == UUID(member["id"])))
        membership_row = db_session.scalar(select(Membership).where(Membership.id == UUID(membership["id"])))
        assert member_row is not None and membership_row is not None
        member_row.status = member_status
        if membership_status == "future":
            membership_row.start_date = today + timedelta(days=2)
            membership_row.end_date = today + timedelta(days=32)
        else:
            membership_row.status = membership_status
            if membership_status == "expired":
                membership_row.start_date = today - timedelta(days=60)
                membership_row.end_date = today - timedelta(days=1)
        db_session.commit()
        response = check_in(client, context["auth"], member["id"])
        assert response.status_code == 409
        assert response.json()["detail"] == expected_error

    no_plan_member = create_member(client, context["auth"], "attendance-no-plan@example.com")
    no_membership = check_in(client, context["auth"], no_plan_member["id"])
    assert no_membership.status_code == 409
    assert no_membership.json()["detail"] == "Member has no membership assigned."


def test_selects_current_membership_when_member_has_old_and_new_memberships(
    client: TestClient,
    attendance_context: dict,
    db_session: Session,
) -> None:
    context = attendance_context
    old = assign(client, context["auth"], context["member"]["id"], context["plan"]["id"])
    old_row = db_session.scalar(select(Membership).where(Membership.id == UUID(old["id"])))
    assert old_row is not None
    today = gym_today(db_session.get(Gym, UUID(context["owner"]["gym"]["id"])))
    old_row.status = "expired"
    old_row.start_date = today - timedelta(days=40)
    old_row.end_date = today - timedelta(days=10)
    db_session.commit()
    current = assign(client, context["auth"], context["member"]["id"], context["plan"]["id"])

    response = check_in(client, context["auth"], context["member"]["id"])
    assert response.status_code == 201, response.text
    assert response.json()["membership_id"] == current["id"]


def test_attendance_history_search_pagination_statistics_and_exports(
    client: TestClient,
    attendance_context: dict,
    db_session: Session,
) -> None:
    context = attendance_context
    second_member = create_member(client, context["auth"], "attendance-second@example.com")
    assign(client, context["auth"], second_member["id"], context["plan"]["id"])
    idle_member = create_member(client, context["auth"], "attendance-idle@example.com")
    assign(client, context["auth"], idle_member["id"], context["plan"]["id"])

    first = check_in(client, context["auth"], context["member"]["id"])
    assert first.status_code == 201
    assert client.post(
        "/api/v1/attendance/check-out",
        headers=context["auth"],
        json={"member_id": context["member"]["id"]},
    ).status_code == 200
    assert check_in(client, context["auth"], context["member"]["id"]).status_code == 201
    assert client.post(
        "/api/v1/attendance/check-out",
        headers=context["auth"],
        json={"member_id": context["member"]["id"]},
    ).status_code == 200
    assert check_in(client, context["auth"], second_member["id"]).status_code == 201

    gym = db_session.get(Gym, UUID(context["owner"]["gym"]["id"]))
    assert gym is not None
    today = gym_today(gym)
    today_string = today.isoformat()
    filtered = client.get(
        f"/api/v1/attendance?date_from={today_string}&date_to={today_string}&search={context['member']['member_code']}&page=1&page_size=1",
        headers=context["auth"],
    )
    assert filtered.status_code == 200
    assert filtered.json()["total"] == 2
    assert len(filtered.json()["records"]) == 1
    assert filtered.json()["records"][0]["member_id"] == context["member"]["id"]
    assert client.get(
        f"/api/v1/attendance/daily?attendance_date={today_string}",
        headers=context["auth"],
    ).json()["total"] == 3

    stats = client.get("/api/v1/attendance/stats?no_attendance_days=30", headers=context["auth"])
    assert stats.status_code == 200, stats.text
    assert stats.json()["today_total_check_ins"] == 3
    assert stats.json()["currently_checked_in"] == 1
    assert stats.json()["unique_members_present_today"] == 2
    assert stats.json()["weekly_attendance_trend"][-1]["check_ins"] == 3
    assert stats.json()["weekly_attendance_trend"][-1]["unique_members"] == 2
    assert idle_member["id"] in [row["member_id"] for row in stats.json()["members_with_no_attendance"]]
    assert stats.json()["average_daily_attendance"] == "0.43"

    history = client.get(f"/api/v1/attendance/member/{context['member']['id']}", headers=context["auth"])
    assert history.status_code == 200
    assert history.json()["total"] == 2
    assert history.json()["attendance_percentage"] == "100.00"
    assert history.json()["eligible_membership_days"] >= 1

    weekly = client.get("/api/v1/attendance/weekly", headers=context["auth"])
    monthly = client.get("/api/v1/attendance/monthly", headers=context["auth"])
    assert weekly.status_code == 200
    assert weekly.json()["total_check_ins"] == 3
    assert weekly.json()["unique_members"] == 2
    assert monthly.status_code == 200
    assert monthly.json()["total_check_ins"] == 3
    export = client.get("/api/v1/attendance/export", headers=context["auth"])
    assert export.status_code == 200
    assert "Member code" in export.text
def test_local_day_boundary_and_cross_gym_isolation(
    client: TestClient,
    attendance_context: dict,
    db_session: Session,
) -> None:
    context = attendance_context
    gym = db_session.get(Gym, UUID(context["owner"]["gym"]["id"]))
    assert gym is not None
    day = gym_today(gym)
    check_in_at = datetime.combine(day - timedelta(days=1), time(20), tzinfo=UTC)
    attendance = Attendance(
        gym_id=gym.id,
        member_id=UUID(context["member"]["id"]),
        membership_id=UUID(context["membership"]["id"]),
        check_in_at=check_in_at,
        check_out_at=check_in_at + timedelta(hours=1),
        check_in_method="manual",
        check_out_method="manual",
        status="checked_out",
        checked_in_by=UUID(context["owner"]["user"]["id"]),
        checked_out_by=UUID(context["owner"]["user"]["id"]),
    )
    db_session.add(attendance)
    db_session.commit()
    daily = client.get(
        f"/api/v1/attendance/daily?attendance_date={day.isoformat()}",
        headers=context["auth"],
    )
    assert daily.status_code == 200
    assert attendance.id.hex == daily.json()["records"][0]["id"].replace("-", "")

    other_gym = register(client, "attendance-other-gym@example.com")
    other_auth = auth_headers(other_gym["access_token"])
    assert client.get("/api/v1/attendance", headers=other_auth).json()["total"] == 0
    assert client.get(
        f"/api/v1/attendance/member/{context['member']['id']}",
        headers=other_auth,
    ).status_code == 404
    assert check_in(client, other_auth, context["member"]["id"]).status_code == 404


def test_roles_unauthenticated_and_database_duplicate_guard(
    client: TestClient,
    attendance_context: dict,
    db_session: Session,
    settings: Settings,
) -> None:
    context = attendance_context
    assert client.get("/api/v1/attendance").status_code == 401
    assert client.post("/api/v1/attendance/check-in", json={"member_id": context["member"]["id"]}).status_code == 401
    assert check_in(client, context["auth"], context["member"]["id"], gym_id=context["owner"]["gym"]["id"]).status_code == 422

    gym_id = UUID(context["owner"]["gym"]["id"])
    users: dict[UserRole, User] = {}
    owner = db_session.get(User, UUID(context["owner"]["user"]["id"]))
    assert owner is not None
    users[UserRole.OWNER] = owner
    for role in UserRole:
        if role == UserRole.OWNER:
            continue
        user = User(
            gym_id=gym_id,
            full_name=f"Attendance {role.value.title()}",
            email=f"attendance-{role.value}@example.com",
            phone="+92 300 1234567",
            password_hash=hash_password("test-password"),
            role=role,
        )
        db_session.add(user)
        db_session.flush()
        users[role] = user
    db_session.commit()
    role_headers = {
        role: auth_headers(
            create_access_token(
                subject=str(user.id),
                gym_id=str(gym_id),
                role=role.value,
                settings=settings,
            )
        )
        for role, user in users.items()
    }

    assert check_in(client, role_headers[UserRole.RECEPTIONIST], context["member"]["id"]).status_code == 201
    assert client.get("/api/v1/attendance/current", headers=role_headers[UserRole.TRAINER]).status_code == 200
    assert check_in(client, role_headers[UserRole.TRAINER], context["member"]["id"]).status_code == 403
    assert client.get("/api/v1/attendance", headers=role_headers[UserRole.ACCOUNTANT]).status_code == 403
    assert check_in(client, role_headers[UserRole.ACCOUNTANT], context["member"]["id"]).status_code == 403

    open_record = db_session.scalar(
        select(Attendance).where(
            Attendance.gym_id == gym_id,
            Attendance.member_id == UUID(context["member"]["id"]),
            Attendance.status == "checked_in",
        )
    )
    assert open_record is not None
    db_session.add(
        Attendance(
            gym_id=gym_id,
            member_id=open_record.member_id,
            membership_id=open_record.membership_id,
            check_in_at=datetime.now(UTC),
            check_in_method="manual",
            status="checked_in",
            checked_in_by=UUID(context["owner"]["user"]["id"]),
        )
    )
    with pytest.raises(IntegrityError):
        db_session.commit()
    db_session.rollback()
