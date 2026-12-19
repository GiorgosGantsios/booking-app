# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Booking app: FastAPI backend (`app/`), React create-react-app frontend (`frontend/frontend-design/`), PostgreSQL in Docker or SQLite locally. Customers browse businesses, pick an offering and book a time slot; business owners and staff manage offerings, availability, staff and analytics.

## Commands

Backend (no Docker; uses SQLite at `app/app.db`):

```bash
pip install -r requirements.txt
cd app && uvicorn main:app --reload        # must run from inside app/, see below
# Swagger UI: http://localhost:8000/docs (off when ENVIRONMENT=production, as in Docker)
```

Frontend:

```bash
cd frontend/frontend-design
npm install
npm start                                   # dev server on :3000, talks to http://localhost:8000
npm run build                               # production build into build/ (warnings fail it when CI=true, as on GitHub)
npm test                                    # jest (react-scripts test)
```

Full stack in containers (needs `.env` with `POSTGRES_PASSWORD` and `JWT_SECRET_KEY`, see `.env.example`):

```bash
docker compose up -d --build                # frontend :3000 (nginx), backend 127.0.0.1:8000, postgres internal
```

On the Oracle VM `.env` sets `COMPOSE_FILE=docker-compose.yml:docker-compose.prod.yml`, which drops the frontend, publishes no ports and adds the Cloudflare tunnel (`docs/vm-setup.md`).

Backend tests (pytest + FastAPI `TestClient`; install `requirements-dev.txt`, which adds `pytest` and `httpx` to the runtime list; CI in `.github/workflows/ci.yml` does the same):

```bash
cd app && python -m pytest tests -q                                   # whole suite
cd app && python -m pytest tests/test_flows.py::test_booking_takes_the_slot -q   # one test
```

`tests/conftest.py` points `DATABASE_URL` at a temporary SQLite file before importing the app, and each test gets fresh tables, so `app.db` is never touched. Set `TEST_DATABASE_URL` (for example `postgresql+psycopg2://...`) to run the suite on another database. CI runs it on Postgres only, the database production uses, so a green build means the production result; every test drops all tables there, so point it at a throwaway database. CI also runs `pip-audit` on `requirements.txt`, so a newly published vulnerability in a pinned package turns the build red until the pin is bumped. Fixtures build an owner, a customer, a business and an offering (every day 09:00–11:00, 30-min slots); request helpers are in `tests/helpers.py`. A known bug or open security finding goes in as an `xfail(strict=True)` test (there are none right now): when you fix it, the test passes, strict mode turns that into a failure, and you remove the marker.

Playwright MCP is configured in `.mcp.json` (uses the installed Chrome) for driving the running app in a browser.

## Backend architecture

- **Imports are top-level, not package-relative** (`from routers import ...`, `from models.user import User`). Run uvicorn, scripts and tests with `app/` as the working directory (or on `PYTHONPATH`). Starting from the repo root with `app.main:app` fails with `No module named 'routers'`. The Dockerfile copies `app/`'s contents to `/srv` for the same reason.
- **Layers:** `routers/` (FastAPI endpoints, thin) → `services/` (business logic, permission checks, DB writes) → `models/` (SQLAlchemy). `schemas/` holds the Pydantic request/response models. Put logic in services, not routers.
- **Auth:** `/users/login` (OAuth2 password form) returns a 15-minute HS256 access token whose `sub` is the user id, and sets a 14-day `httpOnly` `SameSite=Strict` refresh cookie. The cookie holds a random token whose hash is stored in `refresh_tokens`; `POST /users/refresh` swaps it for a new access token and `POST /users/logout` deletes it. `core/security.py` provides `get_current_user`, which reads the Bearer access token. Logins and sign-ups are rate limited per IP in `user_service.py` (in memory, one worker). `JWT_SECRET_KEY` falls back to a dev default `"secret"` with a warning when unset. Users are either customers or business users (`is_customer`); businesses can also have staff (`business_staff`), and services check owner/staff rights themselves.
- **Production switch:** `core/config.py` reads `ENVIRONMENT=production` (set in `docker-compose.yml`): `core/security.py` then refuses to start without a `JWT_SECRET_KEY` of 32+ characters, and `main.py` serves no `/docs`, `/redoc` or `/openapi.json`. `FORWARDED_ALLOW_IPS` decides which proxies may report a client's IP; the login and sign-up limits trust it, so never set it to `*`.
- **Database:** `db/database.py` uses `DATABASE_URL` if set, otherwise `app/app.db` (anchored to `app/`, not the cwd; the root-level `app.db` is not used). Schema changes go through Alembic (`app/alembic.ini`, `app/migrations/`): startup runs `alembic upgrade head` (`migrate_database` in `main.py`), and a test fails when the models and the migrations disagree. After editing a model run `alembic revision --autogenerate -m "..."` from `app/` and review the file; keep deploys backward compatible (add first, drop later). A database that predates Alembic needs its missing tables created with `create_all` and then one `alembic stamp head` (see the README); stamping alone would mark absent tables as present. `models/__init__.py` imports every model module so Alembic and `Base.metadata` see them; new models must be added there.
- **Slots are generated, not entered:** an offering has `available_days`, `start_time`, `end_time` and `duration`; `services/offering_service.py` generates `Slot` rows from these, and on every startup `refresh_all_offerings_slots` regenerates them for the next 14 days. Availability exceptions (`availability_exception`) are per-business closed dates that slot generation skips. Bookings reference a slot and flip `is_available`.
- Slot timestamps are naive local datetimes (`"2026-11-03T09:00:00"`); the frontend keys them by local date.
- **Notifications:** `services/notification_service.py` sends email via SMTP when `SMTP_HOST` is set (each notification goes out as plain text plus one shared HTML layout, `_notify`, in the customer screens' colours), otherwise logs the email. At most `EMAIL_DAILY_LIMIT` (default 400) emails go out per rolling 24 hours, counted in memory, because Gmail suspends accounts that exceed about 500; further emails are logged and skipped.
- `scripts/migrate_sqlite_to_postgres.py` copies `app/app.db` into Postgres (see README). `scripts/backup_postgres.sh` dumps the compose database (optionally to an rclone remote) for cron; `backups/` is git-ignored because dumps hold personal data.

## Frontend architecture

- **API base URL:** `src/config.js` reads `REACT_APP_API_BASE_URL` (inlined at build time); unset means `http://localhost:8000`. In Docker it is `/api`, which nginx (`frontend/frontend-design/nginx.conf`) proxies to the backend, so production is same-origin.
- **State:** `src/context/AppContext.jsx` owns the access token and user type (`customer` | `business`) in memory only, never `localStorage` (it restores them on load from the refresh cookie and renews the token every 13 minutes), the business user's businesses and the active business. `ThemeContext` sets `data-theme` on `<html>` (light/dark).
- **Security headers:** `frontend/frontend-design/security-headers.conf` (CSP, nosniff, frame denial) is included by every nginx location that sets its own headers. `frontend/frontend-design/vercel.json` repeats the same CSP for Vercel (a jest test fails if they drift apart; only `connect-src` differs). Scripts may only come from the same origin and Google Fonts is the only outside host, so a new external script, font or image host must be added there.
- **Routing** is in `src/App.js`: `/`, `/business/:id`, `/login` are customer/public; `/account` requires a customer; `/business-owner/*` requires a business user (`RequireCustomer` / `RequireBusinessUser`).
- **Two styling systems coexist:**
  - Customer screens (`MainPage`, `BusinessDetail` + `BookingPanel`, `LoginSignup`) render inside `components/CustomerShell/` and use its tokens, scoped to `.bk` in `CustomerShell.css` (DM Sans, one blue accent, light/dark under `:root[data-theme='dark'] .bk`). All their classes are prefixed `bk-`. Shared helpers live alongside: `format.js` (price, duration, local date keys), `WeekStrip.jsx`, `useBusinessDirectory.js`.
  - Business-owner and account screens use `src/theme.css` (`--color-*` tokens) with per-component CSS files.
- **CSS is global (no CSS modules).** Several class names (`.back-button`, `.error-message`, `.calendar-day`, `.offering-card`, `.business-title`, …) are defined in multiple component CSS files and cascade by import order. `BusinessDetail.jsx` and `LoginSignup.jsx` still import `BusinessDetail.css`, `OfferingCard.css` and `LoginSignup.css` only because business-owner screens depend on those rules. Don't delete or reorder those imports, and prefix new class names.

## Design work

The customer screens were redesigned with the `design-taste-frontend` skill (app-screen rules, "accent ladder" style). Its working files and before/after screenshots are in `.taste-skill/`. Keep new customer-side UI on the `.bk` tokens: no gradients, no resting shadows, accent only on small marks and the one primary action.
