from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from uuid import UUID, uuid4

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    JSON,
    Numeric,
    String,
    Text,
    Uuid,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.gym import utc_now


class MembershipPlan(Base):
    __tablename__ = "membership_plans"
    __table_args__ = (
        CheckConstraint("duration_value > 0", name="ck_membership_plans_duration_value_positive"),
        CheckConstraint("duration_days > 0", name="ck_membership_plans_duration_days_positive"),
        CheckConstraint(
            "duration_unit IN ('days', 'weeks', 'months', 'years')",
            name="ck_membership_plans_duration_unit",
        ),
        CheckConstraint("price >= 0", name="ck_membership_plans_price_nonnegative"),
        CheckConstraint(
            "registration_fee >= 0",
            name="ck_membership_plans_registration_fee_nonnegative",
        ),
        CheckConstraint("status IN ('active', 'inactive')", name="ck_membership_plans_status"),
        Index("ix_membership_plans_gym_status", "gym_id", "status"),
        Index("ix_membership_plans_gym_name", "gym_id", "name"),
        Index("ix_membership_plans_gym_created_at", "gym_id", "created_at"),
        Index("uq_membership_plans_gym_id_id", "gym_id", "id", unique=True),
    )

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    gym_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("gyms.id", ondelete="CASCADE"),
        nullable=False,
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    duration_value: Mapped[int] = mapped_column(nullable=False)
    duration_unit: Mapped[str] = mapped_column(String(8), nullable=False)
    duration_days: Mapped[int] = mapped_column(BigInteger, nullable=False)
    price: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    registration_fee: Mapped[Decimal] = mapped_column(
        Numeric(12, 2),
        nullable=False,
        default=0,
        server_default="0.00",
    )
    currency: Mapped[str] = mapped_column(String(3), nullable=False)
    included_features: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    access_restrictions: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(8), nullable=False, default="active", server_default="active")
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
        onupdate=utc_now,
        server_default=func.now(),
    )
    archived_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
