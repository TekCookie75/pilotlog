#!/usr/bin/env bash
# scripts/couchdb-setup.sh
#
# One-time CouchDB hardening for PilotLog (F-01, F-11). Idempotent — safe to re-run.
# Run AFTER `docker compose up -d`. It:
#   1. ensures the system databases exist (single-node setup),
#   2. ensures the `pilotlog` database exists,
#   3. creates a dedicated NON-ADMIN application user, and
#   4. restricts `pilotlog` to that user via a _security document.
#
# The PWA should then log in as the application user — NEVER the server admin.
#
# Requires in docker/.env:
#   COUCHDB_USER / COUCHDB_PASSWORD          (server admin — used here for setup only)
#   COUCHDB_APP_USER / COUCHDB_APP_PASSWORD  (the non-admin app user to create)
# Optional: COUCHDB_HOST (default http://127.0.0.1:5984)

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
source <(grep -v '^#' "${ROOT_DIR}/docker/.env" | sed 's/^/export /')

: "${COUCHDB_USER:?Set COUCHDB_USER in docker/.env}"
: "${COUCHDB_PASSWORD:?Set COUCHDB_PASSWORD in docker/.env}"
APP_USER="${COUCHDB_APP_USER:-pilotlog-app}"
: "${COUCHDB_APP_PASSWORD:?Set COUCHDB_APP_PASSWORD in docker/.env (a non-admin app password)}"
HOST="${COUCHDB_HOST:-http://127.0.0.1:5984}"

# Keep credentials out of argv / the process list (F-09): admin basic-auth in a
# protected curl config file; request bodies in protected data files; all 600, wiped on exit.
CFG="$(mktemp)"; USER_BODY="$(mktemp)"; SEC_BODY="$(mktemp)"
chmod 600 "$CFG" "$USER_BODY" "$SEC_BODY"
trap 'rm -f "$CFG" "$USER_BODY" "$SEC_BODY"' EXIT
printf 'user = "%s:%s"\n' "$COUCHDB_USER" "$COUCHDB_PASSWORD" > "$CFG"
printf '{"name":"%s","password":"%s","roles":[],"type":"user"}\n' "$APP_USER" "$COUCHDB_APP_PASSWORD" > "$USER_BODY"
printf '{"admins":{"names":[],"roles":[]},"members":{"names":["%s"],"roles":[]}}\n' "$APP_USER" > "$SEC_BODY"

ac() { curl -s --config "$CFG" "$@"; }

echo "→ ensuring system databases (_users, _replicator, _global_changes)…"
for db in _users _replicator _global_changes; do
  ac -o /dev/null -X PUT "$HOST/$db" || true
done

echo "→ ensuring 'pilotlog' database…"
ac -o /dev/null -X PUT "$HOST/pilotlog" || true

echo "→ creating non-admin application user '$APP_USER'…"
code=$(ac -o /dev/null -w '%{http_code}' -X PUT \
  "$HOST/_users/org.couchdb.user:$APP_USER" \
  -H "Content-Type: application/json" -d @"$USER_BODY")
case "$code" in
  201|202) echo "   created." ;;
  409)     echo "   already exists — leaving its password unchanged." ;;
  *)       echo "   WARNING: unexpected HTTP $code creating the user." ;;
esac

echo "→ restricting 'pilotlog' to member '$APP_USER'…"
ac -o /dev/null -X PUT "$HOST/pilotlog/_security" \
  -H "Content-Type: application/json" -d @"$SEC_BODY"

echo
echo "✓ Done. In PilotLog (Sync mode) log in as:  $APP_USER"
echo "  Keep the admin account ($COUCHDB_USER) for administration only."
