from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from dependencies import get_db
from core.security import get_current_user

from models.user import User
from schemas.slot import SlotCreate, SlotResponse
from services.slot_service import create_slot_service

router = APIRouter(prefix="/slots", tags=["slots"])

@router.post("/", response_model=SlotResponse)
def create_slot(
    slot: SlotCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return create_slot_service(db, slot, current_user)