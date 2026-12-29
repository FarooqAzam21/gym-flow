from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import get_current_user
from app.models.member import GymMember
from app.models.user import User
from app.schemas.member import (
    MemberCreate,
    MemberListResponse,
    MemberResponse,
    MemberStatsResponse,
    MemberUpdate,
)
from app.services.member_service import (
    archive_member,
    create_member,
    get_member,
    get_member_stats,
    list_members,
    total_pages,
    update_member,
)

router = APIRouter(tags=["Members"])


@router.get("/stats", response_model=MemberStatsResponse, summary="Get member statistics for the authenticated gym")
def member_stats(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MemberStatsResponse:
    return get_member_stats(db, current_user.gym_id)


@router.post(
    "",
    response_model=MemberResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a member in the authenticated gym",
)
def add_member(
    payload: MemberCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> GymMember:
    return create_member(db, current_user.gym_id, payload)


@router.get("", response_model=MemberListResponse, summary="List members in the authenticated gym")
def members_list(
    search: Annotated[str | None, Query(max_length=120)] = None,
    member_status: Annotated[Literal["active", "inactive", "archived"] | None, Query(alias="status")] = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
    sort_by: Annotated[Literal["joined_at", "full_name", "created_at"], Query()] = "joined_at",
    sort_order: Annotated[Literal["asc", "desc"], Query()] = "desc",
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MemberListResponse:
    members, total = list_members(
        db,
        current_user.gym_id,
        search=search,
        member_status=member_status,
        page=page,
        page_size=page_size,
        sort_by=sort_by,
        sort_order=sort_order,
    )
    return MemberListResponse(
        members=members,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages(total, page_size),
    )


@router.get("/{member_id}", response_model=MemberResponse, summary="Get a member profile")
def member_profile(
    member_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> GymMember:
    return get_member(db, current_user.gym_id, member_id)


@router.patch("/{member_id}", response_model=MemberResponse, summary="Update a member profile")
def edit_member(
    member_id: UUID,
    payload: MemberUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> GymMember:
    return update_member(db, current_user.gym_id, member_id, payload)


@router.delete(
    "/{member_id}",
    response_model=MemberResponse,
    summary="Archive a member without deleting the record",
)
def remove_member(
    member_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> GymMember:
    return archive_member(db, current_user.gym_id, member_id)
