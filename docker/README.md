# CouchDB Setup (PilotLog Sync Mode)

Self-hosted CouchDB in Docker. Required only for **Sync Mode** — Local Only mode needs
no server.

## Start CouchDB

```bash
cd docker
cp .env.example .env
# edit .env and set COUCHDB_PASSWORD
docker compose up -d
```

## Create the pilotlog database (one-time)

```bash
# Replace PASSWORD with what you set in .env
curl -X PUT http://pilot:PASSWORD@localhost:5984/pilotlog

# CouchDB 3 also needs its system databases (one-time):
curl -X PUT http://pilot:PASSWORD@localhost:5984/_users
curl -X PUT http://pilot:PASSWORD@localhost:5984/_replicator
```

## Verify

```bash
curl http://localhost:5984/pilotlog
bash ../scripts/smoke-test.sh
```

## CORS for GitHub Pages

When the PWA is served from `https://YOUR_GITHUB_USERNAME.github.io`, requests to
CouchDB come from that origin. Edit `couchdb-config/local.ini` and replace
`YOUR_GITHUB_USERNAME` with your actual username, then restart:

```bash
docker compose restart couchdb
```

## Backup Strategy

CouchDB data lives in `docker/data/` (gitignored). Add a daily automated backup:

```bash
# crontab -e  — replace PASSWORD with your actual CouchDB password
0 2 * * * curl -sf 'http://pilot:PASSWORD@localhost:5984/pilotlog/_all_docs?include_docs=true' \
  > "$HOME/backups/pilotlog-$(date +\%Y-\%m-\%d).json"
```

Alternatively: Settings → Export monthly and save to iCloud Drive.
Restore: Settings → Import on any device.
