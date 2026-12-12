from datetime import datetime

from fastapi import HTTPException
from sqlalchemy.orm import Session

from models.business import Business
from models.availability_exception import AvailabilityException
from models.offering import Offering
from models.slot import Slot
from models.booking import Booking
from services.business_service import require_business_access
from services.offering_service import refresh_slots


def list_exceptions_service(db: Session, business_id: int, current_user):
    business = db.get(Business, business_id)
    if not business:
        raise HTTPException(404, "Business not found")
    require_business_access(db, business, current_user)

    return db.query(AvailabilityException).filter(
        AvailabilityException.business_id == business_id
    ).order_by(AvailabilityException.date).all()


def create_exception_service(db: Session, business_id: int, payload, current_user):
    business = db.get(Business, business_id)
    if not business:
        raise HTTPException(404, "Business not found")
    require_business_access(db, business, current_user)

    existing = db.query(AvailabilityException).filter(
        AvailabilityException.business_id == business_id,
        AvailabilityException.date == payload.date
    ).first()
    if existing:
        raise HTTPException(400, "An exception already exists for this date")

    exception = AvailabilityException(business_id=business_id, date=payload.date, reason=payload.reason)
    db.add(exception)
    db.commit()
    db.refresh(exception)

    day_start = datetime.combine(payload.date, datetime.min.time())
    day_end = datetime.combine(payload.date, datetime.max.time())
    offering_ids = db.query(Offering.id).filter(Offering.business_id == business_id)

    # Free up not-yet-booked slots for this date - customers can no longer book them.
    db.query(Slot).filter(
        Slot.offering_id.in_(offering_ids),
        Slot.start_time >= day_start,
        Slot.start_time <= day_end,
        Slot.is_available == True
    ).delete(synchronize_session=False)
    db.commit()

    # Surface (but don't touch) any already-booked slots on this date - the
    # owner needs to manually cancel/reschedule those from the dashboard.
    conflicting = db.query(Booking).join(Slot, Booking.slot_id == Slot.id).join(Offering).filter(
        Offering.business_id == business_id,
        Slot.start_time >= day_start,
        Slot.start_time <= day_end,
        Slot.is_available == False
    ).all()

    conflicts = [
        {
            "booking_id": b.id,
            "offering_name": b.slot.offering.name if b.slot and b.slot.offering else None,
            "customer_id": b.customer_id,
            "start_time": b.slot.start_time.isoformat() if b.slot else "",
        }
        for b in conflicting
    ]

    return {"exception": exception, "conflicting_bookings": conflicts}


def delete_exception_service(db: Session, business_id: int, exception_id: int, current_user):
    business = db.get(Business, business_id)
    if not business:
        raise HTTPException(404, "Business not found")
    require_business_access(db, business, current_user)

    exception = db.query(AvailabilityException).filter(
        AvailabilityException.id == exception_id,
        AvailabilityException.business_id == business_id
    ).first()
    if not exception:
        raise HTTPException(404, "Exception not found")

    db.delete(exception)
    db.commit()

    # Re-open the date immediately if it falls within the rolling slot window.
    offerings = db.query(Offering).filter(Offering.business_id == business_id).all()
    for offering in offerings:
        refresh_slots(offering, db)
