from datetime import timedelta
from hashlib import sha256
from uuid import UUID

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.security import create_access_token, verify_password
from app.models import Gym, RefreshToken, User


def register(client: TestClient, payload: dict[str, str]) -> dict:
    response = client.post("/api/v1/auth/register", json=payload)
    assert response.status_code == 201
    return response.json()


def test_owner_registration_creates_tenant_and_owner_atomically(
    client: TestClient,
    register_payload: dict[str, str],
    db_session: Session,
) -> None:
    response = client.post("/api/v1/auth/register", json=register_payload)

    assert response.status_code == 201
    body = response.json()
    assert body["user"]["role"] == "owner"
    assert body["user"]["gym_id"] == body["gym"]["id"]
    assert body["gym"]["name"] == register_payload["gym_name"]
    assert body["gym"]["currency"] == "PKR"
    assert body["gym"]["timezone"] == "Asia/Karachi"
    assert "password_hash" not in body["user"]
    assert body["access_token"]

    user = db_session.scalar(select(User).where(User.id == UUID(body["user"]["id"])))
    gym = db_session.scalar(select(Gym).where(Gym.id == UUID(body["gym"]["id"])))
    assert user is not None and gym is not None
    assert user.role.value == "owner"
    assert user.password_hash != register_payload["password"]
    assert verify_password(register_payload["password"], user.password_hash)
    refresh_cookie = response.cookies.get("gymflow_refresh")
    assert refresh_cookie
    stored_token = db_session.scalar(select(RefreshToken).where(RefreshToken.user_id == user.id))
    assert stored_token is not None
    assert stored_token.token_hash == sha256(refresh_cookie.encode()).hexdigest()


def test_duplicate_email_is_rejected_without_creating_another_gym(
    client: TestClient,
    register_payload: dict[str, str],
    db_session: Session,
) -> None:
    register(client, register_payload)
    duplicate = {**register_payload, "gym_name": "Second Gym", "email": "OWNER@example.com"}

    response = client.post("/api/v1/auth/register", json=duplicate)

    assert response.status_code == 409
    assert db_session.query(Gym).count() == 1
    assert db_session.query(User).count() == 1


def test_duplicate_gym_names_get_distinct_slugs(
    client: TestClient,
    register_payload: dict[str, str],
) -> None:
    first = register(client, register_payload)
    second = register(client, {**register_payload, "email": "other@example.com"})

    assert first["gym"]["slug"] != second["gym"]["slug"]


def test_successful_login_returns_access_token_and_authenticated_profile(
    client: TestClient,
    register_payload: dict[str, str],
) -> None:
    created = register(client, register_payload)

    response = client.post(
        "/api/v1/auth/login",
        json={"email": register_payload["email"], "password": register_payload["password"]},
    )

    assert response.status_code == 200
    body = response.json()
    assert body["access_token"]
    assert body["user"]["id"] == created["user"]["id"]
    assert body["gym"]["id"] == created["gym"]["id"]
    assert response.cookies.get("gymflow_refresh")

    me = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {body['access_token']}"},
    )
    assert me.status_code == 200
    assert me.json()["gym"]["id"] == created["gym"]["id"]


def test_invalid_password_returns_generic_unauthorized(
    client: TestClient,
    register_payload: dict[str, str],
) -> None:
    register(client, register_payload)

    response = client.post(
        "/api/v1/auth/login",
        json={"email": register_payload["email"], "password": "wrong-password"},
    )

    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid email or password."


def test_expired_access_token_is_rejected(
    client: TestClient,
    register_payload: dict[str, str],
    settings: Settings,
) -> None:
    body = register(client, register_payload)
    user = body["user"]
    token = create_access_token(
        subject=user["id"],
        gym_id=user["gym_id"],
        role="owner",
        settings=settings,
        expires_delta=timedelta(seconds=-1),
    )

    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 401


def test_protected_routes_require_authentication(client: TestClient) -> None:
    assert client.get("/api/v1/auth/me").status_code == 401
    assert client.get("/api/v1/gyms/me").status_code == 401
    assert client.get("/api/v1/users").status_code == 401


def test_swagger_and_openapi_are_available(client: TestClient) -> None:
    docs = client.get("/docs")
    openapi = client.get("/openapi.json")

    assert docs.status_code == 200
    assert openapi.status_code == 200
    schema = openapi.json()
    assert "/api/v1/auth/register" in schema["paths"]
    assert "/api/v1/auth/refresh" in schema["paths"]
    assert schema["components"]["securitySchemes"]["HTTPBearer"]["type"] == "http"


def test_refresh_rotates_and_revokes_the_previous_token(
    client: TestClient,
    register_payload: dict[str, str],
    db_session: Session,
) -> None:
    register(client, register_payload)
    previous_refresh = client.cookies.get("gymflow_refresh")
    assert previous_refresh

    response = client.post("/api/v1/auth/refresh")

    assert response.status_code == 200
    new_refresh = client.cookies.get("gymflow_refresh")
    assert new_refresh and new_refresh != previous_refresh
    assert response.json()["access_token"]
    previous_record = db_session.scalar(
        select(RefreshToken).where(RefreshToken.token_hash == sha256(previous_refresh.encode()).hexdigest())
    )
    assert previous_record is not None and previous_record.revoked_at is not None

    client.cookies.set("gymflow_refresh", previous_refresh, path="/api/v1/auth")
    replay = client.post("/api/v1/auth/refresh")
    assert replay.status_code == 401

    client.cookies.set("gymflow_refresh", new_refresh, path="/api/v1/auth")
    rotated = client.post("/api/v1/auth/refresh")
    assert rotated.status_code == 200


def test_refresh_rejects_untrusted_browser_origins(
    client: TestClient,
    register_payload: dict[str, str],
) -> None:
    register(client, register_payload)

    response = client.post(
        "/api/v1/auth/refresh",
        headers={"Origin": "https://untrusted.example"},
    )

    assert response.status_code == 403


def test_logout_revokes_refresh_token_and_clears_cookie(
    client: TestClient,
    register_payload: dict[str, str],
    db_session: Session,
) -> None:
    body = register(client, register_payload)
    refresh_cookie = client.cookies.get("gymflow_refresh")
    assert refresh_cookie

    response = client.post(
        "/api/v1/auth/logout",
        headers={"Authorization": f"Bearer {body['access_token']}"},
    )

    assert response.status_code == 204
    record = db_session.scalar(
        select(RefreshToken).where(RefreshToken.token_hash == sha256(refresh_cookie.encode()).hexdigest())
    )
    assert record is not None and record.revoked_at is not None
    assert client.post("/api/v1/auth/refresh").status_code == 401


def test_user_queries_are_scoped_to_the_authenticated_gym(
    client: TestClient,
    register_payload: dict[str, str],
) -> None:
    first = register(client, register_payload)
    second = register(
        client,
        {
            **register_payload,
            "gym_name": "Other Gym",
            "email": "another-owner@example.com",
        },
    )
    first_headers = {"Authorization": f"Bearer {first['access_token']}"}

    users = client.get("/api/v1/users", headers=first_headers)
    cross_tenant_user = client.get(
        f"/api/v1/users/{second['user']['id']}",
        headers=first_headers,
    )

    assert users.status_code == 200
    assert [user["id"] for user in users.json()] == [first["user"]["id"]]
    assert cross_tenant_user.status_code == 404

    own_gym = client.get("/api/v1/gyms/me", headers=first_headers)
    assert own_gym.status_code == 200
    assert own_gym.json()["id"] == first["gym"]["id"]
    assert own_gym.json()["id"] != second["gym"]["id"]
