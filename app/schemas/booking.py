from pydantic import BaseModel
from datetime import datetime
from typing import Optional

from schemas.slot import SlotResponse


class BookingCreate(BaseModel):
    slot_id: int
    customer_id: Optional[int] = None
    notes: Optional[str] = None


class BookingUpdate(BaseModel):
    slot_id: Optional[int]= None
    customer_id: Optional[int] = None
    notes: Optional[str] = None


class BookingResponse(BaseModel):
    id: int
    slot_id: int
    customer_id: int
    notes: Optional[str] = None
    slot: Optional[SlotResponse] = None
    business_name: Optional[str] = None
    offering_name: Optional[str] = None
    duration: Optional[int] = None
    price: Optional[float] = None

    class Config:
        from_attributes = True