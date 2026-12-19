"""Test setup: every test runs against its own empty SQLite file, never app.db.

DATABASE_URL must be set before anything imports db.database, which builds the
engine at import time, so it is set at the top of this module.
"""
import os
import sys
import tempfile

import pytest

APP_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if APP_DIR not in sys.path:
    sys.path.insert(0, APP_DIR)  # the app imports its packages top-level

_DB_FILE = os.path.join(tempfile.mkdtemp(prefix="booking-tests-"), "test.db")
# TEST_DATABASE_URL runs the suite on another database (CI uses Postgres). Every test drops all tables
# there, so it must point at a throwaway database, never at real data.
os.environ["DATABASE_URL"] = os.environ.get("TEST_DATABASE_URL") or "sqlite:///" + _DB_FILE
os.environ.setdefault("JWT_SECRET_KEY", "test-secret-not-for-production")

from fastapi.testclient import TestClient  # noqa: E402

from db.database import Base, engine  # noqa: E402
from main import app  # noqa: E402
from helpers import login, me, register  # noqa: E402
from services.user_service import attempts  # noqa: E402


@pytest.fixture()
def client():
    # Not used as a context manager, so the startup hook (wait for the DB,
    # regenerate every offering's slots) does not run; tests create what they need.
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    attempts.clear()
    yield TestClient(app)
    Base.metadata.drop_all(bind=engine)


@pytest.fixture()
def owner(client):
    register(client, "owner", is_customer=False)
    headers = login(client, "owner")
    return {"headers": headers, "id": me(client, headers)["id"]}


@pytest.fixture()
def customer(client):
    register(client, "alice")
    headers = login(client, "alice")
    return {"headers": headers, "id": me(client, headers)["id"]}


@pytest.fixture()
def business(client, owner):
    response = client.post(
        "/business/",
        headers=owner["headers"],
        json={
            "business_name": "Corner Barber",
            "business_email": "barber@bookingtests.dev",
            "description": "Haircuts",
            "location": "Thessaloniki",
        },
    )
    assert response.status_code == 200, response.text
    return response.json()


@pytest.fixture()
def offering(client, owner, business):
    """Every day, 09:00-11:00, 30-minute slots: 4 slots per day."""
    response = client.post(
        "/offerings/",
        headers=owner["headers"],
        json={
            "business_id": business["id"],
            "name": "Haircut",
            "price": 25,
            "duration": 30,
            "start_time": "09:00",
            "end_time": "11:00",
            "available_days": ["mon", "tue", "wed", "thu", "fri", "sat", "sun"],
        },
    )
    assert response.status_code == 200, response.text
    return response.json()
