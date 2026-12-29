from datetime import date, timedelta
from decimal import Decimal
from uuid import UUID

from fastapi.testclient import TestClient


def register(client: TestClient, email: str) -> dict:
    response = client.post(
        "/api/v1/auth/register",
        json={
            "gym_name": f"{email.split('@')[0]} Fitness",
            "owner_full_name": "Operations Owner",
            "email": email,
            "phone": "+92 300 7654321",
            "password": "GymFlow-Secure-Password-12",
        },
    )
    assert response.status_code == 201, response.text
    return response.json()


def auth(owner: dict) -> dict[str, str]:
    return {"Authorization": f"Bearer {owner['access_token']}"}


def test_staff_create_update_archive_reactivate_and_cross_gym_isolation(client: TestClient) -> None:
    owner = register(client, "operations-owner@example.com")
    headers = auth(owner)
    created = client.post(
        "/api/v1/staff",
        headers=headers,
        json={
            "first_name": "Adeel",
            "last_name": "Trainer",
            "email": "adeel@example.com",
            "phone": "+92 300 1111111",
            "designation": "Personal Trainer",
            "department": "Fitness",
            "employment_type": "full_time",
            "hire_date": date.today().isoformat(),
            "employment_status": "active",
            "compensation_type": "monthly",
            "compensation_amount": "75000.00",
            "specializations": ["Strength & Conditioning", "Personal Training"],
            "availability": {"Monday": "09:00-17:00"},
        },
    )
    assert created.status_code == 200, created.text
    staff = created.json()
    assert staff["staff_code"].startswith("ST-")
    assert staff["specializations"] == ["Strength & Conditioning", "Personal Training"]

    updated = client.patch(
        f"/api/v1/staff/{staff['id']}",
        headers=headers,
        json={"employment_status": "on_leave", "compensation_amount": "80000.00"},
    )
    assert updated.status_code == 200
    assert updated.json()["employment_status"] == "on_leave"
    assert updated.json()["compensation_amount"] == "80000.00"

    archived = client.delete(f"/api/v1/staff/{staff['id']}", headers=headers)
    assert archived.status_code == 200
    assert archived.json()["employment_status"] == "archived"
    reactivated = client.post(f"/api/v1/staff/{staff['id']}/reactivate", headers=headers)
    assert reactivated.status_code == 200
    assert reactivated.json()["employment_status"] == "active"

    other = register(client, "operations-other@example.com")
    cross_gym = client.get(f"/api/v1/staff/{staff['id']}", headers=auth(other))
    assert cross_gym.status_code == 404


def test_expense_create_filter_summary_archive_and_csv(client: TestClient) -> None:
    owner = register(client, "expenses-owner@example.com")
    headers = auth(owner)
    today = date.today()
    created = client.post(
        "/api/v1/expenses",
        headers=headers,
        json={
            "category": "Electricity",
            "title": "Monthly electricity bill",
            "description": "December bill",
            "amount": "12500.50",
            "expense_date": today.isoformat(),
            "payment_method": "bank_transfer",
            "vendor_payee": "LESCO",
            "reference_number": "EXP-202612",
            "recurring": True,
            "recurrence_frequency": "monthly",
        },
    )
    assert created.status_code == 200, created.text
    expense = created.json()
    assert expense["amount"] == "12500.50"
    assert expense["currency"] == "PKR"

    listing = client.get(
        f"/api/v1/expenses?category=Electricity&date_from={today}&date_to={today}",
        headers=headers,
    )
    assert listing.status_code == 200
    assert listing.json()["total"] == 1

    summary = client.get(
        f"/api/v1/expenses/summary?date_from={today}&date_to={today}",
        headers=headers,
    )
    assert summary.status_code == 200
    assert summary.json()["total_expenses"] == "12500.50"

    export = client.get("/api/v1/expenses/export", headers=headers)
    assert export.status_code == 200
    assert "Monthly electricity bill" in export.text

    archived = client.delete(f"/api/v1/expenses/{expense['id']}", headers=headers)
    assert archived.status_code == 200
    assert archived.json()["status"] == "archived"


def test_payroll_period_generation_calculation_approval_and_payment(client: TestClient) -> None:
    owner = register(client, "payroll-owner@example.com")
    headers = auth(owner)
    staff = client.post(
        "/api/v1/staff",
        headers=headers,
        json={
            "first_name": "Sara",
            "last_name": "Khan",
            "phone": "+92 300 2222222",
            "designation": "Receptionist",
            "hire_date": date.today().isoformat(),
            "compensation_amount": "50000.00",
        },
    )
    assert staff.status_code == 200, staff.text

    start = date.today().replace(day=1)
    end = start + timedelta(days=27)
    period = client.post(
        "/api/v1/payroll/periods",
        headers=headers,
        json={"start_date": start.isoformat(), "end_date": end.isoformat()},
    )
    assert period.status_code == 200, period.text
    period_id = period.json()["id"]

    generated = client.post(f"/api/v1/payroll/periods/{period_id}/generate", headers=headers)
    assert generated.status_code == 200, generated.text
    assert len(generated.json()["entries"]) == 1
    entry = generated.json()["entries"][0]

    updated = client.patch(
        f"/api/v1/payroll/periods/{period_id}/entries/{entry['id']}",
        headers=headers,
        json={
            "allowances": "5000.00",
            "bonuses": "2500.00",
            "overtime": "1000.00",
            "deductions": "3000.00",
            "deduction_descriptions": "Advance adjustment",
        },
    )
    assert updated.status_code == 200, updated.text
    assert updated.json()["gross_salary"] == "58500.00"
    assert updated.json()["net_salary"] == "55500.00"

    approved = client.post(f"/api/v1/payroll/periods/{period_id}/approve", headers=headers)
    assert approved.status_code == 200
    assert approved.json()["status"] == "approved"

    edit_finalized = client.patch(
        f"/api/v1/payroll/periods/{period_id}/entries/{entry['id']}",
        headers=headers,
        json={"allowances": "1.00"},
    )
    assert edit_finalized.status_code == 409

    paid = client.post(
        f"/api/v1/payroll/periods/{period_id}/pay",
        headers=headers,
        json={"payment_date": date.today().isoformat(), "payment_reference": "BANK-PAY-001"},
    )
    assert paid.status_code == 200
    assert paid.json()["status"] == "paid"
    assert paid.json()["entries"][0]["payment_status"] == "paid"

    duplicate = client.post(
        "/api/v1/payroll/periods",
        headers=headers,
        json={"start_date": start.isoformat(), "end_date": end.isoformat()},
    )
    assert duplicate.status_code == 409


def test_notifications_generate_deduplicate_mark_read_and_reports(client: TestClient) -> None:
    owner = register(client, "operations-report-owner@example.com")
    headers = auth(owner)

    generated = client.post("/api/v1/notifications/generate", headers=headers)
    assert generated.status_code == 200
    assert generated.json()["created"] == 0
    duplicate = client.post("/api/v1/notifications/generate", headers=headers)
    assert duplicate.status_code == 200
    assert duplicate.json()["created"] == 0

    summary = client.get("/api/v1/reports/summary", headers=headers)
    assert summary.status_code == 200
    body = summary.json()
    assert body["currency"] == "PKR"
    assert Decimal(str(body["net_collections"])) == Decimal("0")
    assert Decimal(str(body["operational_surplus"])) == Decimal("0")

    export = client.get("/api/v1/reports/export", headers=headers)
    assert export.status_code == 200
    assert "operational_surplus" in export.text
