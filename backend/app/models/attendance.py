from __future__ import annotations

from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    String,
    Text,
    Uuid,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.gym import utc_now
from app.models.membership import Membership


class Attendance(Base):
    __tablename__ = "attendance"
    __table_args__ = (
        CheckConstraint(
            "check_in_method IN ('manual', 'qr_code', 'barcode', 'other')",
            name="ck_attendance_check_in_method",
        ),
        CheckConstraint(
            "check_out_method IS NULL OR check_out_method IN ('manual', 'qr_code', 'barcode', 'other')",
            name="ck_attendance_check_out_method",
        ),
        CheckConstraint(
            "status IN ('checked_in', 'checked_out')",
            name="ck_attendance_status",
        ),
        CheckConstraint(
            "(status = 'checked_in' AND check_out_at IS NULL AND check_out_method IS NULL AND checked_out_by IS NULL) "
            "OR (status = 'checked_out' AND check_out_at IS NOT NULL AND check_out_method IS NOT NULL "
            "AND checked_out_by IS NOT NULL)",
            name="ck_attendance_checkout_consistency",
        ),
        ForeignKeyConstraint(
            ["gym_id", "member_id"],
            ["gym_members.gym_id", "gym_members.id"],
            ondelete="RESTRICT",
            name="fk_attendance_gym_member",
        ),
        ForeignKeyConstraint(
            ["gym_id", "membership_id", "member_id"],
            ["memberships.gym_id", "memberships.id", "memberships.member_id"],
            ondelete="RESTRICT",
            name="fk_attendance_gym_membership_member",
        ),
        ForeignKeyConstraint(
            ["gym_id", "checked_in_by"],
            ["users.gym_id", "users.id"],
            ondelete="RESTRICT",
            name="fk_attendance_gym_checked_in_by",
        ),
        ForeignKeyConstraint(
            ["gym_id", "checked_out_by"],
            ["users.gym_id", "users.id"],
            ondelete="RESTRICT",
            name="fk_attendance_gym_checked_out_by",
        ),
        Index("ix_attendance_gym_check_in_at", "gym_id", "check_in_at"),
        Index("ix_attendance_gym_member_check_in_at", "gym_id", "member_id", "check_in_at"),
        Index("ix_attendance_gym_membership", "gym_id", "membership_id"),
        Index("ix_attendance_gym_status_check_in_at", "gym_id", "status", "check_in_at"),
        Index(
            "uq_attendance_one_open_per_member",
            "gym_id",
            "member_id",
            unique=True,
            postgresql_where=text("status = 'checked_in'"),
            sqlite_where=text("status = 'checked_in'"),
        ),
    )

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    gym_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("gyms.id", ondelete="CASCADE"),
        nullable=False,
    )
    member_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    membership_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    check_in_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    check_out_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    check_in_method: Mapped[str] = mapped_column(String(12), nullable=False, default="manual")
    check_out_method: Mapped[str | None] = mapped_column(String(12))
    status: Mapped[str] = mapped_column(String(12), nullable=False, default="checked_in")
    notes: Mapped[str | None] = mapped_column(Text)
    checked_in_by: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    checked_out_by: Mapped[UUID | None] = mapped_column(Uuid(as_uuid=True))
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

    membership: Mapped[Membership] = relationship()
