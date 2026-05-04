from pydantic import BaseModel, EmailStr, Field
from typing import Optional

class UserCreate(BaseModel):
    username: str
    email: EmailStr | None = Field(default=None)
    password: str
    is_customer: bool

class UserResponse(BaseModel):
    username: str
    email: EmailStr | None = Field(default=None)
    is_customer: bool

class UserUpdate(BaseModel):
    username: Optional[str] = Field(None, min_length=1, max_length=100)
    email: Optional[EmailStr] = None
    password: Optional[str] = None
    is_customer: Optional[bool] = None