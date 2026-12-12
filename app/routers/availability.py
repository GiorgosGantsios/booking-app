from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from dependencies import get_db
from core.security import get_current_user
from models.user import User
from schemas.availability import (
    AvailabilityExceptionCreate,
    AvailabilityExceptionResponse,
    AvailabilityExceptionCreateResult,
)
from services.availability_service import (
    list_exceptions_service,
    create_exception_service,
    delete_exception_service,
)

router = APIRouter(prefix="/business", tags=["availability"])


@router.get("/{business_id}/exceptions", response_model=list[AvailabilityExceptionResponse])
def list_exceptions(
    business_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return list_exceptions_service(db, business_id, current_user)


@router.post("/{business_id}/exceptions", response_model=AvailabilityExceptionCreateResult)
def create_exception(
    business_id: int,
    payload: AvailabilityExceptionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return create_exception_service(db, business_id, payload, current_user)


@router.delete("/{business_id}/exceptions/{exception_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_exception(
    business_id: int,
    exception_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    delete_exception_service(db, business_id, exception_id, current_user)
