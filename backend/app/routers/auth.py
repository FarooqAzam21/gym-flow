from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy.orm import Session

from app.core.security import create_access_token
from app.core.database import get_db
from app.dependencies.auth import get_current_user
from app.models.gym import Gym
from app.models.user import User
from app.schemas.auth import AuthMeResponse, AuthResponse, LoginRequest, RegisterRequest
from app.schemas.gym import GymRead
from app.schemas.user import UserRead
from app.services.auth_service import (
    authenticate_user,
    issue_refresh_token,
    register_owner,
    revoke_refresh_token,
    rotate_refresh_token,
)

router = APIRouter(tags=["Authentication"])


def _auth_response(
    response: Response,
    request: Request,
    gym: Gym,
    user: User,
    refresh_token: str,
) -> AuthResponse:
    settings = request.app.state.settings
    response.set_cookie(
        key=settings.refresh_cookie_name,
        value=refresh_token,
        max_age=settings.refresh_token_expire_days * 24 * 60 * 60,
        httponly=True,
        secure=settings.refresh_cookie_secure,
        samesite=settings.refresh_cookie_samesite,
        path="/api/v1/auth",
    )
    return AuthResponse(
        access_token=create_access_token(
            subject=str(user.id),
            gym_id=str(user.gym_id),
            role=user.role.value,
            settings=settings,
        ),
        expires_in=settings.access_token_expire_minutes * 60,
        user=UserRead.model_validate(user),
        gym=GymRead.model_validate(gym),
    )


def _validate_browser_origin(request: Request) -> None:
    origin = request.headers.get("origin")
    if origin and origin not in request.app.state.settings.cors_origins:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Origin is not allowed for authentication requests.",
        )


@router.post(
    "/register",
    response_model=AuthResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a gym and owner account",
)
def register(
    payload: RegisterRequest,
    response: Response,
    request: Request,
    db: Session = Depends(get_db),
) -> AuthResponse:
    gym, owner = register_owner(db, payload)
    refresh_token = issue_refresh_token(
        db,
        owner.id,
        request.app.state.settings.refresh_token_expire_days,
    )
    return _auth_response(response, request, gym, owner, refresh_token)


@router.post(
    "/login",
    response_model=AuthResponse,
    summary="Authenticate with email and password",
)
def login(
    payload: LoginRequest,
    response: Response,
    request: Request,
    db: Session = Depends(get_db),
) -> AuthResponse:
    gym, user = authenticate_user(db, payload)
    refresh_token = issue_refresh_token(
        db,
        user.id,
        request.app.state.settings.refresh_token_expire_days,
    )
    return _auth_response(response, request, gym, user, refresh_token)


@router.post(
    "/refresh",
    response_model=AuthResponse,
    summary="Rotate the refresh token and issue a new access token",
)
def refresh(
    response: Response,
    request: Request,
    db: Session = Depends(get_db),
) -> AuthResponse:
    _validate_browser_origin(request)
    settings = request.app.state.settings
    refresh_token = request.cookies.get(settings.refresh_cookie_name)
    if not refresh_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token is missing.",
        )
    gym, user, new_token = rotate_refresh_token(
        db,
        refresh_token,
        settings.refresh_token_expire_days,
    )
    return _auth_response(response, request, gym, user, new_token)


@router.post(
    "/logout",
    status_code=status.HTTP_204_NO_CONTENT,
    response_class=Response,
    summary="Revoke the current refresh token",
)
def logout(
    request: Request,
    db: Session = Depends(get_db),
) -> Response:
    _validate_browser_origin(request)
    settings = request.app.state.settings
    refresh_token = request.cookies.get(settings.refresh_cookie_name)
    if refresh_token:
        revoke_refresh_token(db, refresh_token)
    response = Response(status_code=status.HTTP_204_NO_CONTENT)
    response.delete_cookie(
        key=settings.refresh_cookie_name,
        httponly=True,
        secure=settings.refresh_cookie_secure,
        samesite=settings.refresh_cookie_samesite,
        path="/api/v1/auth",
    )
    return response


@router.get(
    "/me",
    response_model=AuthMeResponse,
    summary="Return the authenticated user and gym",
)
def me(user: User = Depends(get_current_user)) -> AuthMeResponse:
    return AuthMeResponse(
        id=user.id,
        gym_id=user.gym_id,
        full_name=user.full_name,
        email=user.email,
        phone=user.phone,
        role=user.role,
        is_active=user.is_active,
        gym=GymRead.model_validate(user.gym),
    )
