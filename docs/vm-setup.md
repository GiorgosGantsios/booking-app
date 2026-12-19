# Oracle VM setup (API + database)

Result: `https://api.bookgan.dpdns.org` reaches the backend through a Cloudflare tunnel. The VM has no open
inbound port; you reach it over Tailscale. Steps marked **you** need your accounts.

## 1. Create the VM (you)

1. Sign up for Oracle Cloud Free Tier. It asks for a card to verify you; never click "Upgrade". The home region
   cannot be changed later.
2. Generate an SSH key on your laptop if you have none: `ssh-keygen -t ed25519`.
3. Compute → Instances → Create instance:
   - Image: **Ubuntu 24.04** (the aarch64 build when you pick an Ampere shape).
   - Shape: **VM.Standard.A1.Flex** (Ampere, Always Free eligible). 2 OCPU and 12 GB should be enough; Oracle has
     reportedly lowered the free limits, so use the largest size the console labels "Always Free".
   - Networking: keep "Assign a public IPv4 address" (needed to download packages and for the first SSH).
   - SSH keys: paste the contents of `~/.ssh/id_ed25519.pub`.
   - "Out of capacity" is common for A1. Retry later or pick another availability domain.
4. Note the public IP and connect: `ssh ubuntu@<public-ip>`.

## 2. Install Docker and Tailscale (on the VM)

```bash
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker ubuntu && newgrp docker
curl -fsSL https://tailscale.com/install.sh | sudo sh
sudo tailscale up --ssh          # opens a login link: sign in with your Tailscale account
```

On your laptop, install Tailscale too (`curl -fsSL https://tailscale.com/install.sh | sudo sh`, then
`sudo tailscale up`). Check that `ssh ubuntu@<vm-tailscale-name>` works. The name is in the Tailscale admin
page or `tailscale status`.

## 3. Create the tunnel (you, Cloudflare dashboard)

1. Zero Trust (left menu) → Networks → Tunnels → Create a tunnel → Cloudflared. Pick the free plan if asked.
2. Name it `booking-api`. Copy the **token** (the long string after `--token`). It is a password.
3. Public hostname tab: subdomain `api`, domain `bookgan.dpdns.org`, service type **HTTP**, URL `backend:8000`.
   Cloudflare creates the proxied `api` DNS record by itself.

## 4. Start the stack (on the VM)

```bash
git clone https://github.com/GiorgosGantsios/booking-app.git && cd booking-app
cp .env.example .env
nano .env
```

Fill in `.env`:

| Variable | Value |
|---|---|
| `POSTGRES_PASSWORD` | letters and digits only, for example `openssl rand -hex 16` |
| `JWT_SECRET_KEY` | `openssl rand -hex 32` (64 characters) |
| `CORS_ORIGINS` | `https://app.bookgan.dpdns.org` |
| `COMPOSE_FILE` | `docker-compose.yml:docker-compose.prod.yml` (uncomment) |
| `CLOUDFLARE_TUNNEL_TOKEN` | the token from step 3 (uncomment) |

Then:

```bash
docker compose up -d --build     # the first build takes a few minutes
docker compose ps                # db, backend and cloudflared should be running, backend healthy
docker compose logs backend | grep -E "Running upgrade|ERROR"    # shows: Running upgrade -> 0001
```

## 5. Check it works (from your laptop)

```bash
curl https://api.bookgan.dpdns.org/health                  # {"status":"ok"}
curl -o /dev/null -w "%{http_code}\n" https://api.bookgan.dpdns.org/docs   # 404
```

Then open `https://app.bookgan.dpdns.org`: the businesses list should load without an error. Sign up,
log in, reload the page (the session should survive), and book a slot. The refresh cookie must be `Secure`
(browser dev tools → Application → Cookies).

Check that the rate limiter sees real addresses: after five wrong logins for one username you get 429, and
`docker compose logs backend` shows your own IP, not `172.x`.

## 6. Close the doors (you)

1. Confirm Tailscale SSH works and that the Oracle web console still gives you a way in (Instance →
   Console connection) before touching the firewall.
2. Networking → your VCN → Security Lists → Default: delete the ingress rules (port 22 and ICMP).
3. From the laptop, `ssh ubuntu@<public-ip>` must now time out and `ssh ubuntu@<tailscale-name>` must still work.

Docker publishes no host port in production, so nothing else listens on the public address.

## 7. Cloudflare settings (you)

- SSL/TLS → Edge Certificates: Always Use HTTPS on, HSTS on.
- Security → WAF → Rate limiting rules: one rule on `POST /users/login` and `POST /users/register`. The free plan
  allows few options (short windows). The app's own limiter stays the strict one.

## Known limits

- Everything runs on one small VM: if Oracle reclaims it, the site is down until you recreate it. Backups to an
  off-site rclone remote (step 6 of the plan) are not set up yet, so until then the data exists only on the VM disk.
- The ARM build and the tunnel have not been tested yet; the first start is the real test.
