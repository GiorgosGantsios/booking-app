# Production plan

Hobby, non-commercial app for about 100 users, run on free tiers. Decided 2026-12-12.

```
browser ─► app.<domain>  Vercel Hobby (static React build, CSP + HSTS from vercel.json)
        └► api.<domain>  Cloudflare ─► cloudflared tunnel ─► backend container ─► Postgres container
                                       (Oracle Always Free VM, no inbound ports, Tailscale for SSH)
```

Both hosts sit under one domain, so the `SameSite=Strict` refresh cookie still works and the backend sees real client IPs.

## Order of work

| # | Step | Needs from you | Status |
|---|------|----------------|--------|
| 1 | Frontend on Vercel, deployed by GitHub Actions after tests pass | domain, Vercel + GitHub setup | code done, waiting on you |
| 2 | Database migrations (Alembic) | nothing | done, tested on SQLite and Postgres |
| 3 | Oracle VM, compose stack, `cloudflared`, Tailscale, firewall | Oracle + Cloudflare accounts | files done; runbook in `docs/vm-setup.md`, waiting on you |
| 4 | Backend CI/CD: image to GHCR, rolling swap with Docker Rollout | secrets for Tailscale | not started |
| 5 | Stronger CI: Postgres test run, Playwright end to end, `pip-audit`, `npm audit` | nothing | Postgres run, race test and `pip-audit` done; Playwright and `npm audit` open |
| 6 | Email (Resend), UptimeRobot, off-site backups, Cloudflare rate-limit rule and HSTS | accounts | not started |

## Step 1: Vercel (done in code)

- `frontend/frontend-design/vercel.json`: SPA rewrite, security headers, `"git": {"deploymentEnabled": false}`.
  Vercel's own deploy-on-push is off, so nothing ships unless the tests pass.
- The CSP is the same as `security-headers.conf` apart from `connect-src`; a jest test fails if they drift.
- `deploy-frontend` job in `.github/workflows/ci.yml`: `needs` both test jobs, runs on push to `main` only, and
  only when the GitHub variable `API_BASE_URL` exists. It swaps `__API_BASE_URL__` in `vercel.json` for that
  variable, builds with it as `REACT_APP_API_BASE_URL`, and deploys with the Vercel CLI.
- The Vercel project's Root Directory stays empty: the CLI runs from `frontend/frontend-design`.
- `frontend/frontend-design/.vercel/project.json` (team and project ids, not secrets) is committed so the CLI finds the project. The only GitHub secret is `VERCEL_TOKEN`.

## Step 2: migrations (done)

- `app/alembic.ini` and `app/migrations/` (baseline `0001` matches the schema at the time). The backend runs
  `alembic upgrade head` at startup (`migrate_database` in `main.py`) instead of `create_all`; a start
  with nothing to do changes nothing, so the old and the new container can overlap during a rolling swap.
- `models/__init__.py` is the one list of model modules (startup, Alembic and the SQLite copy script use it).
- `tests/test_migrations.py` fails when a model change has no migration.
- Rule: expand then contract. A deploy may add columns or tables; dropping or renaming happens one deploy
  later, so the old container still works while the new one starts.
- A database that predates Alembic needs `create_all` (for tables it lacks) and then `alembic stamp head` (README, "Database schema changes").
- Not done on purpose: two containers starting a *new* migration at the same moment is not guarded; a rolling
  swap starts only one new container, so it cannot happen there.
- Still open: `refresh_all_offerings_slots` runs at every startup; it skips existing start times, so running it twice is safe.

## Step 3: Oracle VM

Files: `docker-compose.prod.yml` (layered on `docker-compose.yml`: no frontend, nothing published, plus
`cloudflared`) and the step-by-step runbook `docs/vm-setup.md`. Decisions: Ubuntu on an Ampere A1 VM (ARM,
every image used is multi-arch); first start builds on the VM, GHCR images come with step 4; Tailscale for
SSH; Oracle's inbound rules closed once Tailscale SSH works; `CORS_ORIGINS=https://app.<domain>`;
`FORWARDED_ALLOW_IPS` keeps its default (Docker's private ranges, which include `cloudflared`), never `*`.

## Step 4: backend CI/CD with minimal downtime

1. Workflow job `deploy-backend` (`needs` the test jobs, push to `main` only): build the image, tag it with
   the commit SHA, push to GHCR.
2. The runner joins the tailnet (Tailscale's ephemeral key action), SSHes in, runs `docker pull` and
   `docker rollout backend`. Rollout starts the new container, waits for the healthcheck, then stops the old one.
3. Add a compose `healthcheck` on `/health` so Rollout has something to wait for.
4. Rollback: keep the previous tag; if the new container never turns healthy Rollout leaves the old one.
   Manual rollback is `IMAGE_TAG=<old sha> docker rollout backend`.
5. A browser may hold an old frontend for a while, so API changes stay backward compatible for one deploy.
6. The in-memory login limiter counts per container, so for a few seconds the limit is doubled. Accepted.

## Step 5: stronger CI

- Done: the backend suite runs in CI on a Postgres service container only (`TEST_DATABASE_URL`), the database production uses; locally it still defaults to SQLite;
  `tests/test_concurrency.py` fires 8 parallel bookings at one slot and demands exactly one winner (it fails
  when the atomic claim is replaced by check-then-write); booking and slot claim commit together, and
  migration `0002` adds a unique constraint on `bookings.slot_id` as a database-level backstop; `pip-audit` runs on `requirements.txt`. The audit found
  vulnerable `python-jose` and `python-multipart` pins: `python-multipart` was bumped and `python-jose` (no fix upstream)
  was replaced by `PyJWT`.
- Open: Playwright end to end against the compose stack (sign up, log in, book, log out); `npm audit`; branch
  protection requiring all jobs.

## Step 6: operations

- Resend (3,000 mails/month, 100/day) through the existing `SMTP_*` settings, with the domain verified (SPF/DKIM).
- UptimeRobot on `https://api.<domain>/health`.
- `scripts/backup_postgres.sh` from cron with an rclone remote (for example Cloudflare R2), then a real test restore.

## Open points

- Free-tier terms (Vercel Hobby non-commercial, Oracle idle reclaim, Cloudflare, Tailscale Personal,
  Resend, GitHub Actions minutes for private repos) were not all checked against official pages. Re-check before relying on them.
- Zero downtime with one replica is a few seconds at worst, not guaranteed zero.
