from pydantic import BaseModel
from datetime import date
from typing import Optional, List


class AvailabilityExceptionCreate(BaseModel):
    date: date
    reason: Optional[str] = None


class AvailabilityExceptionResponse(BaseModel):
    id: int
    business_id: int
    date: date
    reason: Optional[str] = None

    class Config:
        orm_mode = True


class ConflictingBooking(BaseModel):
    booking_id: int
    offering_name: Optional[str] = None
    customer_id: int
    start_time: str


class AvailabilityExceptionCreateResult(BaseModel):
    exception: AvailabilityExceptionResponse
    conflicting_bookings: List[ConflictingBooking] = []
