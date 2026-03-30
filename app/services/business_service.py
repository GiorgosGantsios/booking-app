from dependencies import get_db
from sqlalchemy.orm import Session
from models.business import Business
from schemas.business import BusinessCreate, BusinessResponse
from services.user_service import find_user
from fastapi import Depends, HTTPException


# def read_business(db: Session = Depends(get_db), id: int=id)->BusinessResponse:
#     found_business = db.query(Business).get(id)
#     if not found_business:
#         raise HTTPException(status_code=404, detail="Business not found")
#     return db.query(Business).get(id)


def create_business(db: Session, business: BusinessCreate, username: str):
    find_user()
    db_business = Business(business_name=business.business_name, email = business.business_email, description = business.description, location = business.location)
    db.add(db_business)
    db.commit()
    db.refresh(db_business)
    return {"business_name": db_business.business_name,
            "email":db_business.email,
            "password":db_business.password_hash, #because of this
            "is_customer":db_business.is_customer}

# def delete_business(id: int, db: Session)->BusinessResponse:
#     found_business = db.query(Business).get(id)
#     if not found_business:
#         raise HTTPException(status_code=404, detail="Business not found")
#     db.delete(found_business)
#     db.commit()
#     return found_business

# def update_business(business: BusinessCreate, id: int, db: Session)->BusinessResponse:
#     found_business = db.query(Business).get(id)
#     if not found_business:
#         raise HTTPException(status_code=404, detail="Business not found")
#     found_business.business_name = business.business_name
#     found_business.email = business.email
#     found_business.is_customer = business.is_customer
#     db.commit()
#     db.refresh(found_business)
#     return {"business_name": found_business.business_name,
#             "email":found_business.email,
#             "password":found_business.password_hash, #because of this
#             "is_customer":found_business.is_customer}