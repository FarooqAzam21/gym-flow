from calendar import monthrange
from datetime import UTC, date, datetime
from math import ceil
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.gym import Gym
from app.models.membership_plan import MembershipPlan
from app.schemas.membership_plan import (
    MembershipPlanCreate,
    MembershipPlanStatsResponse,
    MembershipPlanUpdate,
)


def add_calendar_months(value: date, months: int) -> date:
    month_index = value.year * 12 + value.month - 1 + months
    year, month_index = divmod(month_index, 12)
    month = month_index + 1
    return date(year, month, min(value.day, monthrange(year, month)[1]))


def normalized_duration_days(duration_value: int, duration_unit: str) -> int:
    if duration_unit == "days":
        return duration_value
    if duration_unit == "weeks":
        return duration_value * 7

    reference = date(2000, 1, 1)
    if duration_unit == "months":
        cycles, remainder = divmod(duration_value, 4_800)
        return cycles * 146_097 + (add_calendar_months(reference, remainder) - reference).days
    if duration_unit == "years":
        cycles, remainder = divmod(duration_value, 400)
        end = date(reference.year + remainder, reference.month, reference.day)
        return cycles * 146_097 + (end - reference).days
    raise ValueError(f"Unsupported duration unit: {duration_unit}")


def create_membership_plan(
    db: Session,
    gym: Gym,
    payload: MembershipPlanCreate,
) -> MembershipPlan:
    plan = MembershipPlan(
        gym_id=gym.id,
        name=payload.name,
        description=payload.description,
        duration_value=payload.duration_value,
        duration_unit=payload.duration_unit,
        duration_days=normalized_duration_days(payload.duration_value, payload.duration_unit),
        price=payload.price,
        registration_fee=payload.registration_fee,
        currency=gym.currency,
        included_features=payload.included_features,
        access_restrictions=payload.access_restrictions,
        status="active",
    )
    db.add(plan)
    db.commit()
    db.refresh(plan)
    return plan


def list_membership_plans(
    db: Session,
    gym_id: UUID,
    *,
    search: str | None,
    plan_status: str | None,
    include_archived: bool,
    page: int,
    page_size: int,
    sort_by: str,
    sort_order: str,
) -> tuple[list[MembershipPlan], int]:
    filters = [MembershipPlan.gym_id == gym_id]
    if not include_archived:
        filters.append(MembershipPlan.archived_at.is_(None))
    if plan_status is not None:
        filters.append(MembershipPlan.status == plan_status)
    if search and search.strip():
        filters.append(MembershipPlan.name.ilike(f"%{search.strip()}%"))

    total = db.scalar(select(func.count(MembershipPlan.id)).where(*filters)) or 0
    column = {
        "name": MembershipPlan.name,
        "price": MembershipPlan.price,
        "created_at": MembershipPlan.created_at,
    }[sort_by]
    ordering = column.asc() if sort_order == "asc" else column.desc()
    plans = list(
        db.scalars(
            select(MembershipPlan)
            .where(*filters)
            .order_by(ordering, MembershipPlan.id.asc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()
    )
    return plans, total


def get_membership_plan(db: Session, gym_id: UUID, plan_id: UUID) -> MembershipPlan:
    plan = db.scalar(
        select(MembershipPlan).where(
            MembershipPlan.id == plan_id,
            MembershipPlan.gym_id == gym_id,
        )
    )
    if plan is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Membership plan not found.")
    return plan


def update_membership_plan(
    db: Session,
    gym_id: UUID,
    plan_id: UUID,
    payload: MembershipPlanUpdate,
) -> MembershipPlan:
    plan = get_membership_plan(db, gym_id, plan_id)
    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        setattr(plan, field, value)
    if "duration_value" in updates or "duration_unit" in updates:
        plan.duration_days = normalized_duration_days(plan.duration_value, plan.duration_unit)
    db.commit()
    db.refresh(plan)
    return plan


def archive_membership_plan(db: Session, gym_id: UUID, plan_id: UUID) -> MembershipPlan:
    plan = get_membership_plan(db, gym_id, plan_id)
    if plan.archived_at is None:
        plan.archived_at = datetime.now(UTC)
    plan.status = "inactive"
    db.commit()
    db.refresh(plan)
    return plan


def get_membership_plan_stats(db: Session, gym_id: UUID) -> MembershipPlanStatsResponse:
    plan = MembershipPlan
    totals = db.execute(
        select(
            func.count(plan.id),
            func.count(plan.id).filter(plan.archived_at.is_(None), plan.status == "active"),
            func.count(plan.id).filter(plan.archived_at.is_(None), plan.status == "inactive"),
            func.count(plan.id).filter(plan.archived_at.is_not(None)),
        ).where(plan.gym_id == gym_id)
    ).one()
    latest = db.scalar(
        select(plan)
        .where(plan.gym_id == gym_id)
        .order_by(plan.created_at.desc(), plan.id.asc())
        .limit(1)
    )
    return MembershipPlanStatsResponse(
        total_plans=totals[0],
        active_plans=totals[1],
        inactive_plans=totals[2],
        archived_plans=totals[3],
        most_recently_created_plan=latest,
    )


def total_pages(total: int, page_size: int) -> int:
    return ceil(total / page_size) if total else 0
