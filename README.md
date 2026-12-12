# Booking App

FastAPI backend, React (create-react-app) frontend, PostgreSQL database — each in
its own container.

## Layout

```
Dockerfile                          backend image (build context = repo root)
docker-compose.yml                  db + backend + frontend
.env.example                        template for the .env compose reads
requirements.txt                    backend runtime dependencies
requirements-dev.txt                runtime + test dependencies (what CI installs)
.github/workflows/ci.yml            backend tests + frontend tests and build on every push
app/                                FastAPI application
frontend/frontend-design/
  Dockerfile                        frontend image (node build -> nginx)
  nginx.conf                        SPA routing + /api reverse proxy
  security-headers.conf             CSP and other response headers, included by nginx.conf
scripts/migrate_sqlite_to_postgres.py
scripts/backup_postgres.sh          database dump, off-site copy and pruning
```

## How the pieces talk

```
browser ──▶ frontend :3000 (nginx)
              ├── /            static React bundle, unknown paths fall back to index.html
              └── /api/*       reverse-proxied to backend:8000 with the /api prefix stripped
                                     │
                          backend :8000 (uvicorn) ──▶ db :5432 (postgres)
```

The browser only ever talks to the frontend's origin, so the API is same-origin
and CORS never applies. `REACT_APP_API_BASE_URL` defaults to `/api`, and
create-react-app inlines it at **build time** — changing it means rebuilding the
frontend image, not just restarting it.

The backend port is published on `127.0.0.1` only, for health checks and debugging.
The API docs (`/docs`) are switched off in the containers (`ENVIRONMENT=production`);
they are available when you run the backend locally with `uvicorn`. The database port
is not published at all.

## First run

```bash
cp .env.example .env          # if you already have a .env, append instead
```

Fill in the two required values:

```bash
# a password with no URL-special characters (@ : / #)
POSTGRES_PASSWORD=...

# generate with: python -c 'import secrets; print(secrets.token_urlsafe(48))'
JWT_SECRET_KEY=...
```

Compose refuses to start if either is missing. Then:

```bash
docker compose up -d --build
```

The frontend is on <http://localhost:3000>. The backend creates any missing
tables on startup, retrying for up to a minute while Postgres finishes
initialising.

```bash
docker compose ps           # all three should report healthy
docker compose logs -f backend
docker compose down         # stop;  add -v to also delete the database volume
```

## Bringing the existing SQLite data across

`app/app.db` is the development database. To copy it into Postgres, start the stack once
(the backend creates the empty tables through Alembic), publish the db port (uncomment the
`ports` block under `db` in `docker-compose.yml`), then:

```bash
pip install psycopg2-binary
python scripts/migrate_sqlite_to_postgres.py \
  --source app/app.db \
  --target postgresql+psycopg2://booking:PASSWORD@localhost:5432/booking_app
```

It preserves primary keys so foreign keys survive, and fast-forwards Postgres'
id sequences past the imported rows. The target must be empty — pass
`--truncate` to clear it first.

## Database schema changes (Alembic)

The backend runs `alembic upgrade head` on every start, so a new image brings its own database
up to date. To change the schema: edit the model, then from `app/` run
`alembic revision --autogenerate -m "what changed"`, read the generated file in
`app/migrations/versions/` and fix it by hand if needed. A test fails when the models and the
migrations disagree. Keep each deploy backward compatible with the previous one (add columns
first, drop or rename them one deploy later), because the old container keeps running for a moment.

A database created before Alembic existed (an old `app.db`, or an existing Postgres volume) has
tables but no version record, so the first start fails with "table already exists". Marking it as
current (`alembic stamp head`) is only right when it already has *every* table, and an older database
may lack newer ones such as `refresh_tokens`. So create the missing tables first, then stamp:

```bash
cd app && pip install -r ../requirements.txt
python -c "import models; from db.database import Base, engine; Base.metadata.create_all(engine)" && alembic stamp head
# Docker stack (needs .env and the stack running):
docker compose exec backend sh -c 'python -c "import models; from db.database import Base, engine; Base.metadata.create_all(engine)" && alembic stamp head'
```

A new, empty database needs none of this.

## Deploying the containers separately

If the frontend and backend end up on different hosts, the nginx `/api` proxy is
no longer the path between them. Instead:

1. Build the frontend against the backend's public URL:
   `docker compose build --build-arg REACT_APP_API_BASE_URL=https://api.example.com frontend`
2. Add the frontend's origin to `CORS_ORIGINS`, since requests are now
   cross-origin.
3. Terminate TLS at a load balancer or reverse proxy in front of both.

## Configuration

| Variable | Required | Default | Notes |
| --- | --- | --- | --- |
| `POSTGRES_DB` / `POSTGRES_USER` | no | `booking_app` / `booking` | |
| `POSTGRES_PASSWORD` | **yes** | — | interpolated into `DATABASE_URL` |
| `JWT_SECRET_KEY` | **yes** | — | at least 32 characters (the backend refuses to start otherwise); changing it logs everyone out |
| `FORWARDED_ALLOW_IPS` | no | Docker's private ranges | which peers may report a client's real IP; keep it to your own proxy or tunnel |
| `DATABASE_URL` | no | built from the `POSTGRES_*` values | falls back to SQLite when unset outside compose |
| `CORS_ORIGINS` | no | `http://localhost:3000` | comma-separated |
| `FRONTEND_PORT` / `BACKEND_PORT` | no | `3000` / `8000` | host ports |
| `REACT_APP_API_BASE_URL` | no | `/api` | build-time only |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `NOTIFICATIONS_FROM_EMAIL` | no | — | with no `SMTP_HOST`, notification emails are written to the backend log instead of sent |

## Backups

`scripts/backup_postgres.sh` dumps the database from the running stack into `backups/`
(git-ignored, since dumps contain emails and password hashes), keeps 14 days, and can copy
each dump off the machine, which matters because a free VM can be lost. Off-site copies need
[rclone](https://rclone.org/) with a remote you create once (for example a Cloudflare R2
bucket): `rclone config`, then pass the remote's name as `RCLONE_REMOTE`.

```bash
RCLONE_REMOTE=r2:booking-backups scripts/backup_postgres.sh     # BACKUP_DIR and KEEP_DAYS are optional too

# nightly at 03:15, from `crontab -e`:
15 3 * * * cd /path/to/booking_app && RCLONE_REMOTE=r2:booking-backups scripts/backup_postgres.sh >> backups/backup.log 2>&1
```

Restore a dump over the running database (it drops and recreates the tables):

```bash
gunzip -c backups/booking_app-YYYY-MM-DD-HHMMSS.sql.gz | docker compose exec -T db sh -c 'psql -q -U "$POSTGRES_USER" "$POSTGRES_DB"'
```

Try a restore once on a copy before you need it. The dump holds personal data; keep the
off-site bucket private.

## Tests and CI

GitHub Actions (`.github/workflows/ci.yml`) runs on every push to `main` and on pull
requests: the backend suite, then the frontend test and a production build. CI sets
`CI=true`, so a build warning fails the build.

```bash
pip install -r requirements-dev.txt && cd app && python -m pytest tests -q
cd frontend/frontend-design && npm test && npm run build
```

## Local development without Docker

Unchanged. `DATABASE_URL` is unset, so the backend falls back to `app/app.db`:

```bash
pip install -r requirements.txt
cd app && uvicorn main:app --reload

cd frontend/frontend-design && npm install && npm start
```

`REACT_APP_API_BASE_URL` is unset too, so the dev server targets
`http://localhost:8000` directly and the default `CORS_ORIGINS` already allows
`http://localhost:3000`.
