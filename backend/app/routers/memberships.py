from datetime import date
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import get_current_user, require_roles
from app.models.membership import Membership
from app.models.role import UserRole
from app.models.user import User
from app.schemas.membership import (
    MembershipCancel,
    MembershipCreate,
    MembershipListResponse,
    MembershipPause,
    MembershipRenew,
    MembershipResponse,
    MembershipStatsResponse,
)
from app.services.membership_service import (
    cancel_membership,
    create_membership,
    expiring_memberships,
    get_membership,
    list_memberships,
    membership_stats,
    pause_membership,
    resume_membership,
    renew_membership,
    total_pages,
)

router = APIRouter(tags=["Memberships"])
_assigners = require_roles(UserRole.OWNER, UserRole.MANAGER, UserRole.RECEPTIONIST)
_managers = require_roles(UserRole.OWNER, UserRole.MANAGER)


def _response(
    membership: Membership,
    member_details: tuple[str, str, str] | None = None,
) -> MembershipResponse:
    if member_details is None:
        member = membership.member
        member_details = (member.full_name, member.phone, member.member_code)
    return MembershipResponse(
        id=membership.id,
        gym_id=membership.gym_id,
        member_id=membership.member_id,
        plan_id=membership.plan_id,
        plan_name_snapshot=membership.plan_name_snapshot,
        duration_value_snapshot=membership.duration_value_snapshot,
        duration_unit_snapshot=membership.duration_unit_snapshot,
        features_snapshot=membership.features_snapshot,
        start_date=membership.start_date,
        end_date=membership.end_date,
        agreed_price=membership.agreed_price,
        registration_fee=membership.registration_fee,
        discount_amount=membership.discount_amount,
        total_amount=membership.total_amount,
        currency_snapshot=membership.currency_snapshot,
        status=membership.status,
        paused_at=membership.paused_at,
        pause_reason=membership.pause_reason,
        notes=membership.notes,
        created_at=membership.created_at,
        updated_at=membership.updated_at,
        member_full_name=member_details[0],
        member_phone=member_details[1],
        member_code=member_details[2],
    )


@router.get(
    "/stats",
    response_model=MembershipStatsResponse,
    summary="Get tenant-specific membership statistics",
)
def stats(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MembershipStatsResponse:
    return membership_stats(db, current_user.gym)


@router.get("/expiring", response_model=MembershipListResponse, summary="List memberships approaching expiry")
def expiring(
    upcoming_days: Annotated[int, Query(ge=0, le=365)] = 7,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MembershipListResponse:
    rows, total = expiring_memberships(
        db,
        current_user.gym,
        upcoming_days=upcoming_days,
        page=page,
        page_size=page_size,
    )
    return MembershipListResponse(
        memberships=[
            _response(membership, (name, phone, code))
            for membership, name, phone, code in rows
        ],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages(total, page_size),
    )


@router.post(
    "",
    response_model=MembershipResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Assign an active plan to a registered member",
)
def assign(
    payload: MembershipCreate,
    current_user: User = Depends(_assigners),
    db: Session = Depends(get_db),
) -> MembershipResponse:
    return _response(create_membership(db, current_user.gym, payload))


@router.get("", response_model=MembershipListResponse, summary="List gym memberships")
def listing(
    member_id: UUID | None = None,
    plan_id: UUID | None = None,
    membership_status: Annotated[
        Literal["active", "expired", "paused", "cancelled"] | None,
        Query(alias="status"),
    ] = None,
    start_date_from: date | None = None,
    start_date_to: date | None = None,
    end_date_from: date | None = None,
    end_date_to: date | None = None,
    search: Annotated[str | None, Query(max_length=120)] = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
    sort_by: Annotated[
        Literal["start_date", "end_date", "created_at", "total_amount"],
        Query(),
    ] = "created_at",
    sort_order: Annotated[Literal["asc", "desc"], Query()] = "desc",
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MembershipListResponse:
    rows, total = list_memberships(
        db,
        current_user.gym,
        member_id=member_id,
        plan_id=plan_id,
        membership_status=membership_status,
        start_date_from=start_date_from,
        start_date_to=start_date_to,
        end_date_from=end_date_from,
        end_date_to=end_date_to,
        search=search,
        page=page,
        page_size=page_size,
        sort_by=sort_by,
        sort_order=sort_order,
    )
    return MembershipListResponse(
        memberships=[
            _response(membership, (name, phone, code))
            for membership, name, phone, code in rows
        ],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages(total, page_size),
    )


@router.get("/{membership_id}", response_model=MembershipResponse, summary="Get membership details")
def detail(
    membership_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MembershipResponse:
    return _response(get_membership(db, current_user.gym, membership_id))


@router.post(
    "/{membership_id}/renew",
    response_model=MembershipResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new membership renewal record",
)
def renew(
    membership_id: UUID,
    payload: MembershipRenew,
    current_user: User = Depends(_assigners),
    db: Session = Depends(get_db),
) -> MembershipResponse:
    return _response(renew_membership(db, current_user.gym, membership_id, payload))


@router.post("/{membership_id}/pause", response_model=MembershipResponse, summary="Pause an active membership")
def pause(
    membership_id: UUID,
    payload: MembershipPause,
    current_user: User = Depends(_managers),
    db: Session = Depends(get_db),
) -> MembershipResponse:
    return _response(pause_membership(db, current_user.gym, membership_id, payload))


@router.post("/{membership_id}/resume", response_model=MembershipResponse, summary="Resume a paused membership")
def resume(
    membership_id: UUID,
    current_user: User = Depends(_managers),
    db: Session = Depends(get_db),
) -> MembershipResponse:
    return _response(resume_membership(db, current_user.gym, membership_id))


@router.post("/{membership_id}/cancel", response_model=MembershipResponse, summary="Cancel a membership")
def cancel(
    membership_id: UUID,
    payload: MembershipCancel,
    current_user: User = Depends(_managers),
    db: Session = Depends(get_db),
) -> MembershipResponse:
    return _response(cancel_membership(db, current_user.gym, membership_id, payload))
