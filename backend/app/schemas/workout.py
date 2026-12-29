from datetime import date, datetime, time
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

Notes = Annotated[str, StringConstraints(strip_whitespace=True, max_length=2000)]


class ExerciseCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=1, max_length=160)
    description: Notes | None = None
    instructions: Notes | None = None
    primary_muscle_group: str = Field(min_length=1, max_length=32)
    secondary_muscle_groups: list[str] = Field(default_factory=list)
    equipment: str = "Other"
    exercise_category: str = Field(min_length=1, max_length=32)
    difficulty: Literal["beginner", "intermediate", "advanced"] = "beginner"
    exercise_type: str = "strength"
    video_url: str | None = Field(default=None, max_length=2048)
    image_url: str | None = Field(default=None, max_length=2048)
    media_metadata: dict | None = None
    safety_instructions: Notes | None = None


class ExerciseUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str | None = Field(default=None, min_length=1, max_length=160)
    description: Notes | None = None
    instructions: Notes | None = None
    primary_muscle_group: str | None = None
    secondary_muscle_groups: list[str] | None = None
    equipment: str | None = None
    exercise_category: str | None = None
    difficulty: Literal["beginner", "intermediate", "advanced"] | None = None
    exercise_type: str | None = None
    video_url: str | None = Field(default=None, max_length=2048)
    image_url: str | None = Field(default=None, max_length=2048)
    media_metadata: dict | None = None
    safety_instructions: Notes | None = None


class ExerciseResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    gym_id: UUID | None
    name: str
    description: str | None
    instructions: str | None
    primary_muscle_group: str
    secondary_muscle_groups: list[str]
    equipment: str
    exercise_category: str
    difficulty: str
    exercise_type: str
    video_url: str | None
    image_url: str | None
    media_metadata: dict | None
    safety_instructions: str | None
    created_by: UUID | None
    created_at: datetime
    updated_at: datetime
    archived_at: datetime | None


class ExerciseListResponse(BaseModel):
    exercises: list[ExerciseResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class WorkoutExerciseInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    exercise_id: UUID
    exercise_order: int = Field(ge=1)
    sets: int | None = Field(default=None, ge=0)
    repetitions: int | None = Field(default=None, ge=0)
    weight_target: Decimal | None = Field(default=None, ge=0)
    weight_unit: str | None = None
    duration_seconds: int | None = Field(default=None, ge=0)
    distance: Decimal | None = Field(default=None, ge=0)
    distance_unit: str | None = None
    rest_seconds: int | None = Field(default=None, ge=0)
    target_rpe: Decimal | None = Field(default=None, ge=0, le=10)
    notes: Notes | None = None


class WorkoutDayInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    week_number: int = Field(ge=1)
    day_of_week: Literal["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
    title: str | None = None
    is_rest_day: bool = False
    notes: Notes | None = None
    exercises: list[WorkoutExerciseInput] = Field(default_factory=list)


class WorkoutPlanCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    member_id: UUID
    trainer_id: UUID
    plan_name: str = Field(min_length=1, max_length=160)
    description: Notes | None = None
    goal: Literal["Weight Loss", "Muscle Gain", "Strength", "Endurance", "General Fitness", "Rehabilitation"]
    difficulty: Literal["beginner", "intermediate", "advanced"] = "beginner"
    duration_weeks: int = Field(ge=1, le=520)
    start_date: date
    end_date: date | None = None
    status: Literal["draft", "active", "inactive"] = "draft"
    schedule: list[WorkoutDayInput] = Field(default_factory=list)


class WorkoutPlanUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    member_id: UUID | None = None
    trainer_id: UUID | None = None
    plan_name: str | None = Field(default=None, min_length=1, max_length=160)
    description: Notes | None = None
    goal: Literal["Weight Loss", "Muscle Gain", "Strength", "Endurance", "General Fitness", "Rehabilitation"] | None = None
    difficulty: Literal["beginner", "intermediate", "advanced"] | None = None
    duration_weeks: int | None = Field(default=None, ge=1, le=520)
    start_date: date | None = None
    end_date: date | None = None
    status: Literal["draft", "active", "inactive", "completed"] | None = None
    schedule: list[WorkoutDayInput] | None = None


class WorkoutExerciseResponse(WorkoutExerciseInput):
    model_config = ConfigDict(from_attributes=True)
    id: UUID


class WorkoutDayResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    gym_id: UUID
    plan_id: UUID
    week_number: int
    day_of_week: str
    title: str | None
    is_rest_day: bool
    notes: str | None
    exercises: list[WorkoutExerciseResponse] = Field(default_factory=list)


class WorkoutPlanResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    gym_id: UUID
    member_id: UUID
    trainer_id: UUID
    member_name: str
    trainer_name: str
    plan_name: str
    description: str | None
    goal: str
    difficulty: str
    duration_weeks: int
    start_date: date
    end_date: date
    status: str
    created_by: UUID
    created_at: datetime
    updated_at: datetime
    archived_at: datetime | None
    schedule: list[WorkoutDayResponse] = Field(default_factory=list)


class WorkoutPlanListResponse(BaseModel):
    plans: list[WorkoutPlanResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class TrainingSessionCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    member_id: UUID
    trainer_id: UUID
    plan_id: UUID | None = None
    session_title: str = Field(min_length=1, max_length=160)
    description: Notes | None = None
    scheduled_date: date
    start_time: time
    end_time: time


class TrainingSessionUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    member_id: UUID | None = None
    trainer_id: UUID | None = None
    plan_id: UUID | None = None
    session_title: str | None = Field(default=None, min_length=1, max_length=160)
    description: Notes | None = None
    scheduled_date: date | None = None
    start_time: time | None = None
    end_time: time | None = None
    status: Literal["scheduled", "confirmed", "in_progress", "completed", "cancelled", "no_show"] | None = None
    trainer_notes: Notes | None = None
    member_feedback: Notes | None = None
    cancellation_reason: Notes | None = None


class SessionExerciseLogInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    exercise_id: UUID
    actual_sets: int | None = Field(default=None, ge=0)
    actual_reps: int | None = Field(default=None, ge=0)
    actual_weight: Decimal | None = Field(default=None, ge=0)
    weight_unit: str | None = None
    actual_duration_seconds: int | None = Field(default=None, ge=0)
    actual_distance: Decimal | None = Field(default=None, ge=0)
    distance_unit: str | None = None
    rpe: Decimal | None = Field(default=None, ge=0, le=10)
    notes: Notes | None = None
    completion_status: Literal["completed", "skipped", "partial"]


class SessionExerciseLogResponse(SessionExerciseLogInput):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    gym_id: UUID
    session_id: UUID
    exercise_name: str = ""


class TrainingSessionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    gym_id: UUID
    member_id: UUID
    trainer_id: UUID
    plan_id: UUID | None
    member_name: str
    trainer_name: str
    session_title: str
    description: str | None
    scheduled_date: date
    start_time: time
    end_time: time
    status: str
    trainer_notes: str | None
    member_feedback: str | None
    cancellation_reason: str | None
    created_by: UUID
    created_at: datetime
    updated_at: datetime
    exercise_logs: list[SessionExerciseLogResponse] = Field(default_factory=list)


class TrainingSessionListResponse(BaseModel):
    sessions: list[TrainingSessionResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class ProgressRecordCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    member_id: UUID
    recorded_date: date
    weight: Decimal | None = Field(default=None, gt=0)
    height: Decimal | None = Field(default=None, gt=0)
    body_fat_percentage: Decimal | None = Field(default=None, ge=0, le=100)
    chest: Decimal | None = Field(default=None, ge=0)
    waist: Decimal | None = Field(default=None, ge=0)
    hip: Decimal | None = Field(default=None, ge=0)
    arm: Decimal | None = Field(default=None, ge=0)
    thigh: Decimal | None = Field(default=None, ge=0)
    calf: Decimal | None = Field(default=None, ge=0)
    weight_unit: Literal["kg", "lbs"] | None = None
    measurement_unit: Literal["cm", "inches"] | None = None
    fitness_goal: str | None = None
    notes: Notes | None = None


class ProgressRecordResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    gym_id: UUID
    member_id: UUID
    member_name: str
    recorded_date: date
    weight: Decimal | None
    height: Decimal | None
    bmi: Decimal | None
    body_fat_percentage: Decimal | None
    chest: Decimal | None
    waist: Decimal | None
    hip: Decimal | None
    arm: Decimal | None
    thigh: Decimal | None
    calf: Decimal | None
    weight_unit: str | None
    measurement_unit: str | None
    fitness_goal: str | None
    notes: str | None
    recorded_by: UUID
    created_at: datetime


class ProgressCorrectionCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    correction_reason: Notes
    corrected_values: dict


class FitnessGoalCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    member_id: UUID
    goal_type: str = Field(min_length=1, max_length=32)
    starting_value: Decimal | None = None
    target_value: Decimal
    current_value: Decimal | None = None
    unit: str = Field(min_length=1, max_length=8)
    start_date: date
    target_date: date
    notes: Notes | None = None
