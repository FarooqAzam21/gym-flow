from contextlib import asynccontextmanager
from typing import AsyncIterator

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import sessionmaker

from app.core.config import Settings, get_settings
from app.core.database import Session, create_database_engine, create_session_factory
from app.routers import attendance, auth, gyms, members, memberships, operations, payments, plans, reports, users, workout


def create_app(
    settings: Settings | None = None,
    session_factory: sessionmaker[Session] | None = None,
    engine: Engine | None = None,
) -> FastAPI:
    app_settings = settings or get_settings()
    database_engine = engine
    factory = session_factory
    if factory is None:
        database_engine = database_engine or create_database_engine(app_settings.database_url)
        factory = create_session_factory(database_engine)

    @asynccontextmanager
    async def lifespan(_: FastAPI) -> AsyncIterator[None]:
        if database_engine is not None:
            with database_engine.connect() as connection:
                connection.execute(text("SELECT 1"))
        yield
        if database_engine is not None:
            database_engine.dispose()

    application = FastAPI(
        title="GymFlow API",
        description="Authentication and tenant-isolated gym management API for GymFlow.",
        version="1.0.0",
        openapi_url="/openapi.json",
        docs_url="/docs",
        redoc_url="/redoc",
        lifespan=lifespan,
    )
    application.state.settings = app_settings
    application.state.session_factory = factory
    application.add_middleware(
        CORSMiddleware,
        allow_origins=app_settings.cors_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )
    application.include_router(auth.router, prefix="/api/v1/auth")
    application.include_router(gyms.router, prefix="/api/v1/gyms")
    application.include_router(users.router, prefix="/api/v1/users")
    application.include_router(members.router, prefix="/api/v1/members")
    application.include_router(plans.router, prefix="/api/v1/plans")
    application.include_router(memberships.router, prefix="/api/v1/memberships")
    application.include_router(payments.router, prefix="/api/v1/payments")
    application.include_router(attendance.router, prefix="/api/v1/attendance")
    application.include_router(operations.router, prefix="/api/v1")
    application.include_router(reports.router, prefix="/api/v1/reports")
    application.include_router(workout.router, prefix="/api/v1")

    @application.get("/health", tags=["Health"], summary="Check API and database readiness")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    return application


app = create_app()
