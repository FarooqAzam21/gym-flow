from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr


class GymRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    slug: str
    email: EmailStr
    phone: str
    address: str | None
    currency: str
    timezone: str
    is_active: bool
    created_at: datetime
    updated_at: datetime
