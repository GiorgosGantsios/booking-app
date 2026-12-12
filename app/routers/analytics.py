from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from dependencies import get_db
from core.security import get_current_user
from models.user import User
from schemas.analytics import BusinessAnalytics
from services.analytics_service import get_business_analytics_service

router = APIRouter(prefix="/business", tags=["analytics"])


@router.get("/{business_id}/analytics", response_model=BusinessAnalytics)
def get_business_analytics(
    business_id: int,
    days: int = Query(30, ge=1, le=365),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return get_business_analytics_service(db, business_id, current_user, days)
