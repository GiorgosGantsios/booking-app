from schemas import offering
from models.user import User
from models.business import Business
from models.offering import Offering
from models.slot import Slot
from models.availability_exception import AvailabilityException
from schemas.offering import OfferingCreate, OfferingUpdate
from services.business_service import require_business_access
from fastapi import HTTPException
from enum import Enum

from datetime import datetime, timedelta
from sqlalchemy.orm import Session

def serialize_offering(offering: Offering):
    return {
        "id": offering.id,
        "business_id": offering.business_id,
        "name": offering.name,
        "duration": offering.duration,
        "price": offering.price,
        "available_days": offering.available_days.split(",") if offering.available_days else [],
        "start_time": offering.start_time,
        "end_time": offering.end_time,
    }

def generate_slots_for_date_range(offering: Offering, db: Session, start_date: datetime.date, end_date: datetime.date):
    """Generate slots for a specific date range, preserving existing booked slots."""
    days_map = {
        "mon": 0,
        "tue": 1,
        "wed": 2,
        "thu": 3,
        "fri": 4,
        "sat": 5,
        "sun": 6,
    }

    available_days = [d.strip().lower() for d in offering.available_days.split(",")]
    available_weekdays = [days_map[d] for d in available_days]

    excluded_dates = {
        row.date for row in
        db.query(AvailabilityException.date).filter(AvailabilityException.business_id == offering.business_id).all()
    }

    current_date = start_date
    while current_date <= end_date:
        if current_date.weekday() in available_weekdays and current_date not in excluded_dates:
            existing_starts = {
                row.start_time for row in db.query(Slot.start_time).filter(
                    Slot.offering_id == offering.id,
                    Slot.start_time >= datetime.combine(current_date, datetime.min.time()),
                    Slot.start_time < datetime.combine(current_date, datetime.max.time())
                )
            }

            current_time = datetime.combine(current_date, offering.start_time)
            end_boundary = datetime.combine(current_date, offering.end_time)

            current_time = current_time.replace(second=0, microsecond=0)
            end_boundary = end_boundary.replace(second=0, microsecond=0)

            while current_time + timedelta(minutes=offering.duration) <= end_boundary:
                slot_end = current_time + timedelta(minutes=offering.duration)

                if current_time not in existing_starts:
                    db.add(Slot(
                        offering_id=offering.id,
                        start_time=current_time,
                        end_time=slot_end,
                        is_available=True
                    ))
                current_time = slot_end

        current_date += timedelta(days=1)

    db.commit()

def generate_slots(offering: Offering, db: Session):
    """Generate slots for the next 14 days from today."""
    today = datetime.utcnow().date()
    end_date = today + timedelta(days=14)
    generate_slots_for_date_range(offering, db, today, end_date)

def refresh_slots(offering: Offering, db: Session):
    """Refresh slots - delete only future available slots and regenerate.
    This preserves booked slots and only regenerates available ones."""
    today = datetime.utcnow().date()
    
    # Delete only future available (not booked) slots
    db.query(Slot).filter(
        Slot.offering_id == offering.id,
        Slot.start_time >= datetime.combine(today, datetime.min.time()),
        Slot.is_available == True
    ).delete(synchronize_session=False)
    
    db.commit()
    
    # Regenerate slots for next 14 days
    end_date = today + timedelta(days=14)
    generate_slots_for_date_range(offering, db, today, end_date)

def create_offering_service(db: Session, offering, current_user):

    business = db.get(Business, offering.business_id)
    if not business:
        raise HTTPException(status_code=404, detail="Business not found")
    require_business_access(db, business, current_user)

    db_offering = Offering(
        business_id=business.id,
        name=offering.name,
        duration=offering.duration,
        price=offering.price,
        available_days=",".join(offering.available_days),
        start_time=offering.start_time.replace(second=0, microsecond=0),
        end_time=offering.end_time.replace(second=0, microsecond=0)
    )

    db.add(db_offering)
    db.commit()
    db.refresh(db_offering)

    # Generate slots for the next 14 days
    generate_slots(db_offering, db)

    # generate_slots() commits internally, which expires db_offering's
    # loaded attributes - serialize explicitly rather than returning the
    # (now attribute-less) ORM object directly.
    return serialize_offering(db_offering)

def get_offerings_by_business(db: Session, business_id: int):
    offerings = db.query(Offering).filter(Offering.business_id == business_id).all()
    return [serialize_offering(o) for o in offerings]

def update_offering_service(db: Session, id: int, offering_update, current_user):
    db_offering = db.get(Offering, id)

    if not db_offering:
        raise HTTPException(404, "Offering not found")

    require_business_access(db, db_offering.business, current_user)

    update_data = offering_update.model_dump(exclude_unset=True)

    regenerate_slots = False

    # Handle available_days (LIST -> STRING)
    if "available_days" in update_data:
        new_days = ",".join(update_data["available_days"])
        if db_offering.available_days != new_days:
            db_offering.available_days = new_days
            regenerate_slots = True

    # Handle start_time
    if "start_time" in update_data:
        new_start = update_data["start_time"].replace(second=0, microsecond=0)
        if db_offering.start_time != new_start:
            db_offering.start_time = new_start
            regenerate_slots = True

    # Handle end_time
    if "end_time" in update_data:
        new_end = update_data["end_time"].replace(second=0, microsecond=0)
        if db_offering.end_time != new_end:
            db_offering.end_time = new_end
            regenerate_slots = True

    # Handle duration
    if "duration" in update_data:
        if db_offering.duration != update_data["duration"]:
            db_offering.duration = update_data["duration"]
            regenerate_slots = True

    # Handle simple fields
    if "name" in update_data:
        db_offering.name = update_data["name"]

    if "price" in update_data:
        db_offering.price = update_data["price"]

    db.commit()
    db.refresh(db_offering)

    # Regenerate slots if schedule changed - this will preserve booked slots
    if regenerate_slots:
        refresh_slots(db_offering, db)

    return serialize_offering(db_offering)

def delete_offering_service(db: Session, id: int, current_user):

    db_offering = db.get(Offering, id)

    if not db_offering:
        raise HTTPException(404, "Offering not found")

    require_business_access(db, db_offering.business, current_user)

    offering = db.query(Offering).filter(Offering.id == id).first()

    if offering:
        db.delete(offering)
        db.commit()


def get_offering_by_id(db: Session, id: int):
    db_offering = db.get(Offering, id)

    if not db_offering:
        raise HTTPException(404, "Offering not found")

    return serialize_offering(db_offering)


def refresh_all_offerings_slots(db: Session):
    """Refresh slots for all offerings in the database.
    This is called on startup to ensure all offerings have slots for the next 14 days."""
    all_offerings = db.query(Offering).all()
    today = datetime.utcnow().date()
    end_date = today + timedelta(days=14)
    
    for offering in all_offerings:
        try:
            # Regenerate slots for each offering
            refresh_slots(offering, db)
        except Exception as e:
            # Log error but continue with other offerings
            print(f"Error refreshing slots for offering {offering.id}: {e}")
