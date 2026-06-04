from sqlalchemy import Column, Integer, String, ForeignKey
from sqlalchemy.orm import relationship
from db.database import Base

class Booking(Base):
    __tablename__ = "bookings"

    id = Column(Integer, primary_key=True)
    customer_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"))
    slot_id = Column(Integer, ForeignKey("slots.id", ondelete="CASCADE"))
    notes = Column(String)

    slot = relationship("Slot", back_populates="booking")
    # customer = relationship("User", back_populates="booking")