from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

Name = AnnotatedStr = str
Notes = Annotated[str, StringConstraints(strip_whitespace=True, max_length=2000)]
Money = Decimal


class StaffCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    first_name: str = Field(min_length=1, max_length=80)
    last_name: str = Field(min_length=1, max_length=80)
    email: str | None = Field(default=None, max_length=320)
    phone: str = Field(min_length=1, max_length=20)
    gender: Literal["female", "male", "other", "prefer_not_to_say"] | None = None
    date_of_birth: date | None = None
    address: str | None = Field(default=None, max_length=500)
    profile_image_url: str | None = Field(default=None, max_length=2048)
    designation: str = Field(min_length=1, max_length=120)
    department: str = "General"
    employment_type: Literal["full_time", "part_time", "contract", "intern"] = "full_time"
    hire_date: date
    employment_status: Literal["active", "on_leave", "inactive"] = "active"
    compensation_type: Literal["monthly", "hourly", "fixed"] = "monthly"
    compensation_amount: Decimal = Field(default=Decimal("0"), ge=Decimal("0"), max_digits=12, decimal_places=2)
    notes: Notes | None = None
    specializations: list[str] = Field(default_factory=list)
    availability: dict = Field(default_factory=dict)


class StaffUpdate(BaseModel):
    first_name: str | None = Field(default=None, min_length=1, max_length=80)
    last_name: str | None = Field(default=None, min_length=1, max_length=80)
    email: str | None = Field(default=None, max_length=320)
    phone: str | None = Field(default=None, min_length=1, max_length=20)
    gender: Literal["female", "male", "other", "prefer_not_to_say"] | None = None
    date_of_birth: date | None = None
    address: str | None = Field(default=None, max_length=500)
    profile_image_url: str | None = Field(default=None, max_length=2048)
    designation: str | None = Field(default=None, min_length=1, max_length=120)
    department: str | None = None
    employment_type: Literal["full_time", "part_time", "contract", "intern"] | None = None
    hire_date: date | None = None
    employment_status: Literal["active", "on_leave", "inactive"] | None = None
    compensation_type: Literal["monthly", "hourly", "fixed"] | None = None
    compensation_amount: Decimal | None = Field(default=None, ge=Decimal("0"), max_digits=12, decimal_places=2)
    notes: Notes | None = None
    specializations: list[str] | None = None
    availability: dict | None = None

    model_config = ConfigDict(extra="forbid")


class StaffResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    gym_id: UUID
    linked_user_id: UUID | None
    staff_code: str
    first_name: str
    last_name: str
    email: str | None
    phone: str
    gender: str | None
    date_of_birth: date | None
    address: str | None
    profile_image_url: str | None
    designation: str
    department: str
    employment_type: str
    hire_date: date
    employment_status: str
    compensation_type: str
    compensation_amount: Decimal
    notes: str | None
    specializations: list[str]
    availability: dict
    archived_at: datetime | None
    created_at: datetime
    updated_at: datetime


class StaffListResponse(BaseModel):
    staff: list[StaffResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class AssignmentCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    trainer_id: UUID
    member_id: UUID
    start_date: date
    end_date: date | None = None
    notes: Notes | None = None


class AssignmentEnd(BaseModel):
    model_config = ConfigDict(extra="forbid")
    end_date: date
    notes: Notes | None = None


class AssignmentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    gym_id: UUID
    trainer_id: UUID
    member_id: UUID
    start_date: date
    end_date: date | None
    status: str
    notes: str | None
    created_at: datetime
    trainer_name: str
    member_name: str
    member_code: str


class AssignmentListResponse(BaseModel):
    assignments: list[AssignmentResponse]
    total: int


class ExpenseCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    category: str = Field(min_length=1, max_length=32)
    title: str = Field(min_length=1, max_length=160)
    description: Notes | None = None
    amount: Decimal = Field(gt=Decimal("0"), max_digits=12, decimal_places=2)
    expense_date: date
    payment_method: Literal["cash", "bank_transfer", "card", "online", "cheque", "other"]
    vendor_payee: str | None = Field(default=None, max_length=160)
    reference_number: str | None = Field(default=None, max_length=64)
    receipt_metadata: dict | None = None
    recurring: bool = False
    recurrence_frequency: Literal["daily", "weekly", "monthly", "yearly"] | None = None
    notes: Notes | None = None


class ExpenseUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    category: str | None = Field(default=None, max_length=32)
    title: str | None = Field(default=None, max_length=160)
    description: Notes | None = None
    amount: Decimal | None = Field(default=None, gt=Decimal("0"), max_digits=12, decimal_places=2)
    expense_date: date | None = None
    payment_method: Literal["cash", "bank_transfer", "card", "online", "cheque", "other"] | None = None
    vendor_payee: str | None = Field(default=None, max_length=160)
    reference_number: str | None = Field(default=None, max_length=64)
    receipt_metadata: dict | None = None
    recurring: bool | None = None
    recurrence_frequency: Literal["daily", "weekly", "monthly", "yearly"] | None = None
    notes: Notes | None = None
    status: Literal["pending", "approved", "paid"] | None = None


class ExpenseResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    gym_id: UUID
    category: str
    title: str
    description: str | None
    amount: Decimal
    currency: str
    expense_date: date
    payment_method: str
    vendor_payee: str | None
    reference_number: str | None
    receipt_metadata: dict | None
    recurring: bool
    recurrence_frequency: str | None
    notes: str | None
    status: str
    created_by: UUID
    created_at: datetime
    updated_at: datetime
    archived_at: datetime | None


class ExpenseListResponse(BaseModel):
    expenses: list[ExpenseResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class ExpenseSummaryResponse(BaseModel):
    currency: str
    total_expenses: Decimal
    category_breakdown: list[dict]


class PayrollPeriodCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    start_date: date
    end_date: date
    payment_date: date | None = None


class PayrollEntryUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    allowances: Decimal = Field(default=Decimal("0"), ge=Decimal("0"), max_digits=12, decimal_places=2)
    bonuses: Decimal = Field(default=Decimal("0"), ge=Decimal("0"), max_digits=12, decimal_places=2)
    overtime: Decimal = Field(default=Decimal("0"), ge=Decimal("0"), max_digits=12, decimal_places=2)
    deductions: Decimal = Field(default=Decimal("0"), ge=Decimal("0"), max_digits=12, decimal_places=2)
    deduction_descriptions: Notes | None = None


class PayrollEntryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    period_id: UUID
    staff_id: UUID
    employee_name: str
    employee_code: str
    designation: str
    compensation_type: str
    base_salary: Decimal
    allowances: Decimal
    bonuses: Decimal
    overtime: Decimal
    deductions: Decimal
    deduction_descriptions: str | None
    gross_salary: Decimal
    net_salary: Decimal
    currency: str
    payment_status: str
    payment_reference: str | None
    payment_date: date | None
    created_at: datetime
    updated_at: datetime


class PayrollPeriodResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    start_date: date
    end_date: date
    payment_date: date | None
    status: str
    created_by: UUID
    created_at: datetime
    updated_at: datetime
    entries: list[PayrollEntryResponse]
    gross_salary: Decimal
    net_salary: Decimal


class PayrollPeriodListResponse(BaseModel):
    periods: list[PayrollPeriodResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class PayrollPaymentCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    payment_date: date
    payment_reference: str | None = Field(default=None, max_length=64)


class NotificationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    recipient_user_id: UUID | None
    notification_type: str
    title: str
    message: str | None
    related_entity_type: str | None
    related_entity_id: UUID | None
    idempotency_key: str
    read_at: datetime | None
    created_at: datetime


class NotificationListResponse(BaseModel):
    notifications: list[NotificationResponse]
    unread_count: int
    total: int
    page: int
    page_size: int
    total_pages: int
