from sqlalchemy import Column, DateTime, ForeignKey, Integer, String

from db.database import Base


class RefreshToken(Base):
    """A login session. Only the hash of the token is stored; the token itself lives in the user's cookie."""
    __tablename__ = "refresh_tokens"

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    token_hash = Column(String, unique=True, nullable=False)
    expires_at = Column(DateTime, nullable=False)
