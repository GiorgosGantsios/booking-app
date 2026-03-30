from dependencies import get_db
from sqlalchemy.orm import Session, or_
from models.user import User
from schemas.user import UserCreate, UserResponse
from core.security import CryptContext
from fastapi import Depends, HTTPException

pwd_cxt = CryptContext(schemes=["bcrypt"], deprecated="auto")

def read_user(db: Session = Depends(get_db), id: int=id)->UserResponse:
    found_user = db.query(User).get(id)
    if not found_user:
        raise HTTPException(status_code=404, detail="User not found")
    return db.query(User).get(id)


def create_user(db: Session, user: UserCreate):
    hash_password = pwd_cxt.hash(user.password)
    db_user = User(username=user.username, email = user.email, password_hash = hash_password, is_customer=user.is_customer)
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return {"username": db_user.username,
            "email":db_user.email,
            "password":db_user.password_hash, #because of this
            "is_customer":db_user.is_customer}

def delete_user(id: int, db: Session)->UserResponse:
    found_user = db.query(User).get(id)
    if not found_user:
        raise HTTPException(status_code=404, detail="User not found")
    db.delete(found_user)
    db.commit()
    return found_user

def update_user(user: UserCreate, id: int, db: Session)->UserResponse:
    found_user = db.query(User).get(id)
    if not found_user:
        raise HTTPException(status_code=404, detail="User not found")
    found_user.username = user.username
    found_user.email = user.email
    found_user.password_hash = pwd_cxt.hash(user.password)
    found_user.is_customer = user.is_customer
    db.commit()
    db.refresh(found_user)
    return {"username": found_user.username,
            "email":found_user.email,
            "password":found_user.password_hash, #because of this
            "is_customer":found_user.is_customer}

def find_user(username: str) -> UserResponse:
    user = db.query(User).filter(
        or_(
            User.username == identifier,
            User.email == identifier
        )
    ).first()

    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    return user