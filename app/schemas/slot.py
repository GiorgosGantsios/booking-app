from pydantic import BaseModel
from datetime import datetime
from typing import Optional


class SlotCreate(BaseModel):
    offering_id: int
    start_time: datetime


class SlotUpdate(BaseModel):
    start_time: Optional[datetime] = None
    is_available: Optional[bool] = None


class SlotResponse(BaseModel):
    id: int
    offering_id: int
    start_time: datetime
    end_time: datetime
    is_available: bool

    class Config:
        from_attributes = True