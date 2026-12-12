from pydantic import BaseModel, EmailStr, Field
from typing import Optional

# Plain characters only: usernames end up in emails and logs.
USERNAME_PATTERN = r"^[A-Za-z0-9_.-]+$"

class UserCreate(BaseModel):
    username: str = Field(..., min_length=1, max_length=100, pattern=USERNAME_PATTERN)
    email: EmailStr | None = Field(default=None)
    password: str = Field(..., min_length=8, max_length=72)  # bcrypt ignores bytes past 72
    is_customer: bool

class UserResponse(BaseModel):
    username: str
    email: EmailStr | None = Field(default=None)
    is_customer: bool

# /users/me serves the logged-in user's own record, and the frontend keys its
# bookings lookups off the id.
class CurrentUserResponse(UserResponse):
    id: int

class UserUpdate(BaseModel):
    username: Optional[str] = Field(None, min_length=1, max_length=100, pattern=USERNAME_PATTERN)
    email: Optional[EmailStr] = None