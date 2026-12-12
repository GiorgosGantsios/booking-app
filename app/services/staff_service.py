from fastapi import HTTPException
from sqlalchemy.orm import Session

from models.business import Business
from models.business_staff import BusinessStaff
from models.user import User
from services.business_service import require_business_access


def list_staff_service(db: Session, business_id: int, current_user: User):
    business = db.get(Business, business_id)
    if not business:
        raise HTTPException(404, "Business not found")

    require_business_access(db, business, current_user)

    rows = db.query(BusinessStaff).filter(BusinessStaff.business_id == business_id).all()
    return [{"id": row.id, "user_id": row.user_id, "username": row.user.username} for row in rows]


def add_staff_service(db: Session, business_id: int, username: str, current_user: User):
    business = db.get(Business, business_id)
    if not business:
        raise HTTPException(404, "Business not found")

    if business.user_id != current_user.id:
        raise HTTPException(403, "Only the business owner can manage staff")

    target_user = db.query(User).filter(User.username == username).first()
    if not target_user:
        raise HTTPException(404, f"No user found with username '{username}'")
    if target_user.is_customer:
        raise HTTPException(400, "Only business-type accounts can be added as staff")
    if target_user.id == business.user_id:
        raise HTTPException(400, "The owner already has full access")

    existing = db.query(BusinessStaff).filter(
        BusinessStaff.business_id == business_id,
        BusinessStaff.user_id == target_user.id
    ).first()
    if existing:
        raise HTTPException(400, f"{username} already has access to this business")

    staff = BusinessStaff(business_id=business_id, user_id=target_user.id)
    db.add(staff)
    db.commit()
    db.refresh(staff)

    return {"id": staff.id, "user_id": target_user.id, "username": target_user.username}


def remove_staff_service(db: Session, business_id: int, staff_id: int, current_user: User):
    business = db.get(Business, business_id)
    if not business:
        raise HTTPException(404, "Business not found")

    if business.user_id != current_user.id:
        raise HTTPException(403, "Only the business owner can manage staff")

    staff = db.query(BusinessStaff).filter(
        BusinessStaff.id == staff_id,
        BusinessStaff.business_id == business_id
    ).first()
    if not staff:
        raise HTTPException(404, "Staff member not found")

    db.delete(staff)
    db.commit()
