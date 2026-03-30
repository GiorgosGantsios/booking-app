from pydantic import BaseModel, EmailStr, Field

class BusinessCreate(BaseModel):
    user_id: int
    business_name: str
    business_email: EmailStr | None = Field(default=None)
    description: str
    location: str

class BusinessResponse(BaseModel):
    business_name: str
    business_email: EmailStr | None = Field(default=None)
    description: str
    location: str
