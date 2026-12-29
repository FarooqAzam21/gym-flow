from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import get_current_user, require_roles
from app.models.membership_plan import MembershipPlan
from app.models.role import UserRole
from app.models.user import User
from app.schemas.membership_plan import (
    MembershipPlanCreate,
    MembershipPlanListResponse,
    MembershipPlanResponse,
    MembershipPlanStatsResponse,
    MembershipPlanUpdate,
)
from app.services.membership_plan_service import (
    archive_membership_plan,
    create_membership_plan,
    get_membership_plan,
    get_membership_plan_stats,
    list_membership_plans,
    total_pages,
    update_membership_plan,
)

router = APIRouter(tags=["Membership Plans"])
_plan_managers = require_roles(UserRole.OWNER, UserRole.MANAGER)


@router.get(
    "/stats",
    response_model=MembershipPlanStatsResponse,
    summary="Get membership plan statistics for the authenticated gym",
)
def membership_plan_stats(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MembershipPlanStatsResponse:
    return get_membership_plan_stats(db, current_user.gym_id)


@router.post(
    "",
    response_model=MembershipPlanResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a membership plan in the authenticated gym",
)
def add_membership_plan(
    payload: MembershipPlanCreate,
    current_user: User = Depends(_plan_managers),
    db: Session = Depends(get_db),
) -> MembershipPlan:
    return create_membership_plan(db, current_user.gym, payload)


@router.get("", response_model=MembershipPlanListResponse, summary="List membership plans")
def membership_plans_list(
    search: Annotated[str | None, Query(max_length=120)] = None,
    plan_status: Annotated[Literal["active", "inactive"] | None, Query(alias="status")] = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
    sort_by: Annotated[Literal["name", "price", "created_at"], Query()] = "created_at",
    sort_order: Annotated[Literal["asc", "desc"], Query()] = "desc",
    include_archived: bool = False,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MembershipPlanListResponse:
    plans, total = list_membership_plans(
        db,
        current_user.gym_id,
        search=search,
        plan_status=plan_status,
        include_archived=include_archived,
        page=page,
        page_size=page_size,
        sort_by=sort_by,
        sort_order=sort_order,
    )
    return MembershipPlanListResponse(
        plans=plans,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages(total, page_size),
    )


@router.get("/{plan_id}", response_model=MembershipPlanResponse, summary="Get membership plan details")
def membership_plan_detail(
    plan_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MembershipPlan:
    return get_membership_plan(db, current_user.gym_id, plan_id)


@router.patch("/{plan_id}", response_model=MembershipPlanResponse, summary="Update a membership plan")
def edit_membership_plan(
    plan_id: UUID,
    payload: MembershipPlanUpdate,
    current_user: User = Depends(_plan_managers),
    db: Session = Depends(get_db),
) -> MembershipPlan:
    return update_membership_plan(db, current_user.gym_id, plan_id, payload)


@router.delete(
    "/{plan_id}",
    response_model=MembershipPlanResponse,
    summary="Archive a membership plan without deleting it",
)
def remove_membership_plan(
    plan_id: UUID,
    current_user: User = Depends(_plan_managers),
    db: Session = Depends(get_db),
) -> MembershipPlan:
    return archive_membership_plan(db, current_user.gym_id, plan_id)
