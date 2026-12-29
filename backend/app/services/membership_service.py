from datetime import UTC, date, datetime, timedelta
from decimal import Decimal
from math import ceil
from uuid import UUID
from zoneinfo import ZoneInfo

from fastapi import HTTPException, status
from sqlalchemy import Select, func, or_, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.gym import Gym
from app.models.member import GymMember
from app.models.membership import Membership
from app.models.membership_plan import MembershipPlan
from app.schemas.membership import (
    MembershipCancel,
    MembershipCreate,
    MembershipPause,
    MembershipRenew,
    MembershipStatsResponse,
)
from app.services.membership_plan_service import add_calendar_months


def gym_today(gym: Gym, now: datetime | None = None) -> date:
    return (now or datetime.now(UTC)).astimezone(ZoneInfo(gym.timezone)).date()


def add_duration(start_date: date, value: int, unit: str) -> date:
    if unit == "days":
        return start_date + timedelta(days=value)
    if unit == "weeks":
        return start_date + timedelta(weeks=value)
    if unit == "months":
        return add_calendar_months(start_date, value)
    if unit == "years":
        return add_calendar_months(start_date, value * 12)
    raise ValueError(f"Unsupported duration unit: {unit}")


def _sync_expired(db: Session, gym: Gym, today: date) -> None:
    db.execute(
        update(Membership)
        .where(
            Membership.gym_id == gym.id,
            Membership.status == "active",
            Membership.end_date < today,
        )
        .values(status="expired", updated_at=datetime.now(UTC))
    )
    db.commit()


def _get_member(db: Session, gym_id: UUID, member_id: UUID) -> GymMember:
    member = db.scalar(
        select(GymMember).where(
            GymMember.id == member_id,
            GymMember.gym_id == gym_id,
            GymMember.status == "active",
        )
    )
    if member is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Active member not found.")
    return member


def _get_plan(db: Session, gym_id: UUID, plan_id: UUID) -> MembershipPlan:
    plan = db.scalar(
        select(MembershipPlan).where(
            MembershipPlan.id == plan_id,
            MembershipPlan.gym_id == gym_id,
            MembershipPlan.status == "active",
            MembershipPlan.archived_at.is_(None),
        )
    )
    if plan is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Active membership plan not found.")
    return plan


def _create_from_plan(
    db: Session,
    gym: Gym,
    member: GymMember,
    plan: MembershipPlan,
    *,
    start_date: date,
    agreed_price: Decimal | None,
    registration_fee: Decimal | None,
    discount_amount: Decimal,
    notes: str | None,
) -> Membership:
    price = agreed_price if agreed_price is not None else plan.price
    registration = registration_fee if registration_fee is not None else plan.registration_fee
    charge = price + registration
    if discount_amount > charge:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Discount cannot exceed the membership price and registration fee.",
        )
    membership = Membership(
        gym_id=gym.id,
        member_id=member.id,
        plan_id=plan.id,
        plan_name_snapshot=plan.name,
        duration_value_snapshot=plan.duration_value,
        duration_unit_snapshot=plan.duration_unit,
        features_snapshot=list(plan.included_features),
        start_date=start_date,
        end_date=add_duration(start_date, plan.duration_value, plan.duration_unit),
        agreed_price=price,
        registration_fee=registration,
        discount_amount=discount_amount,
        total_amount=charge - discount_amount,
        currency_snapshot=gym.currency,
        status="active",
        notes=notes,
    )
    db.add(membership)
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Membership references conflict with the selected gym, member, or plan.",
        ) from error
    db.refresh(membership)
    return membership


def create_membership(db: Session, gym: Gym, payload: MembershipCreate) -> Membership:
    today = gym_today(gym)
    _sync_expired(db, gym, today)
    member = _get_member(db, gym.id, payload.member_id)
    plan = _get_plan(db, gym.id, payload.plan_id)
    start_date = payload.start_date or today
    if start_date < today:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Membership start date cannot be in the past.",
        )
    try:
        return _create_from_plan(
            db,
            gym,
            member,
            plan,
            start_date=start_date,
            agreed_price=payload.agreed_price,
            registration_fee=payload.registration_fee,
            discount_amount=payload.discount_amount,
            notes=payload.notes,
        )
    except (OverflowError, ValueError) as error:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Membership duration exceeds the supported calendar range.",
        ) from error


def _get_membership(db: Session, gym_id: UUID, membership_id: UUID) -> Membership:
    membership = db.scalar(
        select(Membership)
        .where(Membership.id == membership_id, Membership.gym_id == gym_id)
    )
    if membership is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Membership not found.")
    return membership


def get_membership(db: Session, gym: Gym, membership_id: UUID) -> Membership:
    today = gym_today(gym)
    _sync_expired(db, gym, today)
    return _get_membership(db, gym.id, membership_id)


def renew_membership(
    db: Session,
    gym: Gym,
    membership_id: UUID,
    payload: MembershipRenew,
) -> Membership:
    today = gym_today(gym)
    _sync_expired(db, gym, today)
    previous = _get_membership(db, gym.id, membership_id)
    if previous.status not in ("active", "expired"):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only active or expired memberships can be renewed.",
        )
    member = _get_member(db, gym.id, previous.member_id)
    plan = _get_plan(db, gym.id, payload.plan_id)
    if payload.start_date is not None:
        start_date = payload.start_date
    elif previous.status == "active":
        start_date = previous.end_date + timedelta(days=1)
    else:
        start_date = today
    if start_date < today:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Renewal start date cannot be in the past.",
        )
    try:
        return _create_from_plan(
            db,
            gym,
            member,
            plan,
            start_date=start_date,
            agreed_price=payload.agreed_price,
            registration_fee=payload.registration_fee,
            discount_amount=payload.discount_amount,
            notes=payload.notes,
        )
    except (OverflowError, ValueError) as error:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Membership duration exceeds the supported calendar range.",
        ) from error


def pause_membership(
    db: Session,
    gym: Gym,
    membership_id: UUID,
    payload: MembershipPause,
) -> Membership:
    today = gym_today(gym)
    _sync_expired(db, gym, today)
    membership = _get_membership(db, gym.id, membership_id)
    if membership.status != "active":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Only active memberships can be paused.")
    if membership.paused_at is not None:
        previous_pause = membership.paused_at.isoformat()
        previous_reason = membership.pause_reason or "No reason provided"
        membership.notes = "\n".join(
            item for item in (membership.notes, f"Previous pause ({previous_pause}): {previous_reason}") if item
        )
    membership.status = "paused"
    membership.paused_at = datetime.now(UTC)
    membership.pause_reason = payload.reason
    db.commit()
    db.refresh(membership)
    return membership


def resume_membership(db: Session, gym: Gym, membership_id: UUID) -> Membership:
    membership = _get_membership(db, gym.id, membership_id)
    if membership.status != "paused" or membership.paused_at is None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Only paused memberships can be resumed.")
    resumed_at = datetime.now(UTC)
    pause_started_at = membership.paused_at
    if pause_started_at.tzinfo is None:
        pause_started_at = pause_started_at.replace(tzinfo=UTC)
    pause_start = pause_started_at.astimezone(ZoneInfo(gym.timezone)).date()
    resume_date = resumed_at.astimezone(ZoneInfo(gym.timezone)).date()
    paused_days = max(0, (resume_date - pause_start).days)
    membership.end_date += timedelta(days=paused_days)
    membership.status = "active"
    membership.updated_at = resumed_at
    db.commit()
    db.refresh(membership)
    return membership


def cancel_membership(
    db: Session,
    gym: Gym,
    membership_id: UUID,
    payload: MembershipCancel,
) -> Membership:
    _sync_expired(db, gym, gym_today(gym))
    membership = _get_membership(db, gym.id, membership_id)
    if membership.status not in ("active", "paused"):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only active or paused memberships can be cancelled.",
        )
    membership.status = "cancelled"
    if payload.reason:
        membership.notes = "\n".join(
            item for item in (membership.notes, f"Cancellation reason: {payload.reason}") if item
        )
    db.commit()
    db.refresh(membership)
    return membership


def _membership_query(gym_id: UUID) -> Select[tuple[Membership, str, str, str]]:
    return (
        select(Membership, GymMember.full_name, GymMember.phone, GymMember.member_code)
        .join(GymMember, GymMember.id == Membership.member_id)
        .where(Membership.gym_id == gym_id, GymMember.gym_id == gym_id)
    )


def list_memberships(
    db: Session,
    gym: Gym,
    *,
    member_id: UUID | None,
    plan_id: UUID | None,
    membership_status: str | None,
    start_date_from: date | None,
    start_date_to: date | None,
    end_date_from: date | None,
    end_date_to: date | None,
    search: str | None,
    page: int,
    page_size: int,
    sort_by: str,
    sort_order: str,
) -> tuple[list[tuple[Membership, str, str, str]], int]:
    today = gym_today(gym)
    _sync_expired(db, gym, today)
    query = _membership_query(gym.id)
    filters = []
    if member_id:
        filters.append(Membership.member_id == member_id)
    if plan_id:
        filters.append(Membership.plan_id == plan_id)
    if membership_status:
        filters.append(Membership.status == membership_status)
    if start_date_from:
        filters.append(Membership.start_date >= start_date_from)
    if start_date_to:
        filters.append(Membership.start_date <= start_date_to)
    if end_date_from:
        filters.append(Membership.end_date >= end_date_from)
    if end_date_to:
        filters.append(Membership.end_date <= end_date_to)
    if search and search.strip():
        term = f"%{search.strip()}%"
        filters.append(or_(GymMember.full_name.ilike(term), GymMember.phone.ilike(term)))
    if filters:
        query = query.where(*filters)
    total = db.scalar(
        select(func.count(Membership.id))
        .join(GymMember, GymMember.id == Membership.member_id)
        .where(Membership.gym_id == gym.id, GymMember.gym_id == gym.id, *filters)
    ) or 0
    sort_column = {
        "start_date": Membership.start_date,
        "end_date": Membership.end_date,
        "created_at": Membership.created_at,
        "total_amount": Membership.total_amount,
    }[sort_by]
    order = sort_column.asc() if sort_order == "asc" else sort_column.desc()
    rows = list(
        db.execute(
            query.order_by(order, Membership.id.asc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()
    )
    return rows, total


def membership_stats(db: Session, gym: Gym) -> MembershipStatsResponse:
    today = gym_today(gym)
    _sync_expired(db, gym, today)
    expiring_end = today + timedelta(days=7)
    counts = db.execute(
        select(
            func.count(Membership.id),
            func.count(Membership.id).filter(Membership.status == "active"),
            func.count(Membership.id).filter(
                Membership.status == "active",
                Membership.end_date >= today,
                Membership.end_date <= expiring_end,
            ),
            func.count(Membership.id).filter(Membership.status == "expired"),
            func.count(Membership.id).filter(Membership.status == "paused"),
            func.count(Membership.id).filter(Membership.status == "cancelled"),
        ).where(Membership.gym_id == gym.id)
    ).one()
    return MembershipStatsResponse(
        total_memberships=counts[0],
        active_memberships=counts[1],
        expiring_memberships=counts[2],
        expired_memberships=counts[3],
        paused_memberships=counts[4],
        cancelled_memberships=counts[5],
    )


def expiring_memberships(
    db: Session,
    gym: Gym,
    *,
    upcoming_days: int,
    page: int,
    page_size: int,
) -> tuple[list[tuple[Membership, str, str, str]], int]:
    today = gym_today(gym)
    _sync_expired(db, gym, today)
    end_date = today + timedelta(days=upcoming_days)
    query = _membership_query(gym.id).where(
        Membership.status == "active",
        Membership.end_date >= today,
        Membership.end_date <= end_date,
    )
    total = db.scalar(
        select(func.count(Membership.id))
        .join(GymMember, GymMember.id == Membership.member_id)
        .where(
            Membership.gym_id == gym.id,
            GymMember.gym_id == gym.id,
            Membership.status == "active",
            Membership.end_date >= today,
            Membership.end_date <= end_date,
        )
    ) or 0
    rows = list(
        db.execute(
            query.order_by(Membership.end_date.asc(), Membership.id.asc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()
    )
    return rows, total


def total_pages(total: int, page_size: int) -> int:
    return ceil(total / page_size) if total else 0
