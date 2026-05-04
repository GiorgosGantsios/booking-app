from sqlalchemy import Column, Integer, String, Boolean
from sqlalchemy.orm import relationship
from models.business import Business

from db.database import Base

class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True)
    email = Column(String, unique=True, index=True)
    password_hash = Column(String)
    is_customer = Column(Boolean, default=True)
    
    businesses = relationship("Business", back_populates="owner", cascade="all, delete-orphan")