from sqlalchemy import Column, Integer, String, ForeignKey, Time
from sqlalchemy.orm import relationship
from db.database import Base

class Offering(Base):
    __tablename__ = "offerings"

    id = Column(Integer, primary_key=True, index=True)
    business_id = Column(
        Integer,
        ForeignKey("businesses.id", ondelete="CASCADE"),
        nullable=False
    )
    name = Column(String)
    duration = Column(Integer)  # minutes
    price = Column(Integer)

    # NEW
    available_days = Column(String)  # "mon,tue,wed"
    start_time = Column(Time)
    end_time = Column(Time)

    business = relationship("Business", back_populates="offerings")
    slots = relationship("Slot", back_populates="offering", cascade="all, delete-orphan", passive_deletes=True)