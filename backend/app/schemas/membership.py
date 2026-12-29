from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

MembershipStatus = Literal["active", "expired", "paused", "cancelled"]
DurationUnit = Literal["days", "weeks", "months", "years"]
Money = Annotated[Decimal, Field(ge=Decimal("0"), max_digits=12, decimal_places=2)]
OptionalText = Annotated[str, StringConstraints(strip_whitespace=True, max_length=2000)]


class MembershipCreate(BaseModel):
    member_id: UUID
    plan_id: UUID
    start_date: date | None = None
    agreed_price: Money | None = None
    registration_fee: Money | None = None
    discount_amount: Money = Decimal("0.00")
    notes: OptionalText | None = None


class MembershipRenew(BaseModel):
    plan_id: UUID
    start_date: date | None = None
    agreed_price: Money | None = None
    registration_fee: Money | None = None
    discount_amount: Money = Decimal("0.00")
    notes: OptionalText | None = None


class MembershipPause(BaseModel):
    reason: OptionalText | None = None


class MembershipCancel(BaseModel):
    reason: OptionalText | None = None


class MembershipResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    gym_id: UUID
    member_id: UUID
    plan_id: UUID | None
    plan_name_snapshot: str
    duration_value_snapshot: int
    duration_unit_snapshot: DurationUnit
    features_snapshot: list[str]
    start_date: date
    end_date: date
    agreed_price: Decimal
    registration_fee: Decimal
    discount_amount: Decimal
    total_amount: Decimal
    currency_snapshot: str
    status: MembershipStatus
    paused_at: datetime | None
    pause_reason: str | None
    notes: str | None
    created_at: datetime
    updated_at: datetime
    member_full_name: str
    member_phone: str
    member_code: str


class MembershipListResponse(BaseModel):
    memberships: list[MembershipResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class MembershipStatsResponse(BaseModel):
    total_memberships: int
    active_memberships: int
    expiring_memberships: int
    expired_memberships: int
    paused_memberships: int
    cancelled_memberships: int


class MembershipListFilters(BaseModel):
    member_id: UUID | None = None
    plan_id: UUID | None = None
    status: MembershipStatus | None = None
    start_date_from: date | None = None
    start_date_to: date | None = None
    end_date_from: date | None = None
    end_date_to: date | None = None

    @model_validator(mode="after")
    def validate_date_ranges(self) -> "MembershipListFilters":
        if self.start_date_from and self.start_date_to and self.start_date_from > self.start_date_to:
            raise ValueError("Start date range is invalid.")
        if self.end_date_from and self.end_date_to and self.end_date_from > self.end_date_to:
            raise ValueError("End date range is invalid.")
        return self
