from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from dependencies import get_db
from core.security import get_current_user

from models.user import User
from schemas.offering import OfferingCreate, OfferingUpdate, OfferingResponse
from services.offering_service import (
    create_offering_service,
    get_offerings_by_business,
    get_offering_by_id,
    update_offering_service,
    delete_offering_service
)

router = APIRouter(prefix="/offerings", tags=["offerings"])

@router.post("/")
def create_offering(
    offering: OfferingCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return create_offering_service(db, offering, current_user)

@router.get("/business/{business_id}", response_model=list[OfferingResponse])
def get_offerings(business_id: int, db: Session = Depends(get_db)):
    return get_offerings_by_business(db, business_id)

@router.put("/{id}", response_model=OfferingResponse)
def update_offering(
    id: int,
    offering: OfferingUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return update_offering_service(db, id, offering, current_user)

@router.delete("/{id}", response_model=OfferingResponse)
def delete_offering(
    id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return delete_offering_service(db, id, current_user)

@router.get("/{id}", response_model=OfferingResponse)
def get_offering(
    id: int,
    db: Session = Depends(get_db)
):
    return get_offering_by_id(db, id)