from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints

from app.models.role import UserRole
from app.schemas.gym import GymRead
from app.schemas.user import UserRead

OwnerPassword = Annotated[str, StringConstraints(min_length=12, max_length=128)]
LoginPassword = Annotated[str, StringConstraints(min_length=1, max_length=128)]
GymName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=120)]
FullName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=120)]
PhoneNumber = Annotated[str, StringConstraints(strip_whitespace=True, min_length=7, max_length=40)]


class RegisterRequest(BaseModel):
    gym_name: GymName
    owner_full_name: FullName
    email: EmailStr
    phone: PhoneNumber
    password: OwnerPassword


class LoginRequest(BaseModel):
    email: EmailStr
    password: LoginPassword


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserRead
    gym: GymRead


class AuthMeResponse(BaseModel):
    id: UUID
    gym_id: UUID
    full_name: str
    email: EmailStr
    phone: str
    role: UserRole
    is_active: bool
    gym: GymRead

    model_config = ConfigDict(from_attributes=True)


class MessageResponse(BaseModel):
    detail: Annotated[str, Field(min_length=1)]
