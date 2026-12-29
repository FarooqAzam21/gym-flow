from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import get_current_user, require_roles
from app.models.role import UserRole
from app.models.user import User
from app.schemas.user import UserRead

router = APIRouter(tags=["Users"])
_staff_admin = require_roles(UserRole.OWNER, UserRole.MANAGER)


@router.get("", response_model=list[UserRead], summary="List users in the authenticated gym")
def list_users(
    current_user: User = Depends(_staff_admin),
    db: Session = Depends(get_db),
) -> list[User]:
    return list(
        db.scalars(
            select(User)
            .where(User.gym_id == current_user.gym_id)
            .order_by(User.created_at, User.id)
        ).all()
    )


@router.get("/{user_id}", response_model=UserRead, summary="Get a user in the authenticated gym")
def get_user(
    user_id: UUID,
    current_user: User = Depends(_staff_admin),
    db: Session = Depends(get_db),
) -> User:
    user = db.scalar(
        select(User).where(
            User.id == user_id,
            User.gym_id == current_user.gym_id,
        )
    )
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")
    return user
