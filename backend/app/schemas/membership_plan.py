from datetime import datetime
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator, model_validator

PlanName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
PlanText = Annotated[str, StringConstraints(strip_whitespace=True)]
CurrencyCode = Annotated[str, StringConstraints(pattern=r"^[A-Z]{3}$")]
DurationUnit = Literal["days", "weeks", "months", "years"]
PlanStatus = Literal["active", "inactive"]
Money = Annotated[Decimal, Field(ge=Decimal("0"), max_digits=12, decimal_places=2)]


class MembershipPlanFields(BaseModel):
    name: PlanName
    description: PlanText | None = None
    duration_value: int = Field(gt=0, le=2_147_483_647)
    duration_unit: DurationUnit
    price: Money
    registration_fee: Money = Decimal("0.00")
    included_features: list[str] = Field(default_factory=list)
    access_restrictions: PlanText | None = None

    @field_validator("included_features", mode="before")
    @classmethod
    def validate_features(cls, value: object) -> object:
        if not isinstance(value, list) or any(not isinstance(item, str) for item in value):
            raise ValueError("Included features must be a list of strings.")
        return [item.strip() for item in value]

    @field_validator("description", "access_restrictions", mode="before")
    @classmethod
    def normalize_optional_text(cls, value: object) -> object:
        if isinstance(value, str):
            return value.strip() or None
        return value


class MembershipPlanCreate(MembershipPlanFields):
    pass


class MembershipPlanUpdate(BaseModel):
    name: PlanName | None = None
    description: PlanText | None = None
    duration_value: int | None = Field(default=None, gt=0, le=2_147_483_647)
    duration_unit: DurationUnit | None = None
    price: Money | None = None
    registration_fee: Money | None = None
    included_features: list[str] | None = None
    access_restrictions: PlanText | None = None
    status: PlanStatus | None = None

    @field_validator("included_features", mode="before")
    @classmethod
    def validate_features(cls, value: object) -> object:
        if value is None:
            return value
        if not isinstance(value, list) or any(not isinstance(item, str) for item in value):
            raise ValueError("Included features must be a list of strings.")
        return [item.strip() for item in value]

    @field_validator("description", "access_restrictions", mode="before")
    @classmethod
    def normalize_optional_text(cls, value: object) -> object:
        if isinstance(value, str):
            return value.strip() or None
        return value

    @model_validator(mode="after")
    def validate_supplied_fields(self) -> "MembershipPlanUpdate":
        for field in (
            "name",
            "duration_value",
            "duration_unit",
            "price",
            "registration_fee",
            "included_features",
            "status",
        ):
            if field in self.model_fields_set and getattr(self, field) is None:
                raise ValueError(f"{field.replace('_', ' ').capitalize()} cannot be null.")
        return self


class MembershipPlanResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    description: str | None
    duration_value: int
    duration_unit: DurationUnit
    duration_days: int
    price: Decimal
    registration_fee: Decimal
    currency: CurrencyCode
    included_features: list[str]
    access_restrictions: str | None
    status: PlanStatus
    created_at: datetime
    updated_at: datetime
    archived_at: datetime | None


class MembershipPlanListResponse(BaseModel):
    plans: list[MembershipPlanResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class MembershipPlanStatsResponse(BaseModel):
    total_plans: int
    active_plans: int
    inactive_plans: int
    archived_plans: int
    most_recently_created_plan: MembershipPlanResponse | None
