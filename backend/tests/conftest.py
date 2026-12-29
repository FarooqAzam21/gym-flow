import os
from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr
from sqlalchemy.orm import Session

os.environ.setdefault("DATABASE_URL", "sqlite+pysqlite:///:memory:")
os.environ.setdefault("SECRET_KEY", "test-only-secret-key-with-at-least-32-characters")

from app.core.config import Settings  # noqa: E402
from app.core.database import Base, create_database_engine, create_session_factory  # noqa: E402
from app.main import create_app  # noqa: E402
from app.models import Gym, RefreshToken, User  # noqa: E402,F401


@pytest.fixture
def settings() -> Settings:
    return Settings(
        database_url="sqlite+pysqlite:///:memory:",
        secret_key=SecretStr("test-only-secret-key-with-at-least-32-characters"),
        access_token_expire_minutes=15,
        refresh_token_expire_days=30,
        cors_origins=["http://testserver"],
    )


@pytest.fixture
def client(tmp_path, settings: Settings) -> Iterator[TestClient]:
    database_path = tmp_path / "gymflow-test.sqlite3"
    engine = create_database_engine(f"sqlite+pysqlite:///{database_path}")
    Base.metadata.create_all(engine)
    session_factory = create_session_factory(engine)
    application = create_app(settings=settings, session_factory=session_factory, engine=engine)
    with TestClient(application) as test_client:
        yield test_client
    engine.dispose()


@pytest.fixture
def db_session(client: TestClient) -> Iterator[Session]:
    session_factory = client.app.state.session_factory
    with session_factory() as session:
        yield session


@pytest.fixture
def register_payload() -> dict[str, str]:
    return {
        "gym_name": "Iron House Fitness",
        "owner_full_name": "Admin Khan",
        "email": "owner@example.com",
        "phone": "+92 300 1234567",
        "password": "GymFlow-Secure-Password-12",
    }
