"""Add tenant-scoped membership plans.

Revision ID: 0003_membership_plans
Revises: 0002_gym_members
Create Date: 2026-12-08
"""
from collections.abc import Sequence

from alembic import op
import sqlalchemy as sa

revision: str = "0003_membership_plans"
down_revision: str | None = "0002_gym_members"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "membership_plans",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("gym_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("duration_value", sa.Integer(), nullable=False),
        sa.Column("duration_unit", sa.String(length=8), nullable=False),
        sa.Column("duration_days", sa.BigInteger(), nullable=False),
        sa.Column("price", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column(
            "registration_fee",
            sa.Numeric(precision=12, scale=2),
            server_default="0.00",
            nullable=False,
        ),
        sa.Column("currency", sa.String(length=3), nullable=False),
        sa.Column("included_features", sa.JSON(), nullable=False),
        sa.Column("access_restrictions", sa.Text(), nullable=True),
        sa.Column("status", sa.String(length=8), server_default="active", nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("archived_at", sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint("duration_value > 0", name="ck_membership_plans_duration_value_positive"),
        sa.CheckConstraint("duration_days > 0", name="ck_membership_plans_duration_days_positive"),
        sa.CheckConstraint(
            "duration_unit IN ('days', 'weeks', 'months', 'years')",
            name="ck_membership_plans_duration_unit",
        ),
        sa.CheckConstraint("price >= 0", name="ck_membership_plans_price_nonnegative"),
        sa.CheckConstraint(
            "registration_fee >= 0",
            name="ck_membership_plans_registration_fee_nonnegative",
        ),
        sa.CheckConstraint("status IN ('active', 'inactive')", name="ck_membership_plans_status"),
        sa.ForeignKeyConstraint(["gym_id"], ["gyms.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_membership_plans_gym_status", "membership_plans", ["gym_id", "status"])
    op.create_index("ix_membership_plans_gym_name", "membership_plans", ["gym_id", "name"])
    op.create_index("ix_membership_plans_gym_created_at", "membership_plans", ["gym_id", "created_at"])


def downgrade() -> None:
    op.drop_index("ix_membership_plans_gym_created_at", table_name="membership_plans")
    op.drop_index("ix_membership_plans_gym_name", table_name="membership_plans")
    op.drop_index("ix_membership_plans_gym_status", table_name="membership_plans")
    op.drop_table("membership_plans")
