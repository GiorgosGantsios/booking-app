from models.user import User
from core.security import get_current_user
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from schemas.business import BusinessCreate, BusinessResponse, BusinessUpdate
from services.business_service import create_business_service, get_all_businesses, read_business, delete_business_service, update_business_service
from dependencies import get_db

router = APIRouter(prefix="/business", tags=["business"])

@router.get("/", response_model=list[BusinessResponse])
def list_businesses(db: Session = Depends(get_db)):
    return get_all_businesses(db)


@router.post("/")
def create_business(
    business: BusinessCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.is_customer:
        raise HTTPException(
            status_code=403,
            detail="Customers are not allowed to create businesses"
        )

    return create_business_service(db, business, current_user.id)

@router.get("/{id}",  response_model= BusinessResponse)
def read_db_business(db: Session = Depends(get_db), id: int=id):
    return read_business(db, id)


@router.delete("/{id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_business(
    id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    delete_business_service(db, id, current_user)

@router.put("/{id}")
def update_business(
    id: int,
    business: BusinessUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return update_business_service(business, id, db, current_user)
    
