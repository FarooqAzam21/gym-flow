from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import get_current_user
from app.models.gym import Gym
from app.models.user import User
from app.schemas.gym import GymRead

router = APIRouter(tags=["Gyms"])


@router.get("/me", response_model=GymRead, summary="Return the authenticated user's gym")
def get_my_gym(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Gym:
    gym = db.scalar(select(Gym).where(Gym.id == current_user.gym_id))
    if gym is None:
        # A user whose tenant was removed is not a valid authenticated principal.
        from fastapi import HTTPException, status

        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Gym workspace is unavailable.",
        )
    return gym
