from datetime import datetime, timedelta

from fastapi import HTTPException
from sqlalchemy.orm import Session, joinedload

from models.business import Business
from models.booking import Booking
from models.offering import Offering
from models.slot import Slot
from services.business_service import require_business_access


def get_business_analytics_service(db: Session, business_id: int, current_user, days: int = 30):
    business = db.get(Business, business_id)
    if not business:
        raise HTTPException(404, "Business not found")
    require_business_access(db, business, current_user)

    days = max(1, min(days, 365))
    today = datetime.utcnow().date()
    start_date = today - timedelta(days=days - 1)
    tomorrow_start = datetime.combine(today + timedelta(days=1), datetime.min.time())
    range_start = datetime.combine(start_date, datetime.min.time())
    range_end_exclusive = tomorrow_start
    upcoming_end_exclusive = datetime.combine(today + timedelta(days=days + 1), datetime.min.time())

    # Bucketed by the slot's date (when the service happens), not booking
    # creation time - Booking has no created_at, and that's the meaningful
    # axis for a scheduling app anyway. Historical (completed/past) and
    # upcoming (scheduled but not yet happened) are queried and totalled
    # separately so they can never silently blend into one misleading number.
    def _fetch(lower, upper):
        return db.query(Booking).join(Slot, Booking.slot_id == Slot.id).join(Offering).filter(
            Offering.business_id == business_id,
            Slot.start_time >= lower,
            Slot.start_time < upper
        ).options(
            joinedload(Booking.slot).joinedload(Slot.offering)
        ).all()

    historical_bookings = _fetch(range_start, range_end_exclusive)
    upcoming_bookings_list = _fetch(tomorrow_start, upcoming_end_exclusive)

    daily_map = {
        (start_date + timedelta(days=i)).isoformat(): {"bookings": 0, "revenue": 0.0}
        for i in range(days)
    }
    offering_map = {}

    for booking in historical_bookings:
        slot = booking.slot
        offering = slot.offering if slot else None
        if not slot or not offering:
            continue

        day_key = slot.start_time.date().isoformat()
        price = offering.price or 0
        if day_key in daily_map:
            daily_map[day_key]["bookings"] += 1
            daily_map[day_key]["revenue"] += price

        bucket = offering_map.setdefault(
            offering.id,
            {"offering_id": offering.id, "name": offering.name, "bookings": 0, "revenue": 0.0}
        )
        bucket["bookings"] += 1
        bucket["revenue"] += price

    daily = [{"date": day, **stats} for day, stats in sorted(daily_map.items())]
    by_offering = sorted(offering_map.values(), key=lambda o: o["revenue"], reverse=True)

    upcoming_revenue = sum((b.slot.offering.price or 0) for b in upcoming_bookings_list if b.slot and b.slot.offering)

    return {
        "business_id": business_id,
        "range_days": days,
        "daily": daily,
        "by_offering": by_offering,
        "total_bookings": sum(d["bookings"] for d in daily),
        "total_revenue": sum(d["revenue"] for d in daily),
        "upcoming_bookings": len(upcoming_bookings_list),
        "upcoming_revenue": upcoming_revenue,
    }
