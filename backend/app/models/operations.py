from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from uuid import UUID, uuid4

from sqlalchemy import (
    JSON,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    Uuid,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.gym import utc_now


class StaffMember(Base):
    __tablename__ = "staff_members"
    __table_args__ = (
        UniqueConstraint("gym_id", "staff_code", name="uq_staff_gym_code"),
        UniqueConstraint("gym_id", "email", name="uq_staff_gym_email"),
        CheckConstraint(
            "employment_status IN ('active', 'on_leave', 'inactive', 'archived')",
            name="ck_staff_employment_status",
        ),
        CheckConstraint(
            "employment_type IN ('full_time', 'part_time', 'contract', 'intern')",
            name="ck_staff_employment_type",
        ),
        CheckConstraint("compensation_amount >= 0", name="ck_staff_compensation_amount"),
        Index("ix_staff_gym_status", "gym_id", "employment_status"),
        Index("ix_staff_gym_name", "gym_id", "first_name", "last_name"),
        Index("uq_staff_gym_id_id", "gym_id", "id", unique=True),
    )
    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    gym_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), ForeignKey("gyms.id", ondelete="CASCADE"), nullable=False)
    linked_user_id: Mapped[UUID | None] = mapped_column(Uuid(as_uuid=True))
    staff_code: Mapped[str] = mapped_column(String(24), nullable=False)
    first_name: Mapped[str] = mapped_column(String(80), nullable=False)
    last_name: Mapped[str] = mapped_column(String(80), nullable=False)
    email: Mapped[str | None] = mapped_column(String(320))
    phone: Mapped[str] = mapped_column(String(20), nullable=False)
    gender: Mapped[str | None] = mapped_column(String(32))
    date_of_birth: Mapped[date | None] = mapped_column(Date)
    address: Mapped[str | None] = mapped_column(String(500))
    profile_image_url: Mapped[str | None] = mapped_column(String(2048))
    designation: Mapped[str] = mapped_column(String(120), nullable=False)
    department: Mapped[str] = mapped_column(String(80), nullable=False, default="General")
    employment_type: Mapped[str] = mapped_column(String(16), nullable=False, default="full_time")
    hire_date: Mapped[date] = mapped_column(Date, nullable=False)
    employment_status: Mapped[str] = mapped_column(String(16), nullable=False, default="active")
    compensation_type: Mapped[str] = mapped_column(String(16), nullable=False, default="monthly")
    compensation_amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=Decimal("0"))
    notes: Mapped[str | None] = mapped_column(Text)
    specializations: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    availability: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    archived_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now, server_default=func.now())


class TrainerMemberAssignment(Base):
    __tablename__ = "trainer_member_assignments"
    __table_args__ = (
        CheckConstraint("status IN ('active', 'ended')", name="ck_trainer_assignment_status"),
        CheckConstraint("end_date IS NULL OR end_date >= start_date", name="ck_trainer_assignment_dates"),
        ForeignKeyConstraint(["gym_id", "trainer_id"], ["staff_members.gym_id", "staff_members.id"], ondelete="CASCADE", name="fk_assignment_gym_trainer"),
        ForeignKeyConstraint(["gym_id", "member_id"], ["gym_members.gym_id", "gym_members.id"], ondelete="CASCADE", name="fk_assignment_gym_member"),
        UniqueConstraint("gym_id", "trainer_id", "member_id", "start_date", name="uq_assignment_period"),
        Index("ix_assignment_gym_trainer_status", "gym_id", "trainer_id", "status"),
        Index("ix_assignment_gym_member_status", "gym_id", "member_id", "status"),
    )
    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    gym_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), ForeignKey("gyms.id", ondelete="CASCADE"), nullable=False)
    trainer_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    member_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date | None] = mapped_column(Date)
    status: Mapped[str] = mapped_column(String(8), nullable=False, default="active")
    notes: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now, server_default=func.now())


class GymExpense(Base):
    __tablename__ = "gym_expenses"
    __table_args__ = (
        CheckConstraint("amount > 0", name="ck_expense_amount_positive"),
        CheckConstraint(
            "status IN ('pending', 'approved', 'paid', 'archived')",
            name="ck_expense_status",
        ),
        CheckConstraint(
            "payment_method IN ('cash', 'bank_transfer', 'card', 'online', 'cheque', 'other')",
            name="ck_expense_payment_method",
        ),
        ForeignKeyConstraint(
            ["gym_id", "created_by"], ["users.gym_id", "users.id"],
            ondelete="RESTRICT", name="fk_expense_gym_creator",
        ),
        UniqueConstraint("gym_id", "reference_number", name="uq_expense_gym_reference"),
        Index("ix_expense_gym_date", "gym_id", "expense_date"),
        Index("ix_expense_gym_category", "gym_id", "category"),
    )
    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    gym_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), ForeignKey("gyms.id", ondelete="CASCADE"), nullable=False)
    category: Mapped[str] = mapped_column(String(32), nullable=False)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    currency: Mapped[str] = mapped_column(String(3), nullable=False)
    expense_date: Mapped[date] = mapped_column(Date, nullable=False)
    payment_method: Mapped[str] = mapped_column(String(16), nullable=False)
    vendor_payee: Mapped[str | None] = mapped_column(String(160))
    reference_number: Mapped[str | None] = mapped_column(String(64))
    receipt_metadata: Mapped[dict | None] = mapped_column(JSON)
    recurring: Mapped[bool] = mapped_column(nullable=False, default=False)
    recurrence_frequency: Mapped[str | None] = mapped_column(String(16))
    notes: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="paid")
    created_by: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now, server_default=func.now())
    archived_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class PayrollPeriod(Base):
    __tablename__ = "payroll_periods"
    __table_args__ = (
        CheckConstraint("status IN ('draft', 'approved', 'paid', 'cancelled')", name="ck_payroll_period_status"),
        CheckConstraint("end_date >= start_date", name="ck_payroll_period_dates"),
        ForeignKeyConstraint(
            ["gym_id", "created_by"], ["users.gym_id", "users.id"],
            ondelete="RESTRICT", name="fk_payroll_gym_creator",
        ),
        UniqueConstraint("gym_id", "start_date", "end_date", name="uq_payroll_gym_period"),
        Index("uq_payroll_gym_id_id", "gym_id", "id", unique=True),
        Index("ix_payroll_gym_status", "gym_id", "status"),
    )
    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    gym_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), ForeignKey("gyms.id", ondelete="CASCADE"), nullable=False)
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date] = mapped_column(Date, nullable=False)
    payment_date: Mapped[date | None] = mapped_column(Date)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="draft")
    created_by: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now, server_default=func.now())


class PayrollEntry(Base):
    __tablename__ = "payroll_entries"
    __table_args__ = (
        UniqueConstraint("gym_id", "period_id", "staff_id", name="uq_payroll_gym_period_staff"),
        CheckConstraint("payment_status IN ('pending', 'paid')", name="ck_payroll_entry_status"),
        CheckConstraint("gross_salary >= 0 AND net_salary >= 0", name="ck_payroll_entry_nonnegative"),
        ForeignKeyConstraint(["gym_id", "period_id"], ["payroll_periods.gym_id", "payroll_periods.id"], ondelete="CASCADE", name="fk_payroll_entry_gym_period"),
        ForeignKeyConstraint(["gym_id", "staff_id"], ["staff_members.gym_id", "staff_members.id"], ondelete="RESTRICT", name="fk_payroll_entry_gym_staff"),
        Index("ix_payroll_entry_gym_staff", "gym_id", "staff_id"),
    )
    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    gym_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), ForeignKey("gyms.id", ondelete="CASCADE"), nullable=False)
    period_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    staff_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    employee_name: Mapped[str] = mapped_column(String(160), nullable=False)
    employee_code: Mapped[str] = mapped_column(String(24), nullable=False)
    designation: Mapped[str] = mapped_column(String(120), nullable=False)
    compensation_type: Mapped[str] = mapped_column(String(16), nullable=False)
    base_salary: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    allowances: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=Decimal("0"))
    bonuses: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=Decimal("0"))
    overtime: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=Decimal("0"))
    deductions: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=Decimal("0"))
    deduction_descriptions: Mapped[str | None] = mapped_column(Text)
    gross_salary: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    net_salary: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    currency: Mapped[str] = mapped_column(String(3), nullable=False)
    payment_status: Mapped[str] = mapped_column(String(16), nullable=False, default="pending")
    payment_reference: Mapped[str | None] = mapped_column(String(64))
    payment_date: Mapped[date | None] = mapped_column(Date)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now, server_default=func.now())


class Notification(Base):
    __tablename__ = "notifications"
    __table_args__ = (
        UniqueConstraint("gym_id", "idempotency_key", name="uq_notifications_gym_idempotency"),
        ForeignKeyConstraint(
            ["gym_id", "recipient_user_id"], ["users.gym_id", "users.id"],
            ondelete="CASCADE", name="fk_notification_gym_recipient",
        ),
        Index("ix_notifications_gym_recipient_created", "gym_id", "recipient_user_id", "created_at"),
        Index("ix_notifications_gym_read", "gym_id", "read_at"),
    )
    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    gym_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), ForeignKey("gyms.id", ondelete="CASCADE"), nullable=False)
    recipient_user_id: Mapped[UUID | None] = mapped_column(Uuid(as_uuid=True))
    notification_type: Mapped[str] = mapped_column(String(32), nullable=False)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    message: Mapped[str | None] = mapped_column(Text)
    related_entity_type: Mapped[str | None] = mapped_column(String(32))
    related_entity_id: Mapped[UUID | None] = mapped_column(Uuid(as_uuid=True))
    idempotency_key: Mapped[str] = mapped_column(String(160), nullable=False)
    read_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now, server_default=func.now())
