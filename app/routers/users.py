from models.user import User
from fastapi import APIRouter, Cookie, Depends, HTTPException, Request, Response
from sqlalchemy.orm import Session
from fastapi.security import OAuth2PasswordRequestForm
from schemas.user import UserCreate, UserResponse, CurrentUserResponse, UserUpdate
from services.user_service import (
    REFRESH_TOKEN_DAYS, delete_user, end_session, login_user, refresh_access_token, register_user, update_user,
)
from dependencies import get_db
from core.security import get_current_user

router = APIRouter(prefix="/users", tags=["users"])

REFRESH_COOKIE = "refresh_token"

@router.delete("/{id}", response_model= UserResponse)
def delete_db_user(id: int = id, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    if id != current_user.id:
        raise HTTPException(403, "You can only delete your own account")
    return delete_user(id, db)

@router.put("/", response_model= UserResponse)
def update_db_user(user: UserUpdate, id:int = id, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    if id != current_user.id:
        raise HTTPException(403, "You can only edit your own account")
    return update_user(user, id, db)

@router.post("/register", response_model=UserResponse)
def register(user: UserCreate, request: Request, db: Session = Depends(get_db)):
    return register_user(db, user, request.client.host)

@router.post("/login")
def login(request: Request, response: Response, form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    access_token, refresh_token = login_user(db, form_data.username, form_data.password, request.client.host)
    # httpOnly keeps the cookie out of reach of page scripts; Strict stops other sites from triggering requests with it.
    response.set_cookie(
        REFRESH_COOKIE, refresh_token, max_age=REFRESH_TOKEN_DAYS * 86400,
        httponly=True, samesite="strict", secure=request.url.scheme == "https",
    )
    return access_token

@router.post("/refresh")
def refresh(refresh_token: str | None = Cookie(None), db: Session = Depends(get_db)):
    return refresh_access_token(db, refresh_token)

@router.post("/logout", status_code=204)
def logout(response: Response, refresh_token: str | None = Cookie(None), db: Session = Depends(get_db)):
    end_session(db, refresh_token)
    response.delete_cookie(REFRESH_COOKIE)

# response_model matters here: returning the ORM object bare leaks password_hash.
@router.get("/me", response_model=CurrentUserResponse)
def me(current_user: User = Depends(get_current_user)):
    return current_user
