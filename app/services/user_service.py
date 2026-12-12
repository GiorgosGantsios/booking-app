from dependencies import get_db
from sqlalchemy import or_
from sqlalchemy.orm import Session
from models.refresh_token import RefreshToken
from models.user import User
from schemas.user import UserCreate, UserResponse, UserUpdate
from core.security import CryptContext, create_access_token
import hashlib
import secrets
from datetime import datetime, timedelta
from fastapi import Depends, HTTPException

pwd_cxt = CryptContext(schemes=["bcrypt"], deprecated="auto")

def create_user(db: Session, user: UserCreate):
    hash_password = pwd_cxt.hash(user.password)
    db_user = User(username=user.username, email = user.email, password_hash = hash_password, is_customer=user.is_customer)
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return {"username": db_user.username,
            "email":db_user.email,
            "is_customer":db_user.is_customer}

def delete_user(id: int, db: Session)->UserResponse:
    found_user = db.query(User).get(id)
    if not found_user:
        raise HTTPException(status_code=404, detail="User not found")
    db.delete(found_user)
    db.commit()
    return found_user

def update_user(user: UserUpdate, id: int, db: Session)->UserResponse:
    found_user = db.query(User).get(id)
    if not found_user:
        raise HTTPException(status_code=404, detail="User not found")

    for field, value in user.dict(exclude_unset=True).items():
        setattr(found_user, field, value)

    db.commit()
    db.refresh(found_user)
    return {"username": found_user.username,
            "email":found_user.email,
            "is_customer":found_user.is_customer}

def find_user(username: str, db: Session = Depends(get_db)) -> UserResponse:
    user = db.query(User).filter(
        or_(
            User.username == username,
            User.email == username
        )
    ).first()

    return user

def register_user(db: Session, user: UserCreate, ip: str):
    key = f"register:{ip}"
    if _too_many(key, 10, timedelta(hours=1)):
        raise HTTPException(status_code=429, detail="Too many sign-ups from this address, try again later")
    _record(key)

    user_find = db.query(User).filter(
        or_(
            User.username == user.username,
            User.email == user.email
        )
    ).first()
    if user_find:
        raise HTTPException(status_code=400, detail="User with this username or email already exists")
    return create_user(db, user)

# shortcut: attempts are counted in this process's memory (lost on restart, not shared
# between workers), so move to Redis or the database if the app runs more than one worker.
attempts: dict[str, list[datetime]] = {}

def _too_many(key: str, limit: int, window: timedelta) -> bool:
    now = datetime.utcnow()
    attempts[key] = [t for t in attempts.get(key, []) if now - t < window]
    return len(attempts[key]) >= limit

def _record(key: str):
    attempts.setdefault(key, []).append(datetime.utcnow())

def login_user(db: Session, username: str, password: str, ip: str):
    key = f"login:{ip}:{username}"  # per IP, so one client can't lock a victim out of their account
    if _too_many(key, 5, timedelta(minutes=15)):
        raise HTTPException(status_code=429, detail="Too many failed logins, try again in a few minutes")

    user = find_user(username, db)
    # Same answer for an unknown user and a wrong password, so logins can't probe for usernames.
    if not user or not pwd_cxt.verify(password, user.password_hash):
        _record(key)
        raise HTTPException(status_code=401, detail="Incorrect username or password")
    attempts.pop(key, None)
    access_token = create_access_token(data={"sub": str(user.id)})
    return {"access_token": access_token, "token_type": "bearer"}, _start_session(db, user)


REFRESH_TOKEN_DAYS = 14

# shortcut: a refresh token is not rotated on use, so a stolen one works until it expires or
# the user logs out. Add rotation with reuse detection if the app ever holds sensitive data.
def _start_session(db: Session, user: User) -> str:
    db.query(RefreshToken).filter(RefreshToken.expires_at < datetime.utcnow()).delete()
    token = secrets.token_urlsafe(48)
    db.add(RefreshToken(
        user_id=user.id,
        token_hash=hashlib.sha256(token.encode()).hexdigest(),
        expires_at=datetime.utcnow() + timedelta(days=REFRESH_TOKEN_DAYS),
    ))
    db.commit()
    return token

def _find_session(db: Session, token: str | None):
    if not token:
        return None
    return db.query(RefreshToken).filter(
        RefreshToken.token_hash == hashlib.sha256(token.encode()).hexdigest(),
        RefreshToken.expires_at > datetime.utcnow(),
    ).first()

def refresh_access_token(db: Session, token: str | None):
    session = _find_session(db, token)
    if not session:
        raise HTTPException(status_code=401, detail="Session expired, please log in again")
    return {"access_token": create_access_token(data={"sub": str(session.user_id)}), "token_type": "bearer"}

def end_session(db: Session, token: str | None):
    session = _find_session(db, token)
    if session:
        db.delete(session)
        db.commit()
