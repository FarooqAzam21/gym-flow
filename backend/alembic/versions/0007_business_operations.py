"""Add staff, expenses, payroll, assignments, and notifications.

Revision ID: 0007_business_operations
Revises: 0006_attendance
"""
from collections.abc import Sequence

from alembic import op
import sqlalchemy as sa

revision: str = "0007_business_operations"
down_revision: str | None = "0006_attendance"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "staff_members",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("gym_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("linked_user_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("staff_code", sa.String(24), nullable=False),
        sa.Column("first_name", sa.String(80), nullable=False),
        sa.Column("last_name", sa.String(80), nullable=False),
        sa.Column("email", sa.String(320), nullable=True),
        sa.Column("phone", sa.String(20), nullable=False),
        sa.Column("gender", sa.String(32), nullable=True),
        sa.Column("date_of_birth", sa.Date(), nullable=True),
        sa.Column("address", sa.String(500), nullable=True),
        sa.Column("profile_image_url", sa.String(2048), nullable=True),
        sa.Column("designation", sa.String(120), nullable=False),
        sa.Column("department", sa.String(80), nullable=False, server_default="General"),
        sa.Column("employment_type", sa.String(16), nullable=False, server_default="full_time"),
        sa.Column("hire_date", sa.Date(), nullable=False),
        sa.Column("employment_status", sa.String(16), nullable=False, server_default="active"),
        sa.Column("compensation_type", sa.String(16), nullable=False, server_default="monthly"),
        sa.Column("compensation_amount", sa.Numeric(12, 2), nullable=False, server_default="0"),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("specializations", sa.JSON(), nullable=False, server_default=sa.text("'[]'")),
        sa.Column("availability", sa.JSON(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("archived_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint("employment_status IN ('active', 'on_leave', 'inactive', 'archived')", name="ck_staff_employment_status"),
        sa.CheckConstraint("employment_type IN ('full_time', 'part_time', 'contract', 'intern')", name="ck_staff_employment_type"),
        sa.CheckConstraint("compensation_amount >= 0", name="ck_staff_compensation_amount"),
        sa.ForeignKeyConstraint(["gym_id"], ["gyms.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("gym_id", "staff_code", name="uq_staff_gym_code"),
        sa.UniqueConstraint("gym_id", "email", name="uq_staff_gym_email"),
    )
    op.create_index("ix_staff_gym_status", "staff_members", ["gym_id", "employment_status"])
    op.create_index("ix_staff_gym_name", "staff_members", ["gym_id", "first_name", "last_name"])
    op.create_index("uq_staff_gym_id_id", "staff_members", ["gym_id", "id"], unique=True)

    op.create_table(
        "trainer_member_assignments",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("gym_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("trainer_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("member_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("start_date", sa.Date(), nullable=False),
        sa.Column("end_date", sa.Date(), nullable=True),
        sa.Column("status", sa.String(8), nullable=False, server_default="active"),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint("status IN ('active', 'ended')", name="ck_trainer_assignment_status"),
        sa.CheckConstraint("end_date IS NULL OR end_date >= start_date", name="ck_trainer_assignment_dates"),
        sa.ForeignKeyConstraint(["gym_id"], ["gyms.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["gym_id", "trainer_id"], ["staff_members.gym_id", "staff_members.id"], ondelete="CASCADE", name="fk_assignment_gym_trainer"),
        sa.ForeignKeyConstraint(["gym_id", "member_id"], ["gym_members.gym_id", "gym_members.id"], ondelete="CASCADE", name="fk_assignment_gym_member"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("gym_id", "trainer_id", "member_id", "start_date", name="uq_assignment_period"),
    )
    op.create_index("ix_assignment_gym_trainer_status", "trainer_member_assignments", ["gym_id", "trainer_id", "status"])
    op.create_index("ix_assignment_gym_member_status", "trainer_member_assignments", ["gym_id", "member_id", "status"])

    op.create_table(
        "gym_expenses",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("gym_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("category", sa.String(32), nullable=False),
        sa.Column("title", sa.String(160), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("amount", sa.Numeric(12, 2), nullable=False),
        sa.Column("currency", sa.String(3), nullable=False),
        sa.Column("expense_date", sa.Date(), nullable=False),
        sa.Column("payment_method", sa.String(16), nullable=False),
        sa.Column("vendor_payee", sa.String(160), nullable=True),
        sa.Column("reference_number", sa.String(64), nullable=True),
        sa.Column("receipt_metadata", sa.JSON(), nullable=True),
        sa.Column("recurring", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("recurrence_frequency", sa.String(16), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("status", sa.String(16), nullable=False, server_default="paid"),
        sa.Column("created_by", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("archived_at", sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint("amount > 0", name="ck_expense_amount_positive"),
        sa.CheckConstraint("status IN ('pending', 'approved', 'paid', 'archived')", name="ck_expense_status"),
        sa.CheckConstraint("payment_method IN ('cash', 'bank_transfer', 'card', 'online', 'cheque', 'other')", name="ck_expense_payment_method"),
        sa.ForeignKeyConstraint(["gym_id"], ["gyms.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["gym_id", "created_by"], ["users.gym_id", "users.id"], ondelete="RESTRICT", name="fk_expense_gym_creator"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("gym_id", "reference_number", name="uq_expense_gym_reference"),
    )
    op.create_index("ix_expense_gym_date", "gym_expenses", ["gym_id", "expense_date"])
    op.create_index("ix_expense_gym_category", "gym_expenses", ["gym_id", "category"])

    op.create_table(
        "payroll_periods",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("gym_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("start_date", sa.Date(), nullable=False),
        sa.Column("end_date", sa.Date(), nullable=False),
        sa.Column("payment_date", sa.Date(), nullable=True),
        sa.Column("status", sa.String(16), nullable=False, server_default="draft"),
        sa.Column("created_by", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint("status IN ('draft', 'approved', 'paid', 'cancelled')", name="ck_payroll_period_status"),
        sa.CheckConstraint("end_date >= start_date", name="ck_payroll_period_dates"),
        sa.ForeignKeyConstraint(["gym_id"], ["gyms.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["gym_id", "created_by"], ["users.gym_id", "users.id"], ondelete="RESTRICT", name="fk_payroll_gym_creator"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("gym_id", "start_date", "end_date", name="uq_payroll_gym_period"),
    )
    op.create_index("ix_payroll_gym_status", "payroll_periods", ["gym_id", "status"])
    op.create_index("uq_payroll_gym_id_id", "payroll_periods", ["gym_id", "id"], unique=True)

    op.create_table(
        "payroll_entries",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("gym_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("period_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("staff_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("employee_name", sa.String(160), nullable=False),
        sa.Column("employee_code", sa.String(24), nullable=False),
        sa.Column("designation", sa.String(120), nullable=False),
        sa.Column("compensation_type", sa.String(16), nullable=False),
        sa.Column("base_salary", sa.Numeric(12, 2), nullable=False),
        sa.Column("allowances", sa.Numeric(12, 2), nullable=False, server_default="0"),
        sa.Column("bonuses", sa.Numeric(12, 2), nullable=False, server_default="0"),
        sa.Column("overtime", sa.Numeric(12, 2), nullable=False, server_default="0"),
        sa.Column("deductions", sa.Numeric(12, 2), nullable=False, server_default="0"),
        sa.Column("deduction_descriptions", sa.Text(), nullable=True),
        sa.Column("gross_salary", sa.Numeric(12, 2), nullable=False),
        sa.Column("net_salary", sa.Numeric(12, 2), nullable=False),
        sa.Column("currency", sa.String(3), nullable=False),
        sa.Column("payment_status", sa.String(16), nullable=False, server_default="pending"),
        sa.Column("payment_reference", sa.String(64), nullable=True),
        sa.Column("payment_date", sa.Date(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint("payment_status IN ('pending', 'paid')", name="ck_payroll_entry_status"),
        sa.CheckConstraint("gross_salary >= 0 AND net_salary >= 0", name="ck_payroll_entry_nonnegative"),
        sa.ForeignKeyConstraint(["gym_id"], ["gyms.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["gym_id", "period_id"], ["payroll_periods.gym_id", "payroll_periods.id"], ondelete="CASCADE", name="fk_payroll_entry_gym_period"),
        sa.ForeignKeyConstraint(["gym_id", "staff_id"], ["staff_members.gym_id", "staff_members.id"], ondelete="RESTRICT", name="fk_payroll_entry_gym_staff"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("gym_id", "period_id", "staff_id", name="uq_payroll_gym_period_staff"),
    )
    op.create_index("ix_payroll_entry_gym_staff", "payroll_entries", ["gym_id", "staff_id"])

    op.create_table(
        "notifications",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("gym_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("recipient_user_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("notification_type", sa.String(32), nullable=False),
        sa.Column("title", sa.String(160), nullable=False),
        sa.Column("message", sa.Text(), nullable=True),
        sa.Column("related_entity_type", sa.String(32), nullable=True),
        sa.Column("related_entity_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("idempotency_key", sa.String(160), nullable=False),
        sa.Column("read_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["gym_id"], ["gyms.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["gym_id", "recipient_user_id"], ["users.gym_id", "users.id"], ondelete="CASCADE", name="fk_notification_gym_recipient"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("gym_id", "idempotency_key", name="uq_notifications_gym_idempotency"),
    )
    op.create_index("ix_notifications_gym_recipient_created", "notifications", ["gym_id", "recipient_user_id", "created_at"])
    op.create_index("ix_notifications_gym_read", "notifications", ["gym_id", "read_at"])


def downgrade() -> None:
    op.drop_table("notifications")
    op.drop_table("payroll_entries")
    op.drop_table("payroll_periods")
    op.drop_table("gym_expenses")
    op.drop_table("trainer_member_assignments")
    op.drop_table("staff_members")
