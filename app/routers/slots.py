from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from typing import List

from dependencies import get_db
from core.security import get_current_user

from models.user import User
from schemas.slot import SlotCreate, SlotUpdate, SlotResponse

from services.slot_service import (
    create_slot_service,
    get_slot_by_id,
    get_slots_by_offering,
    update_slot_service,
    delete_slot_service
)

router = APIRouter(prefix="/slots", tags=["slots"])


# 🔹 CREATE SLOT
@router.post("/", response_model=SlotResponse)
def create_slot(
    slot: SlotCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return create_slot_service(db, slot, current_user)


# 🔹 GET SLOT BY ID
@router.get("/{slot_id}", response_model=SlotResponse)
def get_slot(
    slot_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return get_slot_by_id(db, slot_id)


# 🔹 GET ALL SLOTS FOR AN OFFERING
@router.get("/offering/{offering_id}", response_model=List[SlotResponse])
def get_slots(
    offering_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return get_slots_by_offering(db, offering_id)


# 🔹 UPDATE SLOT
@router.put("/{slot_id}", response_model=SlotResponse)
def update_slot(
    slot_id: int,
    slot_update: SlotUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return update_slot_service(db, slot_id, slot_update, current_user)


# 🔹 DELETE SLOT
@router.delete("/{slot_id}")
def delete_slot(
    slot_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return delete_slot_service(db, slot_id, current_user)