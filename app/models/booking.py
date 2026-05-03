# from sqlalchemy import Column, Integer, String, ForeignKey
# from sqlalchemy.orm import relationship

# from db.database import Base

# class Booking(Base):
#     __tablename__ = "bookings"

#     id = Column(Integer, primary_key=True, index=True)

#     offering_id = Column(Integer, ForeignKey("offerings.id"))
#     customer_id = Column(Integer, ForeignKey("users.id"))
#     slot_id = Column(Integer, ForeignKey("slots.id"))

#     status = Column(String, default="pending")

#     offering = relationship("Offering")
#     slot = relationship("Slot", back_populates="booking")