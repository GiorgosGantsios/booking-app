from sqlalchemy import Column, Integer, String, Boolean

from db.database import Base

class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True)
    email = Column(String)
    password_hash = Column(String)
    is_customer = Column(Boolean, default=True)