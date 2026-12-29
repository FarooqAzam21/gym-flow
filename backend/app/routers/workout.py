from datetime import date
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import require_roles
from app.models.member import GymMember
from app.models.operations import StaffMember
from app.models.role import UserRole
from app.models.user import User
from app.models.workout import (
    Exercise,
    FitnessGoal,
    ProgressRecord,
    SessionExerciseLog,
    TrainingSession,
    WorkoutDay,
    WorkoutExercise,
    WorkoutPlan,
)
from app.schemas.workout import (
    ExerciseCreate,
    ExerciseListResponse,
    ExerciseResponse,
    ExerciseUpdate,
    FitnessGoalCreate,
    ProgressCorrectionCreate,
    ProgressRecordCreate,
    ProgressRecordResponse,
    SessionExerciseLogInput,
    SessionExerciseLogResponse,
    TrainingSessionCreate,
    TrainingSessionListResponse,
    TrainingSessionResponse,
    TrainingSessionUpdate,
    WorkoutDayResponse,
    WorkoutExerciseResponse,
    WorkoutPlanCreate,
    WorkoutPlanListResponse,
    WorkoutPlanResponse,
    WorkoutPlanUpdate,
)
from app.services.workout_service import (
    archive_exercise,
    archive_workout_plan,
    correct_progress,
    create_exercise,
    create_fitness_goal,
    create_progress,
    create_session,
    create_workout_plan,
    duplicate_workout_plan,
    get_exercise,
    get_session,
    get_workout_plan,
    list_exercises,
    list_sessions,
    list_workout_plans,
    log_session_exercises,
    update_exercise,
    update_session,
    update_workout_plan,
)

router = APIRouter(tags=["Workout and Personal Training"])
all_roles = require_roles(UserRole.OWNER, UserRole.MANAGER, UserRole.RECEPTIONIST, UserRole.TRAINER)
workout_roles = require_roles(UserRole.OWNER, UserRole.MANAGER, UserRole.TRAINER)


@router.post("/exercises", response_model=ExerciseResponse)
def exercise_create(payload: ExerciseCreate, user: User = Depends(workout_roles), db: Session = Depends(get_db)):
    return ExerciseResponse.model_validate(create_exercise(db, user.gym, user, payload))


@router.get("/exercises", response_model=ExerciseListResponse)
def exercise_list(
    search: str | None = None,
    muscle: str | None = None,
    equipment: str | None = None,
    difficulty: Literal["beginner", "intermediate", "advanced"] | None = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
    user: User = Depends(all_roles),
    db: Session = Depends(get_db),
):
    rows, total = list_exercises(db, user.gym_id, search, muscle, equipment, difficulty, page, page_size)
    return ExerciseListResponse(exercises=[ExerciseResponse.model_validate(row) for row in rows], total=total, page=page, page_size=page_size, total_pages=(total + page_size - 1) // page_size)


@router.get("/exercises/{exercise_id}", response_model=ExerciseResponse)
def exercise_detail(exercise_id: UUID, user: User = Depends(all_roles), db: Session = Depends(get_db)):
    return ExerciseResponse.model_validate(get_exercise(db, user.gym_id, exercise_id))


@router.patch("/exercises/{exercise_id}", response_model=ExerciseResponse)
def exercise_update(exercise_id: UUID, payload: ExerciseUpdate, user: User = Depends(workout_roles), db: Session = Depends(get_db)):
    return ExerciseResponse.model_validate(update_exercise(db, user.gym_id, user, exercise_id, payload))


@router.delete("/exercises/{exercise_id}", response_model=ExerciseResponse)
def exercise_archive(exercise_id: UUID, user: User = Depends(workout_roles), db: Session = Depends(get_db)):
    return ExerciseResponse.model_validate(archive_exercise(db, user.gym_id, user, exercise_id))


def _plan_response(db: Session, gym_id: UUID, plan: WorkoutPlan) -> WorkoutPlanResponse:
    member = db.scalar(select(GymMember).where(GymMember.gym_id == gym_id, GymMember.id == plan.member_id))
    trainer = db.scalar(select(StaffMember).where(StaffMember.gym_id == gym_id, StaffMember.id == plan.trainer_id))
    schedule: list[WorkoutDayResponse] = []
    days = db.scalars(select(WorkoutDay).where(WorkoutDay.gym_id == gym_id, WorkoutDay.plan_id == plan.id).order_by(WorkoutDay.week_number, WorkoutDay.day_of_week)).all()
    for day in days:
        exercises = []
        items = db.scalars(select(WorkoutExercise).where(WorkoutExercise.gym_id == gym_id, WorkoutExercise.day_id == day.id).order_by(WorkoutExercise.exercise_order)).all()
        for item in items:
            exercises.append(WorkoutExerciseResponse.model_validate(item))
        schedule.append(WorkoutDayResponse(
            id=day.id,
            gym_id=day.gym_id,
            plan_id=day.plan_id,
            week_number=day.week_number,
            day_of_week=day.day_of_week,
            title=day.title,
            is_rest_day=day.is_rest_day,
            notes=day.notes,
            exercises=exercises,
        ))
    return WorkoutPlanResponse(
        id=plan.id,
        gym_id=plan.gym_id,
        member_id=plan.member_id,
        trainer_id=plan.trainer_id,
        member_name=member.full_name if member else "Unknown member",
        trainer_name=f"{trainer.first_name} {trainer.last_name}" if trainer else "Unknown trainer",
        plan_name=plan.plan_name,
        description=plan.description,
        goal=plan.goal,
        difficulty=plan.difficulty,
        duration_weeks=plan.duration_weeks,
        start_date=plan.start_date,
        end_date=plan.end_date,
        status=plan.status,
        created_by=plan.created_by,
        created_at=plan.created_at,
        updated_at=plan.updated_at,
        archived_at=plan.archived_at,
        schedule=schedule,
    )


@router.post("/workout-plans", response_model=WorkoutPlanResponse)
def workout_plan_create(payload: WorkoutPlanCreate, user: User = Depends(workout_roles), db: Session = Depends(get_db)):
    plan = create_workout_plan(db, user.gym, user, payload)
    return _plan_response(db, user.gym_id, plan)


@router.get("/workout-plans", response_model=WorkoutPlanListResponse)
def workout_plan_list(
    member_id: UUID | None = None,
    trainer_id: UUID | None = None,
    status: str | None = None,
    search: str | None = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
    user: User = Depends(workout_roles),
    db: Session = Depends(get_db),
):
    rows, total = list_workout_plans(db, user.gym_id, member_id, trainer_id, status, search, page, page_size)
    return WorkoutPlanListResponse(plans=[_plan_response(db, user.gym_id, row) for row in rows], total=total, page=page, page_size=page_size, total_pages=(total + page_size - 1) // page_size)


@router.get("/workout-plans/{plan_id}", response_model=WorkoutPlanResponse)
def workout_plan_detail(plan_id: UUID, user: User = Depends(workout_roles), db: Session = Depends(get_db)):
    plan = get_workout_plan(db, user.gym_id, plan_id)
    return _plan_response(db, user.gym_id, plan)


@router.patch("/workout-plans/{plan_id}", response_model=WorkoutPlanResponse)
def workout_plan_update(plan_id: UUID, payload: WorkoutPlanUpdate, user: User = Depends(workout_roles), db: Session = Depends(get_db)):
    plan = update_workout_plan(db, user.gym, user, plan_id, payload)
    return _plan_response(db, user.gym_id, plan)


@router.post("/workout-plans/{plan_id}/duplicate", response_model=WorkoutPlanResponse)
def workout_plan_duplicate(plan_id: UUID, user: User = Depends(workout_roles), db: Session = Depends(get_db)):
    plan = duplicate_workout_plan(db, user.gym, user, plan_id)
    return _plan_response(db, user.gym_id, plan)


@router.delete("/workout-plans/{plan_id}", response_model=WorkoutPlanResponse)
def workout_plan_archive(plan_id: UUID, user: User = Depends(workout_roles), db: Session = Depends(get_db)):
    plan = archive_workout_plan(db, user.gym_id, user, plan_id)
    return _plan_response(db, user.gym_id, plan)


def _session_response(db: Session, gym_id: UUID, session: TrainingSession) -> TrainingSessionResponse:
    member = db.scalar(select(GymMember).where(GymMember.gym_id == gym_id, GymMember.id == session.member_id))
    trainer = db.scalar(select(StaffMember).where(StaffMember.gym_id == gym_id, StaffMember.id == session.trainer_id))
    logs = []
    for log in db.scalars(select(SessionExerciseLog).where(SessionExerciseLog.gym_id == gym_id, SessionExerciseLog.session_id == session.id)).all():
        exercise = db.scalar(select(Exercise).where(Exercise.id == log.exercise_id))
        logs.append(SessionExerciseLogResponse(
            id=log.id,
            gym_id=log.gym_id,
            session_id=log.session_id,
            exercise_id=log.exercise_id,
            exercise_name=exercise.name if exercise else "Unknown exercise",
            actual_sets=log.actual_sets,
            actual_reps=log.actual_reps,
            actual_weight=log.actual_weight,
            weight_unit=log.weight_unit,
            actual_duration_seconds=log.actual_duration_seconds,
            actual_distance=log.actual_distance,
            distance_unit=log.distance_unit,
            rpe=log.rpe,
            notes=log.notes,
            completion_status=log.completion_status,
        ))
    return TrainingSessionResponse(
        id=session.id,
        gym_id=session.gym_id,
        member_id=session.member_id,
        trainer_id=session.trainer_id,
        plan_id=session.plan_id,
        member_name=member.full_name if member else "Unknown member",
        trainer_name=f"{trainer.first_name} {trainer.last_name}" if trainer else "Unknown trainer",
        session_title=session.session_title,
        description=session.description,
        scheduled_date=session.scheduled_date,
        start_time=session.start_time,
        end_time=session.end_time,
        status=session.status,
        trainer_notes=session.trainer_notes,
        member_feedback=session.member_feedback,
        cancellation_reason=session.cancellation_reason,
        created_by=session.created_by,
        created_at=session.created_at,
        updated_at=session.updated_at,
        exercise_logs=logs,
    )


@router.post("/training-sessions", response_model=TrainingSessionResponse)
def training_session_create(payload: TrainingSessionCreate, user: User = Depends(require_roles(UserRole.OWNER, UserRole.MANAGER, UserRole.TRAINER, UserRole.RECEPTIONIST)), db: Session = Depends(get_db)):
    session = create_session(db, user.gym, user, payload)
    return _session_response(db, user.gym_id, session)


@router.get("/training-sessions", response_model=TrainingSessionListResponse)
def training_session_list(
    trainer_id: UUID | None = None,
    member_id: UUID | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
    status: str | None = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
    user: User = Depends(all_roles),
    db: Session = Depends(get_db),
):
    rows, total = list_sessions(db, user.gym_id, trainer_id, member_id, date_from, date_to, status, page, page_size)
    return TrainingSessionListResponse(sessions=[_session_response(db, user.gym_id, row) for row in rows], total=total, page=page, page_size=page_size, total_pages=(total + page_size - 1) // page_size)


@router.get("/training-sessions/{session_id}", response_model=TrainingSessionResponse)
def training_session_detail(session_id: UUID, user: User = Depends(all_roles), db: Session = Depends(get_db)):
    return _session_response(db, user.gym_id, get_session(db, user.gym_id, session_id))


@router.patch("/training-sessions/{session_id}", response_model=TrainingSessionResponse)
def training_session_update(session_id: UUID, payload: TrainingSessionUpdate, user: User = Depends(require_roles(UserRole.OWNER, UserRole.MANAGER, UserRole.TRAINER, UserRole.RECEPTIONIST)), db: Session = Depends(get_db)):
    return _session_response(db, user.gym_id, update_session(db, user.gym, user, session_id, payload))


@router.post("/training-sessions/{session_id}/exercise-logs")
def training_session_logs(session_id: UUID, logs: list[SessionExerciseLogInput], user: User = Depends(workout_roles), db: Session = Depends(get_db)):
    rows = log_session_exercises(db, user.gym, user, session_id, logs)
    return {"logs": [SessionExerciseLogResponse.model_validate(row) for row in rows]}


def _progress_response(db: Session, gym_id: UUID, record: ProgressRecord) -> ProgressRecordResponse:
    member = db.scalar(select(GymMember).where(GymMember.gym_id == gym_id, GymMember.id == record.member_id))
    return ProgressRecordResponse(
        id=record.id, gym_id=record.gym_id, member_id=record.member_id,
        member_name=member.full_name if member else "Unknown member",
        recorded_date=record.recorded_date, weight=record.weight, height=record.height,
        bmi=record.bmi, body_fat_percentage=record.body_fat_percentage,
        chest=record.chest, waist=record.waist, hip=record.hip, arm=record.arm,
        thigh=record.thigh, calf=record.calf, weight_unit=record.weight_unit,
        measurement_unit=record.measurement_unit, fitness_goal=record.fitness_goal,
        notes=record.notes, recorded_by=record.recorded_by, created_at=record.created_at,
    )


@router.post("/member-progress", response_model=ProgressRecordResponse)
def progress_create(payload: ProgressRecordCreate, user: User = Depends(workout_roles), db: Session = Depends(get_db)):
    record = create_progress(db, user.gym, user, payload)
    return _progress_response(db, user.gym_id, record)


@router.get("/member-progress")
def progress_list(
    member_id: UUID | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
    user: User = Depends(require_roles(UserRole.OWNER, UserRole.MANAGER, UserRole.TRAINER)),
    db: Session = Depends(get_db),
):
    if date_from and date_to and date_from > date_to:
        raise HTTPException(status_code=422, detail="date_from must not be after date_to.")
    query = select(ProgressRecord).where(ProgressRecord.gym_id == user.gym_id)
    if member_id:
        query = query.where(ProgressRecord.member_id == member_id)
    if date_from:
        query = query.where(ProgressRecord.recorded_date >= date_from)
    if date_to:
        query = query.where(ProgressRecord.recorded_date <= date_to)
    total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
    rows = db.scalars(query.order_by(ProgressRecord.recorded_date.desc()).offset((page - 1) * page_size).limit(page_size)).all()
    return {"records": [_progress_response(db, user.gym_id, row) for row in rows], "total": total, "page": page, "page_size": page_size, "total_pages": (total + page_size - 1) // page_size}


@router.post("/member-progress/{record_id}/correct", response_model=ProgressRecordResponse)
def progress_correct(record_id: UUID, payload: ProgressCorrectionCreate, user: User = Depends(require_roles(UserRole.OWNER, UserRole.MANAGER)), db: Session = Depends(get_db)):
    record = correct_progress(db, user.gym, user, record_id, payload)
    return _progress_response(db, user.gym_id, record)


@router.post("/member-progress/goals")
def fitness_goal_create(payload: FitnessGoalCreate, user: User = Depends(workout_roles), db: Session = Depends(get_db)):
    goal = create_fitness_goal(db, user.gym, user, payload)
    return {"goal": goal}
