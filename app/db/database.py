import os

from sqlalchemy import create_engine, event
from sqlalchemy.orm import declarative_base, sessionmaker

# Anchored to the app/ directory (not the process cwd) so the same app.db is
# used whether uvicorn is launched from the repo root or from app/.
APP_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_SQLITE_URL = "sqlite:///" + os.path.join(APP_DIR, "app.db")

# Deployments set DATABASE_URL (e.g. postgresql+psycopg2://user:pass@db:5432/booking_app);
# a bare local checkout keeps falling back to the SQLite file with zero setup.
DATABASE_URL = os.environ.get("DATABASE_URL", DEFAULT_SQLITE_URL)

IS_SQLITE = DATABASE_URL.startswith("sqlite")

if IS_SQLITE:
    engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})

    @event.listens_for(engine, "connect")
    def set_sqlite_pragma(dbapi_connection, connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()
else:
    # pool_pre_ping discards connections the database dropped while idle, which
    # containerised Postgres does routinely.
    engine = create_engine(DATABASE_URL, pool_pre_ping=True, pool_recycle=1800)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()
