from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from uuid import UUID, uuid4

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    Numeric,
    String,
    Text,
    Uuid,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.gym import utc_now
from app.models.membership import Membership


class Payment(Base):
    __tablename__ = "payments"
    __table_args__ = (
        UniqueConstraint("gym_id", "payment_reference", name="uq_payments_gym_reference"),
        CheckConstraint("amount > 0", name="ck_payments_amount_positive"),
        CheckConstraint(
            "payment_method IN ('cash', 'bank_transfer', 'card', 'online', 'cheque', 'other')",
            name="ck_payments_method",
        ),
        CheckConstraint(
            "payment_type IN ('membership_fee', 'registration_fee', 'renewal', 'other')",
            name="ck_payments_type",
        ),
        CheckConstraint(
            "status IN ('completed', 'pending', 'failed')",
            name="ck_payments_status",
        ),
        Index("uq_payments_gym_id_id", "gym_id", "id", unique=True),
        ForeignKeyConstraint(
            ["gym_id", "membership_id", "member_id"],
            ["memberships.gym_id", "memberships.id", "memberships.member_id"],
            ondelete="RESTRICT",
            name="fk_payments_gym_membership_member",
        ),
        ForeignKeyConstraint(
            ["gym_id", "received_by"],
            ["users.gym_id", "users.id"],
            ondelete="RESTRICT",
            name="fk_payments_gym_received_by",
        ),
        Index("ix_payments_gym_transaction_date", "gym_id", "transaction_date"),
        Index("ix_payments_gym_membership_date", "gym_id", "membership_id", "transaction_date"),
        Index("ix_payments_gym_member_date", "gym_id", "member_id", "transaction_date"),
        Index("ix_payments_gym_status_date", "gym_id", "status", "transaction_date"),
    )

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    gym_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("gyms.id", ondelete="CASCADE"),
        nullable=False,
    )
    membership_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    member_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    payment_reference: Mapped[str] = mapped_column(String(32), nullable=False)
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    currency: Mapped[str] = mapped_column(String(3), nullable=False)
    payment_method: Mapped[str] = mapped_column(String(16), nullable=False)
    payment_type: Mapped[str] = mapped_column(String(24), nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="completed")
    transaction_date: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    received_by: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    external_reference: Mapped[str | None] = mapped_column(String(120))
    notes: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
        server_default=func.now(),
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
        server_default=func.now(),
    )

    membership: Mapped[Membership] = relationship()
    refunds: Mapped[list[PaymentRefund]] = relationship(
        back_populates="payment",
        order_by="PaymentRefund.created_at",
    )


class PaymentRefund(Base):
    __tablename__ = "payment_refunds"
    __table_args__ = (
        UniqueConstraint("gym_id", "refund_reference", name="uq_payment_refunds_gym_reference"),
        CheckConstraint("amount > 0", name="ck_payment_refunds_amount_positive"),
        ForeignKeyConstraint(
            ["gym_id", "payment_id"],
            ["payments.gym_id", "payments.id"],
            ondelete="RESTRICT",
            name="fk_payment_refunds_gym_payment",
        ),
        ForeignKeyConstraint(
            ["gym_id", "refunded_by"],
            ["users.gym_id", "users.id"],
            ondelete="RESTRICT",
            name="fk_payment_refunds_gym_user",
        ),
        Index("ix_payment_refunds_gym_payment", "gym_id", "payment_id"),
        Index("ix_payment_refunds_gym_date", "gym_id", "transaction_date"),
    )

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    gym_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("gyms.id", ondelete="CASCADE"),
        nullable=False,
    )
    payment_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    refund_reference: Mapped[str] = mapped_column(String(32), nullable=False)
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    transaction_date: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    refunded_by: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    reason: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
        server_default=func.now(),
    )

    payment: Mapped[Payment] = relationship(back_populates="refunds")
