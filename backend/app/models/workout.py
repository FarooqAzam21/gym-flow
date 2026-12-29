from __future__ import annotations

from datetime import date, datetime, time
from decimal import Decimal
from uuid import UUID, uuid4

from sqlalchemy import (
    JSON,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    Numeric,
    String,
    Text,
    Time,
    UniqueConstraint,
    Uuid,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.gym import utc_now


class Exercise(Base):
    __tablename__ = "exercises"
    __table_args__ = (
        UniqueConstraint("gym_id", "name", name="uq_exercises_gym_name"),
        CheckConstraint("difficulty IN ('beginner', 'intermediate', 'advanced')", name="ck_exercise_difficulty"),
        Index("ix_exercises_gym_muscle", "gym_id", "primary_muscle_group"),
        Index("ix_exercises_gym_category", "gym_id", "exercise_category"),
        Index("ix_exercises_gym_archived", "gym_id", "archived_at"),
    )
    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    gym_id: Mapped[UUID | None] = mapped_column(Uuid(as_uuid=True), ForeignKey("gyms.id", ondelete="CASCADE"))
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    instructions: Mapped[str | None] = mapped_column(Text)
    primary_muscle_group: Mapped[str] = mapped_column(String(32), nullable=False)
    secondary_muscle_groups: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    equipment: Mapped[str] = mapped_column(String(32), nullable=False, default="Other")
    exercise_category: Mapped[str] = mapped_column(String(32), nullable=False)
    difficulty: Mapped[str] = mapped_column(String(16), nullable=False, default="beginner")
    exercise_type: Mapped[str] = mapped_column(String(32), nullable=False, default="strength")
    video_url: Mapped[str | None] = mapped_column(String(2048))
    image_url: Mapped[str | None] = mapped_column(String(2048))
    media_metadata: Mapped[dict | None] = mapped_column(JSON)
    safety_instructions: Mapped[str | None] = mapped_column(Text)
    created_by: Mapped[UUID | None] = mapped_column(Uuid(as_uuid=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now, server_default=func.now())
    archived_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class WorkoutPlan(Base):
    __tablename__ = "workout_plans"
    __table_args__ = (
        CheckConstraint("difficulty IN ('beginner', 'intermediate', 'advanced')", name="ck_workout_plan_difficulty"),
        CheckConstraint("status IN ('draft', 'active', 'inactive', 'archived', 'completed')", name="ck_workout_plan_status"),
        CheckConstraint("duration_weeks > 0", name="ck_workout_plan_duration"),
        CheckConstraint("end_date >= start_date", name="ck_workout_plan_dates"),
        ForeignKeyConstraint(["gym_id", "member_id"], ["gym_members.gym_id", "gym_members.id"], ondelete="RESTRICT", name="fk_workout_gym_member"),
        ForeignKeyConstraint(["gym_id", "trainer_id"], ["staff_members.gym_id", "staff_members.id"], ondelete="RESTRICT", name="fk_workout_gym_trainer"),
        Index("ix_workout_plans_gym_member", "gym_id", "member_id"),
        Index("ix_workout_plans_gym_trainer_status", "gym_id", "trainer_id", "status"),
        Index("uq_workout_plans_gym_id_id", "gym_id", "id", unique=True),
    )
    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    gym_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), ForeignKey("gyms.id", ondelete="CASCADE"), nullable=False)
    member_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    trainer_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    plan_name: Mapped[str] = mapped_column(String(160), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    goal: Mapped[str] = mapped_column(String(32), nullable=False)
    difficulty: Mapped[str] = mapped_column(String(16), nullable=False, default="beginner")
    duration_weeks: Mapped[int] = mapped_column(nullable=False)
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date] = mapped_column(Date, nullable=False)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="draft")
    created_by: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now, server_default=func.now())
    archived_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class WorkoutDay(Base):
    __tablename__ = "workout_days"
    __table_args__ = (
        UniqueConstraint("gym_id", "plan_id", "week_number", "day_of_week", name="uq_workout_day_slot"),
        ForeignKeyConstraint(["gym_id", "plan_id"], ["workout_plans.gym_id", "workout_plans.id"], ondelete="CASCADE", name="fk_workout_day_gym_plan"),
        CheckConstraint("week_number > 0", name="ck_workout_day_week"),
        CheckConstraint("day_of_week IN ('Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday')", name="ck_workout_day_name"),
        Index("ix_workout_days_gym_plan", "gym_id", "plan_id"),
        Index("uq_workout_days_gym_id_id", "gym_id", "id", unique=True),
    )
    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    gym_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), ForeignKey("gyms.id", ondelete="CASCADE"), nullable=False)
    plan_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    week_number: Mapped[int] = mapped_column(nullable=False)
    day_of_week: Mapped[str] = mapped_column(String(9), nullable=False)
    title: Mapped[str | None] = mapped_column(String(160))
    is_rest_day: Mapped[bool] = mapped_column(nullable=False, default=False)
    notes: Mapped[str | None] = mapped_column(Text)


class WorkoutExercise(Base):
    __tablename__ = "workout_exercises"
    __table_args__ = (
        ForeignKeyConstraint(["gym_id", "plan_id"], ["workout_plans.gym_id", "workout_plans.id"], ondelete="CASCADE", name="fk_workout_exercise_gym_plan"),
        ForeignKeyConstraint(["gym_id", "day_id"], ["workout_days.gym_id", "workout_days.id"], ondelete="CASCADE", name="fk_workout_exercise_gym_day"),
        UniqueConstraint("gym_id", "day_id", "exercise_order", name="uq_workout_exercise_order"),
        Index("ix_workout_exercises_gym_day", "gym_id", "day_id"),
    )
    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    gym_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), ForeignKey("gyms.id", ondelete="CASCADE"), nullable=False)
    plan_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    day_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    exercise_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), ForeignKey("exercises.id", ondelete="RESTRICT"), nullable=False)
    exercise_order: Mapped[int] = mapped_column(nullable=False)
    sets: Mapped[int | None] = mapped_column()
    repetitions: Mapped[int | None] = mapped_column()
    weight_target: Mapped[Decimal | None] = mapped_column(Numeric(8, 2))
    weight_unit: Mapped[str | None] = mapped_column(String(8))
    duration_seconds: Mapped[int | None] = mapped_column()
    distance: Mapped[Decimal | None] = mapped_column(Numeric(8, 2))
    distance_unit: Mapped[str | None] = mapped_column(String(8))
    rest_seconds: Mapped[int | None] = mapped_column()
    target_rpe: Mapped[Decimal | None] = mapped_column(Numeric(3, 1))
    notes: Mapped[str | None] = mapped_column(Text)


class TrainingSession(Base):
    __tablename__ = "training_sessions"
    __table_args__ = (
        CheckConstraint("status IN ('scheduled','confirmed','in_progress','completed','cancelled','no_show')", name="ck_training_session_status"),
        CheckConstraint("end_time > start_time", name="ck_training_session_times"),
        ForeignKeyConstraint(["gym_id", "member_id"], ["gym_members.gym_id", "gym_members.id"], ondelete="RESTRICT", name="fk_training_gym_member"),
        ForeignKeyConstraint(["gym_id", "trainer_id"], ["staff_members.gym_id", "staff_members.id"], ondelete="RESTRICT", name="fk_training_gym_trainer"),
        ForeignKeyConstraint(["gym_id", "plan_id"], ["workout_plans.gym_id", "workout_plans.id"], ondelete="SET NULL", name="fk_training_gym_plan"),
        Index("ix_training_gym_trainer_date", "gym_id", "trainer_id", "scheduled_date"),
        Index("ix_training_gym_member_date", "gym_id", "member_id", "scheduled_date"),
        Index("ix_training_gym_status", "gym_id", "status"),
        Index("uq_training_sessions_gym_id_id", "gym_id", "id", unique=True),
    )
    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    gym_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), ForeignKey("gyms.id", ondelete="CASCADE"), nullable=False)
    member_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    trainer_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    plan_id: Mapped[UUID | None] = mapped_column(Uuid(as_uuid=True))
    session_title: Mapped[str] = mapped_column(String(160), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    scheduled_date: Mapped[date] = mapped_column(Date, nullable=False)
    start_time: Mapped[time] = mapped_column(Time, nullable=False)
    end_time: Mapped[time] = mapped_column(Time, nullable=False)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="scheduled")
    trainer_notes: Mapped[str | None] = mapped_column(Text)
    member_feedback: Mapped[str | None] = mapped_column(Text)
    cancellation_reason: Mapped[str | None] = mapped_column(Text)
    created_by: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now, server_default=func.now())


class SessionExerciseLog(Base):
    __tablename__ = "session_exercise_logs"
    __table_args__ = (
        CheckConstraint("completion_status IN ('completed','skipped','partial')", name="ck_session_log_status"),
        ForeignKeyConstraint(["gym_id", "session_id"], ["training_sessions.gym_id", "training_sessions.id"], ondelete="CASCADE", name="fk_session_log_gym_session"),
        Index("ix_session_logs_gym_session", "gym_id", "session_id"),
    )
    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    gym_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), ForeignKey("gyms.id", ondelete="CASCADE"), nullable=False)
    session_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    exercise_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), ForeignKey("exercises.id", ondelete="RESTRICT"), nullable=False)
    actual_sets: Mapped[int | None] = mapped_column()
    actual_reps: Mapped[int | None] = mapped_column()
    actual_weight: Mapped[Decimal | None] = mapped_column(Numeric(8, 2))
    weight_unit: Mapped[str | None] = mapped_column(String(8))
    actual_duration_seconds: Mapped[int | None] = mapped_column()
    actual_distance: Mapped[Decimal | None] = mapped_column(Numeric(8, 2))
    distance_unit: Mapped[str | None] = mapped_column(String(8))
    rpe: Mapped[Decimal | None] = mapped_column(Numeric(3, 1))
    notes: Mapped[str | None] = mapped_column(Text)
    completion_status: Mapped[str] = mapped_column(String(16), nullable=False)


class ProgressRecord(Base):
    __tablename__ = "progress_records"
    __table_args__ = (
        ForeignKeyConstraint(["gym_id", "member_id"], ["gym_members.gym_id", "gym_members.id"], ondelete="CASCADE", name="fk_progress_gym_member"),
        ForeignKeyConstraint(["gym_id", "recorded_by"], ["users.gym_id", "users.id"], ondelete="RESTRICT", name="fk_progress_gym_recorder"),
        Index("ix_progress_gym_member_date", "gym_id", "member_id", "recorded_date"),
        Index("uq_progress_records_gym_id_id", "gym_id", "id", unique=True),
    )
    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    gym_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), ForeignKey("gyms.id", ondelete="CASCADE"), nullable=False)
    member_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    recorded_date: Mapped[date] = mapped_column(Date, nullable=False)
    weight: Mapped[Decimal | None] = mapped_column(Numeric(8, 2))
    height: Mapped[Decimal | None] = mapped_column(Numeric(8, 2))
    bmi: Mapped[Decimal | None] = mapped_column(Numeric(5, 2))
    body_fat_percentage: Mapped[Decimal | None] = mapped_column(Numeric(5, 2))
    chest: Mapped[Decimal | None] = mapped_column(Numeric(8, 2))
    waist: Mapped[Decimal | None] = mapped_column(Numeric(8, 2))
    hip: Mapped[Decimal | None] = mapped_column(Numeric(8, 2))
    arm: Mapped[Decimal | None] = mapped_column(Numeric(8, 2))
    thigh: Mapped[Decimal | None] = mapped_column(Numeric(8, 2))
    calf: Mapped[Decimal | None] = mapped_column(Numeric(8, 2))
    weight_unit: Mapped[str | None] = mapped_column(String(8))
    measurement_unit: Mapped[str | None] = mapped_column(String(8))
    fitness_goal: Mapped[str | None] = mapped_column(String(160))
    notes: Mapped[str | None] = mapped_column(Text)
    recorded_by: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now, server_default=func.now())


class ProgressCorrection(Base):
    __tablename__ = "progress_corrections"
    __table_args__ = (
        ForeignKeyConstraint(["gym_id", "record_id"], ["progress_records.gym_id", "progress_records.id"], ondelete="CASCADE", name="fk_progress_correction_gym_record"),
        ForeignKeyConstraint(["gym_id", "corrected_by"], ["users.gym_id", "users.id"], ondelete="RESTRICT", name="fk_progress_correction_gym_user"),
        Index("ix_progress_corrections_gym_record", "gym_id", "record_id"),
    )
    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    gym_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), ForeignKey("gyms.id", ondelete="CASCADE"), nullable=False)
    record_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    corrected_by: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    correction_reason: Mapped[str] = mapped_column(Text, nullable=False)
    previous_values: Mapped[dict] = mapped_column(JSON, nullable=False)
    corrected_values: Mapped[dict] = mapped_column(JSON, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now, server_default=func.now())


class FitnessGoal(Base):
    __tablename__ = "fitness_goals"
    __table_args__ = (
        CheckConstraint("status IN ('active','achieved','paused','cancelled')", name="ck_fitness_goal_status"),
        CheckConstraint("target_date >= start_date", name="ck_fitness_goal_dates"),
        ForeignKeyConstraint(["gym_id", "member_id"], ["gym_members.gym_id", "gym_members.id"], ondelete="CASCADE", name="fk_fitness_goal_gym_member"),
        Index("ix_fitness_goals_gym_member_status", "gym_id", "member_id", "status"),
    )
    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    gym_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), ForeignKey("gyms.id", ondelete="CASCADE"), nullable=False)
    member_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    goal_type: Mapped[str] = mapped_column(String(32), nullable=False)
    starting_value: Mapped[Decimal | None] = mapped_column(Numeric(10, 2))
    target_value: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    current_value: Mapped[Decimal | None] = mapped_column(Numeric(10, 2))
    unit: Mapped[str] = mapped_column(String(8), nullable=False)
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    target_date: Mapped[date] = mapped_column(Date, nullable=False)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="active")
    notes: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now, server_default=func.now())
