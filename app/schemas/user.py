from pydantic import BaseModel, EmailStr, Field

class UserCreate(BaseModel):
    username: str
    email: EmailStr | None = Field(default=None)
    password: str
    is_customer: bool

class UserResponse(BaseModel):
    username: str
    email: EmailStr | None = Field(default=None)
    is_customer: bool
