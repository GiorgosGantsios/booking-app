from pydantic import BaseModel, EmailStr, Field
from typing import Optional

class BusinessCreate(BaseModel):
    business_name: str = Field(..., min_length=1, max_length=100)
    business_email: EmailStr | None = Field(default=None)
    description: str = Field(..., max_length=2000)
    location: str = Field(..., max_length=200)

class BusinessResponse(BaseModel):
    id: int
    user_id: int
    business_name: str
    business_email: EmailStr | None = Field(default=None)
    description: str
    location: str

    class Config:
        orm_mode = True

class BusinessUpdate(BaseModel):
    business_name: Optional[str] = Field(None, min_length=1, max_length=100)
    business_email: Optional[EmailStr] = None
    description: Optional[str] = Field(None, max_length=2000)
    location: Optional[str] = Field(None, max_length=200)

class MyBusinessResponse(BusinessResponse):
    role: str  # "owner" or "staff"