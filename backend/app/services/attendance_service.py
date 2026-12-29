from __future__ import annotations

from datetime import UTC, date, datetime, time, timedelta
from decimal import Decimal
from math import ceil
from typing import Literal
from uuid import UUID
from zoneinfo import ZoneInfo

from fastapi import HTTPException, status
from sqlalchemy import Select, distinct, exists, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.attendance import Attendance
from app.models.gym import Gym
from app.models.member import GymMember
from app.models.membership import Membership
from app.schemas.attendance import (
    AttendanceEligibilityResponse,
    AttendanceListResponse,
    AttendanceMemberHistoryResponse,
    AttendancePeakHour,
    AttendancePeriodSummaryResponse,
    AttendanceResponse,
    AttendanceStatsResponse,
    AttendanceTrendPoint,
    CheckInCreate,
    CheckOutCreate,
    NoAttendanceMember,
)

ATTENDANCE_METHODS = ("manual", "qr_code", "barcode", "other")
AttendanceRow = tuple[Attendance, str, str, str, str, str, date, date]


def gym_today(gym: Gym, now: datetime | None = None) -> date:
    return (now or datetime.now(UTC)).astimezone(ZoneInfo(gym.timezone)).date()


def _as_utc(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=UTC)
    return value.astimezone(UTC)


def _day_bounds(gym: Gym, day: date) -> tuple[datetime, datetime]:
    zone = ZoneInfo(gym.timezone)
    start = datetime.combine(day, time.min, tzinfo=zone).astimezone(UTC)
    end = datetime.combine(day + timedelta(days=1), time.min, tzinfo=zone).astimezone(UTC)
    return start, end


def _list_query(gym_id: UUID) -> Select[AttendanceRow]:
    return (
        select(
            Attendance,
            GymMember.full_name,
            GymMember.phone,
            GymMember.member_code,
            Membership.plan_name_snapshot,
            Membership.status,
            Membership.start_date,
            Membership.end_date,
        )
        .join(
            GymMember,
            (GymMember.id == Attendance.member_id) & (GymMember.gym_id == Attendance.gym_id),
        )
        .join(
            Membership,
            (Membership.id == Attendance.membership_id)
            & (Membership.member_id == Attendance.member_id)
            & (Membership.gym_id == Attendance.gym_id),
        )
        .where(Attendance.gym_id == gym_id)
    )


def _response(row: AttendanceRow, gym: Gym) -> AttendanceResponse:
    attendance, name, phone, code, plan_name, membership_status, start_date, end_date = row
    return AttendanceResponse(
        id=attendance.id,
        gym_id=attendance.gym_id,
        member_id=attendance.member_id,
        membership_id=attendance.membership_id,
        member_full_name=name,
        member_phone=phone,
        member_code=code,
        membership_name=plan_name,
        membership_status=membership_status,
        membership_start_date=start_date,
        membership_end_date=end_date,
        check_in_at=_as_utc(attendance.check_in_at),
        check_out_at=_as_utc(attendance.check_out_at) if attendance.check_out_at else None,
        check_in_method=attendance.check_in_method,
        check_out_method=attendance.check_out_method,
        status=attendance.status,
        notes=attendance.notes,
        checked_in_by=attendance.checked_in_by,
        checked_out_by=attendance.checked_out_by,
        created_at=_as_utc(attendance.created_at),
        updated_at=_as_utc(attendance.updated_at),
        gym_timezone=gym.timezone,
    )


def _attendance_row(db: Session, gym: Gym, attendance_id: UUID) -> AttendanceResponse:
    row = db.execute(
        _list_query(gym.id).where(Attendance.id == attendance_id)
    ).one_or_none()
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Attendance record not found.")
    return _response(row, gym)


def _member(db: Session, gym_id: UUID, member_id: UUID, *, lock: bool = False) -> GymMember:
    query = select(GymMember).where(GymMember.id == member_id, GymMember.gym_id == gym_id)
    if lock:
        query = query.with_for_update()
    member = db.scalar(query)
    if member is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Member not found.")
    return member


def _open_attendance(db: Session, gym_id: UUID, member_id: UUID, *, lock: bool = False) -> Attendance | None:
    query = select(Attendance).where(
        Attendance.gym_id == gym_id,
        Attendance.member_id == member_id,
        Attendance.status == "checked_in",
    )
    if lock:
        query = query.with_for_update()
    return db.scalar(query)


def _eligible_membership(
    db: Session,
    gym: Gym,
    member_id: UUID,
    *,
    lock: bool = False,
) -> tuple[Membership | None, str | None, Membership | None]:
    today = gym_today(gym)
    eligible_query = (
        select(Membership)
        .where(
            Membership.gym_id == gym.id,
            Membership.member_id == member_id,
            Membership.status == "active",
            Membership.start_date <= today,
            Membership.end_date >= today,
        )
        .order_by(Membership.start_date.desc(), Membership.end_date.desc(), Membership.created_at.desc())
    )
    if lock:
        eligible_query = eligible_query.with_for_update()
    eligible = db.scalars(eligible_query).first()
    all_memberships = list(
        db.scalars(
            select(Membership)
            .where(Membership.gym_id == gym.id, Membership.member_id == member_id)
            .order_by(Membership.start_date.desc(), Membership.created_at.desc())
        ).all()
    )
    if eligible is not None:
        return eligible, None, eligible
    if not all_memberships:
        return None, "Member has no membership assigned.", None

    current = next(
        (
            item
            for item in all_memberships
            if item.start_date <= today <= item.end_date and item.status in {"paused", "cancelled"}
        ),
        None,
    )
    if current is not None:
        message = "Membership is paused." if current.status == "paused" else "Membership is cancelled."
        return None, message, current
    future = next(
        (
            item
            for item in sorted(all_memberships, key=lambda value: value.start_date)
            if item.status == "active" and item.start_date > today
        ),
        None,
    )
    if future is not None:
        return None, "Membership has not started yet.", future
    expired = next(
        (
            item
            for item in all_memberships
            if item.status == "expired" or (item.status == "active" and item.end_date < today)
        ),
        None,
    )
    if expired is not None:
        return None, "Membership has expired.", expired
    paused = next((item for item in all_memberships if item.status == "paused"), None)
    if paused is not None:
        return None, "Membership is paused.", paused
    cancelled = next((item for item in all_memberships if item.status == "cancelled"), None)
    if cancelled is not None:
        return None, "Membership is cancelled.", cancelled
    return None, "Member has no active membership for today.", all_memberships[0]


def check_in_eligibility(db: Session, gym: Gym, member_id: UUID) -> AttendanceEligibilityResponse:
    member = _member(db, gym.id, member_id)
    opened = _open_attendance(db, gym.id, member_id)
    membership, reason, display_membership = _eligible_membership(db, gym, member.id)
    if member.status != "active":
        reason = "Member is archived." if member.status == "archived" else "Member is inactive."
        membership = None
    elif opened is not None:
        reason = "Member is already checked in."
    return AttendanceEligibilityResponse(
        member_id=member.id,
        member_full_name=member.full_name,
        member_phone=member.phone,
        member_code=member.member_code,
        member_status=member.status,
        eligible=member.status == "active" and membership is not None and opened is None,
        reason=reason,
        membership_id=(membership or display_membership).id if (membership or display_membership) else None,
        membership_name=(membership or display_membership).plan_name_snapshot if (membership or display_membership) else None,
        membership_status=(membership or display_membership).status if (membership or display_membership) else None,
        membership_start_date=(membership or display_membership).start_date if (membership or display_membership) else None,
        membership_end_date=(membership or display_membership).end_date if (membership or display_membership) else None,
        already_checked_in=opened is not None,
        gym_timezone=gym.timezone,
    )


def check_in(db: Session, gym: Gym, user_id: UUID, payload: CheckInCreate) -> AttendanceResponse:
    member = _member(db, gym.id, payload.member_id, lock=True)
    if member.status != "active":
        detail = "Member is archived." if member.status == "archived" else "Member is inactive."
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=detail)
    if _open_attendance(db, gym.id, member.id, lock=True) is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Member is already checked in.")
    membership, reason, _ = _eligible_membership(db, gym, member.id, lock=True)
    if membership is None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=reason or "Member is not eligible to check in.")

    attendance = Attendance(
        gym_id=gym.id,
        member_id=member.id,
        membership_id=membership.id,
        check_in_at=datetime.now(UTC),
        check_in_method=payload.check_in_method,
        status="checked_in",
        notes=payload.notes,
        checked_in_by=user_id,
    )
    db.add(attendance)
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Member is already checked in or the attendance references are invalid.",
        ) from error
    db.refresh(attendance)
    return _attendance_row(db, gym, attendance.id)


def check_out(db: Session, gym: Gym, user_id: UUID, payload: CheckOutCreate) -> AttendanceResponse:
    _member(db, gym.id, payload.member_id, lock=True)
    attendance = _open_attendance(db, gym.id, payload.member_id, lock=True)
    if attendance is None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Member has no open attendance session.")
    attendance.check_out_at = datetime.now(UTC)
    attendance.check_out_method = payload.check_out_method
    attendance.checked_out_by = user_id
    attendance.status = "checked_out"
    if payload.notes:
        attendance.notes = "\n".join(
            item for item in (attendance.notes, f"Check-out: {payload.notes}") if item
        )
    attendance.updated_at = datetime.now(UTC)
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Attendance session changed concurrently.") from error
    db.refresh(attendance)
    return _attendance_row(db, gym, attendance.id)


def list_attendance(
    db: Session,
    gym: Gym,
    *,
    date_from: date | None,
    date_to: date | None,
    member_id: UUID | None,
    membership_id: UUID | None,
    attendance_status: str | None,
    check_in_method: str | None,
    search: str | None,
    page: int,
    page_size: int,
    sort_by: Literal["check_in_at", "member_name"],
    sort_order: Literal["asc", "desc"],
) -> AttendanceListResponse:
    query = _list_query(gym.id)
    filters = []
    if date_from:
        filters.append(Attendance.check_in_at >= _day_bounds(gym, date_from)[0])
    if date_to:
        filters.append(Attendance.check_in_at < _day_bounds(gym, date_to)[1])
    if member_id:
        filters.append(Attendance.member_id == member_id)
    if membership_id:
        filters.append(Attendance.membership_id == membership_id)
    if attendance_status:
        filters.append(Attendance.status == attendance_status)
    if check_in_method:
        filters.append(Attendance.check_in_method == check_in_method)
    if search and search.strip():
        term = f"%{search.strip()}%"
        filters.append(
            or_(
                GymMember.full_name.ilike(term),
                GymMember.phone.ilike(term),
                GymMember.member_code.ilike(term),
            )
        )
    if filters:
        query = query.where(*filters)
    count_query = (
        select(func.count(Attendance.id))
        .join(GymMember, (GymMember.id == Attendance.member_id) & (GymMember.gym_id == Attendance.gym_id))
        .join(
            Membership,
            (Membership.id == Attendance.membership_id)
            & (Membership.member_id == Attendance.member_id)
            & (Membership.gym_id == Attendance.gym_id),
        )
        .where(Attendance.gym_id == gym.id, *filters)
    )
    total = db.scalar(count_query) or 0
    sort_column = Attendance.check_in_at if sort_by == "check_in_at" else GymMember.full_name
    ordering = sort_column.asc() if sort_order == "asc" else sort_column.desc()
    rows = db.execute(
        query.order_by(ordering, Attendance.id.asc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return AttendanceListResponse(
        records=[_response(row, gym) for row in rows],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=ceil(total / page_size) if total else 0,
    )


def current_attendance(db: Session, gym: Gym, *, page: int, page_size: int) -> AttendanceListResponse:
    return list_attendance(
        db,
        gym,
        date_from=None,
        date_to=None,
        member_id=None,
        membership_id=None,
        attendance_status="checked_in",
        check_in_method=None,
        search=None,
        page=page,
        page_size=page_size,
        sort_by="check_in_at",
        sort_order="asc",
    )


def daily_attendance(db: Session, gym: Gym, day: date, *, page: int, page_size: int) -> AttendanceListResponse:
    return list_attendance(
        db,
        gym,
        date_from=day,
        date_to=day,
        member_id=None,
        membership_id=None,
        attendance_status=None,
        check_in_method=None,
        search=None,
        page=page,
        page_size=page_size,
        sort_by="check_in_at",
        sort_order="desc",
    )


def _period_trend(db: Session, gym: Gym, start: date, end: date) -> tuple[list[AttendanceTrendPoint], int, int]:
    start_at = _day_bounds(gym, start)[0]
    end_at = _day_bounds(gym, end)[1]
    rows = db.execute(
        select(Attendance.member_id, Attendance.check_in_at)
        .where(
            Attendance.gym_id == gym.id,
            Attendance.check_in_at >= start_at,
            Attendance.check_in_at < end_at,
        )
    ).all()
    by_day: dict[date, tuple[int, set[UUID]]] = {}
    for member_id, checked_in_at in rows:
        local_day = _as_utc(checked_in_at).astimezone(ZoneInfo(gym.timezone)).date()
        count, members = by_day.get(local_day, (0, set()))
        members.add(member_id)
        by_day[local_day] = (count + 1, members)
    days = (end - start).days + 1
    trend = [
        AttendanceTrendPoint(
            date=start + timedelta(days=offset),
            check_ins=by_day.get(start + timedelta(days=offset), (0, set()))[0],
            unique_members=len(by_day.get(start + timedelta(days=offset), (0, set()))[1]),
        )
        for offset in range(days)
    ]
    return trend, len(rows), len({member_id for member_id, _ in rows})


def _attendance_period_summary(
    db: Session,
    gym: Gym,
    start: date,
    end: date,
) -> AttendancePeriodSummaryResponse:
    trend, total_check_ins, unique_members = _period_trend(db, gym, start, end)
    return AttendancePeriodSummaryResponse(
        gym_timezone=gym.timezone,
        period_start=start,
        period_end=end,
        total_check_ins=total_check_ins,
        unique_members=unique_members,
        daily_trend=trend,
    )


def weekly_attendance(db: Session, gym: Gym, today: date | None = None) -> AttendancePeriodSummaryResponse:
    end = today or gym_today(gym)
    return _attendance_period_summary(db, gym, end - timedelta(days=6), end)


def monthly_attendance(
    db: Session,
    gym: Gym,
    year: int,
    month: int,
) -> AttendancePeriodSummaryResponse:
    first = date(year, month, 1)
    next_month = date(year + (month // 12), (month % 12) + 1, 1)
    return _attendance_period_summary(db, gym, first, next_month - timedelta(days=1))


def _membership_eligible_intervals(
    db: Session,
    gym: Gym,
    member_id: UUID,
    today: date,
) -> tuple[int, list[tuple[date, date]]]:
    memberships = db.scalars(
        select(Membership).where(
            Membership.gym_id == gym.id,
            Membership.member_id == member_id,
            Membership.status.in_(("active", "expired", "paused")),
        )
    ).all()
    intervals: list[tuple[date, date]] = []
    for membership in memberships:
        first = membership.start_date
        last = min(membership.end_date, today)
        if membership.status == "paused" and membership.paused_at is not None:
            paused_at = membership.paused_at
            if paused_at.tzinfo is None:
                paused_at = paused_at.replace(tzinfo=UTC)
            pause_start = paused_at.astimezone(ZoneInfo(gym.timezone)).date()
            last = min(last, pause_start - timedelta(days=1))
        if first <= last:
            intervals.append((first, last))
    intervals.sort()
    merged: list[list[date]] = []
    for first, last in intervals:
        if merged and first <= merged[-1][1] + timedelta(days=1):
            merged[-1][1] = max(merged[-1][1], last)
        else:
            merged.append([first, last])
    eligible_count = 0
    for first, last in merged:
        eligible_count += (last - first).days + 1
    return eligible_count, [(first, last) for first, last in merged]


def _member_attendance_percentage(db: Session, gym: Gym, member_id: UUID) -> tuple[Decimal, int]:
    today = gym_today(gym)
    eligible_count, eligible_intervals = _membership_eligible_intervals(db, gym, member_id, today)
    if not eligible_intervals:
        return Decimal("0.00"), 0
    earliest = min(first for first, _ in eligible_intervals)
    rows = db.scalars(
        select(Attendance.check_in_at).where(
            Attendance.gym_id == gym.id,
            Attendance.member_id == member_id,
            Attendance.check_in_at >= _day_bounds(gym, earliest)[0],
            Attendance.check_in_at < _day_bounds(gym, today)[1],
        )
    ).all()
    present_days: set[date] = set()
    for checked_in_at in rows:
        local_day = _as_utc(checked_in_at).astimezone(ZoneInfo(gym.timezone)).date()
        if any(first <= local_day <= last for first, last in eligible_intervals):
            present_days.add(local_day)
    percentage = (Decimal(len(present_days)) * Decimal("100") / Decimal(eligible_count)).quantize(Decimal("0.01"))
    return percentage, eligible_count


def member_attendance_history(
    db: Session,
    gym: Gym,
    member_id: UUID,
    *,
    page: int,
    page_size: int,
) -> AttendanceMemberHistoryResponse:
    member = _member(db, gym.id, member_id)
    percentage, eligible_days = _member_attendance_percentage(db, gym, member_id)
    records = list_attendance(
        db,
        gym,
        date_from=None,
        date_to=None,
        member_id=member_id,
        membership_id=None,
        attendance_status=None,
        check_in_method=None,
        search=None,
        page=page,
        page_size=page_size,
        sort_by="check_in_at",
        sort_order="desc",
    )
    return AttendanceMemberHistoryResponse(
        member_id=member.id,
        member_full_name=member.full_name,
        member_phone=member.phone,
        member_code=member.member_code,
        attendance_percentage=percentage,
        eligible_membership_days=eligible_days,
        records=records.records,
        total=records.total,
        page=page,
        page_size=page_size,
        total_pages=records.total_pages,
        gym_timezone=gym.timezone,
    )


def attendance_stats(
    db: Session,
    gym: Gym,
    *,
    no_attendance_days: int,
) -> AttendanceStatsResponse:
    today = gym_today(gym)
    day_start, day_end = _day_bounds(gym, today)
    today_total = db.scalar(
        select(func.count(Attendance.id)).where(
            Attendance.gym_id == gym.id,
            Attendance.check_in_at >= day_start,
            Attendance.check_in_at < day_end,
        )
    ) or 0
    current_count = db.scalar(
        select(func.count(Attendance.id)).where(
            Attendance.gym_id == gym.id,
            Attendance.status == "checked_in",
        )
    ) or 0
    unique_today = db.scalar(
        select(func.count(distinct(Attendance.member_id))).where(
            Attendance.gym_id == gym.id,
            Attendance.check_in_at >= day_start,
            Attendance.check_in_at < day_end,
        )
    ) or 0

    weekly_start = today - timedelta(days=6)
    weekly_trend, weekly_total, _ = _period_trend(db, gym, weekly_start, today)
    monthly_start = today - timedelta(days=29)
    monthly_trend, _, _ = _period_trend(db, gym, monthly_start, today)
    average = (Decimal(weekly_total) / Decimal(7)).quantize(Decimal("0.01"))

    peak_start = _day_bounds(gym, monthly_start)[0]
    peak_rows = db.scalars(
        select(Attendance.check_in_at).where(
            Attendance.gym_id == gym.id,
            Attendance.check_in_at >= peak_start,
            Attendance.check_in_at < day_end,
        )
    ).all()
    hourly_counts: dict[int, int] = {}
    zone = ZoneInfo(gym.timezone)
    for checked_in_at in peak_rows:
        hour = _as_utc(checked_in_at).astimezone(zone).hour
        hourly_counts[hour] = hourly_counts.get(hour, 0) + 1
    peak_hours = [
        AttendancePeakHour(hour=hour, check_ins=count)
        for hour, count in sorted(hourly_counts.items(), key=lambda item: (-item[1], item[0]))[:5]
    ]

    period_start = today - timedelta(days=no_attendance_days - 1)
    cutoff = _day_bounds(gym, period_start)[0]
    valid_memberships = select(Membership.member_id).where(
        Membership.gym_id == gym.id,
        Membership.status == "active",
        Membership.start_date <= today,
        Membership.end_date >= today,
    )
    recent_visit = exists(
        select(Attendance.id).where(
            Attendance.gym_id == gym.id,
            Attendance.member_id == GymMember.id,
            Attendance.check_in_at >= cutoff,
        )
    )
    last_check_in = (
        select(func.max(Attendance.check_in_at))
        .where(Attendance.gym_id == gym.id, Attendance.member_id == GymMember.id)
        .correlate(GymMember)
        .scalar_subquery()
    )
    no_attendance_query = (
        select(GymMember.id, GymMember.full_name, GymMember.phone, GymMember.member_code, last_check_in)
        .where(
            GymMember.gym_id == gym.id,
            GymMember.status == "active",
            GymMember.id.in_(valid_memberships),
            ~recent_visit,
        )
        .order_by(GymMember.full_name, GymMember.id)
    )
    no_attendance_total = db.scalar(
        select(func.count()).select_from(no_attendance_query.subquery())
    ) or 0
    inactive_rows = db.execute(no_attendance_query.limit(100)).all()

    return AttendanceStatsResponse(
        gym_timezone=gym.timezone,
        no_attendance_days=no_attendance_days,
        today_total_check_ins=today_total,
        currently_checked_in=current_count,
        unique_members_present_today=unique_today,
        average_daily_attendance=average,
        weekly_attendance_trend=weekly_trend,
        monthly_attendance_trend=monthly_trend,
        peak_attendance_hours=peak_hours,
        members_with_no_attendance=[
            NoAttendanceMember(
                member_id=member_id,
                member_full_name=name,
                member_phone=phone,
                member_code=code,
                last_check_in_at=_as_utc(last_check_in_at) if last_check_in_at else None,
            )
            for member_id, name, phone, code, last_check_in_at in inactive_rows
        ],
        members_with_no_attendance_total=no_attendance_total,
    )


def export_attendance(
    db: Session,
    gym: Gym,
    *,
    date_from: date | None,
    date_to: date | None,
    member_id: UUID | None,
    membership_id: UUID | None,
    attendance_status: str | None,
    check_in_method: str | None,
    search: str | None,
) -> list[AttendanceResponse]:
    result = list_attendance(
        db,
        gym,
        date_from=date_from,
        date_to=date_to,
        member_id=member_id,
        membership_id=membership_id,
        attendance_status=attendance_status,
        check_in_method=check_in_method,
        search=search,
        page=1,
        page_size=2_147_483_647,
        sort_by="check_in_at",
        sort_order="desc",
    )
    return result.records

