import csv
from datetime import date
from io import StringIO
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import get_current_user, require_roles
from app.models.role import UserRole
from app.models.user import User
from app.schemas.payment import (
    DailyPaymentSummaryResponse,
    MonthlyPaymentSummaryResponse,
    PaymentBalanceListResponse,
    PaymentCreate,
    PaymentDetailResponse,
    PaymentHistoryResponse,
    PaymentListResponse,
    PaymentRefundCreate,
    PaymentSummaryResponse,
)
from app.services.payment_service import (
    _local_day_bounds,
    _local_now,
    dues,
    export_payment_rows,
    member_payment_history,
    membership_payment_history,
    overdue_dues,
    payment_detail,
    payment_summary,
    daily_payment_summary,
    monthly_payment_summary,
    list_payments,
    record_payment,
    refund_payment,
    total_pages,
)

router = APIRouter(tags=["Payments"])
_viewers = require_roles(
    UserRole.OWNER,
    UserRole.MANAGER,
    UserRole.RECEPTIONIST,
    UserRole.ACCOUNTANT,
)
_recorders = require_roles(
    UserRole.OWNER,
    UserRole.MANAGER,
    UserRole.RECEPTIONIST,
    UserRole.ACCOUNTANT,
)
_refunders = require_roles(UserRole.OWNER, UserRole.MANAGER, UserRole.ACCOUNTANT)


@router.get("/summary", response_model=PaymentSummaryResponse, summary="Get tenant payment summary")
def summary(
    current_user: User = Depends(_viewers),
    db: Session = Depends(get_db),
) -> PaymentSummaryResponse:
    return payment_summary(db, current_user.gym)


@router.get("/daily-summary", response_model=DailyPaymentSummaryResponse, summary="Get daily collection summary")
def daily_summary(
    transaction_date: date | None = None,
    current_user: User = Depends(_viewers),
    db: Session = Depends(get_db),
) -> DailyPaymentSummaryResponse:
    return daily_payment_summary(db, current_user.gym, transaction_date or _local_now(current_user.gym).date())


@router.get(
    "/monthly-summary",
    response_model=MonthlyPaymentSummaryResponse,
    summary="Get tenant monthly collections by payment method",
)
def monthly_summary(
    year: Annotated[int, Query(ge=2000, le=2200)],
    month: Annotated[int, Query(ge=1, le=12)],
    current_user: User = Depends(_viewers),
    db: Session = Depends(get_db),
) -> MonthlyPaymentSummaryResponse:
    return monthly_payment_summary(db, current_user.gym, year, month)


@router.get("/dues", response_model=PaymentBalanceListResponse, summary="List outstanding membership balances")
def list_dues(
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
    current_user: User = Depends(_viewers),
    db: Session = Depends(get_db),
) -> PaymentBalanceListResponse:
    return dues(db, current_user.gym, page=page, page_size=page_size)


@router.get("/overdue", response_model=PaymentBalanceListResponse, summary="List overdue membership balances")
def list_overdue(
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
    current_user: User = Depends(_viewers),
    db: Session = Depends(get_db),
) -> PaymentBalanceListResponse:
    return overdue_dues(db, current_user.gym, page=page, page_size=page_size)


@router.get("/member/{member_id}", response_model=PaymentHistoryResponse, summary="Get a member's payment history")
def member_history(
    member_id: UUID,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
    current_user: User = Depends(_viewers),
    db: Session = Depends(get_db),
) -> PaymentHistoryResponse:
    payments, balances = member_payment_history(
        db,
        current_user.gym,
        member_id,
        page=page,
        page_size=page_size,
    )
    return PaymentHistoryResponse(payments=payments.payments, memberships=balances)


@router.get(
    "/membership/{membership_id}",
    response_model=PaymentHistoryResponse,
    summary="Get a membership's payment history and balance",
)
def membership_history(
    membership_id: UUID,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
    current_user: User = Depends(_viewers),
    db: Session = Depends(get_db),
) -> PaymentHistoryResponse:
    payments, balances = membership_payment_history(
        db,
        current_user.gym,
        membership_id,
        page=page,
        page_size=page_size,
    )
    return PaymentHistoryResponse(payments=payments.payments, memberships=balances)


@router.get("/export", summary="Export tenant-scoped payment history as CSV")
def export_csv(
    date_from: date | None = None,
    date_to: date | None = None,
    current_user: User = Depends(_viewers),
    db: Session = Depends(get_db),
) -> Response:
    start = _local_day_bounds(current_user.gym, date_from)[0] if date_from else None
    end = _local_day_bounds(current_user.gym, date_to)[1] if date_to else None
    rows = export_payment_rows(db, current_user.gym_id, date_from=start, date_to=end)
    output = StringIO()
    writer = csv.writer(output)
    writer.writerow(
        [
            "Payment reference",
            "Member",
            "Member phone",
            "Plan",
            "Date",
            "Method",
            "Type",
            "Status",
            "Amount",
            "Refunded",
            "Net collected",
            "Currency",
            "External reference",
        ]
    )
    for payment in rows:
        fields = [
            payment.payment_reference,
            payment.member_full_name,
            payment.member_phone,
            payment.plan_name,
            payment.transaction_date.isoformat(),
            payment.payment_method,
            payment.payment_type,
            payment.status,
            str(payment.amount),
            str(payment.refunded_amount),
            str(payment.net_amount),
            payment.currency,
            payment.external_reference or "",
        ]
        writer.writerow(
            [
                f"'{value}" if isinstance(value, str) and value.lstrip().startswith(("=", "+", "-", "@")) else value
                for value in fields
            ]
        )
    return Response(
        content=output.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="gymflow-payments.csv"'},
    )


@router.post(
    "",
    response_model=PaymentDetailResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Record a payment against an outstanding membership balance",
)
def create(
    payload: PaymentCreate,
    current_user: User = Depends(_recorders),
    db: Session = Depends(get_db),
) -> PaymentDetailResponse:
    payment = record_payment(db, current_user.gym, current_user, payload)
    return payment_detail(db, current_user.gym_id, payment.id)


@router.get("", response_model=PaymentListResponse, summary="Search and list payment transactions")
def listing(
    search: Annotated[str | None, Query(max_length=120)] = None,
    payment_status: Annotated[
        Literal["completed", "pending", "failed", "refunded", "partially_refunded"] | None,
        Query(alias="status"),
    ] = None,
    payment_method: Literal["cash", "bank_transfer", "card", "online", "cheque", "other"] | None = None,
    member_id: UUID | None = None,
    membership_id: UUID | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
    sort_order: Literal["asc", "desc"] = "desc",
    current_user: User = Depends(_viewers),
    db: Session = Depends(get_db),
) -> PaymentListResponse:
    if date_from and date_to and date_from > date_to:
        from fastapi import HTTPException

        raise HTTPException(status_code=422, detail="date_from must not be after date_to.")
    start = _local_day_bounds(current_user.gym, date_from)[0] if date_from else None
    end = _local_day_bounds(current_user.gym, date_to)[1] if date_to else None
    return list_payments(
        db,
        current_user.gym_id,
        search=search,
        payment_status=payment_status,
        payment_method=payment_method,
        member_id=member_id,
        membership_id=membership_id,
        date_from=start,
        date_to=end,
        page=page,
        page_size=page_size,
        sort_order=sort_order,
    )


@router.get("/{payment_id}", response_model=PaymentDetailResponse, summary="Get payment and refund details")
def detail(
    payment_id: UUID,
    current_user: User = Depends(_viewers),
    db: Session = Depends(get_db),
) -> PaymentDetailResponse:
    return payment_detail(db, current_user.gym_id, payment_id)


@router.post(
    "/{payment_id}/refund",
    response_model=PaymentDetailResponse,
    summary="Record an immutable full or partial payment refund",
)
def refund(
    payment_id: UUID,
    payload: PaymentRefundCreate,
    current_user: User = Depends(_refunders),
    db: Session = Depends(get_db),
) -> PaymentDetailResponse:
    return refund_payment(db, current_user.gym, current_user, payment_id, payload)
