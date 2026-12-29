from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from typing import TYPE_CHECKING
from uuid import UUID, uuid4

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    JSON,
    Numeric,
    String,
    Text,
    Uuid,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.gym import utc_now

if TYPE_CHECKING:
    from app.models.member import GymMember
    from app.models.membership_plan import MembershipPlan


class Membership(Base):
    __tablename__ = "memberships"
    __table_args__ = (
        CheckConstraint(
            "status IN ('active', 'expired', 'paused', 'cancelled')",
            name="ck_memberships_status",
        ),
        CheckConstraint(
            "duration_unit_snapshot IN ('days', 'weeks', 'months', 'years')",
            name="ck_memberships_duration_unit",
        ),
        CheckConstraint("duration_value_snapshot > 0", name="ck_memberships_duration_positive"),
        CheckConstraint("agreed_price >= 0", name="ck_memberships_agreed_price_nonnegative"),
        CheckConstraint("registration_fee >= 0", name="ck_memberships_registration_fee_nonnegative"),
        CheckConstraint("discount_amount >= 0", name="ck_memberships_discount_nonnegative"),
        CheckConstraint("total_amount >= 0", name="ck_memberships_total_nonnegative"),
        CheckConstraint(
            "total_amount = agreed_price + registration_fee - discount_amount",
            name="ck_memberships_total_matches_charges",
        ),
        Index("ix_memberships_gym_status_end_date", "gym_id", "status", "end_date"),
        Index("ix_memberships_gym_member_created", "gym_id", "member_id", "created_at"),
        Index("ix_memberships_gym_plan", "gym_id", "plan_id"),
        Index("ix_memberships_gym_start_date", "gym_id", "start_date"),
        Index("uq_memberships_gym_id_member_id", "gym_id", "id", "member_id", unique=True),
        CheckConstraint("end_date >= start_date", name="ck_memberships_end_after_start"),
        ForeignKeyConstraint(
            ["gym_id", "member_id"],
            ["gym_members.gym_id", "gym_members.id"],
            ondelete="RESTRICT",
            name="fk_memberships_gym_member",
        ),
        ForeignKeyConstraint(
            ["gym_id", "plan_id"],
            ["membership_plans.gym_id", "membership_plans.id"],
            name="fk_memberships_gym_plan",
        ),
    )

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    gym_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("gyms.id", ondelete="CASCADE"),
        nullable=False,
    )
    member_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        nullable=False,
    )
    plan_id: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True),
    )
    plan_name_snapshot: Mapped[str] = mapped_column(String(120), nullable=False)
    duration_value_snapshot: Mapped[int] = mapped_column(nullable=False)
    duration_unit_snapshot: Mapped[str] = mapped_column(String(8), nullable=False)
    features_snapshot: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date] = mapped_column(Date, nullable=False)
    agreed_price: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    registration_fee: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    discount_amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    total_amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    currency_snapshot: Mapped[str] = mapped_column(String(3), nullable=False)
    status: Mapped[str] = mapped_column(String(9), nullable=False, default="active", server_default="active")
    paused_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    pause_reason: Mapped[str | None] = mapped_column(Text)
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
        onupdate=utc_now,
        server_default=func.now(),
    )

    member: Mapped[GymMember] = relationship(overlaps="plan")
    plan: Mapped[MembershipPlan | None] = relationship(overlaps="member")
