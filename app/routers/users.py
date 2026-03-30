from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from schemas.user import UserCreate, UserResponse
from services.user_service import create_user, read_user, delete_user, update_user
from dependencies import get_db

router = APIRouter(prefix="/users", tags=["users"])

@router.get("/{id}",  response_model= UserResponse)
def read_db_user(db: Session = Depends(get_db), id: int=id):
    return read_user(db, id)    

@router.post("/", response_model=UserCreate)
def create_new_user(user: UserCreate, db: Session = Depends(get_db)):
    return create_user(db, user)

@router.delete("/{id}", response_model= UserResponse)
def delete_db_user(id: int = id, db: Session = Depends(get_db)):
    return delete_user(id, db)

@router.put("/", response_model= UserResponse)
def update_db_user(user: UserCreate, id:int = id, db: Session = Depends(get_db)):
    return update_user(user, id, db)