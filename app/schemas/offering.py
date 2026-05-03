from pydantic import BaseModel, Field
from typing import Optional

class OfferingCreate(BaseModel):
    business_id: int
    name: str = Field(..., min_length=1, max_length=100)
    duration: int = Field(..., gt=0, description="Duration in minutes")
    price: float = Field(..., ge=0)

class OfferingUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    duration: Optional[int] = Field(None, gt=0)
    price: Optional[float] = Field(None, ge=0)

class OfferingResponse(BaseModel):
    id: int
    business_id: int
    name: str
    duration: int
    price: float

    class Config:
        orm_mode = True