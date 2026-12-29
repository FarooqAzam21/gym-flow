from __future__ import annotations

from datetime import UTC, date, datetime, time, timedelta
from decimal import Decimal
from math import ceil
from uuid import UUID, uuid4

from fastapi import HTTPException
from sqlalchemy import and_, func, or_, select
from sqlalchemy.orm import Session

from app.models.gym import Gym
from app.models.member import GymMember
from app.models.operations import StaffMember, TrainerMemberAssignment
from app.models.role import UserRole
from app.models.user import User
from app.models.workout import (
    Exercise,
    FitnessGoal,
    ProgressCorrection,
    ProgressRecord,
    SessionExerciseLog,
    TrainingSession,
    WorkoutDay,
    WorkoutExercise,
    WorkoutPlan,
)
from app.schemas.workout import (
    ExerciseCreate,
    ExerciseUpdate,
    FitnessGoalCreate,
    ProgressCorrectionCreate,
    ProgressRecordCreate,
    SessionExerciseLogInput,
    TrainingSessionCreate,
    TrainingSessionUpdate,
    WorkoutPlanCreate,
    WorkoutPlanUpdate,
)


def _trainer_for_user(db: Session, gym_id: UUID, user: User) -> StaffMember | None:
    return db.scalar(
        select(StaffMember).where(
            StaffMember.gym_id == gym_id,
            or_(StaffMember.linked_user_id == user.id, StaffMember.email == user.email),
        )
    )


def _can_manage_member(db: Session, user: User, member_id: UUID, trainer_id: UUID | None = None) -> None:
    if user.role in (UserRole.OWNER, UserRole.MANAGER):
        return
    if user.role == UserRole.TRAINER:
        trainer = _trainer_for_user(db, user.gym_id, user)
        if trainer is None:
            raise HTTPException(status_code=403, detail="No staff trainer profile is linked to this account.")
        if trainer_id is not None and trainer_id != trainer.id:
            raise HTTPException(status_code=403, detail="Trainers may only manage their own plans and sessions.")
        assignment = db.scalar(
            select(TrainerMemberAssignment).where(
                TrainerMemberAssignment.gym_id == user.gym_id,
                TrainerMemberAssignment.trainer_id == trainer.id,
                TrainerMemberAssignment.member_id == member_id,
                TrainerMemberAssignment.status == "active",
            )
        )
        if assignment is None:
            raise HTTPException(status_code=403, detail="Member is not assigned to this trainer.")
        return
    if user.role == UserRole.RECEPTIONIST:
        raise HTTPException(status_code=403, detail="Receptionists cannot manage private workout plans or progress.")
    raise HTTPException(status_code=403, detail="This role cannot manage workout records.")


def create_exercise(db: Session, gym: Gym, user: User, payload: ExerciseCreate) -> Exercise:
    if user.role not in (UserRole.OWNER, UserRole.MANAGER, UserRole.TRAINER):
        raise HTTPException(status_code=403, detail="Permission denied.")
    exercise = Exercise(gym_id=gym.id, created_by=user.id, **payload.model_dump())
    db.add(exercise)
    db.commit()
    db.refresh(exercise)
    return exercise


def list_exercises(db: Session, gym_id: UUID, search: str | None, muscle: str | None, equipment: str | None, difficulty: str | None, page: int, page_size: int):
    query = select(Exercise).where(
        Exercise.archived_at.is_(None),
        or_(Exercise.gym_id == gym_id, Exercise.gym_id.is_(None)),
    )
    if search:
        query = query.where(or_(Exercise.name.ilike(f"%{search}%"), Exercise.description.ilike(f"%{search}%")))
    if muscle:
        query = query.where(Exercise.primary_muscle_group == muscle)
    if equipment:
        query = query.where(Exercise.equipment == equipment)
    if difficulty:
        query = query.where(Exercise.difficulty == difficulty)
    total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
    rows = db.scalars(query.order_by(Exercise.name.asc()).offset((page - 1) * page_size).limit(page_size)).all()
    return list(rows), total


def get_exercise(db: Session, gym_id: UUID, exercise_id: UUID) -> Exercise:
    exercise = db.scalar(select(Exercise).where(Exercise.id == exercise_id, or_(Exercise.gym_id == gym_id, Exercise.gym_id.is_(None)), Exercise.archived_at.is_(None)))
    if exercise is None:
        raise HTTPException(status_code=404, detail="Exercise not found.")
    return exercise


def update_exercise(db: Session, gym_id: UUID, user: User, exercise_id: UUID, payload: ExerciseUpdate) -> Exercise:
    exercise = get_exercise(db, gym_id, exercise_id)
    if exercise.gym_id is None:
        raise HTTPException(status_code=403, detail="Shared exercises are read-only.")
    if user.role not in (UserRole.OWNER, UserRole.MANAGER, UserRole.TRAINER):
        raise HTTPException(status_code=403, detail="Permission denied.")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(exercise, key, value)
    db.commit()
    db.refresh(exercise)
    return exercise


def archive_exercise(db: Session, gym_id: UUID, user: User, exercise_id: UUID) -> Exercise:
    exercise = get_exercise(db, gym_id, exercise_id)
    if exercise.gym_id is None:
        raise HTTPException(status_code=403, detail="Shared exercises are read-only.")
    if user.role not in (UserRole.OWNER, UserRole.MANAGER, UserRole.TRAINER):
        raise HTTPException(status_code=403, detail="Permission denied.")
    exercise.archived_at = datetime.now(UTC)
    db.commit()
    db.refresh(exercise)
    return exercise


def _plan_names(db: Session, gym_id: UUID, plan: WorkoutPlan) -> tuple[str, str]:
    member = db.scalar(select(GymMember).where(GymMember.gym_id == gym_id, GymMember.id == plan.member_id))
    trainer = db.scalar(select(StaffMember).where(StaffMember.gym_id == gym_id, StaffMember.id == plan.trainer_id))
    return member.full_name if member else "Unknown member", f"{trainer.first_name} {trainer.last_name}" if trainer else "Unknown trainer"


def _replace_schedule(db: Session, gym: Gym, plan: WorkoutPlan, schedule: list) -> None:
    db.query(WorkoutDay).filter(WorkoutDay.gym_id == gym.id, WorkoutDay.plan_id == plan.id).delete(synchronize_session=False)
    db.flush()
    for day_payload in schedule:
        day = WorkoutDay(
            gym_id=gym.id,
            plan_id=plan.id,
            week_number=day_payload.week_number,
            day_of_week=day_payload.day_of_week,
            title=day_payload.title,
            is_rest_day=day_payload.is_rest_day,
            notes=day_payload.notes,
        )
        db.add(day)
        db.flush()
        for item in day_payload.exercises:
            exercise = get_exercise(db, gym.id, item.exercise_id)
            db.add(WorkoutExercise(gym_id=gym.id, plan_id=plan.id, day_id=day.id, **item.model_dump()))


def create_workout_plan(db: Session, gym: Gym, user: User, payload: WorkoutPlanCreate):
    member = db.scalar(select(GymMember).where(GymMember.gym_id == gym.id, GymMember.id == payload.member_id))
    if member is None:
        raise HTTPException(status_code=404, detail="Member not found.")
    trainer = db.scalar(select(StaffMember).where(StaffMember.gym_id == gym.id, StaffMember.id == payload.trainer_id))
    if trainer is None:
        raise HTTPException(status_code=404, detail="Trainer not found.")
    _can_manage_member(db, user, payload.member_id, payload.trainer_id)
    end_date = payload.end_date or payload.start_date + timedelta(weeks=payload.duration_weeks)
    if end_date < payload.start_date:
        raise HTTPException(status_code=422, detail="End date cannot be before start date.")
    plan = WorkoutPlan(
        gym_id=gym.id,
        created_by=user.id,
        member_id=payload.member_id,
        trainer_id=payload.trainer_id,
        plan_name=payload.plan_name,
        description=payload.description,
        goal=payload.goal,
        difficulty=payload.difficulty,
        duration_weeks=payload.duration_weeks,
        start_date=payload.start_date,
        end_date=end_date,
        status=payload.status,
    )
    db.add(plan)
    db.flush()
    _replace_schedule(db, gym, plan, payload.schedule)
    db.commit()
    db.refresh(plan)
    return get_workout_plan(db, gym.id, plan.id)


def get_workout_plan(db: Session, gym_id: UUID, plan_id: UUID):
    plan = db.scalar(select(WorkoutPlan).where(WorkoutPlan.gym_id == gym_id, WorkoutPlan.id == plan_id, WorkoutPlan.archived_at.is_(None)))
    if plan is None:
        raise HTTPException(status_code=404, detail="Workout plan not found.")
    return plan


def list_workout_plans(db: Session, gym_id: UUID, member_id: UUID | None, trainer_id: UUID | None, status: str | None, search: str | None, page: int, page_size: int):
    query = select(WorkoutPlan).where(WorkoutPlan.gym_id == gym_id, WorkoutPlan.archived_at.is_(None))
    if member_id:
        query = query.where(WorkoutPlan.member_id == member_id)
    if trainer_id:
        query = query.where(WorkoutPlan.trainer_id == trainer_id)
    if status:
        query = query.where(WorkoutPlan.status == status)
    if search:
        query = query.where(WorkoutPlan.plan_name.ilike(f"%{search}%"))
    total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
    rows = db.scalars(query.order_by(WorkoutPlan.created_at.desc()).offset((page - 1) * page_size).limit(page_size)).all()
    return list(rows), total


def update_workout_plan(db: Session, gym: Gym, user: User, plan_id: UUID, payload: WorkoutPlanUpdate):
    plan = get_workout_plan(db, gym.id, plan_id)
    _can_manage_member(db, user, payload.member_id or plan.member_id, payload.trainer_id or plan.trainer_id)
    data = payload.model_dump(exclude_unset=True)
    schedule = data.pop("schedule", None)
    for key, value in data.items():
        setattr(plan, key, value)
    if not payload.end_date and payload.duration_weeks:
        plan.end_date = plan.start_date + timedelta(weeks=plan.duration_weeks)
    if plan.end_date < plan.start_date:
        raise HTTPException(status_code=422, detail="End date cannot be before start date.")
    if schedule is not None:
        from app.schemas.workout import WorkoutDayInput
        _replace_schedule(db, gym, plan, [WorkoutDayInput.model_validate(item) for item in schedule])
    db.commit()
    db.refresh(plan)
    return plan


def duplicate_workout_plan(db: Session, gym: Gym, user: User, plan_id: UUID):
    source = get_workout_plan(db, gym.id, plan_id)
    _can_manage_member(db, user, source.member_id, source.trainer_id)
    copy = WorkoutPlan(
        gym_id=gym.id,
        member_id=source.member_id,
        trainer_id=source.trainer_id,
        plan_name=f"{source.plan_name} (Copy)",
        description=source.description,
        goal=source.goal,
        difficulty=source.difficulty,
        duration_weeks=source.duration_weeks,
        start_date=source.start_date,
        end_date=source.end_date,
        status="draft",
        created_by=user.id,
    )
    db.add(copy)
    db.flush()
    for day in db.scalars(select(WorkoutDay).where(WorkoutDay.gym_id == gym.id, WorkoutDay.plan_id == source.id)).all():
        new_day = WorkoutDay(gym_id=gym.id, plan_id=copy.id, week_number=day.week_number, day_of_week=day.day_of_week, title=day.title, is_rest_day=day.is_rest_day, notes=day.notes)
        db.add(new_day)
        db.flush()
        for item in db.scalars(select(WorkoutExercise).where(WorkoutExercise.gym_id == gym.id, WorkoutExercise.day_id == day.id)).all():
            db.add(WorkoutExercise(gym_id=gym.id, plan_id=copy.id, day_id=new_day.id, exercise_id=item.exercise_id, exercise_order=item.exercise_order, sets=item.sets, repetitions=item.repetitions, weight_target=item.weight_target, weight_unit=item.weight_unit, duration_seconds=item.duration_seconds, distance=item.distance, distance_unit=item.distance_unit, rest_seconds=item.rest_seconds, target_rpe=item.target_rpe, notes=item.notes))
    db.commit()
    db.refresh(copy)
    return copy


def archive_workout_plan(db: Session, gym_id: UUID, user: User, plan_id: UUID):
    plan = get_workout_plan(db, gym_id, plan_id)
    _can_manage_member(db, user, plan.member_id, plan.trainer_id)
    plan.status = "archived"
    plan.archived_at = datetime.now(UTC)
    db.commit()
    db.refresh(plan)
    return plan


def create_session(db: Session, gym: Gym, user: User, payload: TrainingSessionCreate):
    if payload.end_time <= payload.start_time:
        raise HTTPException(status_code=422, detail="End time must be after start time.")
    _can_manage_member(db, user, payload.member_id, payload.trainer_id)
    overlap = db.scalar(
        select(TrainingSession).where(
            TrainingSession.gym_id == gym.id,
            TrainingSession.trainer_id == payload.trainer_id,
            TrainingSession.scheduled_date == payload.scheduled_date,
            TrainingSession.status.in_(("scheduled", "confirmed", "in_progress")),
            TrainingSession.start_time < payload.end_time,
            TrainingSession.end_time > payload.start_time,
        )
    )
    if overlap:
        raise HTTPException(status_code=409, detail="Trainer already has an overlapping session.")
    session = TrainingSession(gym_id=gym.id, created_by=user.id, **payload.model_dump())
    db.add(session)
    db.commit()
    db.refresh(session)
    return session


def get_session(db: Session, gym_id: UUID, session_id: UUID):
    session = db.scalar(select(TrainingSession).where(TrainingSession.gym_id == gym_id, TrainingSession.id == session_id))
    if session is None:
        raise HTTPException(status_code=404, detail="Training session not found.")
    return session


def update_session(db: Session, gym: Gym, user: User, session_id: UUID, payload: TrainingSessionUpdate):
    session = get_session(db, gym.id, session_id)
    if session.status == "completed":
        raise HTTPException(status_code=409, detail="Completed sessions cannot be silently edited.")
    member_id = payload.member_id or session.member_id
    trainer_id = payload.trainer_id or session.trainer_id
    _can_manage_member(db, user, member_id, trainer_id)
    data = payload.model_dump(exclude_unset=True)
    for key, value in data.items():
        setattr(session, key, value)
    if session.end_time <= session.start_time:
        raise HTTPException(status_code=422, detail="End time must be after start_time.")
    overlap = db.scalar(
        select(TrainingSession).where(
            TrainingSession.gym_id == gym.id,
            TrainingSession.trainer_id == session.trainer_id,
            TrainingSession.scheduled_date == session.scheduled_date,
            TrainingSession.id != session.id,
            TrainingSession.status.in_(("scheduled", "confirmed", "in_progress")),
            TrainingSession.start_time < session.end_time,
            TrainingSession.end_time > session.start_time,
        )
    )
    if overlap:
        raise HTTPException(status_code=409, detail="Trainer already has an overlapping session.")
    db.commit()
    db.refresh(session)
    return session


def list_sessions(db: Session, gym_id: UUID, trainer_id: UUID | None, member_id: UUID | None, date_from: date | None, date_to: date | None, status: str | None, page: int, page_size: int):
    query = select(TrainingSession).where(TrainingSession.gym_id == gym_id)
    if trainer_id:
        query = query.where(TrainingSession.trainer_id == trainer_id)
    if member_id:
        query = query.where(TrainingSession.member_id == member_id)
    if date_from:
        query = query.where(TrainingSession.scheduled_date >= date_from)
    if date_to:
        query = query.where(TrainingSession.scheduled_date <= date_to)
    if status:
        query = query.where(TrainingSession.status == status)
    total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
    rows = db.scalars(query.order_by(TrainingSession.scheduled_date.desc(), TrainingSession.start_time.desc()).offset((page - 1) * page_size).limit(page_size)).all()
    return list(rows), total


def log_session_exercises(db: Session, gym: Gym, user: User, session_id: UUID, logs: list[SessionExerciseLogInput]):
    session = get_session(db, gym.id, session_id)
    if session.status == "completed":
        raise HTTPException(status_code=409, detail="Completed session exercise logs cannot be silently edited.")
    _can_manage_member(db, user, session.member_id, session.trainer_id)
    for log in logs:
        get_exercise(db, gym.id, log.exercise_id)
        db.add(SessionExerciseLog(gym_id=gym.id, session_id=session.id, **log.model_dump()))
    db.commit()
    return db.scalars(select(SessionExerciseLog).where(SessionExerciseLog.gym_id == gym.id, SessionExerciseLog.session_id == session.id)).all()


def create_progress(db: Session, gym: Gym, user: User, payload: ProgressRecordCreate):
    if user.role not in (UserRole.OWNER, UserRole.MANAGER, UserRole.TRAINER):
        raise HTTPException(status_code=403, detail="You cannot record member progress.")
    _can_manage_member(db, user, payload.member_id)
    bmi = None
    if payload.weight and payload.height:
        height_m = payload.height / Decimal("100") if (payload.measurement_unit or "cm") == "cm" else payload.height * Decimal("0.0254")
        weight_kg = payload.weight if (payload.weight_unit or "kg") == "kg" else payload.weight * Decimal("0.45359237")
        if height_m > 0:
            bmi = (weight_kg / (height_m * height_m)).quantize(Decimal("0.01"))
    record = ProgressRecord(gym_id=gym.id, recorded_by=user.id, bmi=bmi, **payload.model_dump())
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


def correct_progress(db: Session, gym: Gym, user: User, record_id: UUID, payload: ProgressCorrectionCreate):
    if user.role not in (UserRole.OWNER, UserRole.MANAGER):
        raise HTTPException(status_code=403, detail="Only owner or manager may correct progress records.")
    record = db.scalar(select(ProgressRecord).where(ProgressRecord.gym_id == gym.id, ProgressRecord.id == record_id))
    if record is None:
        raise HTTPException(status_code=404, detail="Progress record not found.")
    previous = {
        key: str(getattr(record, key)) if getattr(record, key) is not None else None
        for key in ("weight", "height", "bmi", "body_fat_percentage", "chest", "waist", "hip", "arm", "thigh", "calf")
    }
    allowed = set(previous) | {"recorded_date", "weight_unit", "measurement_unit", "fitness_goal", "notes"}
    for key, value in payload.corrected_values.items():
        if key not in allowed:
            raise HTTPException(status_code=422, detail=f"Invalid correction field: {key}")
        setattr(record, key, value)
    correction = ProgressCorrection(gym_id=gym.id, record_id=record.id, corrected_by=user.id, correction_reason=payload.correction_reason, previous_values=previous, corrected_values=payload.corrected_values)
    db.add(correction)
    db.commit()
    db.refresh(record)
    return record


def create_fitness_goal(db: Session, gym: Gym, user: User, payload: FitnessGoalCreate):
    if user.role not in (UserRole.OWNER, UserRole.MANAGER, UserRole.TRAINER):
        raise HTTPException(status_code=403, detail="Permission denied.")
    _can_manage_member(db, user, payload.member_id)
    if payload.target_date < payload.start_date:
        raise HTTPException(status_code=422, detail="Target date cannot be before start date.")
    goal = FitnessGoal(gym_id=gym.id, status="active", **payload.model_dump())
    db.add(goal)
    db.commit()
    db.refresh(goal)
    return goal
