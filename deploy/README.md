# Production deploy (shared VPS)

The VPS also hosts the DPI Symposium site. One edge proxy (Caddy, `deploy/edge`,
installed at `/srv/edge`) owns ports 80/443 and routes by host name:

| Host | TLS | Upstream |
|---|---|---|
| `survey-poldevugm.com` (`www` → 301) | Let's Encrypt, automatic | `survei-kementrans-app-1:3000` |
| `dpiindonesia.id`, `*.dpiindonesia.id` | Cloudflare Origin Certificate (`/etc/ssl/dpi-origin`) | `dpi-symposium-nginx-1:443` |
| `https://127.0.0.1` | Caddy internal | DPI nginx (health checks of DPI `deploy.sh`) |

Containers meet on the external Docker network `edge` (`172.30.0.0/24`).
Caddy trusts `CF-Connecting-IP` only from Cloudflare ranges (`/srv/edge/.env`,
`CLOUDFLARE_IPS`) and forwards it; DPI nginx trusts the edge subnet
(`dpi-realip.conf`), so per-visitor rate limits keep working.

## Survey app (`~survey/survei-kementrans`)

`.env` (chmod 600, created on the server, never committed): `POSTGRES_DB`,
`POSTGRES_USER`, `POSTGRES_PASSWORD`, `SESSION_SECRET`, `FINGERPRINT_SECRET`, `APP_URL`.

```bash
git archive HEAD | ssh survey@VPS 'tar -x -C ~/survei-kementrans'   # from a workstation
cd ~/survei-kementrans
sudo docker compose build
sudo docker compose run --rm migrate          # prisma migrate deploy + seed
sudo docker compose up -d --wait app
sudo docker compose exec -it app npx tsx scripts/admin-create.ts --email <email>
```

## DPI site: required change

DPI nginx must run with the override, or it publishes 80/443 again and fails
to start (port taken by Caddy). In the DPI repo `deploy.sh`, use:

```bash
COMPOSE=(docker compose -f docker-compose.prod.yml -f /srv/edge/dpi-override.yml)
```

## Edge proxy changes

Edit `/srv/edge/Caddyfile`, then `cd /srv/edge && sudo docker compose restart caddy`
(the file is bind-mounted; `caddy reload` does not see a replaced file).
