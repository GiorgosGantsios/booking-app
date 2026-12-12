from sqlalchemy import Column, Integer, String, ForeignKey
from sqlalchemy.orm import relationship

from db.database import Base

class Business(Base):
    __tablename__ = "businesses"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False
    )
    business_name = Column(String, unique=True, index=True)
    business_email = Column(String, unique=True, index=True)
    description = Column(String)
    location = Column(String)

    owner = relationship("User", back_populates="businesses")
    offerings = relationship("Offering", back_populates="business", cascade="all, delete-orphan", passive_deletes=True)
    staff = relationship("BusinessStaff", back_populates="business", cascade="all, delete-orphan", passive_deletes=True)
    availability_exceptions = relationship("AvailabilityException", back_populates="business", cascade="all, delete-orphan", passive_deletes=True)
