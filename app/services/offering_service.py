from schemas import offering
from models.user import User
from models.business import Business
from models.offering import Offering
from models.slot import Slot
from schemas.offering import OfferingCreate, OfferingUpdate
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

def generate_slots(offering: Offering, db: Session):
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

    today = datetime.utcnow().date()

    for i in range(14):
        day_date = today + timedelta(days=i)

        if day_date.weekday() not in [days_map[d] for d in available_days]:
            continue

        current_time = datetime.combine(day_date, offering.start_time)
        end_boundary = datetime.combine(day_date, offering.end_time)

        # remove seconds/microseconds
        current_time = current_time.replace(second=0, microsecond=0)
        end_boundary = end_boundary.replace(second=0, microsecond=0)

        while current_time + timedelta(minutes=offering.duration) <= end_boundary:
            slot_end = current_time + timedelta(minutes=offering.duration)

            slot = Slot(
                offering_id=offering.id,
                start_time=current_time,
                end_time=slot_end,
                is_available=True
            )

            db.add(slot)

            current_time = slot_end

    db.commit()

def create_offering_service(db: Session, offering, current_user):

    business = db.query(Business).filter(
        Business.id == offering.business_id,
        Business.user_id == current_user.id
    ).first()

    if not business:
        raise HTTPException(status_code=403, detail="Business not found or not owned by user")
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

    # 🔥 CALL IT HERE
    generate_slots(db_offering, db)

    return db_offering

def get_offerings_by_business(db: Session, business_id: int):
    # return db.query(Offering).filter(Offering.business_id == business_id).all()
    offerings = db.query(Offering).filter(Offering.business_id == business_id).all()
    return [serialize_offering(o) for o in offerings]

def update_offering_service(db: Session, id: int, offering_update, current_user):
    db_offering = db.get(Offering, id)

    if not db_offering:
        raise HTTPException(404, "Offering not found")

    # ownership check
    if not db_offering.business or db_offering.business.user_id != current_user.id:
        raise HTTPException(403, "Not authorized")

    update_data = offering_update.model_dump(exclude_unset=True)

    regenerate_slots = False

    # 🔥 Handle available_days (LIST -> STRING)
    if "available_days" in update_data:
        db_offering.available_days = ",".join(update_data["available_days"])
        regenerate_slots = True

    # 🔥 Handle start_time
    if "start_time" in update_data:
        new_start = update_data["start_time"].replace(second=0, microsecond=0)
        if db_offering.start_time != new_start:
            db_offering.start_time = new_start
            regenerate_slots = True

    # 🔥 Handle end_time
    if "end_time" in update_data:
        new_end = update_data["end_time"].replace(second=0, microsecond=0)
        if db_offering.end_time != new_end:
            db_offering.end_time = new_end
            regenerate_slots = True

    # 🔥 Handle duration
    if "duration" in update_data:
        if db_offering.duration != update_data["duration"]:
            db_offering.duration = update_data["duration"]
            regenerate_slots = True

    # 🔥 Handle simple fields
    if "name" in update_data:
        db_offering.name = update_data["name"]

    if "price" in update_data:
        db_offering.price = update_data["price"]

    db.commit()
    db.refresh(db_offering)

    # 🔥 VERY IMPORTANT: reset slots if schedule changed
    if regenerate_slots:
        # delete old slots
        db.query(Slot).filter(Slot.offering_id == db_offering.id).delete()
        db.commit()

        # regenerate new ones
        generate_slots(db_offering, db)

    return serialize_offering(db_offering)

def delete_offering_service(db: Session, id: int, current_user):

    db_offering = db.get(Offering, id)

    if not db_offering:
        raise HTTPException(404, "Offering not found")

    if db_offering.business.user_id != current_user.id:
        raise HTTPException(403, "Not authorized")

    offering = db.query(Offering).filter(Offering.id == id).first()

    if offering:
        db.delete(offering)
        db.commit()


def get_offering_by_id(db: Session, id: int):
    db_offering = db.get(Offering, id)

    if not db_offering:
        raise HTTPException(404, "Offering not found")

    return serialize_offering(db_offering)
