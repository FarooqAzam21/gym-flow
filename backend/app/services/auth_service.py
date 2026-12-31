import re
import secrets
import unicodedata
from datetime import UTC, datetime, timedelta
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.core.security import create_refresh_token, hash_password, hash_refresh_token, verify_password
from app.models.gym import Gym
from app.models.refresh_token import RefreshToken
from app.models.role import UserRole
from app.models.user import User
from app.schemas.auth import LoginRequest, RegisterRequest


def _normalized_email(email: str) -> str:
    return email.strip().lower()


def _gym_slug(name: str) -> str:
    normalized = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode("ascii")
    slug = re.sub(r"[^a-z0-9]+", "-", normalized.lower()).strip("-")
    return (slug or "gym")[:100].rstrip("-") or "gym"


def _available_slug(db: Session, gym_name: str) -> str:
    base = _gym_slug(gym_name)
    if db.scalar(select(Gym.id).where(Gym.slug == base)) is None:
        return base
    return f"{base}-{secrets.token_hex(3)}"


def register_owner(db: Session, payload: RegisterRequest) -> tuple[Gym, User]:
    email = _normalized_email(str(payload.email))
    if db.scalar(select(User.id).where(User.email == email)) is not None:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    slug = _available_slug(db, payload.gym_name)
    db.rollback()
    gym = Gym(
        name=payload.gym_name,
        slug=slug,
        email=email,
        phone=payload.phone,
    )
    owner = User(
        gym_id=gym.id,
        full_name=payload.owner_full_name,
        email=email,
        phone=payload.phone,
        password_hash=hash_password(payload.password),
        role=UserRole.OWNER,
    )
    try:
        db.add(gym)
        db.flush()
        owner.gym_id = gym.id
        db.add(owner)
        db.commit()
        db.refresh(gym)
        db.refresh(owner)
    except IntegrityError as error:
        db.rollback()
        if db.scalar(select(User.id).where(User.email == email)) is not None:
            db.rollback()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email already exists.",
            ) from error
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="The gym workspace could not be reserved. Please retry registration.",
        ) from error
    return gym, owner


def authenticate_user(db: Session, payload: LoginRequest) -> tuple[Gym, User]:
    email = _normalized_email(str(payload.email))
    user = db.scalar(
        select(User)
        .options(joinedload(User.gym))
        .where(User.email == email)
    )
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if not user.is_active or not user.gym.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user.gym, user


def issue_refresh_token(db: Session, user_id: UUID, expires_in_days: int) -> str:
    token = create_refresh_token()
    record = RefreshToken(
        user_id=user_id,
        token_hash=hash_refresh_token(token),
        expires_at=datetime.now(UTC) + timedelta(days=expires_in_days),
    )
    db.add(record)
    db.commit()
    return token


def rotate_refresh_token(
    db: Session,
    token: str,
    expires_in_days: int,
) -> tuple[Gym, User, str]:
    token_hash = hash_refresh_token(token)
    record = db.scalar(
        select(RefreshToken)
        .options(joinedload(RefreshToken.user).joinedload(User.gym))
        .where(RefreshToken.token_hash == token_hash)
        .with_for_update(of=RefreshToken)
    )
    now = datetime.now(UTC)
    expiry = record.expires_at if record is not None else None
    if (
        record is None
        or record.revoked_at is not None
        or expiry is None
        or _as_utc(expiry) <= now
        or not record.user.is_active
        or not record.user.gym.is_active
    ):
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token is invalid or expired.",
        )

    user = record.user
    gym = user.gym
    new_token = create_refresh_token()
    record.revoked_at = now
    db.add(
        RefreshToken(
            user_id=user.id,
            token_hash=hash_refresh_token(new_token),
            expires_at=now + timedelta(days=expires_in_days),
        )
    )
    db.commit()
    return gym, user, new_token


def revoke_refresh_token(db: Session, token: str) -> None:
    record = db.scalar(
        select(RefreshToken)
        .where(RefreshToken.token_hash == hash_refresh_token(token))
        .with_for_update()
    )
    if record is None or record.revoked_at is not None:
        db.rollback()
        return
    record.revoked_at = datetime.now(UTC)
    db.commit()


def _as_utc(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=UTC)
    return value.astimezone(UTC)
