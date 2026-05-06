from models.slot import Slot
from models.offering import Offering
from fastapi import HTTPException
from sqlalchemy.orm import Session


from sqlalchemy.orm import Session
from fastapi import HTTPException
from datetime import timedelta

from models.slot import Slot
from models.offering import Offering


def create_slot_service(db: Session, slot, current_user):

    offering = db.get(Offering, slot.offering_id)

    if not offering:
        raise HTTPException(404, "Offering not found")

    if offering.business.user_id != current_user.id:
        raise HTTPException(403, "Not authorized")

    # normalize time (remove seconds)
    start_time = slot.start_time.replace(second=0, microsecond=0)
    end_time = start_time + timedelta(minutes=offering.duration)

    # prevent duplicates
    existing = db.query(Slot).filter(
        Slot.offering_id == slot.offering_id,
        Slot.start_time == start_time
    ).first()

    if existing:
        raise HTTPException(400, "Slot already exists at this time")

    db_slot = Slot(
        offering_id=slot.offering_id,
        start_time=start_time,
        end_time=end_time,
        is_available=True
    )

    db.add(db_slot)
    db.commit()
    db.refresh(db_slot)

    return db_slot


def get_slot_by_id(db: Session, id: int):

    slot = db.get(Slot, id)

    if not slot:
        raise HTTPException(404, "Slot not found")

    return slot


def get_slots_by_offering(db: Session, offering_id: int):
    return db.query(Slot).filter(
        Slot.offering_id == offering_id
    ).all()


def update_slot_service(db: Session, id: int, slot_update, current_user):

    db_slot = db.get(Slot, id)

    if not db_slot:
        raise HTTPException(404, "Slot not found")

    offering = db.get(Offering, db_slot.offering_id)

    if offering.business.user_id != current_user.id:
        raise HTTPException(403, "Not authorized")

    data = slot_update.model_dump(exclude_unset=True)

    # update start_time → must also update end_time
    if "start_time" in data and data["start_time"] is not None:
        new_start = data["start_time"].replace(second=0, microsecond=0)
        new_end = new_start + timedelta(minutes=offering.duration)

        db_slot.start_time = new_start
        db_slot.end_time = new_end

    if "is_available" in data:
        db_slot.is_available = data["is_available"]

    db.commit()
    db.refresh(db_slot)

    return db_slot


def delete_slot_service(db: Session, id: int, current_user):

    db_slot = db.get(Slot, id)

    if not db_slot:
        raise HTTPException(404, "Slot not found")

    offering = db.get(Offering, db_slot.offering_id)

    if offering.business.user_id != current_user.id:
        raise HTTPException(403, "Not authorized")

    db.delete(db_slot)
    db.commit()
