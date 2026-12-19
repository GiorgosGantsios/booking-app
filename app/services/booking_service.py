import logging
from datetime import datetime

from fastapi import HTTPException
from sqlalchemy.orm import Session, joinedload

from models.booking import Booking
from models.offering import Offering
from models.slot import Slot
from services.business_service import require_business_access, user_has_business_access
from services.notification_service import (
    send_booking_confirmation_email,
    send_new_booking_owner_email,
    send_reschedule_proposed_email,
)

logger = logging.getLogger(__name__)


def _claim_slot(db: Session, slot_id: int):
    # One UPDATE that only matches a free slot, so two requests can't both win.
    claimed = db.query(Slot).filter(
        Slot.id == slot_id, Slot.is_available == True, Slot.start_time > datetime.now()
    ).update(
        {"is_available": False}, synchronize_session=False
    )
    if not claimed:
        raise HTTPException(400, "Slot is not available")


def create_booking_service(db, booking, current_user):

    slot = db.get(Slot, booking.slot_id)

    if not slot:
        raise HTTPException(404, "Slot not found")

    # The claim and the booking commit together: a failure in between must not leave the slot taken with no booking.
    _claim_slot(db, slot.id)
    db_booking = Booking(
        slot_id=booking.slot_id,
        customer_id=current_user.id,
        notes=booking.notes
    )
    db.add(db_booking)
    db.commit()
    db.refresh(db_booking)

    # Best-effort notifications - must never block/fail the booking itself.
    try:
        offering = slot.offering
        business = offering.business if offering else None
        if offering and business:
            send_booking_confirmation_email(current_user, business, offering, slot)
            send_new_booking_owner_email(business, offering, slot, current_user)
    except Exception:
        logger.exception("Failed to send booking notification emails")

    return db_booking


def get_booking_by_id(db: Session, id: int, current_user):
    booking = db.query(Booking).options(
        joinedload(Booking.slot).joinedload(Slot.offering).joinedload(Offering.business),
        joinedload(Booking.pending_slot),
    ).get(id)

    if not booking:
        raise HTTPException(404, "Booking not found")
    if booking.customer_id != current_user.id and not _has_business_access(db, booking, current_user):
        raise HTTPException(403, "Not authorized to view this booking")

    _load_booking_details(booking)
    return booking


def get_bookings_by_offering(db: Session, offering_id: int, current_user):
    offering = db.get(Offering, offering_id)
    if not offering:
        raise HTTPException(404, "Offering not found")
    require_business_access(db, offering.business, current_user)
    bookings = db.query(Booking).join(Slot, Booking.slot_id == Slot.id).options(
        joinedload(Booking.slot).joinedload(Slot.offering).joinedload(Offering.business),
        joinedload(Booking.pending_slot),
    ).filter(Slot.offering_id == offering_id).all()
    bookings = [_load_booking_details(booking) for booking in bookings]
    return bookings


def get_bookings_by_customer_service(db: Session, customer_id: int, current_user):
    if customer_id != current_user.id:
        raise HTTPException(403, "Not authorized to view these bookings")
    bookings = db.query(Booking).options(
        joinedload(Booking.slot).joinedload(Slot.offering).joinedload(Offering.business),
        joinedload(Booking.pending_slot),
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
def _has_business_access(db: Session, booking: Booking, current_user) -> bool:
    return user_has_business_access(db, booking.slot.offering.business, current_user)


def update_booking_service(db: Session, id: int, booking_update, current_user):
    # only the customer who made the booking can update it
    # or the business owner/staff who owns the offering can update it (e.g. to reschedule/cancel it)
    booking = db.get(Booking, id)
    if not booking:
        raise HTTPException(404, "Booking not found")

    is_customer = booking.customer_id == current_user.id
    if not is_customer and not _has_business_access(db, booking, current_user):
        raise HTTPException(403, "Not authorized to update this booking")

    update_data = booking_update.model_dump(exclude_unset=True)

    if "slot_id" in update_data and update_data["slot_id"] is not None:
        new_slot = db.get(Slot, update_data["slot_id"])
        if not new_slot:
            raise HTTPException(404, "New slot not found")
        if not new_slot.is_available:
            raise HTTPException(400, "New slot is not available")
        if new_slot.offering_id != booking.slot.offering_id:
            raise HTTPException(400, "A booking can only be rescheduled to a slot of the same offering")

        if is_customer:
            # The customer is moving their own booking - applies immediately, no approval needed.
            _claim_slot(db, new_slot.id)
            booking.slot.is_available = True
            db.add(booking.slot)
            booking.slot_id = new_slot.id
        else:
            # The business is proposing a new time - hold the slot but don't move the
            # booking yet. The customer has to confirm it via confirm_reschedule_service.
            if booking.pending_slot_id:
                raise HTTPException(400, "A reschedule is already pending for this booking")

            old_slot = booking.slot
            _claim_slot(db, new_slot.id)
            booking.pending_slot_id = new_slot.id
            db.add(booking)
            db.commit()
            db.refresh(booking)

            try:
                customer = booking.customer
                offering = old_slot.offering
                business = offering.business if offering else None
                if customer and offering and business:
                    send_reschedule_proposed_email(customer, business, offering, old_slot, new_slot)
            except Exception:
                logger.exception("Failed to send reschedule-proposed notification email")

            return _load_booking_details(booking)

    if "notes" in update_data:
        booking.notes = update_data["notes"]
    db.add(booking)
    db.commit()
    db.refresh(booking)
    return _load_booking_details(booking)


def confirm_reschedule_service(db: Session, id: int, current_user):
    booking = db.get(Booking, id)
    if not booking:
        raise HTTPException(404, "Booking not found")
    if booking.customer_id != current_user.id:
        raise HTTPException(403, "Only the customer can confirm a reschedule")
    if not booking.pending_slot_id:
        raise HTTPException(400, "No reschedule is pending for this booking")

    old_slot = booking.slot
    new_slot = booking.pending_slot

    old_slot.is_available = True
    db.add(old_slot)
    booking.slot_id = new_slot.id
    booking.pending_slot_id = None
    db.add(booking)
    db.commit()
    db.refresh(booking)
    return _load_booking_details(booking)


def decline_reschedule_service(db: Session, id: int, current_user):
    booking = db.get(Booking, id)
    if not booking:
        raise HTTPException(404, "Booking not found")
    if booking.customer_id != current_user.id and not _has_business_access(db, booking, current_user):
        raise HTTPException(403, "Not authorized")
    if not booking.pending_slot_id:
        raise HTTPException(400, "No reschedule is pending for this booking")

    pending_slot = booking.pending_slot
    pending_slot.is_available = True
    db.add(pending_slot)
    booking.pending_slot_id = None
    db.add(booking)
    db.commit()
    db.refresh(booking)
    return _load_booking_details(booking)


def delete_booking_service(db: Session, id: int, current_user):
    booking = db.get(Booking, id)
    if not booking:
        raise HTTPException(404, "Booking not found")
    if booking.customer_id != current_user.id and not _has_business_access(db, booking, current_user):
        raise HTTPException(403, "Not authorized to delete this booking")
    # mark slot as available again
    booking.slot.is_available = True
    db.add(booking.slot)
    # release any pending reschedule hold too
    if booking.pending_slot_id:
        booking.pending_slot.is_available = True
        db.add(booking.pending_slot)
    db.delete(booking)
    db.commit()
    return None