from sqlalchemy import Column, Integer, DateTime, Boolean, ForeignKey
from sqlalchemy.orm import relationship
from db.database import Base

class Slot(Base):
    __tablename__ = "slots"

    id = Column(Integer, primary_key=True)
    offering_id = Column(
        Integer,
        ForeignKey("offerings.id", ondelete="CASCADE"),
        nullable=False
    )
    start_time = Column(DateTime)
    end_time = Column(DateTime)
    is_available = Column(Boolean, default=True)

    offering = relationship("Offering", back_populates="slots")
    booking = relationship("Booking", back_populates="slot", uselist=False)