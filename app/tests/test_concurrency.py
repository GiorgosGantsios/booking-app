from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.exc import IntegrityError

import services.booking_service as booking_service
from db.database import SessionLocal
from helpers import login, open_slots, register
from main import app
from models.booking import Booking


def test_parallel_bookings_of_one_slot_produce_exactly_one_booking(client, offering):
    """The slot claim is a single atomic UPDATE; a check-then-write would double-book under real concurrency."""
    racers = 8
    for i in range(racers):
        register(client, f"racer{i}")
    tokens = [login(client, f"racer{i}") for i in range(racers)]
    slot = open_slots(client, offering["id"])[0]
    start_together = Barrier(racers)

    def book(headers):
        start_together.wait()
        return TestClient(app).post("/bookings/", headers=headers, json={"slot_id": slot["id"]}).status_code

    with ThreadPoolExecutor(racers) as pool:
        codes = list(pool.map(book, tokens))

    assert sorted(codes) == [200] + [400] * (racers - 1)


def test_the_database_itself_refuses_two_bookings_for_one_slot(client, customer, offering):
    slot = open_slots(client, offering["id"])[0]
    with SessionLocal() as db:
        db.add_all([Booking(slot_id=slot["id"], customer_id=customer["id"]) for _ in range(2)])
        with pytest.raises(IntegrityError):
            db.commit()


def test_a_failure_while_booking_does_not_leave_the_slot_taken(client, customer, offering, monkeypatch):
    slot = open_slots(client, offering["id"])[0]

    def broken(*args, **kwargs):
        raise RuntimeError("database went away")

    monkeypatch.setattr(booking_service, "Booking", broken)
    response = TestClient(app, raise_server_exceptions=False).post(
        "/bookings/", headers=customer["headers"], json={"slot_id": slot["id"]}
    )
    assert response.status_code == 500
    assert slot["id"] in {s["id"] for s in open_slots(client, offering["id"])}
