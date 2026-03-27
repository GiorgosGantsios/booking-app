from sqlalchemy.orm import Session
from models.user import User
from schemas.user import UserCreate
# from app.core.security import hash_password

def create_user(db: Session, user: UserCreate):
    db_user = User(username=user.username, email = user.email, password_hash = user.password, is_customer=user.is_customer)#password_hash=hash_password(user.password))
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return {"username": db_user.username,
            "email":db_user.email,
            "password":db_user.password_hash, #because of this
            "is_customer":db_user.is_customer}