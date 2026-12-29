from __future__ import annotations

import csv
import secrets
from calendar import monthrange
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal
from io import StringIO
from math import ceil
from uuid import UUID, uuid4

from fastapi import HTTPException, status
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.attendance import Attendance
from app.models.gym import Gym
from app.models.member import GymMember
from app.models.membership import Membership
from app.models.operations import (
    GymExpense,
    Notification,
    PayrollEntry,
    PayrollPeriod,
    StaffMember,
    TrainerMemberAssignment,
)
from app.models.payment import Payment, PaymentRefund
from app.models.user import User
from app.schemas.operations import (
    AssignmentCreate,
    AssignmentResponse,
    ExpenseCreate,
    ExpenseResponse,
    ExpenseUpdate,
    NotificationListResponse,
    NotificationResponse,
    PayrollEntryUpdate,
    PayrollPeriodCreate,
    PayrollPeriodResponse,
    PayrollEntryResponse,
    StaffCreate,
    StaffUpdate,
)

ZERO = Decimal("0")
STAFF_TYPES = ("Trainer", "Senior Trainer", "Receptionist", "Manager", "Cleaning Staff", "Security", "Other")


def _staff_code(db: Session, gym_id: UUID) -> str:
    code = f"ST-{secrets.token_hex(4).upper()}"
    while db.scalar(select(StaffMember.id).where(StaffMember.gym_id == gym_id, StaffMember.staff_code == code)):
        code = f"ST-{secrets.token_hex(4).upper()}"
    return code


def create_staff(db: Session, gym: Gym, payload: StaffCreate) -> StaffMember:
    staff = StaffMember(gym_id=gym.id, staff_code=_staff_code(db, gym.id), **payload.model_dump())
    db.add(staff)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="A staff member with this email already exists.")
    db.refresh(staff)
    return staff


def get_staff(db: Session, gym_id: UUID, staff_id: UUID) -> StaffMember:
    staff = db.scalar(select(StaffMember).where(StaffMember.gym_id == gym_id, StaffMember.id == staff_id))
    if staff is None:
        raise HTTPException(status_code=404, detail="Staff member not found.")
    return staff


def update_staff(db: Session, gym: Gym, staff_id: UUID, payload: StaffUpdate) -> StaffMember:
    staff = get_staff(db, gym.id, staff_id)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(staff, field, value)
    db.commit()
    db.refresh(staff)
    return staff


def list_staff(
    db: Session,
    gym_id: UUID,
    page: int,
    page_size: int,
    search: str | None,
    status: str | None,
    designation: str | None,
) -> tuple[list[StaffMember], int]:
    query = select(StaffMember).where(StaffMember.gym_id == gym_id)
    if status:
        query = query.where(StaffMember.employment_status == status)
    if designation:
        query = query.where(StaffMember.designation.ilike(f"%{designation}%"))
    if search:
        text = f"%{search.strip()}%"
        query = query.where(or_(StaffMember.first_name.ilike(text), StaffMember.last_name.ilike(text), StaffMember.staff_code.ilike(text), StaffMember.phone.ilike(text)))
    total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
    rows = db.scalars(query.order_by(StaffMember.created_at.desc()).offset((page - 1) * page_size).limit(page_size)).all()
    return list(rows), total


def archive_staff(db: Session, gym_id: UUID, staff_id: UUID) -> StaffMember:
    staff = get_staff(db, gym_id, staff_id)
    staff.employment_status = "archived"
    staff.archived_at = datetime.now(UTC)
    db.commit()
    db.refresh(staff)
    return staff


def reactivate_staff(db: Session, gym_id: UUID, staff_id: UUID) -> StaffMember:
    staff = get_staff(db, gym_id, staff_id)
    staff.employment_status = "active"
    staff.archived_at = None
    db.commit()
    db.refresh(staff)
    return staff


def assign_trainer(db: Session, gym: Gym, payload: AssignmentCreate) -> TrainerMemberAssignment:
    trainer = get_staff(db, gym.id, payload.trainer_id)
    if "trainer" not in trainer.designation.lower():
        raise HTTPException(status_code=422, detail="The selected staff member is not a trainer.")
    member = db.scalar(select(GymMember).where(GymMember.gym_id == gym.id, GymMember.id == payload.member_id))
    if member is None:
        raise HTTPException(status_code=404, detail="Member not found.")
    assignment = TrainerMemberAssignment(gym_id=gym.id, **payload.model_dump())
    db.add(assignment)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="This member is already assigned to the trainer for this start date.")
    db.refresh(assignment)
    return assignment


def end_assignment(db: Session, gym_id: UUID, assignment_id: UUID, end_date: date, notes: str | None) -> TrainerMemberAssignment:
    assignment = db.scalar(select(TrainerMemberAssignment).where(TrainerMemberAssignment.gym_id == gym_id, TrainerMemberAssignment.id == assignment_id))
    if assignment is None:
        raise HTTPException(status_code=404, detail="Trainer assignment not found.")
    if end_date < assignment.start_date:
        raise HTTPException(status_code=422, detail="End date cannot be before the start date.")
    assignment.end_date = end_date
    assignment.status = "ended"
    if notes:
        assignment.notes = notes
    db.commit()
    db.refresh(assignment)
    return assignment


def list_assignments(db: Session, gym_id: UUID, trainer_id: UUID | None = None, member_id: UUID | None = None) -> list[TrainerMemberAssignment]:
    query = select(TrainerMemberAssignment).where(TrainerMemberAssignment.gym_id == gym_id)
    if trainer_id:
        query = query.where(TrainerMemberAssignment.trainer_id == trainer_id)
    if member_id:
        query = query.where(TrainerMemberAssignment.member_id == member_id)
    return list(db.scalars(query.order_by(TrainerMemberAssignment.created_at.desc())).all())


def create_expense(db: Session, gym: Gym, user: User, payload: ExpenseCreate) -> GymExpense:
    data = payload.model_dump()
    expense = GymExpense(gym_id=gym.id, currency=gym.currency, created_by=user.id, status="paid", **data)
    db.add(expense)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="An expense with this reference already exists.")
    db.refresh(expense)
    return expense


def update_expense(db: Session, gym_id: UUID, expense_id: UUID, payload: ExpenseUpdate) -> GymExpense:
    expense = db.scalar(select(GymExpense).where(GymExpense.gym_id == gym_id, GymExpense.id == expense_id))
    if expense is None:
        raise HTTPException(status_code=404, detail="Expense not found.")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(expense, field, value)
    db.commit()
    db.refresh(expense)
    return expense


def archive_expense(db: Session, gym_id: UUID, expense_id: UUID) -> GymExpense:
    expense = db.scalar(select(GymExpense).where(GymExpense.gym_id == gym_id, GymExpense.id == expense_id))
    if expense is None:
        raise HTTPException(status_code=404, detail="Expense not found.")
    expense.status = "archived"
    expense.archived_at = datetime.now(UTC)
    db.commit()
    db.refresh(expense)
    return expense


def list_expenses(
    db: Session,
    gym_id: UUID,
    page: int,
    page_size: int,
    search: str | None,
    category: str | None,
    date_from: date | None,
    date_to: date | None,
) -> tuple[list[GymExpense], int]:
    query = select(GymExpense).where(GymExpense.gym_id == gym_id, GymExpense.status != "archived")
    if search:
        text = f"%{search.strip()}%"
        query = query.where(or_(GymExpense.title.ilike(text), GymExpense.vendor_payee.ilike(text), GymExpense.reference_number.ilike(text)))
    if category:
        query = query.where(GymExpense.category == category)
    if date_from:
        query = query.where(GymExpense.expense_date >= date_from)
    if date_to:
        query = query.where(GymExpense.expense_date <= date_to)
    total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
    rows = db.scalars(query.order_by(GymExpense.expense_date.desc(), GymExpense.created_at.desc()).offset((page - 1) * page_size).limit(page_size)).all()
    return list(rows), total


def expense_summary(db: Session, gym: Gym, date_from: date | None = None, date_to: date | None = None) -> dict:
    query = select(GymExpense).where(GymExpense.gym_id == gym.id, GymExpense.status != "archived")
    if date_from:
        query = query.where(GymExpense.expense_date >= date_from)
    if date_to:
        query = query.where(GymExpense.expense_date <= date_to)
    rows = db.scalars(query).all()
    total = sum((row.amount for row in rows), ZERO)
    breakdown: dict[str, Decimal] = {}
    for row in rows:
        breakdown[row.category] = breakdown.get(row.category, ZERO) + row.amount
    return {"currency": gym.currency, "total_expenses": total, "category_breakdown": [{"category": key, "amount": value} for key, value in sorted(breakdown.items(), key=lambda item: (-item[1], item[0]))]}


def generate_recurring_expenses(db: Session, gym: Gym, user: User, through_date: date) -> int:
    templates = db.scalars(select(GymExpense).where(GymExpense.gym_id == gym.id, GymExpense.recurring.is_(True), GymExpense.status != "archived")).all()
    created = 0
    def next_date(current: date, frequency: str | None) -> date:
        if frequency == "daily":
            return current + timedelta(days=1)
        if frequency == "weekly":
            return current + timedelta(days=7)
        if frequency == "monthly":
            month_index = current.year * 12 + current.month
            year, month_zero = divmod(month_index, 12)
            month = month_zero + 1
            day = min(current.day, monthrange(year, month)[1])
            return date(year, month, day)
        if frequency == "yearly":
            year = current.year + 1
            day = min(current.day, monthrange(year, current.month)[1])
            return date(year, current.month, day)
        return current

    for template in templates:
        cursor = template.expense_date
        while template.recurrence_frequency in {"daily", "weekly", "monthly", "yearly"} and cursor <= through_date:
            cursor = next_date(cursor, template.recurrence_frequency)
            exists = db.scalar(select(GymExpense.id).where(GymExpense.gym_id == gym.id, GymExpense.reference_number == f"{template.reference_number or template.id}-{cursor.isoformat()}"))
            if cursor <= through_date and exists is None:
                db.add(GymExpense(
                    gym_id=gym.id,
                    category=template.category,
                    title=template.title,
                    description=template.description,
                    amount=template.amount,
                    currency=gym.currency,
                    expense_date=cursor,
                    payment_method=template.payment_method,
                    vendor_payee=template.vendor_payee,
                    reference_number=f"{template.reference_number or template.id}-{cursor.isoformat()}",
                    recurring=False,
                    notes=template.notes,
                    status="pending",
                    created_by=user.id,
                ))
                created += 1
    db.commit()
    return created


def create_payroll_period(db: Session, gym: Gym, user: User, payload: PayrollPeriodCreate) -> PayrollPeriod:
    if payload.end_date < payload.start_date:
        raise HTTPException(status_code=422, detail="Payroll end date cannot be before start date.")
    period = PayrollPeriod(gym_id=gym.id, created_by=user.id, **payload.model_dump())
    db.add(period)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="A payroll period already exists for these dates.")
    db.refresh(period)
    return period


def get_payroll_period(db: Session, gym_id: UUID, period_id: UUID) -> PayrollPeriod:
    period = db.scalar(select(PayrollPeriod).where(PayrollPeriod.gym_id == gym_id, PayrollPeriod.id == period_id))
    if period is None:
        raise HTTPException(status_code=404, detail="Payroll period not found.")
    return period


def generate_payroll_entries(db: Session, gym: Gym, period_id: UUID) -> list[PayrollEntry]:
    period = get_payroll_period(db, gym.id, period_id)
    if period.status != "draft":
        raise HTTPException(status_code=409, detail="Only draft payroll periods can generate entries.")
    staff_rows = db.scalars(select(StaffMember).where(StaffMember.gym_id == gym.id, StaffMember.employment_status.in_(("active", "on_leave")))).all()
    entries = []
    for staff in staff_rows:
        existing = db.scalar(select(PayrollEntry).where(PayrollEntry.gym_id == gym.id, PayrollEntry.period_id == period.id, PayrollEntry.staff_id == staff.id))
        if existing:
            entries.append(existing)
            continue
        base = staff.compensation_amount if staff.compensation_type == "monthly" else ZERO
        entry = PayrollEntry(
            gym_id=gym.id,
            period_id=period.id,
            staff_id=staff.id,
            employee_name=f"{staff.first_name} {staff.last_name}",
            employee_code=staff.staff_code,
            designation=staff.designation,
            compensation_type=staff.compensation_type,
            base_salary=base,
            currency=gym.currency,
            gross_salary=base,
            net_salary=base,
        )
        db.add(entry)
        entries.append(entry)
    db.commit()
    for entry in entries:
        db.refresh(entry)
    return entries


def update_payroll_entry(db: Session, gym_id: UUID, period_id: UUID, entry_id: UUID, payload: PayrollEntryUpdate) -> PayrollEntry:
    period = get_payroll_period(db, gym_id, period_id)
    if period.status != "draft":
        raise HTTPException(status_code=409, detail="Finalized payroll entries cannot be edited.")
    entry = db.scalar(select(PayrollEntry).where(PayrollEntry.gym_id == gym_id, PayrollEntry.period_id == period_id, PayrollEntry.id == entry_id))
    if entry is None:
        raise HTTPException(status_code=404, detail="Payroll entry not found.")
    entry.allowances = payload.allowances
    entry.bonuses = payload.bonuses
    entry.overtime = payload.overtime
    entry.deductions = payload.deductions
    entry.deduction_descriptions = payload.deduction_descriptions
    entry.gross_salary = entry.base_salary + entry.allowances + entry.bonuses + entry.overtime
    entry.net_salary = entry.gross_salary - entry.deductions
    if entry.net_salary < ZERO:
        raise HTTPException(status_code=422, detail="Deductions cannot exceed gross salary.")
    db.commit()
    db.refresh(entry)
    return entry


def approve_payroll(db: Session, gym_id: UUID, period_id: UUID) -> PayrollPeriod:
    period = get_payroll_period(db, gym_id, period_id)
    if period.status != "draft":
        raise HTTPException(status_code=409, detail="Only draft payroll periods can be approved.")
    period.status = "approved"
    db.commit()
    db.refresh(period)
    return period


def pay_payroll(db: Session, gym_id: UUID, period_id: UUID, payment_date: date, payment_reference: str | None) -> PayrollPeriod:
    period = get_payroll_period(db, gym_id, period_id)
    if period.status != "approved":
        raise HTTPException(status_code=409, detail="The payroll period must be approved before payment.")
    entries = db.scalars(select(PayrollEntry).where(PayrollEntry.gym_id == gym_id, PayrollEntry.period_id == period_id)).all()
    if not entries:
        raise HTTPException(status_code=409, detail="Cannot pay a payroll period without entries.")
    period.status = "paid"
    period.payment_date = payment_date
    for entry in entries:
        entry.payment_status = "paid"
        entry.payment_date = payment_date
        entry.payment_reference = payment_reference
    db.commit()
    db.refresh(period)
    return period


def list_payroll_periods(db: Session, gym_id: UUID, page: int, page_size: int) -> tuple[list[PayrollPeriod], int]:
    query = select(PayrollPeriod).where(PayrollPeriod.gym_id == gym_id)
    total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
    rows = db.scalars(query.order_by(PayrollPeriod.start_date.desc()).offset((page - 1) * page_size).limit(page_size)).all()
    return list(rows), total


def notification_response(notification: Notification) -> NotificationResponse:
    return NotificationResponse(
        id=notification.id,
        recipient_user_id=notification.recipient_user_id,
        notification_type=notification.notification_type,
        title=notification.title,
        message=notification.message,
        related_entity_type=notification.related_entity_type,
        related_entity_id=notification.related_entity_id,
        idempotency_key=notification.idempotency_key,
        read_at=notification.read_at,
        created_at=notification.created_at,
    )


def generate_notifications(db: Session, gym: Gym) -> int:
    created = 0
    from app.models.membership import Membership
    today = date.today()
    upcoming = db.scalars(select(Membership).where(Membership.gym_id == gym.id, Membership.status == "active", Membership.end_date >= today, Membership.end_date <= today + timedelta(days=7))).all()
    expired = db.scalars(select(Membership).where(Membership.gym_id == gym.id, Membership.status == "active", Membership.end_date < today)).all()
    for membership in upcoming:
        key = f"membership-expiring-{membership.id}-{membership.end_date}"
        if not db.scalar(select(Notification.id).where(Notification.gym_id == gym.id, Notification.idempotency_key == key)):
            db.add(Notification(gym_id=gym.id, notification_type="membership_expiring", title="Membership expiring soon", message=f"{membership.plan_name_snapshot} expires on {membership.end_date}.", related_entity_type="membership", related_entity_id=membership.id, idempotency_key=key))
            created += 1
    for membership in expired:
        membership.status = "expired"
        key = f"membership-expired-{membership.id}-{membership.end_date}"
        if not db.scalar(select(Notification.id).where(Notification.gym_id == gym.id, Notification.idempotency_key == key)):
            db.add(Notification(gym_id=gym.id, notification_type="membership_expired", title="Membership expired", message=f"{membership.plan_name_snapshot} expired on {membership.end_date}.", related_entity_type="membership", related_entity_id=membership.id, idempotency_key=key))
            created += 1
    birthday_members = db.scalars(
        select(GymMember).where(
            GymMember.gym_id == gym.id,
            GymMember.status == "active",
            func.extract("month", GymMember.date_of_birth) == today.month,
            func.extract("day", GymMember.date_of_birth) == today.day,
        )
    ).all()
    for member in birthday_members:
        key = f"member-birthday-{member.id}-{today.isoformat()}"
        if not db.scalar(select(Notification.id).where(Notification.gym_id == gym.id, Notification.idempotency_key == key)):
            db.add(Notification(gym_id=gym.id, notification_type="member_birthday", title="Member birthday today", message=f"{member.full_name} has a birthday today.", related_entity_type="member", related_entity_id=member.id, idempotency_key=key))
            created += 1
    pending_payroll = db.scalars(select(PayrollPeriod).where(PayrollPeriod.gym_id == gym.id, PayrollPeriod.status == "approved")).all()
    for period in pending_payroll:
        key = f"payroll-payment-pending-{period.id}"
        if not db.scalar(select(Notification.id).where(Notification.gym_id == gym.id, Notification.idempotency_key == key)):
            db.add(Notification(gym_id=gym.id, notification_type="payroll_payment_pending", title="Payroll payment pending", message=f"Approved payroll for {period.start_date} to {period.end_date} has not been recorded as paid.", related_entity_type="payroll_period", related_entity_id=period.id, idempotency_key=key))
            created += 1
    db.commit()
    return created


def list_notifications(db: Session, gym_id: UUID, recipient_user_id: UUID | None, notification_type: str | None, page: int, page_size: int) -> tuple[list[Notification], int, int]:
    query = select(Notification).where(Notification.gym_id == gym_id)
    if recipient_user_id:
        query = query.where(or_(Notification.recipient_user_id == recipient_user_id, Notification.recipient_user_id.is_(None)))
    if notification_type:
        query = query.where(Notification.notification_type == notification_type)
    total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
    unread_query = select(func.count()).select_from(Notification).where(Notification.gym_id == gym_id, Notification.read_at.is_(None))
    unread = db.scalar(unread_query) or 0
    rows = db.scalars(query.order_by(Notification.created_at.desc()).offset((page - 1) * page_size).limit(page_size)).all()
    return list(rows), total, unread


def mark_notification_read(db: Session, gym_id: UUID, notification_id: UUID) -> Notification:
    notification = db.scalar(select(Notification).where(Notification.gym_id == gym_id, Notification.id == notification_id))
    if notification is None:
        raise HTTPException(status_code=404, detail="Notification not found.")
    notification.read_at = notification.read_at or datetime.now(UTC)
    db.commit()
    db.refresh(notification)
    return notification


def mark_all_notifications_read(db: Session, gym_id: UUID) -> int:
    rows = db.scalars(select(Notification).where(Notification.gym_id == gym_id, Notification.read_at.is_(None))).all()
    now = datetime.now(UTC)
    for row in rows:
        row.read_at = now
    db.commit()
    return len(rows)
