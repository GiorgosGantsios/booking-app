# Importing this package registers every table on Base.metadata (used by startup and by Alembic).
from models import (  # noqa: F401
    availability_exception,
    booking,
    business,
    business_staff,
    offering,
    refresh_token,
    slot,
    user,
)
