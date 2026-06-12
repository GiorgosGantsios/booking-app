from fastapi import HTTPException
from sqlalchemy.orm import Session, joinedload

from models.booking import Booking
from models.offering import Offering
from models.slot import Slot


def create_booking_service(db, booking, current_user):

    slot = db.get(Slot, booking.slot_id)

    if not slot:
        raise HTTPException(404, "Slot not found")

    if not slot.is_available:
        raise HTTPException(400, "Slot is not available")
    
    # slot must be marked as unavailable before creating booking to prevent race conditions
    slot.is_available = False
    db.add(slot)
    db.commit()
    db.refresh(slot)

    # if slot is available and current user is customer, create booking
    db_booking = Booking(
        slot_id=booking.slot_id,
        customer_id=current_user.id,
        notes=booking.notes
    )
    db.add(db_booking)
    db.commit()
    db.refresh(db_booking)
    return db_booking


def get_booking_by_id(db: Session, id: int):
    booking = db.query(Booking).options(
        joinedload(Booking.slot).joinedload(Slot.offering).joinedload(Offering.business)
    ).get(id)

    if not booking:
        raise HTTPException(404, "Booking not found")

    _load_booking_details(booking)
    return booking


def get_bookings_by_offering(db: Session, offering_id: int):
    bookings = db.query(Booking).join(Slot).options(
        joinedload(Booking.slot).joinedload(Slot.offering).joinedload(Offering.business)
    ).filter(Slot.offering_id == offering_id).all()
    bookings = [_load_booking_details(booking) for booking in bookings]
    return bookings


def get_bookings_by_customer_service(db: Session, customer_id: int):
    bookings = db.query(Booking).options(
        joinedload(Booking.slot).joinedload(Slot.offering).joinedload(Offering.business)
    ).filter(Booking.customer_id == customer_id).all()
    bookings = [_load_booking_details(booking) for booking in bookings]
    return bookings


def _load_booking_details(booking: Booking):
    slot = booking.slot
    offering = getattr(slot, 'offering', None) if slot else None
    business = getattr(offering, 'business', None) if offering else None

    booking.business_name = getattr(business, 'business_name', None)
    booking.offering_name = getattr(offering, 'name', None)
    booking.duration = getattr(offering, 'duration', None)
    booking.price = getattr(offering, 'price', None)
    return booking
def update_booking_service(db: Session, id: int, booking_update, current_user):
    # only the customer who made the booking can update it
    # or the business who owns the offering can update it (e.g. to cancel it)
    booking = db.get(Booking, id)
    if not booking:
        raise HTTPException(404, "Booking not found")
    if booking.customer_id != current_user.id and booking.slot.offering.business.user_id != current_user.id:
        raise HTTPException(403, "Not authorized to update this booking")
    update_data = booking_update.model_dump(exclude_unset=True)
    if "slot_id" in update_data and update_data["slot_id"] is not None:
        new_slot = db.get(Slot, update_data["slot_id"])
        if not new_slot:
            raise HTTPException(404, "New slot not found")
        if not new_slot.is_available:
            raise HTTPException(400, "New slot is not available")
        # mark old slot as available
        booking.slot.is_available = True
        db.add(booking.slot)
        # mark new slot as unavailable
        new_slot.is_available = False
        db.add(new_slot)
        db.commit()
        db.refresh(new_slot)
        booking.slot_id = update_data["slot_id"]
    if "customer_id" in update_data and update_data["customer_id"] is not None:
        booking.customer_id = update_data["customer_id"]
    if "notes" in update_data:
        booking.notes = update_data["notes"]
    db.add(booking)
    db.commit()
    db.refresh(booking)
    return booking

def delete_booking_service(db: Session, id: int, current_user):
    booking = db.get(Booking, id)
    if not booking:
        raise HTTPException(404, "Booking not found")
    if booking.customer_id != current_user.id and booking.slot.offering.business.user_id != current_user.id:
        raise HTTPException(403, "Not authorized to delete this booking")
    # mark slot as available again
    booking.slot.is_available = True
    db.add(booking.slot)
    db.delete(booking)
    db.commit()
    return None