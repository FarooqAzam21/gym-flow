from datetime import date, timedelta
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.member import GymMember


def register_gym(
    client: TestClient,
    email: str,
    gym_name: str,
) -> tuple[dict[str, str], UUID]:
    response = client.post(
        "/api/v1/auth/register",
        json={
            "gym_name": gym_name,
            "owner_full_name": "Gym Owner",
            "email": email,
            "phone": "+92 300 1234567",
            "password": "GymFlow-Secure-Password-12",
        },
    )
    assert response.status_code == 201
    body = response.json()
    return {"Authorization": f"Bearer {body['access_token']}"}, UUID(body["gym"]["id"])


def create_member(
    client: TestClient,
    headers: dict[str, str],
    **fields: object,
) -> dict:
    response = client.post(
        "/api/v1/members",
        headers=headers,
        json={"full_name": "Ayesha Khan", "phone": "+92 300 1234567", **fields},
    )
    assert response.status_code == 201, response.text
    return response.json()


def test_member_registration_generates_code_and_validates_optional_fields(client: TestClient) -> None:
    headers, gym_id = register_gym(client, "owner@example.com", "Iron House")
    member = create_member(
        client,
        headers,
        email="AYESHA@example.com",
        gender="female",
        date_of_birth="1997-04-12",
        emergency_contact_name="Amina Khan",
        emergency_contact_phone="+92 321 7654321",
        notes="New member",
    )

    assert member["member_code"].startswith("GF-")
    assert member["email"] == "ayesha@example.com"
    assert member["gender"] == "female"
    assert member["emergency_contact_name"] == "Amina Khan"
    assert "gym_id" not in member
    assert "password_hash" not in member
    assert member["status"] == "active"
    assert member["id"]
    assert gym_id


@pytest.mark.parametrize(
    "payload",
    [
        {"phone": "+92 300 1234567"},
        {"full_name": "Ayesha Khan"},
        {"full_name": "  ", "phone": "+92 300 1234567"},
        {"full_name": "Ayesha Khan", "phone": "abc"},
        {"full_name": "Ayesha Khan", "phone": "+92 300 1234567", "email": "not-an-email"},
        {
            "full_name": "Ayesha Khan",
            "phone": "+92 300 1234567",
            "gender": "unknown",
        },
        {
            "full_name": "Ayesha Khan",
            "phone": "+92 300 1234567",
            "date_of_birth": (date.today() + timedelta(days=1)).isoformat(),
        },
    ],
)
def test_member_registration_rejects_invalid_fields(client: TestClient, payload: dict[str, object]) -> None:
    headers, _ = register_gym(client, "owner@example.com", "Iron House")

    response = client.post("/api/v1/members", headers=headers, json=payload)

    assert response.status_code == 422


def test_member_code_is_unique_within_a_gym(
    client: TestClient,
    db_session: Session,
) -> None:
    _, gym_id = register_gym(client, "owner@example.com", "Iron House")
    db_session.add_all(
        [
            GymMember(gym_id=gym_id, member_code="GF-DUPLICATE", full_name="First", phone="+92 300 1234567"),
            GymMember(gym_id=gym_id, member_code="GF-DUPLICATE", full_name="Second", phone="+92 300 7654321"),
        ]
    )

    with pytest.raises(IntegrityError):
        db_session.commit()
    db_session.rollback()


def test_duplicate_email_is_rejected_within_gym_but_allowed_in_another(
    client: TestClient,
) -> None:
    first_headers, _ = register_gym(client, "owner@example.com", "Iron House")
    second_headers, _ = register_gym(client, "second@example.com", "Power Gym")
    create_member(client, first_headers, email="same@example.com")

    duplicate = client.post(
        "/api/v1/members",
        headers=first_headers,
        json={"full_name": "Duplicate", "phone": "+92 311 1111111", "email": "SAME@example.com"},
    )
    other_gym = client.post(
        "/api/v1/members",
        headers=second_headers,
        json={"full_name": "Different gym member", "phone": "+92 322 2222222", "email": "same@example.com"},
    )

    assert duplicate.status_code == 409
    assert other_gym.status_code == 201


def test_member_listing_search_filters_and_pagination(client: TestClient) -> None:
    headers, _ = register_gym(client, "owner@example.com", "Iron House")
    first = create_member(client, headers, email="ayesha@example.com")
    second = create_member(
        client,
        headers,
        full_name="Hamza Ali",
        phone="+92 321 2345678",
        email="hamza@example.com",
    )
    third = create_member(
        client,
        headers,
        full_name="Zara Ahmed",
        phone="+92 333 3456789",
        email="zara@example.com",
    )
    client.patch(f"/api/v1/members/{second['id']}", headers=headers, json={"status": "inactive"})
    client.delete(f"/api/v1/members/{third['id']}", headers=headers)

    page = client.get("/api/v1/members?page=1&page_size=1", headers=headers).json()
    by_name = client.get("/api/v1/members?search=hamza", headers=headers).json()
    by_phone = client.get("/api/v1/members?search=3333456789", headers=headers).json()
    by_email = client.get("/api/v1/members?search=ayesha%40example.com", headers=headers).json()
    sorted_ascending = client.get(
        "/api/v1/members?sort_by=full_name&sort_order=asc",
        headers=headers,
    ).json()
    sorted_descending = client.get(
        "/api/v1/members?sort_by=full_name&sort_order=desc",
        headers=headers,
    ).json()
    inactive = client.get("/api/v1/members?status=inactive", headers=headers).json()
    archived = client.get("/api/v1/members?status=archived", headers=headers).json()

    assert page["total"] == 3 and page["page_size"] == 1 and page["total_pages"] == 3
    assert len(page["members"]) == 1
    assert by_name["members"][0]["id"] == second["id"]
    assert by_phone["members"][0]["id"] == third["id"]
    assert by_email["members"][0]["id"] == first["id"]
    assert [member["full_name"] for member in sorted_ascending["members"]] == [
        "Ayesha Khan",
        "Hamza Ali",
        "Zara Ahmed",
    ]
    assert [member["full_name"] for member in sorted_descending["members"]] == [
        "Zara Ahmed",
        "Hamza Ali",
        "Ayesha Khan",
    ]
    assert [member["id"] for member in inactive["members"]] == [second["id"]]
    assert [member["id"] for member in archived["members"]] == [third["id"]]


def test_member_update_only_changes_supplied_fields(client: TestClient) -> None:
    headers, _ = register_gym(client, "owner@example.com", "Iron House")
    member = create_member(client, headers, email="ayesha@example.com", address="Gulberg")

    response = client.patch(
        f"/api/v1/members/{member['id']}",
        headers=headers,
        json={"full_name": "Ayesha Khan Updated", "address": None},
    )

    assert response.status_code == 200
    assert response.json()["full_name"] == "Ayesha Khan Updated"
    assert response.json()["address"] is None
    assert response.json()["phone"] == member["phone"]
    assert response.json()["email"] == member["email"]


def test_member_archive_preserves_record(client: TestClient, db_session: Session) -> None:
    headers, gym_id = register_gym(client, "owner@example.com", "Iron House")
    member = create_member(client, headers)

    response = client.delete(f"/api/v1/members/{member['id']}", headers=headers)

    stored = db_session.get(GymMember, UUID(member["id"]))
    assert response.status_code == 200
    assert response.json()["status"] == "archived"
    assert stored is not None
    assert stored.gym_id == gym_id
    assert stored.full_name == "Ayesha Khan"
    assert db_session.query(GymMember).count() == 1


def test_member_statistics_are_tenant_specific_and_accurate(client: TestClient) -> None:
    first_headers, _ = register_gym(client, "owner@example.com", "Iron House")
    second_headers, _ = register_gym(client, "second@example.com", "Power Gym")
    active = create_member(client, first_headers)
    inactive = create_member(
        client,
        first_headers,
        full_name="Inactive member",
        phone="+92 321 2345678",
    )
    archived = create_member(
        client,
        first_headers,
        full_name="Archived member",
        phone="+92 333 3456789",
    )
    create_member(client, second_headers, full_name="Other gym", phone="+92 345 6789012")
    client.patch(f"/api/v1/members/{inactive['id']}", headers=first_headers, json={"status": "inactive"})
    client.delete(f"/api/v1/members/{archived['id']}", headers=first_headers)

    stats = client.get("/api/v1/members/stats", headers=first_headers).json()

    assert stats == {
        "total_members": 3,
        "active_members": 1,
        "inactive_members": 1,
        "archived_members": 1,
        "new_members_this_month": 3,
    }


def test_member_profiles_updates_and_archives_are_tenant_scoped(client: TestClient) -> None:
    first_headers, _ = register_gym(client, "owner@example.com", "Iron House")
    second_headers, _ = register_gym(client, "second@example.com", "Power Gym")
    member = create_member(client, second_headers)

    profile = client.get(f"/api/v1/members/{member['id']}", headers=first_headers)
    update = client.patch(
        f"/api/v1/members/{member['id']}",
        headers=first_headers,
        json={"full_name": "Unauthorized edit"},
    )
    archive = client.delete(f"/api/v1/members/{member['id']}", headers=first_headers)

    assert client.get("/api/v1/members", headers=first_headers).json()["total"] == 0
    assert profile.status_code == 404
    assert update.status_code == 404
    assert archive.status_code == 404
    assert client.get(f"/api/v1/members/{member['id']}", headers=second_headers).json()["full_name"] == "Ayesha Khan"


def test_member_endpoints_require_authentication(client: TestClient) -> None:
    assert client.post("/api/v1/members", json={"full_name": "Ayesha", "phone": "+92 300 1234567"}).status_code == 401
    assert client.get("/api/v1/members").status_code == 401
    assert client.get("/api/v1/members/stats").status_code == 401
    assert client.get(f"/api/v1/members/{uuid4()}").status_code == 401
