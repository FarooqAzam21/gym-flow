from datetime import UTC, datetime, timedelta
from decimal import Decimal
from uuid import UUID

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.security import create_access_token, hash_password
from app.models import Gym, Membership, Payment, PaymentRefund, User
from app.models.role import UserRole


def register(client: TestClient, email: str) -> dict:
    response = client.post(
        "/api/v1/auth/register",
        json={
            "gym_name": f"{email.split('@')[0]} Fitness",
            "owner_full_name": "Payments Owner",
            "email": email,
            "phone": "+92 300 1234567",
            "password": "GymFlow-Secure-Password-12",
        },
    )
    assert response.status_code == 201
    return response.json()


def headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def make_membership(client: TestClient, auth: dict[str, str], email: str) -> dict:
    member_response = client.post(
        "/api/v1/members",
        headers=auth,
        json={"full_name": "Ayesha Khan", "phone": "+92 300 1234567", "email": email},
    )
    assert member_response.status_code == 201, member_response.text
    plan_response = client.post(
        "/api/v1/plans",
        headers=auth,
        json={
            "name": "Monthly Plus",
            "duration_value": 1,
            "duration_unit": "months",
            "price": "5000.00",
            "registration_fee": "250.00",
            "included_features": [],
        },
    )
    assert plan_response.status_code == 201, plan_response.text
    membership_response = client.post(
        "/api/v1/memberships",
        headers=auth,
        json={
            "member_id": member_response.json()["id"],
            "plan_id": plan_response.json()["id"],
        },
    )
    assert membership_response.status_code == 201, membership_response.text
    return membership_response.json()


def make_payment(client: TestClient, auth: dict[str, str], membership_id: str, **fields: object):
    return client.post(
        "/api/v1/payments",
        headers=auth,
        json={
            "membership_id": membership_id,
            "amount": "1000.00",
            "payment_method": "cash",
            **fields,
        },
    )


def test_payment_balances_refunds_and_transaction_summaries(client: TestClient) -> None:
    owner = register(client, "payment-owner@example.com")
    auth = headers(owner["access_token"])
    membership = make_membership(client, auth, "payment-member@example.com")

    first = make_payment(client, auth, membership["id"], amount="3000.00")
    assert first.status_code == 201, first.text
    assert first.json()["status"] == "completed"
    assert first.json()["currency"] == "PKR"

    second = make_payment(client, auth, membership["id"], amount="2250.00", payment_method="bank_transfer")
    assert second.status_code == 201, second.text
    assert client.get("/api/v1/payments/dues", headers=auth).json()["total"] == 0

    refund = client.post(
        f"/api/v1/payments/{first.json()['id']}/refund",
        headers=auth,
        json={"amount": "500.00", "reason": "Partial refund"},
    )
    assert refund.status_code == 200, refund.text
    body = refund.json()
    assert body["status"] == "partially_refunded"
    assert body["refunded_amount"] == "500.00"
    assert body["net_amount"] == "2500.00"
    assert len(body["refunds"]) == 1

    balance = client.get("/api/v1/payments/membership/" + membership["id"], headers=auth)
    assert balance.status_code == 200
    assert balance.json()["memberships"][0]["outstanding_balance"] == "500.00"
    assert balance.json()["memberships"][0]["completed_payments"] == "5250.00"
    assert balance.json()["memberships"][0]["payment_status"] == "partially_paid"
    assert balance.json()["memberships"][0]["payment_progress_percent"] == "90.48"

    summary = client.get("/api/v1/payments/summary", headers=auth)
    assert summary.status_code == 200
    assert summary.json()["total_collected"] == "4750.00"
    assert summary.json()["total_outstanding"] == "500.00"

    filtered = client.get("/api/v1/payments?status=partially_refunded", headers=auth)
    assert filtered.status_code == 200
    assert filtered.json()["total"] == 1
    daily = client.get("/api/v1/payments/daily-summary", headers=auth)
    assert daily.status_code == 200
    assert Decimal(daily.json()["gross_collected"]) >= Decimal("5250.00")
    now = datetime.now(UTC)
    monthly = client.get(
        f"/api/v1/payments/monthly-summary?year={now.year}&month={now.month}",
        headers=auth,
    )
    assert monthly.status_code == 200
    assert Decimal(monthly.json()["net_collected"]) >= Decimal("4750.00")
    assert client.get(
        "/api/v1/payments?search=Ayesha&page=1&page_size=1",
        headers=auth,
    ).json()["total"] == 2
    page = client.get("/api/v1/payments?page=1&page_size=1", headers=auth).json()
    assert len(page["payments"]) == 1
    assert page["total"] == 2


def test_pending_failed_and_invalid_overallocation(client: TestClient) -> None:
    owner = register(client, "payment-status@example.com")
    auth = headers(owner["access_token"])
    membership = make_membership(client, auth, "payment-status-member@example.com")

    pending = make_payment(client, auth, membership["id"], status="pending", amount="1000.00")
    failed = make_payment(client, auth, membership["id"], status="failed", amount="500.00")
    assert pending.status_code == 201
    assert failed.status_code == 201
    dues = client.get("/api/v1/payments/dues", headers=auth).json()["memberships"][0]
    assert dues["completed_payments"] == "0.00"
    assert dues["outstanding_balance"] == "5250.00"
    assert make_payment(client, auth, membership["id"], amount="5250.01").status_code == 422
    assert make_payment(client, auth, membership["id"], amount="0").status_code == 422
    assert make_payment(client, auth, membership["id"], amount="-1").status_code == 422


def test_duplicate_references_and_refunds_cannot_exceed_payment(client: TestClient) -> None:
    owner = register(client, "payment-refund@example.com")
    auth = headers(owner["access_token"])
    membership = make_membership(client, auth, "payment-refund-member@example.com")
    first = make_payment(client, auth, membership["id"], amount="1000.00", payment_reference="PAY-MANUAL-1")
    assert first.status_code == 201, first.text
    duplicate = make_payment(client, auth, membership["id"], amount="1000.00", payment_reference="PAY-MANUAL-1")
    assert duplicate.status_code == 409
    over_refund = client.post(
        f"/api/v1/payments/{first.json()['id']}/refund",
        headers=auth,
        json={"amount": "1000.01"},
    )
    assert over_refund.status_code == 422
    assert client.get(f"/api/v1/payments/{first.json()['id']}", headers=auth).json()["refunds"] == []


def test_tenant_isolation_authentication_and_financial_roles(
    client: TestClient,
    db_session: Session,
    settings: Settings,
) -> None:
    owner = register(client, "payment-tenant-a@example.com")
    owner_auth = headers(owner["access_token"])
    membership = make_membership(client, owner_auth, "payment-tenant-a-member@example.com")
    payment = make_payment(client, owner_auth, membership["id"], amount="100.00").json()
    other_gym = register(client, "payment-tenant-b@example.com")
    other_auth = headers(other_gym["access_token"])

    assert client.get("/api/v1/payments", headers=other_auth).status_code == 200
    assert client.get(f"/api/v1/payments/{payment['id']}", headers=other_auth).status_code == 404
    assert client.post(
        f"/api/v1/payments/{payment['id']}/refund",
        headers=other_auth,
        json={"amount": "10.00"},
    ).status_code == 404
    assert client.get("/api/v1/payments").status_code == 401
    assert make_payment(client, {}, membership["id"]).status_code == 401

    gym_id = UUID(owner["gym"]["id"])
    role_users: dict[UserRole, User] = {}
    for role in UserRole:
        user = User(
            gym_id=gym_id,
            full_name=f"{role.value.title()} User",
            email=f"payments-{role.value}@example.com",
            phone="+92 300 1234567",
            password_hash=hash_password("test-password"),
            role=role,
        )
        db_session.add(user)
        db_session.flush()
        role_users[role] = user
    db_session.commit()
    tokens = {
        role: headers(
            create_access_token(
                subject=str(user.id),
                gym_id=str(gym_id),
                role=role.value,
                settings=settings,
            )
        )
        for role, user in role_users.items()
    }

    assert client.get("/api/v1/payments", headers=tokens[UserRole.TRAINER]).status_code == 403
    assert client.post(
        f"/api/v1/payments/{payment['id']}/refund",
        headers=tokens[UserRole.RECEPTIONIST],
        json={"amount": "10.00"},
    ).status_code == 403
    assert make_payment(client, tokens[UserRole.RECEPTIONIST], membership["id"], amount="10.00").status_code == 201
    assert client.post(
        f"/api/v1/payments/{payment['id']}/refund",
        headers=tokens[UserRole.ACCOUNTANT],
        json={"amount": "10.00"},
    ).status_code == 200


def test_expired_membership_can_receive_balance_payment_and_export_is_scoped(
    client: TestClient,
    db_session: Session,
) -> None:
    owner = register(client, "payment-expired@example.com")
    auth = headers(owner["access_token"])
    membership = make_membership(client, auth, "payment-expired-member@example.com")
    record = db_session.scalar(select(Membership).where(Membership.id == UUID(membership["id"])))
    assert record is not None
    record.start_date = datetime.now(UTC).date() - timedelta(days=31)
    record.end_date = datetime.now(UTC).date() - timedelta(days=1)
    record.status = "expired"
    db_session.commit()

    created = make_payment(client, auth, membership["id"], amount="100.00")
    assert created.status_code == 201, created.text
    overdue = client.get("/api/v1/payments/overdue", headers=auth)
    assert overdue.status_code == 200
    assert overdue.json()["total"] == 1
    export = client.get("/api/v1/payments/export", headers=auth)
    assert export.status_code == 200
    assert "PAY-" in export.text


def test_cancelled_membership_cannot_receive_a_transaction(client: TestClient) -> None:
    owner = register(client, "payment-cancelled@example.com")
    auth = headers(owner["access_token"])
    membership = make_membership(client, auth, "payment-cancelled-member@example.com")
    cancelled = client.post(
        f"/api/v1/memberships/{membership['id']}/cancel",
        headers=auth,
        json={"reason": "Member requested cancellation"},
    )
    assert cancelled.status_code == 200
    response = make_payment(client, auth, membership["id"], amount="100.00")
    assert response.status_code == 409


def test_unauthorized_payment_reference_is_not_accepted_as_tenant_input(client: TestClient) -> None:
    owner = register(client, "payment-extra@example.com")
    auth = headers(owner["access_token"])
    membership = make_membership(client, auth, "payment-extra-member@example.com")
    response = make_payment(client, auth, membership["id"], amount="50.00", gym_id=owner["gym"]["id"])
    assert response.status_code == 422
