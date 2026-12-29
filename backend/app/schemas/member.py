from datetime import date, datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, StringConstraints, field_validator, model_validator

MemberName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
MemberPhone = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True,
        min_length=7,
        max_length=20,
        pattern=r"^\+?[0-9][0-9\s().-]*[0-9]$",
    ),
]
OptionalText = Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)]
MemberGender = Literal["female", "male", "other", "prefer_not_to_say"]
MemberStatus = Literal["active", "inactive", "archived"]


class MemberFields(BaseModel):
    email: EmailStr | None = None
    gender: MemberGender | None = None
    date_of_birth: date | None = None
    address: OptionalText | None = None
    emergency_contact_name: MemberName | None = None
    emergency_contact_phone: MemberPhone | None = None
    profile_image_url: Annotated[str, StringConstraints(max_length=2048)] | None = None
    notes: Annotated[str, StringConstraints(max_length=2000)] | None = None

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value: object) -> object:
        if isinstance(value, str):
            normalized = value.strip().lower()
            return normalized or None
        return value

    @field_validator("date_of_birth")
    @classmethod
    def validate_date_of_birth(cls, value: date | None) -> date | None:
        if value is not None and value > date.today():
            raise ValueError("Date of birth cannot be in the future.")
        return value


class MemberCreate(MemberFields):
    full_name: MemberName
    phone: MemberPhone

    @field_validator("phone", "emergency_contact_phone")
    @classmethod
    def require_reasonable_digit_count(cls, value: str | None) -> str | None:
        if value is not None and sum(character.isdigit() for character in value) < 7:
            raise ValueError("Phone number must contain at least seven digits.")
        return value


class MemberUpdate(MemberFields):
    full_name: MemberName | None = None
    phone: MemberPhone | None = None
    status: Literal["active", "inactive"] | None = None

    @field_validator("phone", "emergency_contact_phone")
    @classmethod
    def require_reasonable_digit_count(cls, value: str | None) -> str | None:
        if value is not None and sum(character.isdigit() for character in value) < 7:
            raise ValueError("Phone number must contain at least seven digits.")
        return value

    @model_validator(mode="after")
    def prevent_null_required_fields(self) -> "MemberUpdate":
        if "full_name" in self.model_fields_set and self.full_name is None:
            raise ValueError("Full name cannot be null.")
        if "phone" in self.model_fields_set and self.phone is None:
            raise ValueError("Phone number cannot be null.")
        return self


class MemberResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    member_code: str
    full_name: str
    email: EmailStr | None
    phone: str
    gender: MemberGender | None
    date_of_birth: date | None
    address: str | None
    emergency_contact_name: str | None
    emergency_contact_phone: str | None
    profile_image_url: str | None
    notes: str | None
    status: MemberStatus
    joined_at: datetime
    created_at: datetime
    updated_at: datetime


class MemberListResponse(BaseModel):
    members: list[MemberResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class MemberStatsResponse(BaseModel):
    total_members: int
    active_members: int
    inactive_members: int
    archived_members: int
    new_members_this_month: int
