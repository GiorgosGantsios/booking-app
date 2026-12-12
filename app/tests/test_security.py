"""Security findings from the review, written as the behaviour we want.

Each test describes the behaviour we want. A new open finding goes in as
xfail(strict=True) until it is fixed, then the marker is removed.
"""
import pytest

from helpers import login, me, open_slots, register

# --- 1. /users/{id} PUT and DELETE take no token -------------------------------

def test_users_cannot_be_deleted_without_a_token(client):
    register(client, "bob")
    bob_id = me(client, login(client, "bob"))["id"]
    assert client.delete(f"/users/{bob_id}").status_code == 401


def test_users_cannot_be_edited_without_a_token(client):
    register(client, "bob")
    bob_id = me(client, login(client, "bob"))["id"]
    assert client.put(f"/users/?id={bob_id}", json={"email": "new@bookingtests.dev"}).status_code == 401


def test_renaming_accounts_cannot_hijack_a_token(client):
    """Tokens identify users by username, and anyone can rename any account.

    Mallory signs in, renames her own account out of the way, then renames the
    victim's account to "mallory". Her still-valid token now resolves to the
    victim.
    """
    register(client, "victim")
    victim_id = me(client, login(client, "victim"))["id"]
    register(client, "mallory")
    token = login(client, "mallory")
    mallory_id = me(client, token)["id"]

    client.put(f"/users/?id={mallory_id}", json={"username": "mallory-old"})
    client.put(f"/users/?id={victim_id}", json={"username": "mallory"})

    assert me(client, token).get("id") != victim_id


# --- 2. Booking reads are not scoped to the people involved ---------------------

@pytest.fixture()
def alices_booking(client, customer, offering):
    slot = open_slots(client, offering["id"])[0]
    response = client.post(
        "/bookings/", headers=customer["headers"], json={"slot_id": slot["id"], "notes": "door code 4512"}
    )
    return response.json()


def test_strangers_cannot_read_a_booking(client, customer, alices_booking):
    register(client, "carol")
    carol = login(client, "carol")
    assert client.get(f"/bookings/{alices_booking['id']}", headers=carol).status_code in (403, 404)


def test_strangers_cannot_list_another_customers_bookings(client, customer, alices_booking):
    register(client, "carol")
    carol = login(client, "carol")
    assert client.get(f"/bookings/customer/{customer['id']}", headers=carol).status_code == 403


def test_other_businesses_cannot_list_an_offerings_bookings(client, offering, alices_booking):
    register(client, "rival", is_customer=False)
    rival = login(client, "rival")
    assert client.get(f"/bookings/offering/{offering['id']}", headers=rival).status_code == 403


# --- 3. A booking can be handed to any user ------------------------------------

def test_a_booking_cannot_be_reassigned_to_another_user(client, customer, alices_booking):
    register(client, "carol")
    carol_id = me(client, login(client, "carol"))["id"]
    response = client.put(
        f"/bookings/{alices_booking['id']}", headers=customer["headers"], json={"customer_id": carol_id}
    )
    assert response.status_code in (400, 403, 422) or response.json()["customer_id"] == customer["id"]


# --- 4. Logged-in users can only change their own account ------------------------

def test_a_user_cannot_edit_or_delete_another_account(client):
    register(client, "alice")
    alice_id = me(client, login(client, "alice"))["id"]
    register(client, "eve")
    eve = login(client, "eve")
    assert client.put(f"/users/?id={alice_id}", headers=eve, json={"email": "x@bookingtests.dev"}).status_code == 403
    assert client.delete(f"/users/{alice_id}", headers=eve).status_code == 403
    assert client.delete(f"/users/{me(client, eve)['id']}", headers=eve).status_code == 200


def test_a_user_cannot_change_their_own_account_type(client):
    register(client, "alice")
    alice = login(client, "alice")
    client.put(f"/users/?id={me(client, alice)['id']}", headers=alice, json={"is_customer": False})
    assert me(client, alice)["is_customer"] is True
