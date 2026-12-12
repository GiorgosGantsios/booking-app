from pydantic import BaseModel
from typing import List


class DailyStat(BaseModel):
    date: str
    bookings: int
    revenue: float


class OfferingStat(BaseModel):
    offering_id: int
    name: str
    bookings: int
    revenue: float


class BusinessAnalytics(BaseModel):
    business_id: int
    range_days: int
    daily: List[DailyStat]
    by_offering: List[OfferingStat]
    total_bookings: int
    total_revenue: float
    # Scheduled-but-not-yet-happened bookings in the next `range_days` days -
    # kept separate from the (historical) totals above so the two can't be
    # silently conflated into one misleading number.
    upcoming_bookings: int
    upcoming_revenue: float
