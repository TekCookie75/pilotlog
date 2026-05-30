#!/usr/bin/env bash
# scripts/smoke-test.sh
# Usage: bash scripts/smoke-test.sh
# Requires: COUCHDB_PASSWORD set in docker/.env
#
# Safe to commit — contains no credentials (reads them from docker/.env at runtime).

set -euo pipefail

# Resolve repo root so the script works from any CWD.
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"

# Load password from docker/.env
source <(grep -v '^#' "${ROOT_DIR}/docker/.env" | sed 's/^/export /')

BASE="http://${COUCHDB_USER:-pilot}:${COUCHDB_PASSWORD}@localhost:5984"
PASS=0
FAIL=0

check() {
  local desc="$1" expected="$2"
  shift 2
  local actual
  actual=$("$@" 2>/dev/null) || actual="ERROR"
  # Case-insensitive: HTTP/1.1 header names are title-cased (Access-Control-...).
  if echo "$actual" | grep -qi "$expected"; then
    echo "  ✓  $desc"
    ((PASS++)) || true
  else
    echo "  ✗  $desc"
    echo "     expected: $expected"
    echo "     got:      $actual"
    ((FAIL++)) || true
  fi
}

echo ""
echo "═══════════════════════════════════════"
echo "  PilotLog — CouchDB Smoke Tests"
echo "═══════════════════════════════════════"

check "CouchDB is running" '"couchdb":"Welcome"' \
  curl -sf "${BASE}/"

check "pilotlog database exists" '"db_name":"pilotlog"' \
  curl -sf "${BASE}/pilotlog"

check "CORS enabled" "access-control-allow-origin" \
  curl -sf -I -H "Origin: http://localhost:5173" "${BASE}/pilotlog"

check "Session endpoint reachable" '"ok":true' \
  curl -sf -X POST "${BASE}/_session" \
    -H "Content-Type: application/json" \
    -d "{\"name\":\"${COUCHDB_USER:-pilot}\",\"password\":\"${COUCHDB_PASSWORD}\"}"

check "Write a test document" '"ok":true' \
  curl -sf -X PUT "${BASE}/pilotlog/smoke_test_doc" \
    -H "Content-Type: application/json" \
    -d "{\"type\":\"smoke_test\",\"ts\":\"$(date -Iseconds)\"}"

check "Read back the test document" '"type":"smoke_test"' \
  curl -sf "${BASE}/pilotlog/smoke_test_doc"

REV="$(curl -sf "${BASE}/pilotlog/smoke_test_doc" | python3 -c 'import sys,json; print(json.load(sys.stdin)["_rev"])')"
check "Delete the test document" '"ok":true' \
  curl -sf -X DELETE "${BASE}/pilotlog/smoke_test_doc?rev=${REV}"

echo ""
echo "───────────────────────────────────────"
echo "  Results: ${PASS} passed, ${FAIL} failed"
echo "═══════════════════════════════════════"
echo ""

[[ $FAIL -eq 0 ]] && exit 0 || exit 1
