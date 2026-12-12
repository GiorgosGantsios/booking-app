from models.user import User
from core.security import get_current_user
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from schemas.business import BusinessCreate, BusinessResponse, BusinessUpdate, MyBusinessResponse
from schemas.staff import StaffAdd, StaffResponse
from services.business_service import create_business_service, get_all_businesses, get_my_businesses, read_business, delete_business_service, update_business_service
from services.staff_service import list_staff_service, add_staff_service, remove_staff_service
from dependencies import get_db

router = APIRouter(prefix="/business", tags=["business"])

@router.get("/", response_model=list[BusinessResponse])
def list_businesses(db: Session = Depends(get_db)):
    return get_all_businesses(db)


@router.get("/mine", response_model=list[MyBusinessResponse])
def list_my_businesses(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return get_my_businesses(db, current_user)


@router.post("/", response_model=BusinessResponse)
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

@router.put("/{id}", response_model=BusinessResponse)
def update_business(
    id: int,
    business: BusinessUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return update_business_service(business, id, db, current_user)


@router.get("/{business_id}/staff", response_model=list[StaffResponse])
def list_staff(
    business_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return list_staff_service(db, business_id, current_user)


@router.post("/{business_id}/staff", response_model=StaffResponse)
def add_staff(
    business_id: int,
    payload: StaffAdd,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return add_staff_service(db, business_id, payload.username, current_user)


@router.delete("/{business_id}/staff/{staff_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_staff(
    business_id: int,
    staff_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    remove_staff_service(db, business_id, staff_id, current_user)

