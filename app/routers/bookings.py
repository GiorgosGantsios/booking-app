from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from typing import List

from dependencies import get_db
from core.security import get_current_user

from models.user import User
from schemas.booking import BookingCreate, BookingUpdate, BookingResponse

from services.booking_service import (
    create_booking_service,
    get_booking_by_id,
    get_bookings_by_offering,
    update_booking_service,
    delete_booking_service,
    get_bookings_by_customer_service,
    confirm_reschedule_service,
    decline_reschedule_service,
)

router = APIRouter(prefix="/bookings", tags=["bookings"])

@router.post("/", response_model=BookingResponse)
def create_booking(
    booking: BookingCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return create_booking_service(db, booking, current_user)

@router.get("/{booking_id}", response_model=BookingResponse)
def get_booking(
    booking_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return get_booking_by_id(db, booking_id, current_user)

@router.get("/offering/{offering_id}", response_model=List[BookingResponse])
def get_bookings(
    offering_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return get_bookings_by_offering(db, offering_id, current_user)

@router.get("/customer/{customer_id}", response_model=List[BookingResponse])
def get_bookings_by_customer(
    customer_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return get_bookings_by_customer_service(db, customer_id, current_user)

@router.put("/{booking_id}", response_model=BookingResponse)
def update_booking(
    booking_id: int,
    booking_update: BookingUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return update_booking_service(db, booking_id, booking_update, current_user)

@router.delete("/{booking_id}")
def delete_booking(
    booking_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    delete_booking_service(db, booking_id, current_user)
    return {"detail": "Booking deleted"}

@router.post("/{booking_id}/confirm-reschedule", response_model=BookingResponse)
def confirm_reschedule(
    booking_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return confirm_reschedule_service(db, booking_id, current_user)

@router.post("/{booking_id}/decline-reschedule", response_model=BookingResponse)
def decline_reschedule(
    booking_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return decline_reschedule_service(db, booking_id, current_user)