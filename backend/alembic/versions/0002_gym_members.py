"""Add tenant-scoped gym member records.

Revision ID: 0002_gym_members
Revises: 0001_auth_foundation
Create Date: 2026-12-05
"""
from collections.abc import Sequence

from alembic import op
import sqlalchemy as sa

revision: str = "0002_gym_members"
down_revision: str | None = "0001_auth_foundation"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "gym_members",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("gym_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("member_code", sa.String(length=24), nullable=False),
        sa.Column("full_name", sa.String(length=120), nullable=False),
        sa.Column("email", sa.String(length=320), nullable=True),
        sa.Column("phone", sa.String(length=20), nullable=False),
        sa.Column("gender", sa.String(length=32), nullable=True),
        sa.Column("date_of_birth", sa.Date(), nullable=True),
        sa.Column("address", sa.String(length=500), nullable=True),
        sa.Column("emergency_contact_name", sa.String(length=120), nullable=True),
        sa.Column("emergency_contact_phone", sa.String(length=20), nullable=True),
        sa.Column("profile_image_url", sa.String(length=2048), nullable=True),
        sa.Column("notes", sa.String(length=2000), nullable=True),
        sa.Column("status", sa.String(length=16), server_default="active", nullable=False),
        sa.Column("joined_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["gym_id"], ["gyms.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("gym_id", "member_code", name="uq_gym_members_gym_member_code"),
        sa.UniqueConstraint("gym_id", "email", name="uq_gym_members_gym_email"),
    )
    op.create_index("ix_gym_members_gym_status", "gym_members", ["gym_id", "status"], unique=False)
    op.create_index("ix_gym_members_gym_joined_at", "gym_members", ["gym_id", "joined_at"], unique=False)
    op.create_index("ix_gym_members_gym_name", "gym_members", ["gym_id", "full_name"], unique=False)
    op.create_index("ix_gym_members_gym_phone", "gym_members", ["gym_id", "phone"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_gym_members_gym_phone", table_name="gym_members")
    op.drop_index("ix_gym_members_gym_name", table_name="gym_members")
    op.drop_index("ix_gym_members_gym_joined_at", table_name="gym_members")
    op.drop_index("ix_gym_members_gym_status", table_name="gym_members")
    op.drop_table("gym_members")
