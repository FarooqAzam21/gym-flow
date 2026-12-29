from __future__ import annotations

import secrets
from calendar import monthrange
from datetime import UTC, date, datetime, time, timedelta
from decimal import Decimal
from math import ceil
from typing import Literal
from uuid import UUID
from zoneinfo import ZoneInfo

from fastapi import HTTPException, status
from sqlalchemy import Select, case, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.gym import Gym
from app.models.member import GymMember
from app.models.membership import Membership
from app.models.payment import Payment, PaymentRefund
from app.models.user import User
from app.schemas.payment import (
    DailyPaymentSummaryResponse,
    PaymentBalanceListResponse,
    PaymentBalanceResponse,
    PaymentCreate,
    PaymentDetailResponse,
    PaymentListResponse,
    PaymentMethodSummary,
    MonthlyPaymentSummaryResponse,
    PaymentRefundCreate,
    PaymentRefundResponse,
    PaymentResponse,
    PaymentSummaryResponse,
)

ZERO = Decimal("0.00")
PAYMENT_METHODS = ("cash", "bank_transfer", "card", "online", "cheque", "other")


def _local_now(gym: Gym, now: datetime | None = None) -> datetime:
    return (now or datetime.now(UTC)).astimezone(ZoneInfo(gym.timezone))


def _as_utc(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=UTC)
    return value.astimezone(UTC)


def _local_day_bounds(gym: Gym, day: date) -> tuple[datetime, datetime]:
    zone = ZoneInfo(gym.timezone)
    start = datetime.combine(day, time.min, tzinfo=zone).astimezone(UTC)
    end = datetime.combine(day + timedelta(days=1), time.min, tzinfo=zone).astimezone(UTC)
    return start, end


def _local_month_start(gym: Gym, day: date) -> datetime:
    return datetime.combine(day.replace(day=1), time.min, tzinfo=ZoneInfo(gym.timezone)).astimezone(UTC)


def _reference(prefix: str, gym: Gym, transaction_date: datetime) -> str:
    day = transaction_date.astimezone(ZoneInfo(gym.timezone)).strftime("%Y%m%d")
    return f"{prefix}-{day}-{secrets.token_hex(4).upper()}"


def _refund_total_by_payment(
    db: Session,
    gym_id: UUID,
    payment_ids: list[UUID],
) -> dict[UUID, Decimal]:
    if not payment_ids:
        return {}
    rows = db.execute(
        select(PaymentRefund.payment_id, func.sum(PaymentRefund.amount))
        .where(
            PaymentRefund.gym_id == gym_id,
            PaymentRefund.payment_id.in_(payment_ids),
        )
        .group_by(PaymentRefund.payment_id)
    ).all()
    return {payment_id: amount or ZERO for payment_id, amount in rows}


def _membership_balance_amounts(
    db: Session,
    gym_id: UUID,
    memberships: list[Membership],
) -> dict[UUID, tuple[Decimal, Decimal, Decimal]]:
    if not memberships:
        return {}
    ids = [membership.id for membership in memberships]
    paid_rows = db.execute(
        select(Payment.membership_id, func.sum(Payment.amount))
        .where(
            Payment.gym_id == gym_id,
            Payment.membership_id.in_(ids),
            Payment.status == "completed",
        )
        .group_by(Payment.membership_id)
    ).all()
    refund_rows = db.execute(
        select(Payment.membership_id, func.sum(PaymentRefund.amount))
        .join(Payment, Payment.id == PaymentRefund.payment_id)
        .where(
            PaymentRefund.gym_id == gym_id,
            Payment.membership_id.in_(ids),
            Payment.status == "completed",
        )
        .group_by(Payment.membership_id)
    ).all()
    paid = {membership_id: amount or ZERO for membership_id, amount in paid_rows}
    refunded = {membership_id: amount or ZERO for membership_id, amount in refund_rows}
    return {
        membership.id: (
            paid.get(membership.id, ZERO),
            refunded.get(membership.id, ZERO),
            membership.total_amount - paid.get(membership.id, ZERO) + refunded.get(membership.id, ZERO),
        )
        for membership in memberships
    }


def _balance_response(
    membership: Membership,
    member: GymMember,
    amounts: tuple[Decimal, Decimal, Decimal],
) -> PaymentBalanceResponse:
    paid, refunded, outstanding = amounts
    if paid == ZERO:
        payment_status = "unpaid"
    elif outstanding <= ZERO:
        payment_status = "paid"
    else:
        payment_status = "partially_paid"
    if membership.total_amount <= ZERO:
        progress = Decimal("100.00")
    else:
        progress = min(Decimal("100.00"), max(ZERO, (paid - refunded) * Decimal("100") / membership.total_amount))
        progress = progress.quantize(Decimal("0.01"))
    return PaymentBalanceResponse(
        membership_id=membership.id,
        member_id=membership.member_id,
        member_full_name=member.full_name,
        member_phone=member.phone,
        plan_name=membership.plan_name_snapshot,
        currency=membership.currency_snapshot,
        membership_status=membership.status,
        start_date=membership.start_date,
        end_date=membership.end_date,
        total_charge=membership.total_amount,
        completed_payments=paid,
        refunds=refunded,
        outstanding_balance=max(ZERO, outstanding),
        payment_progress_percent=progress,
        payment_status=payment_status,
    )


def _payment_display_status(payment: Payment, refunded: Decimal) -> str:
    if payment.status != "completed":
        return payment.status
    if refunded >= payment.amount:
        return "refunded"
    if refunded > ZERO:
        return "partially_refunded"
    return "completed"


def _payment_response(
    payment: Payment,
    member_name: str,
    member_phone: str,
    plan_name: str,
    refunded: Decimal,
) -> PaymentResponse:
    return PaymentResponse(
        id=payment.id,
        membership_id=payment.membership_id,
        member_id=payment.member_id,
        payment_reference=payment.payment_reference,
        amount=payment.amount,
        currency=payment.currency,
        payment_method=payment.payment_method,
        payment_type=payment.payment_type,
        status=_payment_display_status(payment, refunded),
        transaction_date=payment.transaction_date,
        received_by=payment.received_by,
        external_reference=payment.external_reference,
        notes=payment.notes,
        created_at=payment.created_at,
        updated_at=payment.updated_at,
        member_full_name=member_name,
        member_phone=member_phone,
        plan_name=plan_name,
        refunded_amount=refunded,
        net_amount=payment.amount - refunded,
    )


def _payment_list_query(gym_id: UUID) -> Select:
    return (
        select(Payment, GymMember.full_name, GymMember.phone, Membership.plan_name_snapshot)
        .join(Membership, Membership.id == Payment.membership_id)
        .join(GymMember, GymMember.id == Payment.member_id)
        .where(
            Payment.gym_id == gym_id,
            Membership.gym_id == gym_id,
            GymMember.gym_id == gym_id,
        )
    )


def _payment_status_expression():
    refund_sum = (
        select(func.coalesce(func.sum(PaymentRefund.amount), 0))
        .where(
            PaymentRefund.gym_id == Payment.gym_id,
            PaymentRefund.payment_id == Payment.id,
        )
        .scalar_subquery()
    )
    return case(
        (Payment.status != "completed", Payment.status),
        (refund_sum >= Payment.amount, "refunded"),
        (refund_sum > 0, "partially_refunded"),
        else_="completed",
    )


def record_payment(
    db: Session,
    gym: Gym,
    user: User,
    payload: PaymentCreate,
) -> Payment:
    membership = db.scalar(
        select(Membership)
        .where(
            Membership.id == payload.membership_id,
            Membership.gym_id == gym.id,
        )
        .with_for_update()
    )
    if membership is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Membership not found.")
    if membership.status == "cancelled":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Payments cannot be recorded against a cancelled membership.",
        )
    if membership.member_id != membership.member.id or membership.member.gym_id != gym.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Membership not found.")

    paid, refunded, outstanding = _membership_balance_amounts(db, gym.id, [membership])[membership.id]
    del paid, refunded
    if payload.amount > max(ZERO, outstanding):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Payment exceeds the outstanding balance of {outstanding:.2f} {gym.currency}.",
        )

    transaction_date = _as_utc(payload.transaction_date or datetime.now(UTC))
    payment = Payment(
        gym_id=gym.id,
        membership_id=membership.id,
        member_id=membership.member_id,
        payment_reference=payload.payment_reference or _reference("PAY", gym, transaction_date),
        amount=payload.amount,
        currency=membership.currency_snapshot,
        payment_method=payload.payment_method,
        payment_type=payload.payment_type,
        status=payload.status,
        transaction_date=transaction_date,
        received_by=user.id,
        external_reference=payload.external_reference,
        notes=payload.notes,
    )
    db.add(payment)
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Payment reference already exists in this gym or payment references are invalid.",
        ) from error
    db.refresh(payment)
    return payment


def _get_payment(db: Session, gym_id: UUID, payment_id: UUID, *, lock: bool = False) -> Payment:
    query = select(Payment).where(Payment.id == payment_id, Payment.gym_id == gym_id)
    if lock:
        query = query.with_for_update()
    payment = db.scalar(query)
    if payment is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Payment not found.")
    return payment


def _payment_details(db: Session, gym_id: UUID, payment: Payment) -> tuple[str, str, str, Decimal]:
    details = db.execute(
        select(GymMember.full_name, GymMember.phone, Membership.plan_name_snapshot)
        .select_from(Payment)
        .join(Membership, Membership.id == payment.membership_id)
        .join(GymMember, GymMember.id == payment.member_id)
        .where(
            Payment.id == payment.id,
            Payment.gym_id == gym_id,
            Membership.gym_id == gym_id,
            GymMember.gym_id == gym_id,
            Membership.id == payment.membership_id,
        )
    ).one_or_none()
    if details is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Payment not found.")
    refunded = _refund_total_by_payment(db, gym_id, [payment.id]).get(payment.id, ZERO)
    return details[0], details[1], details[2], refunded


def payment_detail(db: Session, gym_id: UUID, payment_id: UUID) -> PaymentDetailResponse:
    payment = _get_payment(db, gym_id, payment_id)
    name, phone, plan, refunded = _payment_details(db, gym_id, payment)
    refunds = list(
        db.scalars(
            select(PaymentRefund)
            .where(PaymentRefund.gym_id == gym_id, PaymentRefund.payment_id == payment.id)
            .order_by(PaymentRefund.created_at, PaymentRefund.id)
        ).all()
    )
    return PaymentDetailResponse(
        **_payment_response(payment, name, phone, plan, refunded).model_dump(),
        refunds=[PaymentRefundResponse.model_validate(refund, from_attributes=True) for refund in refunds],
    )


def refund_payment(
    db: Session,
    gym: Gym,
    user: User,
    payment_id: UUID,
    payload: PaymentRefundCreate,
) -> PaymentDetailResponse:
    payment = _get_payment(db, gym.id, payment_id, lock=True)
    if payment.status != "completed":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only completed payments can be refunded.",
        )
    refunded = _refund_total_by_payment(db, gym.id, [payment.id]).get(payment.id, ZERO)
    refundable = payment.amount - refunded
    if payload.amount > refundable:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Refund exceeds the refundable amount of {refundable:.2f} {payment.currency}.",
        )
    now = datetime.now(UTC)
    refund = PaymentRefund(
        gym_id=gym.id,
        payment_id=payment.id,
        refund_reference=_reference("REF", gym, now),
        amount=payload.amount,
        transaction_date=now,
        refunded_by=user.id,
        reason=payload.reason,
    )
    db.add(refund)
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Refund could not be recorded due to a conflicting ledger reference.",
        ) from error
    return payment_detail(db, gym.id, payment.id)


def list_payments(
    db: Session,
    gym_id: UUID,
    *,
    search: str | None,
    payment_status: str | None,
    payment_method: str | None,
    member_id: UUID | None,
    membership_id: UUID | None,
    date_from: datetime | None,
    date_to: datetime | None,
    page: int,
    page_size: int,
    sort_order: Literal["asc", "desc"],
) -> PaymentListResponse:
    query = _payment_list_query(gym_id)
    filters = []
    if search and search.strip():
        term = f"%{search.strip()}%"
        filters.append(
            or_(
                GymMember.full_name.ilike(term),
                GymMember.phone.ilike(term),
                Payment.payment_reference.ilike(term),
                Payment.external_reference.ilike(term),
            )
        )
    if payment_status:
        filters.append(_payment_status_expression() == payment_status)
    if payment_method:
        filters.append(Payment.payment_method == payment_method)
    if member_id:
        filters.append(Payment.member_id == member_id)
    if membership_id:
        filters.append(Payment.membership_id == membership_id)
    if date_from:
        filters.append(Payment.transaction_date >= date_from)
    if date_to:
        filters.append(Payment.transaction_date < date_to)
    if filters:
        query = query.where(*filters)
    total = db.scalar(
        select(func.count(Payment.id))
        .join(Membership, Membership.id == Payment.membership_id)
        .join(GymMember, GymMember.id == Payment.member_id)
        .where(
            Payment.gym_id == gym_id,
            Membership.gym_id == gym_id,
            GymMember.gym_id == gym_id,
            *filters,
        )
    ) or 0
    ordering = Payment.transaction_date.asc() if sort_order == "asc" else Payment.transaction_date.desc()
    rows = list(
        db.execute(
            query.order_by(ordering, Payment.id.asc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()
    )
    refunds = _refund_total_by_payment(db, gym_id, [row[0].id for row in rows])
    return PaymentListResponse(
        payments=[
            _payment_response(payment, name, phone, plan, refunds.get(payment.id, ZERO))
            for payment, name, phone, plan in rows
        ],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages(total, page_size),
    )


def _memberships_for_balances(
    db: Session,
    gym_id: UUID,
    *,
    member_id: UUID | None = None,
    membership_id: UUID | None = None,
    overdue_only: bool = False,
    today: date | None = None,
) -> list[tuple[Membership, GymMember]]:
    query = (
        select(Membership, GymMember)
        .join(GymMember, GymMember.id == Membership.member_id)
        .where(
            Membership.gym_id == gym_id,
            GymMember.gym_id == gym_id,
            Membership.status != "cancelled",
        )
    )
    if member_id:
        query = query.where(Membership.member_id == member_id)
    if membership_id:
        query = query.where(Membership.id == membership_id)
    if overdue_only:
        query = query.where(Membership.end_date < (today or date.today()))
    return list(db.execute(query).all())


def _balance_records(
    db: Session,
    gym_id: UUID,
    *,
    member_id: UUID | None = None,
    membership_id: UUID | None = None,
    overdue_only: bool = False,
    today: date | None = None,
    outstanding_only: bool = True,
) -> list[PaymentBalanceResponse]:
    candidates = _memberships_for_balances(
        db,
        gym_id,
        member_id=member_id,
        membership_id=membership_id,
        overdue_only=overdue_only,
        today=today,
    )
    amounts = _membership_balance_amounts(db, gym_id, [membership for membership, _ in candidates])
    balances = [
        _balance_response(membership, member, amounts[membership.id])
        for membership, member in candidates
    ]
    if outstanding_only:
        balances = [balance for balance in balances if balance.outstanding_balance > ZERO]
    if overdue_only:
        balances = [
            balance
            for balance in balances
            if balance.end_date < (today or date.today())
        ]
    return balances


def _balance_page(
    db: Session,
    gym_id: UUID,
    *,
    member_id: UUID | None = None,
    membership_id: UUID | None = None,
    overdue_only: bool = False,
    today: date | None = None,
    page: int = 1,
    page_size: int = 100,
    outstanding_only: bool = True,
) -> PaymentBalanceListResponse:
    balances = _balance_records(
        db,
        gym_id,
        member_id=member_id,
        membership_id=membership_id,
        overdue_only=overdue_only,
        today=today,
        outstanding_only=outstanding_only,
    )
    total = len(balances)
    start = (page - 1) * page_size
    return PaymentBalanceListResponse(
        memberships=balances[start : start + page_size],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=ceil(total / page_size) if total else 0,
    )


def dues(db: Session, gym: Gym, *, page: int, page_size: int) -> PaymentBalanceListResponse:
    return _balance_page(
        db,
        gym.id,
        today=_local_now(gym).date(),
        page=page,
        page_size=page_size,
    )


def overdue_dues(db: Session, gym: Gym, *, page: int, page_size: int) -> PaymentBalanceListResponse:
    return _balance_page(
        db,
        gym.id,
        overdue_only=True,
        today=_local_now(gym).date(),
        page=page,
        page_size=page_size,
    )


def _collection_methods(
    db: Session,
    gym_id: UUID,
    start: datetime,
    end: datetime,
) -> tuple[dict[str, Decimal], dict[str, Decimal]]:
    payment_rows = db.execute(
        select(Payment.payment_method, func.sum(Payment.amount))
        .where(
            Payment.gym_id == gym_id,
            Payment.status == "completed",
            Payment.transaction_date >= start,
            Payment.transaction_date < end,
        )
        .group_by(Payment.payment_method)
    ).all()
    refund_rows = db.execute(
        select(Payment.payment_method, func.sum(PaymentRefund.amount))
        .join(Payment, Payment.id == PaymentRefund.payment_id)
        .where(
            PaymentRefund.gym_id == gym_id,
            Payment.status == "completed",
            PaymentRefund.transaction_date >= start,
            PaymentRefund.transaction_date < end,
        )
        .group_by(Payment.payment_method)
    ).all()
    return (
        {method: amount or ZERO for method, amount in payment_rows},
        {method: amount or ZERO for method, amount in refund_rows},
    )


def _method_summaries(
    gross: dict[str, Decimal],
    refunds: dict[str, Decimal],
) -> list[PaymentMethodSummary]:
    return [
        PaymentMethodSummary(
            payment_method=method,
            gross_collected=gross.get(method, ZERO),
            refunded=refunds.get(method, ZERO),
            net_collected=gross.get(method, ZERO) - refunds.get(method, ZERO),
        )
        for method in PAYMENT_METHODS
        if gross.get(method, ZERO) or refunds.get(method, ZERO)
    ]


def daily_payment_summary(db: Session, gym: Gym, day: date) -> DailyPaymentSummaryResponse:
    start, end = _local_day_bounds(gym, day)
    gross, refunds = _collection_methods(db, gym.id, start, end)
    methods = _method_summaries(gross, refunds)
    return DailyPaymentSummaryResponse(
        transaction_date=day,
        currency=gym.currency,
        gross_collected=sum(gross.values(), ZERO),
        refunds=sum(refunds.values(), ZERO),
        net_collected=sum(gross.values(), ZERO) - sum(refunds.values(), ZERO),
        methods=methods,
    )


def monthly_payment_summary(db: Session, gym: Gym, year: int, month: int) -> MonthlyPaymentSummaryResponse:
    start = _local_month_start(gym, date(year, month, 1))
    end = _local_day_bounds(gym, date(year, month, monthrange(year, month)[1]))[1]
    gross, refunds = _collection_methods(db, gym.id, start, end)
    return MonthlyPaymentSummaryResponse(
        year=year,
        month=month,
        currency=gym.currency,
        gross_collected=sum(gross.values(), ZERO),
        refunds=sum(refunds.values(), ZERO),
        net_collected=sum(gross.values(), ZERO) - sum(refunds.values(), ZERO),
        methods=_method_summaries(gross, refunds),
    )


def payment_summary(db: Session, gym: Gym) -> PaymentSummaryResponse:
    local_now = _local_now(gym)
    today = local_now.date()
    day_start, day_end = _local_day_bounds(gym, today)
    month_start = _local_month_start(gym, today)
    gross_today, refunded_today = _collection_methods(db, gym.id, day_start, day_end)
    gross_month, refunded_month = _collection_methods(
        db,
        gym.id,
        month_start,
        day_end,
    )
    gross_total = db.scalar(
        select(func.coalesce(func.sum(Payment.amount), 0)).where(
            Payment.gym_id == gym.id,
            Payment.status == "completed",
        )
    ) or ZERO
    refund_total = db.scalar(
        select(func.coalesce(func.sum(PaymentRefund.amount), 0)).where(PaymentRefund.gym_id == gym.id)
    ) or ZERO
    all_dues = _balance_records(db, gym.id, today=today)
    outstanding_total = sum(
        (balance.outstanding_balance for balance in all_dues),
        ZERO,
    )
    unpaid = sum(balance.payment_status == "unpaid" for balance in all_dues)
    partial = sum(balance.payment_status == "partially_paid" for balance in all_dues)
    overdue = sum(balance.end_date < today for balance in all_dues)
    return PaymentSummaryResponse(
        currency=gym.currency,
        total_collected=gross_total - refund_total,
        today_collected=sum(gross_today.values(), ZERO) - sum(refunded_today.values(), ZERO),
        month_collected=sum(gross_month.values(), ZERO) - sum(refunded_month.values(), ZERO),
        total_outstanding=outstanding_total,
        unpaid_memberships=unpaid,
        partially_paid_memberships=partial,
        overdue_memberships=overdue,
        daily_method_breakdown=_method_summaries(gross_today, refunded_today),
    )


def member_payment_history(db: Session, gym: Gym, member_id: UUID, *, page: int, page_size: int):
    member = db.scalar(
        select(GymMember).where(GymMember.id == member_id, GymMember.gym_id == gym.id)
    )
    if member is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Member not found.")
    payment_list = list_payments(
        db,
        gym.id,
        search=None,
        payment_status=None,
        payment_method=None,
        member_id=member_id,
        membership_id=None,
        date_from=None,
        date_to=None,
        page=page,
        page_size=page_size,
        sort_order="desc",
    )
    balances = _balance_page(
        db,
        gym.id,
        member_id=member_id,
        page=1,
        page_size=100,
        outstanding_only=False,
    )
    return payment_list, balances.memberships


def membership_payment_history(db: Session, gym: Gym, membership_id: UUID, *, page: int, page_size: int):
    membership = db.scalar(
        select(Membership).where(Membership.id == membership_id, Membership.gym_id == gym.id)
    )
    if membership is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Membership not found.")
    payment_list = list_payments(
        db,
        gym.id,
        search=None,
        payment_status=None,
        payment_method=None,
        member_id=None,
        membership_id=membership_id,
        date_from=None,
        date_to=None,
        page=page,
        page_size=page_size,
        sort_order="asc",
    )
    balances = _balance_page(
        db,
        gym.id,
        membership_id=membership_id,
        page=1,
        page_size=1,
        outstanding_only=False,
    )
    return payment_list, balances.memberships


def export_payment_rows(
    db: Session,
    gym_id: UUID,
    *,
    date_from: datetime | None,
    date_to: datetime | None,
) -> list[PaymentResponse]:
    query = _payment_list_query(gym_id)
    if date_from:
        query = query.where(Payment.transaction_date >= date_from)
    if date_to:
        query = query.where(Payment.transaction_date < date_to)
    rows = list(db.execute(query.order_by(Payment.transaction_date.desc())).all())
    refunds = _refund_total_by_payment(db, gym_id, [row[0].id for row in rows])
    return [
        _payment_response(payment, name, phone, plan, refunds.get(payment.id, ZERO))
        for payment, name, phone, plan in rows
    ]


def total_pages(total: int, page_size: int) -> int:
    return ceil(total / page_size) if total else 0
