from sqlalchemy import Column, Integer, String, ForeignKey, UniqueConstraint
from sqlalchemy.orm import relationship
from db.database import Base

class Booking(Base):
    __tablename__ = "bookings"
    # Second line of defence behind the atomic claim in booking_service: the database itself refuses two bookings for one slot.
    __table_args__ = (UniqueConstraint("slot_id", name="uq_bookings_slot_id"),)

    id = Column(Integer, primary_key=True)
    customer_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"))
    slot_id = Column(Integer, ForeignKey("slots.id", ondelete="CASCADE"))
    # Set while a business-initiated reschedule awaits the customer's confirmation;
    # the booking stays on `slot` (and that slot stays held) until then.
    pending_slot_id = Column(Integer, ForeignKey("slots.id", ondelete="SET NULL"), nullable=True)
    notes = Column(String)

    slot = relationship("Slot", foreign_keys=[slot_id], back_populates="booking")
    pending_slot = relationship("Slot", foreign_keys=[pending_slot_id])
    customer = relationship("User", foreign_keys=[customer_id])