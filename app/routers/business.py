from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from schemas.business import BusinessCreate, BusinessResponse
from services.business_service import create_business, read_business, delete_business, update_business
from dependencies import get_db

router = APIRouter(prefix="/business", tags=["business"])

@router.get("/{id}",  response_model= BusinessResponse)
def read_db_business(db: Session = Depends(get_db), id: int=id):
    return read_business(db, id)    

@router.post("/", response_model=BusinessCreate)
def create_new_business(business: BusinessCreate, db: Session = Depends(get_db)):
    return create_business(db, business)

@router.delete("/{id}", response_model= BusinessResponse)
def delete_db_business(id: int = id, db: Session = Depends(get_db)):
    return delete_business(id, db)

@router.put("/", response_model= BusinessResponse)
def update_db_business(business: BusinessCreate, id:int = id, db: Session = Depends(get_db)):
    return update_business(business, id, db)
    