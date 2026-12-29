from datetime import date
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import require_roles
from app.models.attendance import Attendance
from app.models.member import GymMember
from app.models.membership import Membership
from app.models.operations import (
    GymExpense,
    PayrollEntry,
    PayrollPeriod,
    StaffMember,
    TrainerMemberAssignment,
)
from app.models.payment import Payment, PaymentRefund
from app.models.role import UserRole
from app.models.user import User
from app.schemas.operations import (
    AssignmentCreate,
    AssignmentEnd,
    AssignmentListResponse,
    AssignmentResponse,
    ExpenseCreate,
    ExpenseListResponse,
    ExpenseResponse,
    ExpenseSummaryResponse,
    ExpenseUpdate,
    NotificationListResponse,
    NotificationResponse,
    PayrollEntryUpdate,
    PayrollPeriodCreate,
    PayrollPeriodListResponse,
    PayrollPeriodResponse,
    PayrollEntryResponse,
    PayrollPaymentCreate,
    StaffCreate,
    StaffListResponse,
    StaffResponse,
    StaffUpdate,
)
from app.services.operations_service import (
    approve_payroll,
    archive_expense,
    archive_staff,
    assign_trainer,
    create_expense,
    create_payroll_period,
    create_staff,
    end_assignment,
    expense_summary,
    generate_notifications,
    generate_payroll_entries,
    generate_recurring_expenses,
    get_payroll_period,
    get_staff,
    list_assignments,
    list_expenses,
    list_notifications,
    list_payroll_periods,
    list_staff,
    mark_all_notifications_read,
    mark_notification_read,
    notification_response,
    pay_payroll,
    reactivate_staff,
    update_expense,
    update_payroll_entry,
    update_staff,
)

router = APIRouter(tags=["Business Operations"])
staff_view = require_roles(UserRole.OWNER, UserRole.MANAGER, UserRole.RECEPTIONIST, UserRole.TRAINER)
staff_manage = require_roles(UserRole.OWNER, UserRole.MANAGER)
operations_manage = require_roles(UserRole.OWNER, UserRole.MANAGER)
financial_view = require_roles(UserRole.OWNER, UserRole.MANAGER, UserRole.ACCOUNTANT)
financial_manage = require_roles(UserRole.OWNER, UserRole.MANAGER)


def _staff_response(staff: StaffMember) -> StaffResponse:
    return StaffResponse.model_validate(staff)


@router.post("/staff", response_model=StaffResponse)
def create_staff_member(payload: StaffCreate, user: User = Depends(staff_manage), db: Session = Depends(get_db)):
    return _staff_response(create_staff(db, user.gym, payload))


@router.get("/staff", response_model=StaffListResponse)
def staff_list(
    search: str | None = None,
    status: Literal["active", "on_leave", "inactive", "archived"] | None = None,
    designation: str | None = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
    user: User = Depends(staff_view),
    db: Session = Depends(get_db),
):
    rows, total = list_staff(db, user.gym_id, page, page_size, search, status, designation)
    return StaffListResponse(staff=[_staff_response(row) for row in rows], total=total, page=page, page_size=page_size, total_pages=(total + page_size - 1) // page_size)


@router.get("/staff/trainers", response_model=StaffListResponse)
def trainers(user: User = Depends(staff_view), db: Session = Depends(get_db)):
    rows, total = list_staff(db, user.gym_id, 1, 100, None, "active", "trainer")
    return StaffListResponse(staff=[_staff_response(row) for row in rows], total=total, page=1, page_size=100, total_pages=(total + 99) // 100)

@router.get("/staff/assignments", response_model=AssignmentListResponse)
def assignment_history(
    trainer_id: UUID | None = None,
    member_id: UUID | None = None,
    user: User = Depends(staff_view),
    db: Session = Depends(get_db),
):
    rows = list_assignments(db, user.gym_id, trainer_id, member_id)
    return AssignmentListResponse(assignments=[_assignment_response(db, user.gym_id, row) for row in rows], total=len(rows))

@router.get("/staff/{staff_id}", response_model=StaffResponse)
def staff_detail(staff_id: UUID, user: User = Depends(staff_view), db: Session = Depends(get_db)):
    return _staff_response(get_staff(db, user.gym_id, staff_id))


@router.patch("/staff/{staff_id}", response_model=StaffResponse)
def staff_update(staff_id: UUID, payload: StaffUpdate, user: User = Depends(staff_manage), db: Session = Depends(get_db)):
    return _staff_response(update_staff(db, user.gym, staff_id, payload))


@router.delete("/staff/{staff_id}", response_model=StaffResponse)
def staff_archive(staff_id: UUID, user: User = Depends(staff_manage), db: Session = Depends(get_db)):
    return _staff_response(archive_staff(db, user.gym_id, staff_id))


@router.post("/staff/{staff_id}/reactivate", response_model=StaffResponse)
def staff_reactivate(staff_id: UUID, user: User = Depends(staff_manage), db: Session = Depends(get_db)):
    return _staff_response(reactivate_staff(db, user.gym_id, staff_id))


def _assignment_response(db: Session, gym_id: UUID, assignment: TrainerMemberAssignment) -> AssignmentResponse:
    trainer = db.scalar(select(StaffMember).where(StaffMember.gym_id == gym_id, StaffMember.id == assignment.trainer_id))
    member = db.scalar(select(GymMember).where(GymMember.gym_id == gym_id, GymMember.id == assignment.member_id))
    if trainer is None or member is None:
        raise HTTPException(status_code=404, detail="Assignment related record not found.")
    return AssignmentResponse(
        id=assignment.id,
        gym_id=assignment.gym_id,
        trainer_id=assignment.trainer_id,
        member_id=assignment.member_id,
        start_date=assignment.start_date,
        end_date=assignment.end_date,
        status=assignment.status,
        notes=assignment.notes,
        created_at=assignment.created_at,
        trainer_name=f"{trainer.first_name} {trainer.last_name}",
        member_name=member.full_name,
        member_code=member.member_code,
    )


@router.post("/staff/assignments", response_model=AssignmentResponse)
def assign_member(payload: AssignmentCreate, user: User = Depends(staff_manage), db: Session = Depends(get_db)):
    return _assignment_response(db, user.gym_id, assign_trainer(db, user.gym, payload))


@router.post("/staff/assignments/{assignment_id}/end", response_model=AssignmentResponse)
def end_member_assignment(assignment_id: UUID, payload: AssignmentEnd, user: User = Depends(staff_manage), db: Session = Depends(get_db)):
    assignment = end_assignment(db, user.gym_id, assignment_id, payload.end_date, payload.notes)
    return _assignment_response(db, user.gym_id, assignment)


@router.get("/staff/{staff_id}/assignments", response_model=AssignmentListResponse)
def trainer_assignments(staff_id: UUID, user: User = Depends(staff_view), db: Session = Depends(get_db)):
    get_staff(db, user.gym_id, staff_id)
    rows = list_assignments(db, user.gym_id, trainer_id=staff_id)
    return AssignmentListResponse(assignments=[_assignment_response(db, user.gym_id, row) for row in rows], total=len(rows))


@router.post("/expenses", response_model=ExpenseResponse)
def expense_create(payload: ExpenseCreate, user: User = Depends(financial_manage), db: Session = Depends(get_db)):
    expense = create_expense(db, user.gym, user, payload)
    return ExpenseResponse.model_validate(expense)


@router.get("/expenses", response_model=ExpenseListResponse)
def expense_list(
    search: str | None = None,
    category: str | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
    user: User = Depends(financial_view),
    db: Session = Depends(get_db),
):
    if date_from and date_to and date_from > date_to:
        raise HTTPException(status_code=422, detail="date_from must not be after date_to.")
    rows, total = list_expenses(db, user.gym_id, page, page_size, search, category, date_from, date_to)
    return ExpenseListResponse(expenses=[ExpenseResponse.model_validate(row) for row in rows], total=total, page=page, page_size=page_size, total_pages=(total + page_size - 1) // page_size)


@router.get("/expenses/summary", response_model=ExpenseSummaryResponse)
def expense_summary_endpoint(date_from: date | None = None, date_to: date | None = None, user: User = Depends(financial_view), db: Session = Depends(get_db)):
    return ExpenseSummaryResponse.model_validate(expense_summary(db, user.gym, date_from, date_to))


@router.patch("/expenses/{expense_id}", response_model=ExpenseResponse)
def expense_update(expense_id: UUID, payload: ExpenseUpdate, user: User = Depends(financial_manage), db: Session = Depends(get_db)):
    return ExpenseResponse.model_validate(update_expense(db, user.gym_id, expense_id, payload))


@router.delete("/expenses/{expense_id}", response_model=ExpenseResponse)
def expense_archive(expense_id: UUID, user: User = Depends(financial_manage), db: Session = Depends(get_db)):
    return ExpenseResponse.model_validate(archive_expense(db, user.gym_id, expense_id))


@router.post("/expenses/generate-recurring")
def expense_generate_recurring(through_date: date, user: User = Depends(financial_manage), db: Session = Depends(get_db)):
    return {"created": generate_recurring_expenses(db, user.gym, user, through_date)}


@router.get("/expenses/export")
def expense_export(date_from: date | None = None, date_to: date | None = None, user: User = Depends(financial_view), db: Session = Depends(get_db)):
    rows, _ = list_expenses(db, user.gym_id, 1, 10000, None, None, date_from, date_to)
    import csv
    from io import StringIO
    output = StringIO()
    writer = csv.writer(output)
    writer.writerow(["Date", "Title", "Category", "Amount", "Currency", "Payment method", "Vendor/payee", "Reference", "Status"])
    for row in rows:
        writer.writerow([row.expense_date.isoformat(), row.title, row.category, str(row.amount), row.currency, row.payment_method, row.vendor_payee or "", row.reference_number or "", row.status])
    return Response(content=output.getvalue(), media_type="text/csv", headers={"Content-Disposition": 'attachment; filename="gymflow-expenses.csv"'})


def _period_response(db: Session, period: PayrollPeriod) -> PayrollPeriodResponse:
    entries = db.scalars(select(PayrollEntry).where(PayrollEntry.gym_id == period.gym_id, PayrollEntry.period_id == period.id)).all()
    gross = sum((entry.gross_salary for entry in entries), 0)
    net = sum((entry.net_salary for entry in entries), 0)
    return PayrollPeriodResponse(
        id=period.id,
        start_date=period.start_date,
        end_date=period.end_date,
        payment_date=period.payment_date,
        status=period.status,
        created_by=period.created_by,
        created_at=period.created_at,
        updated_at=period.updated_at,
        entries=[PayrollEntryResponse.model_validate(entry) for entry in entries],
        gross_salary=gross,
        net_salary=net,
    )


@router.post("/payroll/periods", response_model=PayrollPeriodResponse)
def payroll_period_create(payload: PayrollPeriodCreate, user: User = Depends(financial_manage), db: Session = Depends(get_db)):
    period = create_payroll_period(db, user.gym, user, payload)
    return _period_response(db, period)


@router.get("/payroll/periods", response_model=PayrollPeriodListResponse)
def payroll_period_list(page: Annotated[int, Query(ge=1)] = 1, page_size: Annotated[int, Query(ge=1, le=100)] = 20, user: User = Depends(financial_view), db: Session = Depends(get_db)):
    rows, total = list_payroll_periods(db, user.gym_id, page, page_size)
    return PayrollPeriodListResponse(periods=[_period_response(db, row) for row in rows], total=total, page=page, page_size=page_size, total_pages=(total + page_size - 1) // page_size)


@router.get("/payroll/periods/{period_id}", response_model=PayrollPeriodResponse)
def payroll_period_detail(period_id: UUID, user: User = Depends(financial_view), db: Session = Depends(get_db)):
    return _period_response(db, get_payroll_period(db, user.gym_id, period_id))


@router.post("/payroll/periods/{period_id}/generate", response_model=PayrollPeriodResponse)
def payroll_generate(period_id: UUID, user: User = Depends(financial_manage), db: Session = Depends(get_db)):
    generate_payroll_entries(db, user.gym, period_id)
    return _period_response(db, get_payroll_period(db, user.gym_id, period_id))


@router.patch("/payroll/periods/{period_id}/entries/{entry_id}", response_model=PayrollEntryResponse)
def payroll_entry_update(period_id: UUID, entry_id: UUID, payload: PayrollEntryUpdate, user: User = Depends(financial_manage), db: Session = Depends(get_db)):
    entry = update_payroll_entry(db, user.gym_id, period_id, entry_id, payload)
    return PayrollEntryResponse.model_validate(entry)


@router.post("/payroll/periods/{period_id}/approve", response_model=PayrollPeriodResponse)
def payroll_approve(period_id: UUID, user: User = Depends(financial_manage), db: Session = Depends(get_db)):
    return _period_response(db, approve_payroll(db, user.gym_id, period_id))


@router.post("/payroll/periods/{period_id}/pay", response_model=PayrollPeriodResponse)
def payroll_pay(period_id: UUID, payload: PayrollPaymentCreate, user: User = Depends(financial_manage), db: Session = Depends(get_db)):
    period = pay_payroll(db, user.gym_id, period_id, payload.payment_date, payload.payment_reference)
    return _period_response(db, period)


@router.get("/payroll/employee/{staff_id}")
def payroll_history(staff_id: UUID, user: User = Depends(financial_view), db: Session = Depends(get_db)):
    entries = db.scalars(select(PayrollEntry).where(PayrollEntry.gym_id == user.gym_id, PayrollEntry.staff_id == staff_id).order_by(PayrollEntry.created_at.desc())).all()
    return {"entries": [PayrollEntryResponse.model_validate(entry) for entry in entries], "total": len(entries)}


@router.get("/payroll/export")
def payroll_export(user: User = Depends(financial_view), db: Session = Depends(get_db)):
    entries = db.scalars(select(PayrollEntry).where(PayrollEntry.gym_id == user.gym_id).order_by(PayrollEntry.created_at.desc())).all()
    import csv
    from io import StringIO
    output = StringIO()
    writer = csv.writer(output)
    writer.writerow(["Employee", "Code", "Designation", "Base", "Allowances", "Bonuses", "Overtime", "Deductions", "Gross", "Net", "Currency", "Payment status"])
    for entry in entries:
        writer.writerow([entry.employee_name, entry.employee_code, entry.designation, str(entry.base_salary), str(entry.allowances), str(entry.bonuses), str(entry.overtime), str(entry.deductions), str(entry.gross_salary), str(entry.net_salary), entry.currency, entry.payment_status])
    return Response(content=output.getvalue(), media_type="text/csv", headers={"Content-Disposition": 'attachment; filename="gymflow-payroll.csv"'})


@router.get("/notifications", response_model=NotificationListResponse)
def notification_list(
    notification_type: str | None = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
    user: User = Depends(require_roles(UserRole.OWNER, UserRole.MANAGER, UserRole.RECEPTIONIST, UserRole.ACCOUNTANT, UserRole.TRAINER)),
    db: Session = Depends(get_db),
):
    rows, total, unread = list_notifications(db, user.gym_id, user.id, notification_type, page, page_size)
    return NotificationListResponse(
        notifications=[notification_response(row) for row in rows],
        unread_count=unread,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=(total + page_size - 1) // page_size,
    )


@router.post("/notifications/generate")
def notification_generate(
    user: User = Depends(operations_manage),
    db: Session = Depends(get_db),
):
    return {"created": generate_notifications(db, user.gym)}


@router.post("/notifications/{notification_id}/read", response_model=NotificationResponse)
def notification_read(notification_id: UUID, user: User = Depends(require_roles(UserRole.OWNER, UserRole.MANAGER, UserRole.RECEPTIONIST, UserRole.ACCOUNTANT, UserRole.TRAINER)), db: Session = Depends(get_db)):
    return notification_response(mark_notification_read(db, user.gym_id, notification_id))


@router.post("/notifications/read-all")
def notifications_read_all(user: User = Depends(require_roles(UserRole.OWNER, UserRole.MANAGER, UserRole.RECEPTIONIST, UserRole.ACCOUNTANT, UserRole.TRAINER)), db: Session = Depends(get_db)):
    return {"updated": mark_all_notifications_read(db, user.gym_id)}
