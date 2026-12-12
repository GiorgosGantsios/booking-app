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
| 2 | Database migrations (Alembic) | nothing | not started |
| 3 | Oracle VM, compose stack, `cloudflared`, Tailscale, firewall | Oracle + Cloudflare accounts | not started |
| 4 | Backend CI/CD: image to GHCR, rolling swap with Docker Rollout | secrets for Tailscale | not started |
| 5 | Stronger CI: Postgres test run, Playwright end to end, `pip-audit`, `npm audit` | nothing | not started |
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

## Step 2: migrations (before any auto-deploy of the backend)

Today startup runs `Base.metadata.create_all`, which never alters existing tables, so a new column would
break production. Plan:

1. Add `alembic` to `requirements.txt`; `alembic init` in `app/`, point `env.py` at `db.database.Base`, the
   `DATABASE_URL`, and import every model module (same list as `main.py`).
2. Create a baseline revision that matches the current schema. For the fresh production DB run
   `alembic upgrade head`; for any existing DB run `alembic stamp head` once.
3. Remove `create_all` from startup; run `alembic upgrade head` before the app starts (compose `command`
   or entrypoint). Tests keep `create_all` on a temp SQLite file.
4. Rule: expand then contract. A deploy may add columns or tables; dropping or renaming happens one deploy
   later, so the old container still works during the rolling swap.
5. CI test: build a DB with `alembic upgrade head` and compare it with the models (`alembic check`).
6. Move `refresh_all_offerings_slots` out of startup into one place that runs once (two containers overlap
   during a swap), or make it safe to run twice (it already skips existing start times).

## Step 3: Oracle VM

1. Create the VM (Ubuntu, Always Free). Add a card for sign-up, never upgrade the account. Keep it busy
   enough that Oracle does not reclaim it as idle (UptimeRobot pings help).
2. Install Docker and Tailscale; join the tailnet; then close every inbound rule in Oracle and `ufw`.
   Test the Oracle web console as a back door before closing port 22.
3. Production compose: backend, db, `cloudflared` (token from `.env`). No frontend container (Vercel serves it).
   The backend publishes no host port; `cloudflared` reaches it over the compose network.
4. Environment: `ENVIRONMENT=production`, `JWT_SECRET_KEY` (32+ random chars), `POSTGRES_PASSWORD`,
   `CORS_ORIGINS=https://app.<domain>`, `FORWARDED_ALLOW_IPS` = the compose subnet (never `*`),
   `SMTP_*` for Resend.
5. Cloudflare: tunnel route `api.<domain>` to `http://backend:8000`; SSL "Full"; Always Use HTTPS; HSTS on;
   one rate-limit rule on `/users/login` and `/users/register`; managed WAF rules.
6. Check after the first start: real client IP in logs, `Secure` cookie, `/docs` is 404, login from
   `app.<domain>` works end to end.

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

- Backend tests also against a Postgres service container (the slot-claim race needs a real database).
- Playwright end to end against the compose stack: sign up, log in, book, log out.
- `pip-audit` and `npm audit`; branch protection requiring all jobs.

## Step 6: operations

- Resend (3,000 mails/month, 100/day) through the existing `SMTP_*` settings, with the domain verified (SPF/DKIM).
- UptimeRobot on `https://api.<domain>/health`.
- `scripts/backup_postgres.sh` from cron with an rclone remote (for example Cloudflare R2), then a real test restore.

## Open points

- Free-tier terms (Vercel Hobby non-commercial, Oracle idle reclaim, Cloudflare, Tailscale Personal,
  Resend, GitHub Actions minutes for private repos) were not all checked against official pages. Re-check before relying on them.
- Zero downtime with one replica is a few seconds at worst, not guaranteed zero.
