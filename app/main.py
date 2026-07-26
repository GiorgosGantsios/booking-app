from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routers import users, businesses, offerings, slots, bookings
from models import *
from models import booking  # 👈 force import
from db.database import Base, engine, SessionLocal
from services.offering_service import refresh_all_offerings_slots
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

Base.metadata.create_all(bind=engine)

app.include_router(users.router)
app.include_router(businesses.router)
app.include_router(offerings.router)
app.include_router(slots.router)
app.include_router(bookings.router)

@app.on_event("startup")
async def startup_event():
    """Regenerate slots for all offerings on startup to ensure they cover the next 14 days."""
    logger.info("Starting up - regenerating slots for all offerings...")
    try:
        db = SessionLocal()
        refresh_all_offerings_slots(db)
        logger.info("Slot regeneration completed successfully.")
    except Exception as e:
        logger.error(f"Error during slot regeneration: {e}")
    finally:
        db.close()