"""Add gym attendance records and open-session constraints.

Revision ID: 0006_attendance
Revises: 0005_payment_ledger
Create Date: 2026-12-26
"""
from collections.abc import Sequence

from alembic import op
import sqlalchemy as sa

revision: str = "0006_attendance"
down_revision: str | None = "0005_payment_ledger"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "attendance",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("gym_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("member_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("membership_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("check_in_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("check_out_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("check_in_method", sa.String(length=12), nullable=False),
        sa.Column("check_out_method", sa.String(length=12), nullable=True),
        sa.Column("status", sa.String(length=12), nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("checked_in_by", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("checked_out_by", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint(
            "check_in_method IN ('manual', 'qr_code', 'barcode', 'other')",
            name="ck_attendance_check_in_method",
        ),
        sa.CheckConstraint(
            "check_out_method IS NULL OR check_out_method IN ('manual', 'qr_code', 'barcode', 'other')",
            name="ck_attendance_check_out_method",
        ),
        sa.CheckConstraint(
            "status IN ('checked_in', 'checked_out')",
            name="ck_attendance_status",
        ),
        sa.CheckConstraint(
            "(status = 'checked_in' AND check_out_at IS NULL AND check_out_method IS NULL AND checked_out_by IS NULL) "
            "OR (status = 'checked_out' AND check_out_at IS NOT NULL AND check_out_method IS NOT NULL "
            "AND checked_out_by IS NOT NULL)",
            name="ck_attendance_checkout_consistency",
        ),
        sa.ForeignKeyConstraint(["gym_id"], ["gyms.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(
            ["gym_id", "member_id"],
            ["gym_members.gym_id", "gym_members.id"],
            ondelete="RESTRICT",
            name="fk_attendance_gym_member",
        ),
        sa.ForeignKeyConstraint(
            ["gym_id", "membership_id", "member_id"],
            ["memberships.gym_id", "memberships.id", "memberships.member_id"],
            ondelete="RESTRICT",
            name="fk_attendance_gym_membership_member",
        ),
        sa.ForeignKeyConstraint(
            ["gym_id", "checked_in_by"],
            ["users.gym_id", "users.id"],
            ondelete="RESTRICT",
            name="fk_attendance_gym_checked_in_by",
        ),
        sa.ForeignKeyConstraint(
            ["gym_id", "checked_out_by"],
            ["users.gym_id", "users.id"],
            ondelete="RESTRICT",
            name="fk_attendance_gym_checked_out_by",
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_attendance_gym_check_in_at", "attendance", ["gym_id", "check_in_at"])
    op.create_index(
        "ix_attendance_gym_member_check_in_at",
        "attendance",
        ["gym_id", "member_id", "check_in_at"],
    )
    op.create_index("ix_attendance_gym_membership", "attendance", ["gym_id", "membership_id"])
    op.create_index(
        "ix_attendance_gym_status_check_in_at",
        "attendance",
        ["gym_id", "status", "check_in_at"],
    )
    op.create_index(
        "uq_attendance_one_open_per_member",
        "attendance",
        ["gym_id", "member_id"],
        unique=True,
        postgresql_where=sa.text("status = 'checked_in'"),
        sqlite_where=sa.text("status = 'checked_in'"),
    )


def downgrade() -> None:
    op.drop_index("uq_attendance_one_open_per_member", table_name="attendance")
    op.drop_index("ix_attendance_gym_status_check_in_at", table_name="attendance")
    op.drop_index("ix_attendance_gym_membership", table_name="attendance")
    op.drop_index("ix_attendance_gym_member_check_in_at", table_name="attendance")
    op.drop_index("ix_attendance_gym_check_in_at", table_name="attendance")
    op.drop_table("attendance")
