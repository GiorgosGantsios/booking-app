from models.slot import Slot
from models.offering import Offering
from fastapi import HTTPException
from requests import Session


def create_slot_service(db: Session, slot, current_user):

    offering = db.get(Offering, slot.offering_id)

    if not offering:
        raise HTTPException(404, "Offering not found")

    # 🔐 check ownership via business
    if offering.business.user_id != current_user.id:
        raise HTTPException(403, "Not authorized")

    # ❗ prevent overlapping slots (basic version)
    existing_slot = db.query(Slot).filter(
        Slot.offering_id == slot.offering_id,
        Slot.start_time == slot.start_time
    ).first()

    if existing_slot:
        raise HTTPException(400, "Slot already exists at this time")

    db_slot = Slot(
        offering_id=slot.offering_id,
        start_time=slot.start_time
    )

    db.add(db_slot)
    db.commit()
    db.refresh(db_slot)

    return db_slot