from fastapi import HTTPException
from passlib.context import CryptContext
from fastapi import Depends
from fastapi.security import OAuth2PasswordBearer
from dependencies import get_db
from sqlalchemy.orm import Session
from models.user import User

pwd_cxt = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/users/login")

class Hash():
    def bcrypt(password: str):
        return pwd_cxt.hash(password)

    def verify(hashed_password,plain_password):
        return pwd_cxt.verify(plain_password,hashed_password)

import logging
import os

from core.config import PRODUCTION

from jose import jwt
from datetime import datetime, timedelta

# Falls back to a dev-only default so local runs still work with zero setup;
# set a real JWT_SECRET_KEY env var before this ever runs anywhere but your machine.
_DEV_SECRET_KEY = "secret"
SECRET_KEY = os.environ.get("JWT_SECRET_KEY") or _DEV_SECRET_KEY

if PRODUCTION and (SECRET_KEY == _DEV_SECRET_KEY or len(SECRET_KEY) < 32):
    raise RuntimeError("Set JWT_SECRET_KEY to a random string of at least 32 characters when ENVIRONMENT=production")
ALGORITHM = "HS256"
ACCESS_TOKEN_MINUTES = 15  # the frontend renews it through the refresh cookie

if SECRET_KEY == _DEV_SECRET_KEY:
    logging.getLogger(__name__).warning(
        "JWT_SECRET_KEY is unset - signing tokens with the shared dev default. "
        "Anyone can forge a login. Set JWT_SECRET_KEY before deploying "
        "(e.g. `python -c \'import secrets; print(secrets.token_urlsafe(48))\'`)."
    )


def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_MINUTES)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)):
    credentials_exception = HTTPException(
        status_code=401,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = int(payload["sub"])
    except (jwt.JWTError, KeyError, ValueError):
        raise credentials_exception
    user = db.get(User, user_id)
    if user is None:
        raise credentials_exception
    return user