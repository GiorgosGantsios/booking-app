from pydantic import BaseModel
from datetime import datetime
from typing import Optional


class BookingCreate(BaseModel):
    slot_id: int
    customer_id: int
    notes: Optional[str] = None


class BookingUpdate(BaseModel):
    slot_id: Optional[int]= None
    customer_id: Optional[int] = None
    notes: Optional[str] = None


class BookingResponse(BaseModel):
    id: int
    slot_id : int
    customer_id: int
    notes: str

    class Config:
        from_attributes = True