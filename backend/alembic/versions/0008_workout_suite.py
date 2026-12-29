"""Add exercise library, workout plans, training sessions, and progress tracking.

Revision ID: 0008_workout_suite
Revises: 0007_business_operations
"""
from collections.abc import Sequence

from alembic import op
import sqlalchemy as sa

revision: str = "0008_workout_suite"
down_revision: str | None = "0007_business_operations"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "exercises",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("gym_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("name", sa.String(160), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("instructions", sa.Text(), nullable=True),
        sa.Column("primary_muscle_group", sa.String(32), nullable=False),
        sa.Column("secondary_muscle_groups", sa.JSON(), nullable=False, server_default=sa.text("'[]'")),
        sa.Column("equipment", sa.String(32), nullable=False, server_default="Other"),
        sa.Column("exercise_category", sa.String(32), nullable=False),
        sa.Column("difficulty", sa.String(16), nullable=False, server_default="beginner"),
        sa.Column("exercise_type", sa.String(32), nullable=False, server_default="strength"),
        sa.Column("video_url", sa.String(2048), nullable=True),
        sa.Column("image_url", sa.String(2048), nullable=True),
        sa.Column("media_metadata", sa.JSON(), nullable=True),
        sa.Column("safety_instructions", sa.Text(), nullable=True),
        sa.Column("created_by", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("archived_at", sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint("difficulty IN ('beginner', 'intermediate', 'advanced')", name="ck_exercise_difficulty"),
        sa.ForeignKeyConstraint(["gym_id"], ["gyms.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("gym_id", "name", name="uq_exercises_gym_name"),
    )
    op.create_index("ix_exercises_gym_muscle", "exercises", ["gym_id", "primary_muscle_group"])
    op.create_index("ix_exercises_gym_category", "exercises", ["gym_id", "exercise_category"])
    op.create_index("ix_exercises_gym_archived", "exercises", ["gym_id", "archived_at"])

    op.create_table(
        "workout_plans",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("gym_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("member_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("trainer_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("plan_name", sa.String(160), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("goal", sa.String(32), nullable=False),
        sa.Column("difficulty", sa.String(16), nullable=False, server_default="beginner"),
        sa.Column("duration_weeks", sa.Integer(), nullable=False),
        sa.Column("start_date", sa.Date(), nullable=False),
        sa.Column("end_date", sa.Date(), nullable=False),
        sa.Column("status", sa.String(16), nullable=False, server_default="draft"),
        sa.Column("created_by", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("archived_at", sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint("difficulty IN ('beginner', 'intermediate', 'advanced')", name="ck_workout_plan_difficulty"),
        sa.CheckConstraint("status IN ('draft', 'active', 'inactive', 'archived', 'completed')", name="ck_workout_plan_status"),
        sa.CheckConstraint("duration_weeks > 0", name="ck_workout_plan_duration"),
        sa.CheckConstraint("end_date >= start_date", name="ck_workout_plan_dates"),
        sa.ForeignKeyConstraint(["gym_id"], ["gyms.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["gym_id", "member_id"], ["gym_members.gym_id", "gym_members.id"], ondelete="RESTRICT", name="fk_workout_gym_member"),
        sa.ForeignKeyConstraint(["gym_id", "trainer_id"], ["staff_members.gym_id", "staff_members.id"], ondelete="RESTRICT", name="fk_workout_gym_trainer"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_workout_plans_gym_member", "workout_plans", ["gym_id", "member_id"])
    op.create_index("ix_workout_plans_gym_trainer_status", "workout_plans", ["gym_id", "trainer_id", "status"])
    op.create_index("uq_workout_plans_gym_id_id", "workout_plans", ["gym_id", "id"], unique=True)

    op.create_table(
        "workout_days",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("gym_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("plan_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("week_number", sa.Integer(), nullable=False),
        sa.Column("day_of_week", sa.String(9), nullable=False),
        sa.Column("title", sa.String(160), nullable=True),
        sa.Column("is_rest_day", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.CheckConstraint("week_number > 0", name="ck_workout_day_week"),
        sa.CheckConstraint("day_of_week IN ('Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday')", name="ck_workout_day_name"),
        sa.ForeignKeyConstraint(["gym_id"], ["gyms.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["gym_id", "plan_id"], ["workout_plans.gym_id", "workout_plans.id"], ondelete="CASCADE", name="fk_workout_day_gym_plan"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("gym_id", "plan_id", "week_number", "day_of_week", name="uq_workout_day_slot"),
    )
    op.create_index("ix_workout_days_gym_plan", "workout_days", ["gym_id", "plan_id"])
    op.create_index("uq_workout_days_gym_id_id", "workout_days", ["gym_id", "id"], unique=True)

    op.create_table(
        "workout_exercises",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("gym_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("plan_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("day_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("exercise_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("exercise_order", sa.Integer(), nullable=False),
        sa.Column("sets", sa.Integer(), nullable=True),
        sa.Column("repetitions", sa.Integer(), nullable=True),
        sa.Column("weight_target", sa.Numeric(8, 2), nullable=True),
        sa.Column("weight_unit", sa.String(8), nullable=True),
        sa.Column("duration_seconds", sa.Integer(), nullable=True),
        sa.Column("distance", sa.Numeric(8, 2), nullable=True),
        sa.Column("distance_unit", sa.String(8), nullable=True),
        sa.Column("rest_seconds", sa.Integer(), nullable=True),
        sa.Column("target_rpe", sa.Numeric(3, 1), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.ForeignKeyConstraint(["gym_id"], ["gyms.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["gym_id", "plan_id"], ["workout_plans.gym_id", "workout_plans.id"], ondelete="CASCADE", name="fk_workout_exercise_gym_plan"),
        sa.ForeignKeyConstraint(["gym_id", "day_id"], ["workout_days.gym_id", "workout_days.id"], ondelete="CASCADE", name="fk_workout_exercise_gym_day"),
        sa.ForeignKeyConstraint(["exercise_id"], ["exercises.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("gym_id", "day_id", "exercise_order", name="uq_workout_exercise_order"),
    )
    op.create_index("ix_workout_exercises_gym_day", "workout_exercises", ["gym_id", "day_id"])

    op.create_table(
        "training_sessions",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("gym_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("member_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("trainer_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("plan_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("session_title", sa.String(160), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("scheduled_date", sa.Date(), nullable=False),
        sa.Column("start_time", sa.Time(), nullable=False),
        sa.Column("end_time", sa.Time(), nullable=False),
        sa.Column("status", sa.String(16), nullable=False, server_default="scheduled"),
        sa.Column("trainer_notes", sa.Text(), nullable=True),
        sa.Column("member_feedback", sa.Text(), nullable=True),
        sa.Column("cancellation_reason", sa.Text(), nullable=True),
        sa.Column("created_by", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint("status IN ('scheduled','confirmed','in_progress','completed','cancelled','no_show')", name="ck_training_session_status"),
        sa.CheckConstraint("end_time > start_time", name="ck_training_session_times"),
        sa.ForeignKeyConstraint(["gym_id"], ["gyms.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["gym_id", "member_id"], ["gym_members.gym_id", "gym_members.id"], ondelete="RESTRICT", name="fk_training_gym_member"),
        sa.ForeignKeyConstraint(["gym_id", "trainer_id"], ["staff_members.gym_id", "staff_members.id"], ondelete="RESTRICT", name="fk_training_gym_trainer"),
        sa.ForeignKeyConstraint(["gym_id", "plan_id"], ["workout_plans.gym_id", "workout_plans.id"], ondelete="SET NULL", name="fk_training_gym_plan"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_training_gym_trainer_date", "training_sessions", ["gym_id", "trainer_id", "scheduled_date"])
    op.create_index("ix_training_gym_member_date", "training_sessions", ["gym_id", "member_id", "scheduled_date"])
    op.create_index("ix_training_gym_status", "training_sessions", ["gym_id", "status"])
    op.create_index("uq_training_sessions_gym_id_id", "training_sessions", ["gym_id", "id"], unique=True)

    op.create_table(
        "session_exercise_logs",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("gym_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("session_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("exercise_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("actual_sets", sa.Integer(), nullable=True),
        sa.Column("actual_reps", sa.Integer(), nullable=True),
        sa.Column("actual_weight", sa.Numeric(8, 2), nullable=True),
        sa.Column("weight_unit", sa.String(8), nullable=True),
        sa.Column("actual_duration_seconds", sa.Integer(), nullable=True),
        sa.Column("actual_distance", sa.Numeric(8, 2), nullable=True),
        sa.Column("distance_unit", sa.String(8), nullable=True),
        sa.Column("rpe", sa.Numeric(3, 1), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("completion_status", sa.String(16), nullable=False),
        sa.CheckConstraint("completion_status IN ('completed','skipped','partial')", name="ck_session_log_status"),
        sa.ForeignKeyConstraint(["gym_id"], ["gyms.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["gym_id", "session_id"], ["training_sessions.gym_id", "training_sessions.id"], ondelete="CASCADE", name="fk_session_log_gym_session"),
        sa.ForeignKeyConstraint(["exercise_id"], ["exercises.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_session_logs_gym_session", "session_exercise_logs", ["gym_id", "session_id"])

    op.create_table(
        "progress_records",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("gym_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("member_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("recorded_date", sa.Date(), nullable=False),
        sa.Column("weight", sa.Numeric(8, 2), nullable=True),
        sa.Column("height", sa.Numeric(8, 2), nullable=True),
        sa.Column("bmi", sa.Numeric(5, 2), nullable=True),
        sa.Column("body_fat_percentage", sa.Numeric(5, 2), nullable=True),
        sa.Column("chest", sa.Numeric(8, 2), nullable=True),
        sa.Column("waist", sa.Numeric(8, 2), nullable=True),
        sa.Column("hip", sa.Numeric(8, 2), nullable=True),
        sa.Column("arm", sa.Numeric(8, 2), nullable=True),
        sa.Column("thigh", sa.Numeric(8, 2), nullable=True),
        sa.Column("calf", sa.Numeric(8, 2), nullable=True),
        sa.Column("weight_unit", sa.String(8), nullable=True),
        sa.Column("measurement_unit", sa.String(8), nullable=True),
        sa.Column("fitness_goal", sa.String(160), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("recorded_by", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["gym_id"], ["gyms.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["gym_id", "member_id"], ["gym_members.gym_id", "gym_members.id"], ondelete="CASCADE", name="fk_progress_gym_member"),
        sa.ForeignKeyConstraint(["gym_id", "recorded_by"], ["users.gym_id", "users.id"], ondelete="RESTRICT", name="fk_progress_gym_recorder"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_progress_gym_member_date", "progress_records", ["gym_id", "member_id", "recorded_date"])
    op.create_index("uq_progress_records_gym_id_id", "progress_records", ["gym_id", "id"], unique=True)

    op.create_table(
        "progress_corrections",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("gym_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("record_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("corrected_by", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("correction_reason", sa.Text(), nullable=False),
        sa.Column("previous_values", sa.JSON(), nullable=False),
        sa.Column("corrected_values", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["gym_id"], ["gyms.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["gym_id", "record_id"], ["progress_records.gym_id", "progress_records.id"], ondelete="CASCADE", name="fk_progress_correction_gym_record"),
        sa.ForeignKeyConstraint(["gym_id", "corrected_by"], ["users.gym_id", "users.id"], ondelete="RESTRICT", name="fk_progress_correction_gym_user"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_progress_corrections_gym_record", "progress_corrections", ["gym_id", "record_id"])

    op.create_table(
        "fitness_goals",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("gym_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("member_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("goal_type", sa.String(32), nullable=False),
        sa.Column("starting_value", sa.Numeric(10, 2), nullable=True),
        sa.Column("target_value", sa.Numeric(10, 2), nullable=False),
        sa.Column("current_value", sa.Numeric(10, 2), nullable=True),
        sa.Column("unit", sa.String(8), nullable=False),
        sa.Column("start_date", sa.Date(), nullable=False),
        sa.Column("target_date", sa.Date(), nullable=False),
        sa.Column("status", sa.String(16), nullable=False, server_default="active"),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint("status IN ('active','achieved','paused','cancelled')", name="ck_fitness_goal_status"),
        sa.CheckConstraint("target_date >= start_date", name="ck_fitness_goal_dates"),
        sa.ForeignKeyConstraint(["gym_id"], ["gyms.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["gym_id", "member_id"], ["gym_members.gym_id", "gym_members.id"], ondelete="CASCADE", name="fk_fitness_goal_gym_member"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_fitness_goals_gym_member_status", "fitness_goals", ["gym_id", "member_id", "status"])


def downgrade() -> None:
    op.drop_table("fitness_goals")
    op.drop_table("progress_corrections")
    op.drop_table("progress_records")
    op.drop_table("session_exercise_logs")
    op.drop_table("training_sessions")
    op.drop_table("workout_exercises")
    op.drop_table("workout_days")
    op.drop_table("workout_plans")
    op.drop_table("exercises")
