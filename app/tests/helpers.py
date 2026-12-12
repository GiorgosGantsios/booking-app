"""Request helpers shared by the tests."""
from datetime import datetime


def register(client, username, *, is_customer=True, password="pw-123456"):
    response = client.post(
        "/users/register",
        json={"username": username, "email": f"{username}@bookingtests.dev", "password": password, "is_customer": is_customer},
    )
    assert response.status_code == 200, response.text
    return response.json()


def login(client, username, password="pw-123456"):
    response = client.post("/users/login", data={"username": username, "password": password})
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def me(client, headers):
    return client.get("/users/me", headers=headers).json()


def open_slots(client, offering_id):
    """Slots a customer could book right now (free and still in the future)."""
    now = datetime.now().isoformat()
    return [s for s in client.get(f"/slots/offering/{offering_id}").json() if s["is_available"] and s["start_time"] > now]
