"""ENVIRONMENT=production: strict secret, no API docs. Run in a fresh interpreter because the app reads these at import time."""
import os
import subprocess
import sys
import tempfile

from conftest import APP_DIR

STRONG_SECRET = "x" * 48


def run_python(code, **env):
    full_env = {k: v for k, v in os.environ.items() if k not in ("ENVIRONMENT", "JWT_SECRET_KEY")}
    full_env["DATABASE_URL"] = "sqlite:///" + os.path.join(tempfile.mkdtemp(), "t.db")
    full_env.update(env)
    return subprocess.run([sys.executable, "-c", code], cwd=APP_DIR, env=full_env, capture_output=True, text=True)


def test_production_refuses_a_missing_or_weak_secret():
    for secret in ({}, {"JWT_SECRET_KEY": "secret"}, {"JWT_SECRET_KEY": "short"}):
        result = run_python("import main", ENVIRONMENT="production", **secret)
        assert result.returncode != 0 and "JWT_SECRET_KEY" in result.stderr, secret


def test_production_serves_no_api_docs():
    code = (
        "from fastapi.testclient import TestClient; from main import app; c = TestClient(app); "
        "print([c.get(p).status_code for p in ('/docs', '/redoc', '/openapi.json', '/health')])"
    )
    result = run_python(code, ENVIRONMENT="production", JWT_SECRET_KEY=STRONG_SECRET)
    assert result.stdout.strip().endswith("[404, 404, 404, 200]"), result.stderr


def test_development_keeps_the_docs_and_the_dev_secret():
    code = (
        "from fastapi.testclient import TestClient; from main import app; "
        "print(TestClient(app).get('/docs').status_code)"
    )
    assert run_python(code).stdout.strip().endswith("200")
