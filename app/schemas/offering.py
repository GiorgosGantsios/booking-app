from pydantic import BaseModel, Field
from datetime import time
from typing import List, Optional

class OfferingCreate(BaseModel):
    business_id: int
    name: str
    duration: int
    price: float
    available_days: List[str]  # ["mon", "tue"]
    start_time: time
    end_time: time

class OfferingUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    duration: Optional[int] = Field(None, gt=0)
    price: Optional[float] = Field(None, ge=0)
    available_days: Optional[List[str]] = None  # ["mon", "tue"]
    start_time: Optional[time] = None
    end_time: Optional[time] = None

class OfferingResponse(BaseModel):
    id: int
    business_id: int
    name: str
    duration: int
    price: float
    available_days: List[str]
    start_time: time
    end_time: time
    
    class Config:
        orm_mode = True
        