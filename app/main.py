import logging
import os
import time

from alembic import command
from alembic.config import Config
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.exc import OperationalError

from core.config import PRODUCTION
from routers import users, businesses, offerings, slots, bookings, availability, analytics
import models  # noqa: F401  registers every table on Base.metadata
from db.database import engine, SessionLocal
from services.offering_service import refresh_all_offerings_slots

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# The interactive docs list every endpoint, so a public deployment doesn't serve them.
# Paths must match exactly: FastAPI's slash redirects build their address from the Host header,
# which is wrong behind the /api proxy (no port, no /api prefix).
app = FastAPI(
    redirect_slashes=False,
    **({"docs_url": None, "redoc_url": None, "openapi_url": None} if PRODUCTION else {}),
)

# Comma-separated list of browser origins allowed to call this API.
CORS_ORIGINS = [
    origin.strip()
    for origin in os.environ.get("CORS_ORIGINS", "http://localhost:3000").split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(users.router)
app.include_router(businesses.router)
app.include_router(offerings.router)
app.include_router(slots.router)
app.include_router(bookings.router)
app.include_router(availability.router)
app.include_router(analytics.router)


@app.get("/health", tags=["health"])
def health():
    """Liveness probe for container orchestrators."""
    return {"status": "ok"}


def wait_for_database(attempts: int = 30, delay_seconds: float = 2.0):
    """A database container accepts TCP before it accepts queries, so retry
    briefly instead of crash-looping on the first connection."""
    for attempt in range(1, attempts + 1):
        try:
            with engine.connect() as connection:
                connection.execute(text("SELECT 1"))
            return
        except OperationalError as e:
            if attempt == attempts:
                raise
            logger.info("Database not ready (attempt %d/%d): %s", attempt, attempts, e)
            time.sleep(delay_seconds)


def migrate_database():
    """Apply any Alembic migrations that have not run yet (a no-op when the schema is current)."""
    app_dir = os.path.dirname(os.path.abspath(__file__))
    config = Config(os.path.join(app_dir, "alembic.ini"))
    config.set_main_option("script_location", os.path.join(app_dir, "migrations"))
    command.upgrade(config, "head")


@app.on_event("startup")
async def startup_event():
    """Wait for the database, bring its schema up to date, then regenerate slots
    for all offerings so they cover the next 14 days."""
    wait_for_database()
    migrate_database()

    logger.info("Starting up - regenerating slots for all offerings...")
    db = SessionLocal()
    try:
        refresh_all_offerings_slots(db)
        logger.info("Slot regeneration completed successfully.")
    except Exception as e:
        logger.error(f"Error during slot regeneration: {e}")
    finally:
        db.close()
