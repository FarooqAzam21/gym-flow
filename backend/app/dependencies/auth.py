from collections.abc import Callable
from uuid import UUID

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.security import decode_access_token
from app.core.database import get_db
from app.models.role import UserRole
from app.models.user import User

_bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    unauthorized = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Authentication required.",
        headers={"WWW-Authenticate": "Bearer"},
    )
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise unauthorized
    try:
        payload = decode_access_token(credentials.credentials, request.app.state.settings)
        user_id = UUID(payload["sub"])
        gym_id = UUID(payload["gym_id"])
    except (ValueError, KeyError, TypeError):
        raise unauthorized from None

    user = db.scalar(
        select(User)
        .options(joinedload(User.gym))
        .where(User.id == user_id, User.gym_id == gym_id)
    )
    if (
        user is None
        or not user.is_active
        or not user.gym.is_active
        or payload.get("role") != user.role.value
    ):
        raise unauthorized
    return user


def require_roles(*roles: UserRole) -> Callable:
    def role_dependency(user: User = Depends(get_current_user)) -> User:
        if user.role not in roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to access this resource.",
            )
        return user

    return role_dependency
