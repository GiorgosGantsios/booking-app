from sqlalchemy import Column, Integer, ForeignKey, UniqueConstraint
from sqlalchemy.orm import relationship

from db.database import Base


class BusinessStaff(Base):
    __tablename__ = "business_staff"
    __table_args__ = (
        UniqueConstraint("business_id", "user_id", name="uq_business_staff_business_user"),
    )

    id = Column(Integer, primary_key=True, index=True)
    business_id = Column(Integer, ForeignKey("businesses.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)

    business = relationship("Business", back_populates="staff")
    user = relationship("User")
