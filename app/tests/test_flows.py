"""The main flows: accounts, businesses, slot generation, booking, rescheduling
and staff access."""
from datetime import datetime, timedelta

import pytest

from helpers import login, open_slots, register


# --- accounts ---------------------------------------------------------------

def test_register_login_and_me(client):
    register(client, "bob")
    headers = login(client, "bob")
    body = client.get("/users/me", headers=headers).json()
    assert body["username"] == "bob"
    assert body["is_customer"] is True
    assert "password_hash" not in body


def test_duplicate_username_is_rejected(client):
    register(client, "bob")
    response = client.post(
        "/users/register",
        json={"username": "bob", "email": "other@bookingtests.dev", "password": "long-enough-1", "is_customer": True},
    )
    assert response.status_code == 400


def test_wrong_password_is_rejected(client):
    register(client, "bob")
    response = client.post("/users/login", data={"username": "bob", "password": "wrong"})
    assert response.status_code == 401
    assert "access_token" not in response.json()


def test_unknown_user_gets_the_same_login_error(client):
    register(client, "bob")
    wrong = client.post("/users/login", data={"username": "bob", "password": "wrong"})
    unknown = client.post("/users/login", data={"username": "nobody", "password": "wrong"})
    assert unknown.status_code == wrong.status_code == 401
    assert unknown.json() == wrong.json()


def test_short_passwords_are_rejected(client):
    response = client.post(
        "/users/register",
        json={"username": "bob", "email": "bob@bookingtests.dev", "password": "short", "is_customer": True},
    )
    assert response.status_code == 422


def test_me_requires_a_token(client):
    assert client.get("/users/me").status_code == 401
    assert client.get("/users/me", headers={"Authorization": "Bearer not-a-jwt"}).status_code == 401


# --- businesses and offerings -------------------------------------------------

def test_customer_cannot_create_a_business(client, customer):
    response = client.post(
        "/business/",
        headers=customer["headers"],
        json={"business_name": "X", "description": "d", "location": "l"},
    )
    assert response.status_code == 403


def test_offering_generates_slots_for_the_next_15_days(client, offering):
    # Today plus 14 days, every weekday, 4 half-hour slots between 09:00 and 11:00.
    slots = client.get(f"/slots/offering/{offering['id']}").json()
    assert len(slots) == 15 * 4
    assert {s["start_time"][11:16] for s in slots} == {"09:00", "09:30", "10:00", "10:30"}


def test_another_business_user_cannot_edit_an_offering(client, offering):
    register(client, "rival", is_customer=False)
    rival = login(client, "rival")
    response = client.put(f"/offerings/{offering['id']}", headers=rival, json={"price": 1, "available_days": ["mon"]})
    assert response.status_code == 403


def test_owner_can_change_only_the_price(client, owner, offering):
    response = client.put(f"/offerings/{offering['id']}", headers=owner["headers"], json={"price": 30})
    assert response.status_code == 200, response.text
    assert response.json()["price"] == 30


# --- booking ------------------------------------------------------------------

def test_booking_takes_the_slot(client, customer, offering):
    slot = open_slots(client, offering["id"])[0]
    response = client.post("/bookings/", headers=customer["headers"], json={"slot_id": slot["id"], "notes": "short"})
    assert response.status_code == 200, response.text
    booking = response.json()
    assert booking["customer_id"] == customer["id"]
    assert booking["notes"] == "short"
    assert slot["id"] not in {s["id"] for s in open_slots(client, offering["id"])}


def test_a_slot_cannot_be_booked_twice(client, customer, offering):
    slot = open_slots(client, offering["id"])[0]
    assert client.post("/bookings/", headers=customer["headers"], json={"slot_id": slot["id"]}).status_code == 200

    register(client, "carol")
    carol = login(client, "carol")
    response = client.post("/bookings/", headers=carol, json={"slot_id": slot["id"]})
    assert response.status_code == 400


def test_booking_requires_a_token(client, offering):
    slot = open_slots(client, offering["id"])[0]
    assert client.post("/bookings/", json={"slot_id": slot["id"]}).status_code == 401


def test_customer_sees_their_bookings(client, customer, offering):
    slot = open_slots(client, offering["id"])[0]
    client.post("/bookings/", headers=customer["headers"], json={"slot_id": slot["id"]})
    bookings = client.get(f"/bookings/customer/{customer['id']}", headers=customer["headers"]).json()
    assert [b["slot_id"] for b in bookings] == [slot["id"]]
    assert bookings[0]["business_name"] == "Corner Barber"
    assert bookings[0]["offering_name"] == "Haircut"


def test_cancelling_frees_the_slot(client, customer, offering):
    slot = open_slots(client, offering["id"])[0]
    booking = client.post("/bookings/", headers=customer["headers"], json={"slot_id": slot["id"]}).json()
    assert client.delete(f"/bookings/{booking['id']}", headers=customer["headers"]).status_code == 200
    assert slot["id"] in {s["id"] for s in open_slots(client, offering["id"])}


def test_another_customer_cannot_cancel_a_booking(client, customer, offering):
    slot = open_slots(client, offering["id"])[0]
    booking = client.post("/bookings/", headers=customer["headers"], json={"slot_id": slot["id"]}).json()

    register(client, "carol")
    carol = login(client, "carol")
    assert client.delete(f"/bookings/{booking['id']}", headers=carol).status_code == 403


def test_customer_reschedules_their_own_booking_immediately(client, customer, offering):
    first, second = open_slots(client, offering["id"])[:2]
    booking = client.post("/bookings/", headers=customer["headers"], json={"slot_id": first["id"]}).json()

    response = client.put(f"/bookings/{booking['id']}", headers=customer["headers"], json={"slot_id": second["id"]})
    assert response.status_code == 200, response.text
    assert response.json()["slot_id"] == second["id"]
    open_ids = {s["id"] for s in open_slots(client, offering["id"])}
    assert first["id"] in open_ids and second["id"] not in open_ids


def test_business_reschedule_waits_for_the_customer(client, owner, customer, offering):
    first, second = open_slots(client, offering["id"])[:2]
    booking = client.post("/bookings/", headers=customer["headers"], json={"slot_id": first["id"]}).json()

    proposed = client.put(f"/bookings/{booking['id']}", headers=owner["headers"], json={"slot_id": second["id"]}).json()
    assert proposed["slot_id"] == first["id"]
    assert proposed["pending_slot"]["id"] == second["id"]

    # Only the customer can accept the proposal.
    assert client.post(f"/bookings/{booking['id']}/confirm-reschedule", headers=owner["headers"]).status_code == 403

    confirmed = client.post(f"/bookings/{booking['id']}/confirm-reschedule", headers=customer["headers"]).json()
    assert confirmed["slot_id"] == second["id"]
    assert confirmed["pending_slot"] is None
    assert first["id"] in {s["id"] for s in open_slots(client, offering["id"])}


# --- staff ----------------------------------------------------------------------

def test_staff_can_manage_offerings_but_not_staff(client, owner, business, offering):
    register(client, "sam", is_customer=False)
    sam = login(client, "sam")
    response = client.post(f"/business/{business['id']}/staff", headers=owner["headers"], json={"username": "sam"})
    assert response.status_code == 200, response.text

    edit = client.put(f"/offerings/{offering['id']}", headers=sam, json={"price": 27, "available_days": ["mon"]})
    assert edit.status_code == 200, edit.text

    register(client, "eve", is_customer=False)
    response = client.post(f"/business/{business['id']}/staff", headers=sam, json={"username": "eve"})
    assert response.status_code == 403


def test_changing_hours_refills_a_day_that_has_a_booking(client, owner, customer, offering):
    slot = open_slots(client, offering["id"])[-1]  # a day far enough out to be entirely in the future
    day = slot["start_time"][:10]
    client.post("/bookings/", headers=customer["headers"], json={"slot_id": slot["id"]})

    response = client.put(f"/offerings/{offering['id']}", headers=owner["headers"], json={"available_days": ["mon","tue","wed","thu","fri","sat","sun"], "end_time": "12:00:00"})
    assert response.status_code == 200, response.text

    assert len([s for s in open_slots(client, offering["id"]) if s["start_time"].startswith(day)]) == 5


def test_login_is_locked_after_repeated_failures(client):
    register(client, "bob")
    for _ in range(5):
        assert client.post("/users/login", data={"username": "bob", "password": "wrong"}).status_code == 401
    assert client.post("/users/login", data={"username": "bob", "password": "wrong"}).status_code == 429
    assert client.post("/users/login", data={"username": "bob", "password": "pw-123456"}).status_code == 429


# --- abuse limits and booked-slot protection ---------------------------------------

def test_offering_limits_are_enforced(client, owner, business, offering):
    base = {"business_id": business["id"], "name": "X", "price": 10, "duration": 30,
            "start_time": "09:00", "end_time": "11:00", "available_days": ["mon"]}
    for bad in ({"duration": 1000}, {"price": 10**9}, {"available_days": []}):
        assert client.post("/offerings/", headers=owner["headers"], json={**base, **bad}).status_code == 422
    assert client.put(f"/offerings/{offering['id']}", headers=owner["headers"], json={"available_days": []}).status_code == 422


def test_usernames_must_be_plain_characters(client):
    for name in ("bad name", "line\nbreak", "<script>"):
        response = client.post(
            "/users/register",
            json={"username": name, "email": "x@bookingtests.dev", "password": "pw-123456", "is_customer": True},
        )
        assert response.status_code == 422, name


def test_signups_are_limited_per_address(client):
    for i in range(10):
        register(client, f"user{i}")
    response = client.post(
        "/users/register",
        json={"username": "one-too-many", "email": "x@bookingtests.dev", "password": "pw-123456", "is_customer": True},
    )
    assert response.status_code == 429


def test_failed_logins_lock_out_only_the_client_that_failed(client):
    from db.database import SessionLocal
    from fastapi import HTTPException
    from services.user_service import login_user

    register(client, "bob")
    db = SessionLocal()
    try:
        for _ in range(5):
            with pytest.raises(HTTPException) as failed:
                login_user(db, "bob", "wrong", "198.51.100.1")
            assert failed.value.status_code == 401
        with pytest.raises(HTTPException) as locked:
            login_user(db, "bob", "pw-123456", "198.51.100.1")
        assert locked.value.status_code == 429
        assert login_user(db, "bob", "pw-123456", "203.0.113.9")[0]["token_type"] == "bearer"
    finally:
        db.close()


def _past_slot(client, owner, offering):
    start = (datetime.now() - timedelta(days=1)).replace(hour=9, minute=0, second=0, microsecond=0)
    response = client.post(
        "/slots/", headers=owner["headers"], json={"offering_id": offering["id"], "start_time": start.isoformat()}
    )
    assert response.status_code == 200, response.text
    return response.json()


def test_past_slots_cannot_be_booked_or_listed(client, owner, customer, offering):
    slot = _past_slot(client, owner, offering)
    assert client.post("/bookings/", headers=customer["headers"], json={"slot_id": slot["id"]}).status_code == 400
    assert slot["id"] not in {s["id"] for s in client.get(f"/slots/offering/{offering['id']}").json()}


def test_a_booked_slot_cannot_be_deleted_or_reopened(client, owner, customer, offering):
    slot = open_slots(client, offering["id"])[0]
    booking = client.post("/bookings/", headers=customer["headers"], json={"slot_id": slot["id"]}).json()

    assert client.delete(f"/slots/{slot['id']}", headers=owner["headers"]).status_code == 400
    assert client.put(f"/slots/{slot['id']}", headers=owner["headers"], json={"is_available": True}).status_code == 400
    assert client.get(f"/bookings/{booking['id']}", headers=customer["headers"]).status_code == 200

    client.delete(f"/bookings/{booking['id']}", headers=customer["headers"])
    assert client.delete(f"/slots/{slot['id']}", headers=owner["headers"]).status_code == 200


def test_paths_must_match_exactly_instead_of_redirecting(client):
    assert client.get("/business/").status_code == 200
    assert client.get("/business").status_code == 404  # a redirect would point at the wrong host behind a proxy
