"""Add membership assignments and historical snapshots.

Revision ID: 0004_memberships
Revises: 0003_membership_plans
Create Date: 2026-12-09
"""
from collections.abc import Sequence

from alembic import op
import sqlalchemy as sa

revision: str = "0004_memberships"
down_revision: str | None = "0003_membership_plans"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_index(
        "uq_gym_members_gym_id_id",
        "gym_members",
        ["gym_id", "id"],
        unique=True,
    )
    op.create_index(
        "uq_membership_plans_gym_id_id",
        "membership_plans",
        ["gym_id", "id"],
        unique=True,
    )
    op.create_table(
        "memberships",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("gym_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("member_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("plan_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("plan_name_snapshot", sa.String(length=120), nullable=False),
        sa.Column("duration_value_snapshot", sa.Integer(), nullable=False),
        sa.Column("duration_unit_snapshot", sa.String(length=8), nullable=False),
        sa.Column("features_snapshot", sa.JSON(), nullable=False),
        sa.Column("start_date", sa.Date(), nullable=False),
        sa.Column("end_date", sa.Date(), nullable=False),
        sa.Column("agreed_price", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("registration_fee", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("discount_amount", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("total_amount", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("currency_snapshot", sa.String(length=3), nullable=False),
        sa.Column("status", sa.String(length=9), server_default="active", nullable=False),
        sa.Column("paused_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("pause_reason", sa.Text(), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint(
            "status IN ('active', 'expired', 'paused', 'cancelled')",
            name="ck_memberships_status",
        ),
        sa.CheckConstraint("duration_value_snapshot > 0", name="ck_memberships_duration_positive"),
        sa.CheckConstraint(
            "duration_unit_snapshot IN ('days', 'weeks', 'months', 'years')",
            name="ck_memberships_duration_unit",
        ),
        sa.CheckConstraint("agreed_price >= 0", name="ck_memberships_agreed_price_nonnegative"),
        sa.CheckConstraint(
            "registration_fee >= 0",
            name="ck_memberships_registration_fee_nonnegative",
        ),
        sa.CheckConstraint("discount_amount >= 0", name="ck_memberships_discount_nonnegative"),
        sa.CheckConstraint("total_amount >= 0", name="ck_memberships_total_nonnegative"),
        sa.CheckConstraint(
            "total_amount = agreed_price + registration_fee - discount_amount",
            name="ck_memberships_total_matches_charges",
        ),
        sa.CheckConstraint("end_date >= start_date", name="ck_memberships_end_after_start"),
        sa.ForeignKeyConstraint(["gym_id"], ["gyms.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(
            ["gym_id", "member_id"],
            ["gym_members.gym_id", "gym_members.id"],
            ondelete="RESTRICT",
            name="fk_memberships_gym_member",
        ),
        sa.ForeignKeyConstraint(
            ["gym_id", "plan_id"],
            ["membership_plans.gym_id", "membership_plans.id"],
            name="fk_memberships_gym_plan",
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_memberships_gym_status_end_date",
        "memberships",
        ["gym_id", "status", "end_date"],
    )
    op.create_index(
        "ix_memberships_gym_member_created",
        "memberships",
        ["gym_id", "member_id", "created_at"],
    )
    op.create_index("ix_memberships_gym_plan", "memberships", ["gym_id", "plan_id"])
    op.create_index("ix_memberships_gym_start_date", "memberships", ["gym_id", "start_date"])


def downgrade() -> None:
    op.drop_index("ix_memberships_gym_start_date", table_name="memberships")
    op.drop_index("ix_memberships_gym_plan", table_name="memberships")
    op.drop_index("ix_memberships_gym_member_created", table_name="memberships")
    op.drop_index("ix_memberships_gym_status_end_date", table_name="memberships")
    op.drop_table("memberships")
    op.drop_index("uq_membership_plans_gym_id_id", table_name="membership_plans")
    op.drop_index("uq_gym_members_gym_id_id", table_name="gym_members")
