import csv
from datetime import date
from io import StringIO
from typing import Annotated, Literal
from uuid import UUID
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import get_current_user, require_roles
from app.models.role import UserRole
from app.models.user import User
from app.schemas.attendance import (
    AttendanceEligibilityResponse,
    AttendanceListResponse,
    AttendanceMemberHistoryResponse,
    AttendancePeriodSummaryResponse,
    AttendanceResponse,
    AttendanceStatsResponse,
    AttendanceMethod,
    AttendanceStatus,
    CheckInCreate,
    CheckOutCreate,
)
from app.services.attendance_service import (
    attendance_stats,
    check_in,
    check_in_eligibility,
    check_out,
    current_attendance,
    daily_attendance,
    export_attendance,
    gym_today,
    list_attendance,
    member_attendance_history,
    monthly_attendance,
    weekly_attendance,
)

router = APIRouter(tags=["Attendance"])
_viewers = require_roles(UserRole.OWNER, UserRole.MANAGER, UserRole.RECEPTIONIST, UserRole.TRAINER)
_operators = require_roles(UserRole.OWNER, UserRole.MANAGER, UserRole.RECEPTIONIST)
def _validate_date_range(date_from: date | None, date_to: date | None) -> None:
    if date_from and date_to and date_from > date_to:
        raise HTTPException(status_code=422, detail="date_from must not be after date_to.")


@router.get(
    "/eligibility/{member_id}",
    response_model=AttendanceEligibilityResponse,
    summary="Check whether a member can check in",
)
def eligibility(
    member_id: UUID,
    current_user: User = Depends(_viewers),
    db: Session = Depends(get_db),
) -> AttendanceEligibilityResponse:
    return check_in_eligibility(db, current_user.gym, member_id)


@router.post(
    "/check-in",
    response_model=AttendanceResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Check an eligible member in",
)
def create_check_in(
    payload: CheckInCreate,
    current_user: User = Depends(_operators),
    db: Session = Depends(get_db),
) -> AttendanceResponse:
    return check_in(db, current_user.gym, current_user.id, payload)


@router.post(
    "/check-out",
    response_model=AttendanceResponse,
    summary="Check out a member with an open session",
)
def create_check_out(
    payload: CheckOutCreate,
    current_user: User = Depends(_operators),
    db: Session = Depends(get_db),
) -> AttendanceResponse:
    return check_out(db, current_user.gym, current_user.id, payload)


@router.get("/stats", response_model=AttendanceStatsResponse, summary="Get tenant attendance statistics")
def stats(
    no_attendance_days: Annotated[int, Query(ge=1, le=365)] = 30,
    current_user: User = Depends(_viewers),
    db: Session = Depends(get_db),
) -> AttendanceStatsResponse:
    return attendance_stats(db, current_user.gym, no_attendance_days=no_attendance_days)


@router.get("/current", response_model=AttendanceListResponse, summary="List currently checked-in members")
def current(
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 50,
    current_user: User = Depends(_viewers),
    db: Session = Depends(get_db),
) -> AttendanceListResponse:
    return current_attendance(db, current_user.gym, page=page, page_size=page_size)


@router.get("/daily", response_model=AttendanceListResponse, summary="List attendance for a gym-local date")
def daily(
    attendance_date: date | None = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 100,
    current_user: User = Depends(_viewers),
    db: Session = Depends(get_db),
) -> AttendanceListResponse:
    return daily_attendance(
        db,
        current_user.gym,
        attendance_date or gym_today(current_user.gym),
        page=page,
        page_size=page_size,
    )


@router.get("/weekly", response_model=AttendancePeriodSummaryResponse, summary="Get the last seven gym-local days")
def weekly(
    current_user: User = Depends(_viewers),
    db: Session = Depends(get_db),
) -> AttendancePeriodSummaryResponse:
    return weekly_attendance(db, current_user.gym)


@router.get("/monthly", response_model=AttendancePeriodSummaryResponse, summary="Get a calendar-month attendance summary")
def monthly(
    year: Annotated[int, Query(ge=2000, le=2200)] | None = None,
    month: Annotated[int, Query(ge=1, le=12)] | None = None,
    current_user: User = Depends(_viewers),
    db: Session = Depends(get_db),
) -> AttendancePeriodSummaryResponse:
    today = gym_today(current_user.gym)
    if (year is None) != (month is None):
        raise HTTPException(status_code=422, detail="year and month must be provided together.")
    return monthly_attendance(db, current_user.gym, year or today.year, month or today.month)


@router.get("/member/{member_id}", response_model=AttendanceMemberHistoryResponse, summary="Get member attendance history")
def member_history(
    member_id: UUID,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
    current_user: User = Depends(_viewers),
    db: Session = Depends(get_db),
) -> AttendanceMemberHistoryResponse:
    return member_attendance_history(
        db,
        current_user.gym,
        member_id,
        page=page,
        page_size=page_size,
    )


@router.get("", response_model=AttendanceListResponse, summary="Search and paginate attendance history")
def listing(
    date_from: date | None = None,
    date_to: date | None = None,
    member_id: UUID | None = None,
    membership_id: UUID | None = None,
    attendance_status: Annotated[AttendanceStatus | None, Query(alias="status")] = None,
    check_in_method: AttendanceMethod | None = None,
    search: Annotated[str | None, Query(max_length=120)] = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
    sort_by: Literal["check_in_at", "member_name"] = "check_in_at",
    sort_order: Literal["asc", "desc"] = "desc",
    current_user: User = Depends(_viewers),
    db: Session = Depends(get_db),
) -> AttendanceListResponse:
    _validate_date_range(date_from, date_to)
    return list_attendance(
        db,
        current_user.gym,
        date_from=date_from,
        date_to=date_to,
        member_id=member_id,
        membership_id=membership_id,
        attendance_status=attendance_status,
        check_in_method=check_in_method,
        search=search,
        page=page,
        page_size=page_size,
        sort_by=sort_by,
        sort_order=sort_order,
    )


@router.get("/export", summary="Export tenant attendance history as CSV")
def export_csv(
    date_from: date | None = None,
    date_to: date | None = None,
    member_id: UUID | None = None,
    membership_id: UUID | None = None,
    attendance_status: Annotated[AttendanceStatus | None, Query(alias="status")] = None,
    check_in_method: AttendanceMethod | None = None,
    search: Annotated[str | None, Query(max_length=120)] = None,
    current_user: User = Depends(_viewers),
    db: Session = Depends(get_db),
) -> Response:
    _validate_date_range(date_from, date_to)
    rows = export_attendance(
        db,
        current_user.gym,
        date_from=date_from,
        date_to=date_to,
        member_id=member_id,
        membership_id=membership_id,
        attendance_status=attendance_status,
        check_in_method=check_in_method,
        search=search,
    )
    output = StringIO()
    writer = csv.writer(output)
    writer.writerow(
        [
            "Member name",
            "Member code",
            "Phone",
            "Membership",
            "Check-in (gym local)",
            "Check-out (gym local)",
            "Check-in method",
            "Check-out method",
            "Status",
            "Notes",
        ]
    )
    for row in rows:
        zone = ZoneInfo(row.gym_timezone)
        values = [
            row.member_full_name,
            row.member_code,
            row.member_phone,
            row.membership_name,
            row.check_in_at.astimezone(zone).isoformat(),
            row.check_out_at.astimezone(zone).isoformat() if row.check_out_at else "",
            row.check_in_method,
            row.check_out_method or "",
            row.status,
            row.notes or "",
        ]
        writer.writerow(
            [
                f"'{value}"
                if isinstance(value, str) and value.lstrip().startswith(("=", "+", "-", "@"))
                else value
                for value in values
            ]
        )
    return Response(
        content=output.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="gymflow-attendance.csv"'},
    )
