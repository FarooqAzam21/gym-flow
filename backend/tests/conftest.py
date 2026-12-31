import os
from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr
from sqlalchemy import delete, select, text
from sqlalchemy.orm import Session

os.environ.setdefault("DATABASE_URL", "sqlite+pysqlite:///:memory:")
os.environ.setdefault("SECRET_KEY", "test-only-secret-key-with-at-least-32-characters")

from app.core.config import Settings, get_settings  # noqa: E402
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
    use_postgres = os.environ.get("GYMFLOW_TEST_POSTGRES") == "1"
    if use_postgres:
        postgres_url = os.environ.get("GYMFLOW_TEST_DATABASE_URL") or get_settings().database_url
        if not postgres_url.startswith("postgresql+psycopg://"):
            raise RuntimeError("GYMFLOW_TEST_POSTGRES=1 requires a PostgreSQL psycopg DATABASE_URL.")
        engine = create_database_engine(postgres_url)
        with engine.connect() as connection:
            revision = connection.execute(text("SELECT version_num FROM alembic_version")).scalar_one_or_none()
        if revision != "0008_workout_suite":
            engine.dispose()
            raise RuntimeError("PostgreSQL integration tests require GymFlow Alembic revision 0008_workout_suite.")
        with engine.connect() as connection:
            original_gym_ids = set(connection.execute(text("SELECT id FROM gyms")).scalars())
    else:
        database_path = tmp_path / "gymflow-test.sqlite3"
        engine = create_database_engine(f"sqlite+pysqlite:///{database_path}")
        Base.metadata.create_all(engine)
        original_gym_ids = set()
    session_factory = create_session_factory(engine)
    test_settings = settings.model_copy(update={"database_url": postgres_url}) if use_postgres else settings
    application = create_app(settings=test_settings, session_factory=session_factory, engine=engine)
    with TestClient(application) as test_client:
        try:
            yield test_client
        finally:
            if use_postgres:
                with session_factory.begin() as session:
                    new_gym_ids = set(session.scalars(select(Gym.id))) - original_gym_ids
                    if new_gym_ids:
                        session.execute(delete(Gym).where(Gym.id.in_(new_gym_ids)))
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
