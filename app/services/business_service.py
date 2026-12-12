from models.user import User
from dependencies import get_db
from sqlalchemy import or_
from sqlalchemy.orm import Session
from models.business import Business
from models.business_staff import BusinessStaff
from schemas.business import BusinessCreate, BusinessResponse, BusinessUpdate
from fastapi import Depends, HTTPException, status


def user_has_business_access(db: Session, business: Business, user: User) -> bool:
    """Owner has full access; staff (see BusinessStaff) have operational access."""
    if business.user_id == user.id:
        return True
    return db.query(BusinessStaff).filter(
        BusinessStaff.business_id == business.id,
        BusinessStaff.user_id == user.id
    ).first() is not None


def require_business_access(db: Session, business: Business, user: User) -> None:
    if not user_has_business_access(db, business, user):
        raise HTTPException(status_code=403, detail="Not authorized for this business")


def get_all_businesses(db: Session = Depends(get_db)):
    return db.query(Business).all()


def get_my_businesses(db: Session, current_user: User):
    """Businesses the user owns, plus businesses they've been added to as staff."""
    owned = db.query(Business).filter(Business.user_id == current_user.id).all()

    staffed_ids = [
        row.business_id for row in
        db.query(BusinessStaff.business_id).filter(BusinessStaff.user_id == current_user.id).all()
    ]
    staffed = db.query(Business).filter(Business.id.in_(staffed_ids)).all() if staffed_ids else []

    def to_dict(business, role):
        return {
            "id": business.id,
            "user_id": business.user_id,
            "business_name": business.business_name,
            "business_email": business.business_email,
            "description": business.description,
            "location": business.location,
            "role": role,
        }

    return [to_dict(b, "owner") for b in owned] + [to_dict(b, "staff") for b in staffed]


def read_business(db: Session = Depends(get_db), id: int=id)->BusinessResponse:
    found_business = db.query(Business).get(id)
    if not found_business:
        raise HTTPException(status_code=404, detail="Business not found")
    return db.query(Business).get(id)


def create_business_service(db: Session, business: BusinessCreate, user_id: int):
    db_business = Business(
        business_name=business.business_name,
        business_email=business.business_email,
        user_id=user_id,
        description=business.description,
        location=business.location
    )
    found_business = db.query(Business).filter(or_(
        Business.business_name == business.business_name,
        Business.business_email == business.business_email
    )).first()
    if found_business:
        raise HTTPException(status_code=400, detail="Business with the same name or email already exists")

    db.add(db_business)
    db.commit()
    db.refresh(db_business)

    return db_business

def delete_business_service(
    db: Session,
    id: int,
    current_user: User
) -> None:

    found_business = db.get(Business, id)

    if not found_business:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Business not found"
        )

    if found_business.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to delete this business"
        )

    db.delete(found_business)
    db.commit()

    return None

def update_business_service(
    business: BusinessUpdate,
    id: int,
    db: Session,
    current_user: User
) -> BusinessResponse:

    found_business = db.get(Business, id)

    if not found_business:
        raise HTTPException(status_code=404, detail="Business not found")

    require_business_access(db, found_business, current_user)
    update_data = business.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(found_business, field, value)

    db.commit()
    db.refresh(found_business)

    return found_business