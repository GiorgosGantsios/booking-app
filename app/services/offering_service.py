from schemas import offering
from models.user import User
from models.business import Business
from models.offering import Offering
from schemas.offering import OfferingCreate, OfferingUpdate
from fastapi import HTTPException

from datetime import datetime, timedelta
from sqlalchemy.orm import Session
from models.slot import Slot
from models.offering import Offering

from requests import Session

def generate_slots(offering: Offering, db: Session):
    if not offering.duration or offering.duration <= 0:
        return

    days_map = {
        "mon": 0,
        "tue": 1,
        "wed": 2,
        "thu": 3,
        "fri": 4,
        "sat": 5,
        "sun": 6,
    }

    available_days = offering.available_days.split(",")

    today = datetime.utcnow().date()

    for i in range(14):
        day_date = today + timedelta(days=i)

        if day_date.weekday() not in [days_map[d] for d in available_days]:
            continue

        current_time = datetime.combine(day_date, offering.start_time).replace(second=0, microsecond=0)
        end_boundary = datetime.combine(day_date, offering.end_time).replace(second=0, microsecond=0)

        # safety guard
        if current_time >= end_boundary:
            continue

        while current_time + timedelta(minutes=offering.duration) <= end_boundary:

            slot_end = (current_time + timedelta(minutes=offering.duration)).replace(second=0, microsecond=0)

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
    return db.query(Offering).filter(Offering.business_id == business_id).all()

def update_offering_service(db: Session, id: int, offering, current_user):

    db_offering = db.get(Offering, id)

    if not db_offering:
        raise HTTPException(404, "Offering not found")

    if db_offering.business.user_id != current_user.id:
        raise HTTPException(403, "Not authorized")

    data = offering.model_dump(exclude_unset=True)

    # handle available_days properly
    if "available_days" in data:
        data["available_days"] = ",".join(data["available_days"])

    for field, value in data.items():
        setattr(db_offering, field, value)

    db.commit()
    db.refresh(db_offering)

    return db_offering

def delete_offering_service(db: Session, id: int, current_user):

    db_offering = db.get(Offering, id)

    if not db_offering:
        raise HTTPException(404, "Offering not found")

    if db_offering.business.user_id != current_user.id:
        raise HTTPException(403, "Not authorized")

    db.delete(db_offering)
    db.commit()

    return db_offering


def get_offering_by_id(db: Session, id: int):
    db_offering = db.get(Offering, id)

    if not db_offering:
        raise HTTPException(404, "Offering not found")

    return db_offering
