"""Add immutable payments and refund ledger.

Revision ID: 0005_payment_ledger
Revises: 0004_memberships
Create Date: 2026-12-26
"""
from collections.abc import Sequence

from alembic import op
import sqlalchemy as sa

revision: str = "0005_payment_ledger"
down_revision: str | None = "0004_memberships"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_index(
        "uq_memberships_gym_id_member_id",
        "memberships",
        ["gym_id", "id", "member_id"],
        unique=True,
    )
    op.create_index("uq_users_gym_id_id", "users", ["gym_id", "id"], unique=True)
    op.create_table(
        "payments",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("gym_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("membership_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("member_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("payment_reference", sa.String(length=32), nullable=False),
        sa.Column("amount", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("currency", sa.String(length=3), nullable=False),
        sa.Column("payment_method", sa.String(length=16), nullable=False),
        sa.Column("payment_type", sa.String(length=24), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("transaction_date", sa.DateTime(timezone=True), nullable=False),
        sa.Column("received_by", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("external_reference", sa.String(length=120), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint("amount > 0", name="ck_payments_amount_positive"),
        sa.CheckConstraint(
            "payment_method IN ('cash', 'bank_transfer', 'card', 'online', 'cheque', 'other')",
            name="ck_payments_method",
        ),
        sa.CheckConstraint(
            "payment_type IN ('membership_fee', 'registration_fee', 'renewal', 'other')",
            name="ck_payments_type",
        ),
        sa.CheckConstraint(
            "status IN ('completed', 'pending', 'failed')",
            name="ck_payments_status",
        ),
        sa.ForeignKeyConstraint(["gym_id"], ["gyms.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(
            ["gym_id", "membership_id", "member_id"],
            ["memberships.gym_id", "memberships.id", "memberships.member_id"],
            ondelete="RESTRICT",
            name="fk_payments_gym_membership_member",
        ),
        sa.ForeignKeyConstraint(
            ["gym_id", "received_by"],
            ["users.gym_id", "users.id"],
            ondelete="RESTRICT",
            name="fk_payments_gym_received_by",
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("gym_id", "payment_reference", name="uq_payments_gym_reference"),
    )
    op.create_index("uq_payments_gym_id_id", "payments", ["gym_id", "id"], unique=True)
    op.create_index(
        "ix_payments_gym_transaction_date",
        "payments",
        ["gym_id", "transaction_date"],
    )
    op.create_index(
        "ix_payments_gym_membership_date",
        "payments",
        ["gym_id", "membership_id", "transaction_date"],
    )
    op.create_index(
        "ix_payments_gym_member_date",
        "payments",
        ["gym_id", "member_id", "transaction_date"],
    )
    op.create_index("ix_payments_gym_status_date", "payments", ["gym_id", "status", "transaction_date"])
    op.create_table(
        "payment_refunds",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("gym_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("payment_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("refund_reference", sa.String(length=32), nullable=False),
        sa.Column("amount", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("transaction_date", sa.DateTime(timezone=True), nullable=False),
        sa.Column("refunded_by", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("reason", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint("amount > 0", name="ck_payment_refunds_amount_positive"),
        sa.ForeignKeyConstraint(["gym_id"], ["gyms.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(
            ["gym_id", "payment_id"],
            ["payments.gym_id", "payments.id"],
            ondelete="RESTRICT",
            name="fk_payment_refunds_gym_payment",
        ),
        sa.ForeignKeyConstraint(
            ["gym_id", "refunded_by"],
            ["users.gym_id", "users.id"],
            ondelete="RESTRICT",
            name="fk_payment_refunds_gym_user",
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("gym_id", "refund_reference", name="uq_payment_refunds_gym_reference"),
    )
    op.create_index("ix_payment_refunds_gym_payment", "payment_refunds", ["gym_id", "payment_id"])
    op.create_index("ix_payment_refunds_gym_date", "payment_refunds", ["gym_id", "transaction_date"])


def downgrade() -> None:
    op.drop_index("ix_payment_refunds_gym_date", table_name="payment_refunds")
    op.drop_index("ix_payment_refunds_gym_payment", table_name="payment_refunds")
    op.drop_table("payment_refunds")
    op.drop_index("ix_payments_gym_status_date", table_name="payments")
    op.drop_index("ix_payments_gym_member_date", table_name="payments")
    op.drop_index("ix_payments_gym_membership_date", table_name="payments")
    op.drop_index("ix_payments_gym_transaction_date", table_name="payments")
    op.drop_index("uq_payments_gym_id_id", table_name="payments")
    op.drop_table("payments")
    op.drop_index("uq_users_gym_id_id", table_name="users")
    op.drop_index("uq_memberships_gym_id_member_id", table_name="memberships")
