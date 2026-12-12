"""Login sessions: a short access token plus an httpOnly refresh cookie."""
import time
from datetime import datetime, timedelta

from jose import jwt

from core.security import ALGORITHM, SECRET_KEY, create_access_token
from db.database import SessionLocal
from helpers import me, register
from models.refresh_token import RefreshToken


def sign_in(client, username="bob"):
    register(client, username)
    return client.post("/users/login", data={"username": username, "password": "pw-123456"})


def test_login_sets_an_httponly_strict_refresh_cookie(client):
    response = sign_in(client)
    cookie = response.headers["set-cookie"].lower()
    assert "refresh_token=" in cookie and "httponly" in cookie and "samesite=strict" in cookie
    assert "refresh_token" not in response.json()


def test_access_token_names_the_user_by_id_and_is_short_lived(client):
    token = sign_in(client).json()["access_token"]
    claims = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    headers = {"Authorization": f"Bearer {token}"}
    assert claims["sub"] == str(me(client, headers)["id"])
    assert claims["exp"] - time.time() <= 15 * 60 + 5


def test_refresh_cookie_gives_a_working_access_token(client):
    sign_in(client)
    response = client.post("/users/refresh")
    assert response.status_code == 200
    headers = {"Authorization": f"Bearer {response.json()['access_token']}"}
    assert me(client, headers)["username"] == "bob"


def test_refresh_without_a_cookie_is_rejected(client):
    assert client.post("/users/refresh").status_code == 401


def test_logout_ends_the_session(client):
    sign_in(client)
    stolen = client.cookies.get("refresh_token")
    assert client.post("/users/logout").status_code == 204
    assert client.post("/users/refresh").status_code == 401

    client.cookies.set("refresh_token", stolen)  # replaying the old cookie must not work either
    assert client.post("/users/refresh").status_code == 401


def test_expired_sessions_are_rejected(client):
    sign_in(client)
    db = SessionLocal()
    try:
        db.query(RefreshToken).update({"expires_at": datetime.utcnow() - timedelta(minutes=1)})
        db.commit()
    finally:
        db.close()
    assert client.post("/users/refresh").status_code == 401


def test_only_the_hash_of_the_refresh_token_is_stored(client):
    sign_in(client)
    raw = client.cookies.get("refresh_token")
    db = SessionLocal()
    try:
        assert db.query(RefreshToken).filter(RefreshToken.token_hash == raw).count() == 0
        assert db.query(RefreshToken).count() == 1
    finally:
        db.close()


def test_old_style_username_tokens_are_rejected(client):
    register(client, "bob")
    legacy = create_access_token({"sub": "bob"})
    assert client.get("/users/me", headers={"Authorization": f"Bearer {legacy}"}).status_code == 401


def test_deleting_an_account_ends_its_sessions(client):
    response = sign_in(client)
    headers = {"Authorization": f"Bearer {response.json()['access_token']}"}
    assert client.delete(f"/users/{me(client, headers)['id']}", headers=headers).status_code == 200
    assert client.post("/users/refresh").status_code == 401
