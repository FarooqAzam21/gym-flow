from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

PaymentMethod = Literal["cash", "bank_transfer", "card", "online", "cheque", "other"]
PaymentType = Literal["membership_fee", "registration_fee", "renewal", "other"]
PaymentStatus = Literal["completed", "pending", "failed", "refunded", "partially_refunded"]
PaymentProgressStatus = Literal["unpaid", "partially_paid", "paid"]
Money = Annotated[Decimal, Field(gt=Decimal("0"), max_digits=12, decimal_places=2)]
OptionalMoney = Annotated[Decimal, Field(ge=Decimal("0"), max_digits=12, decimal_places=2)]
Reference = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=32)]
ExternalReference = Annotated[str, StringConstraints(strip_whitespace=True, max_length=120)]
Notes = Annotated[str, StringConstraints(strip_whitespace=True, max_length=2000)]


class PaymentCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    membership_id: UUID
    amount: Money
    payment_method: PaymentMethod
    payment_type: PaymentType = "membership_fee"
    status: Literal["completed", "pending", "failed"] = "completed"
    transaction_date: datetime | None = None
    payment_reference: Reference | None = None
    external_reference: ExternalReference | None = None
    notes: Notes | None = None


class PaymentRefundCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    amount: Money
    reason: Notes | None = None


class PaymentRefundResponse(BaseModel):
    id: UUID
    refund_reference: str
    payment_id: UUID
    amount: Decimal
    transaction_date: datetime
    refunded_by: UUID
    reason: str | None
    created_at: datetime


class PaymentResponse(BaseModel):
    id: UUID
    membership_id: UUID
    member_id: UUID
    payment_reference: str
    amount: Decimal
    currency: str
    payment_method: PaymentMethod
    payment_type: PaymentType
    status: PaymentStatus
    transaction_date: datetime
    received_by: UUID
    external_reference: str | None
    notes: str | None
    created_at: datetime
    updated_at: datetime
    member_full_name: str
    member_phone: str
    plan_name: str
    refunded_amount: Decimal
    net_amount: Decimal


class PaymentListResponse(BaseModel):
    payments: list[PaymentResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class PaymentDetailResponse(PaymentResponse):
    refunds: list[PaymentRefundResponse]


class PaymentBalanceResponse(BaseModel):
    membership_id: UUID
    member_id: UUID
    member_full_name: str
    member_phone: str
    plan_name: str
    currency: str
    membership_status: str
    start_date: date
    end_date: date
    total_charge: Decimal
    completed_payments: Decimal
    refunds: Decimal
    outstanding_balance: Decimal
    payment_progress_percent: Decimal
    payment_status: PaymentProgressStatus


class PaymentBalanceListResponse(BaseModel):
    memberships: list[PaymentBalanceResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class PaymentHistoryResponse(BaseModel):
    payments: list[PaymentResponse]
    memberships: list[PaymentBalanceResponse]


class PaymentMethodSummary(BaseModel):
    payment_method: PaymentMethod
    gross_collected: Decimal
    refunded: Decimal
    net_collected: Decimal


class PaymentSummaryResponse(BaseModel):
    currency: str
    total_collected: Decimal
    today_collected: Decimal
    month_collected: Decimal
    total_outstanding: Decimal
    unpaid_memberships: int
    partially_paid_memberships: int
    overdue_memberships: int
    daily_method_breakdown: list[PaymentMethodSummary]


class DailyPaymentSummaryResponse(BaseModel):
    transaction_date: date
    currency: str
    gross_collected: Decimal
    refunds: Decimal
    net_collected: Decimal
    methods: list[PaymentMethodSummary]


class MonthlyPaymentSummaryResponse(BaseModel):
    year: int
    month: int
    currency: str
    gross_collected: Decimal
    refunds: Decimal
    net_collected: Decimal
    methods: list[PaymentMethodSummary]
