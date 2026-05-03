from models.business import Business
from models.offering import Offering
from fastapi import HTTPException

from requests import Session

def create_offering_service(db: Session, offering, current_user):

    business = db.get(Business, offering.business_id)

    if not business:
        raise HTTPException(404, "Business not found")

    # ownership check
    if business.user_id != current_user.id:
        raise HTTPException(403, "Not authorized")

    db_offering = Offering(
        name=offering.name,
        duration=offering.duration,
        price=offering.price,
        business_id=offering.business_id
    )

    db.add(db_offering)
    db.commit()
    db.refresh(db_offering)

    return db_offering

def get_offerings_by_business(db: Session, business_id: int):
    return db.query(Offering).filter(Offering.business_id == business_id).all()

def update_offering_service(db: Session, id: int, offering, current_user):

    db_offering = db.get(Offering, id)

    if not db_offering:
        raise HTTPException(404, "Offering not found")

    # ownership via business
    if db_offering.business.user_id != current_user.id:
        raise HTTPException(403, "Not authorized")

    # partial update
    for field, value in offering.model_dump(exclude_unset=True).items():
        setattr(db_offering, field, value)

    db.commit()
    db.refresh(db_offering)

    return db_offering

def delete_offering_service(db: Session, id: int, current_user):

    db_offering = db.get(Offering, id)

    if not db_offering:
        raise HTTPException(404, "Offering not found")

    # ownership check
    if db_offering.business.user_id != current_user.id:
        raise HTTPException(403, "Not authorized")

    db.delete(db_offering)
    db.commit()

    return db_offering

from fastapi import HTTPException

def get_offering_by_id(db: Session, id: int):
    offering = db.get(Offering, id)

    if not offering:
        raise HTTPException(status_code=404, detail="Offering not found")

    return offering