from models.user import User
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from fastapi.security import OAuth2PasswordRequestForm
from schemas.user import UserCreate, UserResponse,UserUpdate
from services.user_service import create_user, read_user, delete_user, update_user, register_user, login_user
from dependencies import get_db
from core.security import get_current_user

router = APIRouter(prefix="/users", tags=["users"])

@router.post("/", response_model=UserCreate)
def create_new_user(user: UserCreate, db: Session = Depends(get_db)):
    return create_user(db, user)

@router.delete("/{id}", response_model= UserResponse)
def delete_db_user(id: int = id, db: Session = Depends(get_db)):
    return delete_user(id, db)

@router.put("/", response_model= UserResponse)
def update_db_user(user: UserUpdate, id:int = id, db: Session = Depends(get_db)):
    return update_user(user, id, db)

@router.post("/register")
def register(user: UserCreate, db: Session = Depends(get_db)):
    return register_user(db, user)

@router.post("/login")
def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    return login_user(db, form_data.username, form_data.password)

@router.get("/me")
def me(current_user: User = Depends(get_current_user)):
    return current_user

@router.get("/{id}",  response_model= UserResponse)
def read_db_user(db: Session = Depends(get_db), id: int=id):
    return read_user(db, id)   