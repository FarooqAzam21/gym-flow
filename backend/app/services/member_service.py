import secrets
from datetime import UTC, datetime
from math import ceil
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import case, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.member import GymMember
from app.schemas.member import MemberCreate, MemberStatsResponse, MemberUpdate


def _normalized_email(email: str | None) -> str | None:
    return email.strip().lower() if email else None


def create_member(db: Session, gym_id: UUID, payload: MemberCreate) -> GymMember:
    email = _normalized_email(str(payload.email) if payload.email is not None else None)
    if email is not None and db.scalar(
        select(GymMember.id).where(GymMember.gym_id == gym_id, GymMember.email == email)
    ):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="A member with this email already exists.")

    member = GymMember(
        gym_id=gym_id,
        member_code=f"GF-{secrets.token_hex(8).upper()}",
        full_name=payload.full_name,
        phone=payload.phone,
        email=email,
        gender=payload.gender,
        date_of_birth=payload.date_of_birth,
        address=payload.address,
        emergency_contact_name=payload.emergency_contact_name,
        emergency_contact_phone=payload.emergency_contact_phone,
        profile_image_url=payload.profile_image_url,
        notes=payload.notes,
    )
    db.add(member)
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        if email is not None and db.scalar(
            select(GymMember.id).where(GymMember.gym_id == gym_id, GymMember.email == email)
        ):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="A member with this email already exists.",
            ) from error
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A member code conflict occurred. Please retry.",
        ) from error
    db.refresh(member)
    return member


def list_members(
    db: Session,
    gym_id: UUID,
    *,
    search: str | None,
    member_status: str | None,
    page: int,
    page_size: int,
    sort_by: str,
    sort_order: str,
) -> tuple[list[GymMember], int]:
    filters = [GymMember.gym_id == gym_id]
    if member_status is not None:
        filters.append(GymMember.status == member_status)
    if search:
        term = f"%{search.strip()}%"
        phone_digits = "".join(character for character in search if character.isdigit())
        normalized_phone = GymMember.phone
        for character in (" ", "-", "(", ")", "+", "."):
            normalized_phone = func.replace(normalized_phone, character, "")
        phone_search = GymMember.phone.ilike(term)
        if phone_digits:
            phone_search = or_(phone_search, normalized_phone.ilike(f"%{phone_digits}%"))
        filters.append(
            or_(
                GymMember.full_name.ilike(term),
                phone_search,
                GymMember.email.ilike(term),
            )
        )

    total = db.scalar(select(func.count(GymMember.id)).where(*filters)) or 0
    column = {
        "joined_at": GymMember.joined_at,
        "full_name": GymMember.full_name,
        "created_at": GymMember.created_at,
    }[sort_by]
    ordering = column.asc() if sort_order == "asc" else column.desc()
    members = list(
        db.scalars(
            select(GymMember)
            .where(*filters)
            .order_by(ordering, GymMember.id.asc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()
    )
    return members, total


def get_member(db: Session, gym_id: UUID, member_id: UUID) -> GymMember:
    member = db.scalar(
        select(GymMember).where(GymMember.id == member_id, GymMember.gym_id == gym_id)
    )
    if member is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Member not found.")
    return member


def update_member(db: Session, gym_id: UUID, member_id: UUID, payload: MemberUpdate) -> GymMember:
    member = get_member(db, gym_id, member_id)
    updates = payload.model_dump(exclude_unset=True)
    if "email" in updates:
        updates["email"] = _normalized_email(str(payload.email) if payload.email is not None else None)
        if updates["email"] is not None and db.scalar(
            select(GymMember.id).where(
                GymMember.gym_id == gym_id,
                GymMember.email == updates["email"],
                GymMember.id != member_id,
            )
        ):
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="A member with this email already exists.")
    for field, value in updates.items():
        setattr(member, field, value)
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Member information conflicts with an existing record.",
        ) from error
    db.refresh(member)
    return member


def archive_member(db: Session, gym_id: UUID, member_id: UUID) -> GymMember:
    member = get_member(db, gym_id, member_id)
    member.status = "archived"
    db.commit()
    db.refresh(member)
    return member


def get_member_stats(db: Session, gym_id: UUID) -> MemberStatsResponse:
    now = datetime.now(UTC)
    month_start = datetime(now.year, now.month, 1, tzinfo=UTC)
    row = db.execute(
        select(
            func.count(GymMember.id),
            func.coalesce(func.sum(case((GymMember.status == "active", 1), else_=0)), 0),
            func.coalesce(func.sum(case((GymMember.status == "inactive", 1), else_=0)), 0),
            func.coalesce(func.sum(case((GymMember.status == "archived", 1), else_=0)), 0),
            func.coalesce(
                func.sum(case((GymMember.joined_at >= month_start, 1), else_=0)),
                0,
            ),
        ).where(GymMember.gym_id == gym_id)
    ).one()
    return MemberStatsResponse(
        total_members=row[0],
        active_members=row[1],
        inactive_members=row[2],
        archived_members=row[3],
        new_members_this_month=row[4],
    )


def total_pages(total: int, page_size: int) -> int:
    return ceil(total / page_size) if total else 0
