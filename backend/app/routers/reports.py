from csv import writer
from datetime import date
from decimal import Decimal
from io import StringIO

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import require_roles
from app.models.attendance import Attendance
from app.models.member import GymMember
from app.models.membership import Membership
from app.models.operations import GymExpense, PayrollEntry, StaffMember, TrainerMemberAssignment
from app.models.payment import Payment, PaymentRefund
from app.models.role import UserRole
from app.models.user import User

router = APIRouter(tags=["Reports"])
view_roles = require_roles(UserRole.OWNER, UserRole.MANAGER, UserRole.ACCOUNTANT)


def _decimal(value) -> Decimal:
    return value if isinstance(value, Decimal) else Decimal(value or "0")


@router.get("/summary")
def summary(date_from: date | None = None, date_to: date | None = None, user: User = Depends(view_roles), db: Session = Depends(get_db)):
    payment_query = select(func.coalesce(func.sum(Payment.amount), 0)).where(Payment.gym_id == user.gym_id, Payment.status == "completed")
    refund_query = select(func.coalesce(func.sum(PaymentRefund.amount), 0)).join(Payment, Payment.id == PaymentRefund.payment_id).where(PaymentRefund.gym_id == user.gym_id)
    expense_query = select(func.coalesce(func.sum(GymExpense.amount), 0)).where(GymExpense.gym_id == user.gym_id, GymExpense.status != "archived")
    payroll_query = select(func.coalesce(func.sum(PayrollEntry.net_salary), 0)).where(PayrollEntry.gym_id == user.gym_id)
    attendance_query = select(func.count(Attendance.id)).where(Attendance.gym_id == user.gym_id)
    member_count = db.scalar(select(func.count(GymMember.id)).where(GymMember.gym_id == user.gym_id, GymMember.status != "archived")) or 0
    active_member_count = db.scalar(select(func.count(GymMember.id)).where(GymMember.gym_id == user.gym_id, GymMember.status == "active")) or 0
    new_member_count = db.scalar(select(func.count(GymMember.id)).where(GymMember.gym_id == user.gym_id, GymMember.status != "archived")) or 0
    active_memberships = db.scalar(select(func.count(Membership.id)).where(Membership.gym_id == user.gym_id, Membership.status == "active")) or 0
    expired_memberships = db.scalar(select(func.count(Membership.id)).where(Membership.gym_id == user.gym_id, Membership.status == "expired")) or 0
    renewals = db.scalar(select(func.count(Membership.id)).where(Membership.gym_id == user.gym_id, Membership.status != "cancelled")) or 0
    if date_from:
        payment_query = payment_query.where(func.date(Payment.transaction_date) >= date_from)
        refund_query = refund_query.where(func.date(PaymentRefund.transaction_date) >= date_from)
        expense_query = expense_query.where(GymExpense.expense_date >= date_from)
        attendance_query = attendance_query.where(func.date(Attendance.check_in_at) >= date_from)
    if date_to:
        payment_query = payment_query.where(func.date(Payment.transaction_date) <= date_to)
        refund_query = refund_query.where(func.date(PaymentRefund.transaction_date) <= date_to)
        expense_query = expense_query.where(GymExpense.expense_date <= date_to)
        attendance_query = attendance_query.where(func.date(Attendance.check_in_at) <= date_to)
    net_collections = _decimal(db.scalar(payment_query)) - _decimal(db.scalar(refund_query))
    expenses = _decimal(db.scalar(expense_query))
    payroll = _decimal(db.scalar(payroll_query))
    total_operating_expenses = expenses + payroll
    membership_rows = db.scalars(select(Membership).where(Membership.gym_id == user.gym_id)).all()
    total_charge = sum((row.total_amount for row in membership_rows), Decimal("0"))
    completed_payments = _decimal(db.scalar(select(func.coalesce(func.sum(Payment.amount), 0)).where(Payment.gym_id == user.gym_id, Payment.status == "completed")))
    refunds = _decimal(db.scalar(select(func.coalesce(func.sum(PaymentRefund.amount), 0)).join(Payment, Payment.id == PaymentRefund.payment_id).where(PaymentRefund.gym_id == user.gym_id)))
    outstanding_dues = max(Decimal("0"), total_charge - completed_payments + refunds)
    if date_from:
        new_member_count = db.scalar(select(func.count(GymMember.id)).where(GymMember.gym_id == user.gym_id, func.date(GymMember.joined_at) >= date_from, GymMember.status != "archived")) or 0
    if date_to:
        new_member_count = db.scalar(select(func.count(GymMember.id)).where(GymMember.gym_id == user.gym_id, func.date(GymMember.joined_at) >= date_from if date_from else True, func.date(GymMember.joined_at) <= date_to, GymMember.status != "archived")) or 0
    return {
        "currency": user.gym.currency,
        "date_from": date_from,
        "date_to": date_to,
        "total_members": member_count,
        "active_members": active_member_count,
        "new_members": new_member_count,
        "active_memberships": active_memberships,
        "expired_memberships": expired_memberships,
        "renewals": renewals,
        "net_collections": net_collections,
        "outstanding_dues": outstanding_dues,
        "attendance_records": db.scalar(attendance_query) or 0,
        "total_expenses": expenses,
        "payroll_costs": payroll,
        "total_operating_expenses": total_operating_expenses,
        "operational_surplus": net_collections - total_operating_expenses,
        "metric_definition": "Operational surplus is net member collections minus recorded expenses and payroll snapshots.",
    }


@router.get("/export")
def export_report(date_from: date | None = None, date_to: date | None = None, user: User = Depends(view_roles), db: Session = Depends(get_db)):
    data = summary(date_from, date_to, user, db)
    output = StringIO()
    csv_writer = writer(output)
    csv_writer.writerow(["Metric", "Value"])
    for key, value in data.items():
        csv_writer.writerow([key, str(value)])
    return Response(content=output.getvalue(), media_type="text/csv", headers={"Content-Disposition": 'attachment; filename="gymflow-report.csv"'})
