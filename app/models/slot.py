# from sqlalchemy import Column, Integer, Boolean, ForeignKey, DateTime
# from sqlalchemy.orm import relationship

# from db.database import Base

# class Slot(Base):
#     __tablename__ = "slots"

#     id = Column(Integer, primary_key=True, index=True)
#     offering_id = Column(Integer, ForeignKey("offerings.id"))

#     start_time = Column(DateTime, nullable=False)
#     is_available = Column(Boolean, default=True)

#     booking_id = Column(Integer, ForeignKey("bookings.id"), nullable=True)

#     offering = relationship("Offering", back_populates="slots")
#     booking = relationship("Booking", back_populates="slot")