from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

AttendanceMethod = Literal["manual", "qr_code", "barcode", "other"]
AttendanceStatus = Literal["checked_in", "checked_out"]
Notes = Annotated[str, StringConstraints(strip_whitespace=True, max_length=2000)]


class CheckInCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    member_id: UUID
    check_in_method: AttendanceMethod = "manual"
    notes: Notes | None = None


class CheckOutCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    member_id: UUID
    check_out_method: AttendanceMethod = "manual"
    notes: Notes | None = None


class AttendanceResponse(BaseModel):
    id: UUID
    gym_id: UUID
    member_id: UUID
    membership_id: UUID
    member_full_name: str
    member_phone: str
    member_code: str
    membership_name: str
    membership_status: str
    membership_start_date: date
    membership_end_date: date
    check_in_at: datetime
    check_out_at: datetime | None
    check_in_method: AttendanceMethod
    check_out_method: AttendanceMethod | None
    status: AttendanceStatus
    notes: str | None
    checked_in_by: UUID
    checked_out_by: UUID | None
    created_at: datetime
    updated_at: datetime
    gym_timezone: str


class AttendanceListResponse(BaseModel):
    records: list[AttendanceResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class AttendanceEligibilityResponse(BaseModel):
    member_id: UUID
    member_full_name: str
    member_phone: str
    member_code: str
    member_status: str
    eligible: bool
    reason: str | None
    membership_id: UUID | None
    membership_name: str | None
    membership_status: str | None
    membership_start_date: date | None
    membership_end_date: date | None
    already_checked_in: bool
    gym_timezone: str


class AttendanceTrendPoint(BaseModel):
    date: date
    check_ins: int
    unique_members: int


class AttendancePeakHour(BaseModel):
    hour: int = Field(ge=0, le=23)
    check_ins: int


class NoAttendanceMember(BaseModel):
    member_id: UUID
    member_full_name: str
    member_phone: str
    member_code: str
    last_check_in_at: datetime | None


class AttendanceStatsResponse(BaseModel):
    gym_timezone: str
    no_attendance_days: int
    today_total_check_ins: int
    currently_checked_in: int
    unique_members_present_today: int
    average_daily_attendance: Decimal
    weekly_attendance_trend: list[AttendanceTrendPoint]
    monthly_attendance_trend: list[AttendanceTrendPoint]
    peak_attendance_hours: list[AttendancePeakHour]
    members_with_no_attendance: list[NoAttendanceMember]
    members_with_no_attendance_total: int


class AttendancePeriodSummaryResponse(BaseModel):
    gym_timezone: str
    period_start: date
    period_end: date
    total_check_ins: int
    unique_members: int
    daily_trend: list[AttendanceTrendPoint]


class AttendanceMemberHistoryResponse(BaseModel):
    member_id: UUID
    member_full_name: str
    member_phone: str
    member_code: str
    attendance_percentage: Decimal
    eligible_membership_days: int
    records: list[AttendanceResponse]
    total: int
    page: int
    page_size: int
    total_pages: int
    gym_timezone: str
