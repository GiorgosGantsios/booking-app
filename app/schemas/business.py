from pydantic import BaseModel, EmailStr, Field
from typing import Optional

class BusinessCreate(BaseModel):
    user_id: int
    business_name: str
    business_email: EmailStr | None = Field(default=None)
    description: str
    location: str

class BusinessResponse(BaseModel):
    id: int
    business_name: str
    business_email: EmailStr | None = Field(default=None)
    description: str
    location: str

class BusinessUpdate(BaseModel):
    business_name: Optional[str] = Field(None, min_length=1, max_length=100)
    business_email: Optional[EmailStr] = None
    description: Optional[str] = None
    location: Optional[str] = None