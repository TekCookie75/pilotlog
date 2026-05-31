# CouchDB Setup (PilotLog Sync Mode)

Self-hosted CouchDB in Docker. Required only for **Sync Mode** — Local Only mode needs
no server.

## Start CouchDB

```bash
cd docker
cp .env.example .env
# edit .env: set a strong COUCHDB_PASSWORD, a distinct COUCHDB_APP_PASSWORD, and
# (for multi-device sync) COUCHDB_PUBLISH_IP — see the comments in .env.example.
docker compose up -d
```

By default CouchDB is published on **127.0.0.1 only** (`COUCHDB_PUBLISH_IP=127.0.0.1`),
so it isn't reachable from the LAN. For phones/tablets to sync, set `COUCHDB_PUBLISH_IP`
to a specific LAN or Tailscale IP (preferably behind TLS — see below).

## Harden: create the database, a non-admin user, and lock it down (one-time)

Run the setup script — it creates the `pilotlog` (and system) databases, a **non-admin
application user**, and a `_security` document restricting `pilotlog` to that user. The
PWA then logs in as the app user, **not** the server admin.

```bash
bash ../scripts/couchdb-setup.sh
```

> **Log in to PilotLog (Sync mode) as `COUCHDB_APP_USER`** (default `pilotlog-app`) — keep
> the admin account for administration only. The admin password should be long and random.

<details>
<summary>Manual equivalent (if you prefer not to run the script)</summary>

```bash
B=http://127.0.0.1:5984              # use -u admin:pass, not creds-in-URL
curl -u admin:pass -X PUT $B/_users; curl -u admin:pass -X PUT $B/_replicator
curl -u admin:pass -X PUT $B/_global_changes; curl -u admin:pass -X PUT $B/pilotlog
curl -u admin:pass -X PUT $B/_users/org.couchdb.user:pilotlog-app \
  -H 'Content-Type: application/json' \
  -d '{"name":"pilotlog-app","password":"<app-pass>","roles":[],"type":"user"}'
curl -u admin:pass -X PUT $B/pilotlog/_security \
  -H 'Content-Type: application/json' \
  -d '{"admins":{"names":[],"roles":[]},"members":{"names":["pilotlog-app"],"roles":[]}}'
```
</details>

## Verify

```bash
curl http://localhost:5984/pilotlog
bash ../scripts/smoke-test.sh
```

## CORS for GitHub Pages

When the PWA is served from `https://YOUR_GITHUB_USERNAME.github.io`, requests to CouchDB
come from that origin. Edit `couchdb-config/local.ini` and replace `YOUR_GITHUB_USERNAME`
with your actual username, then restart:

```bash
docker compose restart couchdb
```

A **production** CouchDB (reachable beyond your machine) should list **only** the real
`https://<username>.github.io` origin — drop the `localhost`/`127.0.0.1` dev entries.

## TLS (strongly recommended off-LAN)

Over plain HTTP the admin/app password and the session cookie are sent in cleartext, and a
cross-site deployment (github.io → home server) can't send the auth cookie at all without
`SameSite=None; Secure` (which requires HTTPS). Put a TLS reverse proxy in front of CouchDB
and use an `https://…/pilotlog` URL. Minimal **Caddy** example (auto-HTTPS):

```caddy
# Caddyfile — couch.example.com proxies to the CouchDB container
couch.example.com {
    reverse_proxy 127.0.0.1:5984
}
```

After TLS is in place, uncomment `same_site = none` in `couchdb-config/local.ini` so the
cross-site cookie is sent, and restart CouchDB. **Tailscale** users can instead use its
built-in HTTPS certificates (trusted on all enrolled devices) and skip the proxy.

## Backup Strategy

CouchDB data lives in `docker/data/` (gitignored). Add a daily automated backup (use a
`~/.netrc` so the password isn't in the crontab/process list):

```bash
# ~/.netrc (chmod 600):  machine localhost login pilot password YOUR_PASSWORD
# crontab -e
0 2 * * * curl -sf --netrc 'http://localhost:5984/pilotlog/_all_docs?include_docs=true' \
  > "$HOME/backups/pilotlog-$(date +\%Y-\%m-\%d).json"
```

Alternatively: Settings → Export monthly and save to iCloud Drive.
Restore: Settings → Import on any device.
