# PilotLog — Security Audit & Remediation Plan

> Branch: `security-audit` · Scope: full repository (frontend app, CouchDB/Docker config, CI).
> Status: **findings remediated on this branch** (see *Remediation status* below). The detailed
> findings keep their original wording for reference.

## Remediation status

| ID | Title | Status | How it was fixed |
|----|-------|--------|------------------|
| F-01 | App ran as CouchDB admin | ✅ Fixed | `scripts/couchdb-setup.sh` creates a non-admin app user; PWA logs in as it |
| F-02 | Plaintext HTTP | ⚠️ Mitigated + documented | Cookie-hardening config + TLS reverse-proxy (Caddy) / Tailscale guidance in `docker/README.md`; `same_site=none` ready to enable. TLS provisioning is operator infra. |
| F-03 | CouchDB on all interfaces | ✅ Fixed | Compose publishes to `127.0.0.1` by default (`COUCHDB_PUBLISH_IP`) |
| F-04 | Long session / weak cookie | ✅ Fixed | `timeout` 7d→1d; `SameSite` guidance (None+Secure needed for cross-site) |
| F-05 | Import lacked validation | ✅ Fixed | `validateImportedDoc()` + skip-invalid + overwrite reporting; prototype-pollution guards |
| F-06 | Dev-dep CVEs | ⚠️ Mitigated | Dev server bound to localhost by default; residual advisories are dev-only & need a Vite 6 major bump (tracked) |
| F-07 | CI action on mutable tag | ✅ Fixed | All actions pinned to commit SHAs |
| F-08 | No CSP | ✅ Fixed | CSP `<meta>` added (hashed inline script; `object-src 'none'` etc.) |
| F-09 | Smoke-test creds in argv | ✅ Fixed | Creds moved to mode-600 curl config / data files |
| F-10 | CORS dev origins in prod | ✅ Documented | local.ini comments + README: prod lists only the github.io origin |
| F-11 | No DB `_security` | ✅ Fixed | `couchdb-setup.sh` writes `_security` restricting `pilotlog` to the app user |
| F-12 | `window.global` shim | ℹ️ Acknowledged | Informational; CSP now constrains script execution regardless |

**Residual / operator responsibilities:** provisioning TLS (F-02) and choosing the LAN/Tailscale
exposure (F-03) are deployment decisions left to the operator; the code/config now defaults to the
secure option and documents how to opt in. The Vite-6 major bump for the remaining dev-only
advisories (F-06) is deferred as disproportionate to a dev-server-only risk.

## Methodology

Manual source review of the React/PWA app, the PouchDB/CouchDB data layer, the Docker + CouchDB
configuration, and the GitHub Actions workflow; plus `npm audit` for dependency CVEs and grep sweeps
for injection sinks, secrets, and unsafe DOM usage. Findings are rated for this app's real threat
model (below), not a generic worst case.

## Threat model & assumptions

- **Single user, personal data.** The data is the owner's own flight log (times, aircraft, airports,
  pilot contacts) — modest sensitivity, not a multi-tenant or regulated dataset.
- **Two modes.** *Local* (IndexedDB only, no server, no network attack surface) and *Sync* (live
  replication to a self-hosted CouchDB, typically on a home LAN).
- **Primary adversaries:** an on-path attacker on the same LAN/WiFi; a malicious web page in the
  user's browser; a tampered backup file; a supply-chain compromise of a dependency or CI action.
- **Out of scope:** physical device theft, a fully compromised host, and the security of CouchDB
  itself beyond its configuration.

## Findings at a glance

| ID | Severity | Title |
|----|----------|-------|
| F-01 | **High** | PWA authenticates as the CouchDB **server admin** (no least privilege) |
| F-02 | **High** | No transport encryption — credentials, cookie & sync over plaintext HTTP |
| F-03 | Medium | CouchDB bound to `0.0.0.0` and published on all host interfaces |
| F-04 | Medium | 7-day session lifetime; cookie `Secure`/`SameSite` not enforced |
| F-05 | Medium | Backup import performs no document-schema validation (integrity) |
| F-06 | Medium | Dev-time dependency CVEs (esbuild/Vite dev server, transitive uuid) |
| F-07 | Low–Med | CI third-party action pinned to a mutable tag with `contents: write` |
| F-08 | Low | No Content-Security-Policy / security headers |
| F-09 | Low | Smoke-test passes the CouchDB password on the command line |
| F-10 | Low | CORS config mixes dev origins; `authorization` allowed cross-origin |
| F-11 | Low | `pilotlog` database has no `_security` document |
| F-12 | Info | `window.global = window` PouchDB shim widens the global surface |

---

## Detailed findings

### F-01 — PWA authenticates as the CouchDB server admin · **High**
**Where:** `docker/docker-compose.yml` (`COUCHDB_USER`/`COUCHDB_PASSWORD`), `src/auth/AuthContext.jsx`.
**Detail:** The `couchdb:3` image creates `COUCHDB_USER` (default `pilot`) as a **server admin**, and
the app logs in with exactly those credentials. The browser session is therefore full CouchDB admin —
it can create/delete any database, read/modify the node config, and add users — far beyond what a
logbook needs.
**Impact:** Theft of the session cookie (see F-02) or the password yields total control of the CouchDB
server, not just the logbook DB.
**Fix:**
1. Keep the admin account for setup only. Create a **dedicated non-admin user** in `_users`
   (e.g. `pilotlog-app`).
2. Create the `pilotlog` DB with a `_security` document granting only that user `members.names`
   (see F-11).
3. Configure and log in with the non-admin user; never ship admin creds to the client.

### F-02 — No transport encryption (plaintext HTTP) · **High**
**Where:** default `http://…:5984/pilotlog` URL; `local.ini` (no TLS).
**Detail:** `POST /_session` (admin credentials), the returned `AuthSession` cookie, and all sync
traffic travel unencrypted. An on-path attacker (rogue AP, ARP/DNS spoofing) can capture the password
and replay the cookie.
**Impact:** Full credential/cookie disclosure on any untrusted network; with F-01, full server takeover.
**Fix:** Terminate TLS in front of CouchDB — a reverse proxy (Caddy/nginx) with a cert, or **Tailscale
HTTPS** (trusted on enrolled devices automatically) — and use an `https://…/pilotlog` URL. With TLS,
mark the session cookie `Secure`. The README already calls plain HTTP an "accepted risk for trusted
LAN"; this should be re-rated as High for any shared/untrusted WiFi and TLS made the documented
default for sync beyond a single trusted network.

### F-03 — CouchDB exposed on all interfaces · **Medium**
**Where:** `local.ini` `[chttpd] bind_address = 0.0.0.0`; `docker-compose.yml` `ports: "5984:5984"`.
**Detail:** CouchDB listens on every interface and the port is published on `0.0.0.0`, so it's reachable
from the whole LAN — and from the internet if the host is port-forwarded/cloud-hosted. CouchDB has no
built-in auth rate-limiting, so this is a brute-force target.
**Impact:** Network-wide reachability of an admin-authenticated service (compounds F-01).
**Fix:** Restrict exposure to what's needed: publish to a specific interface/VPN
(`127.0.0.1:5984:5984` + Tailscale, or a LAN-only firewall rule), use a strong generated admin
password, and put a reverse proxy with rate-limiting / `fail2ban` in front. On Proxmox, keep the
CouchDB CT on a restricted bridge/firewall zone.

### F-04 — Long session lifetime; cookie hardening · **Medium**
**Where:** `local.ini` `[couch_httpd_auth] timeout = 604800` (7 days).
**Detail:** A week-long session widens the cookie-theft replay window. Over HTTP the cookie can't be
`Secure`; `SameSite` is left to CouchDB's default.
**Impact:** A captured cookie stays valid for up to 7 days.
**Fix:** Reduce `timeout` (e.g. 86400 = 1 day, balancing the iPad UX goal), enable TLS so the cookie
is `Secure` (F-02), and verify/strengthen `SameSite` (Strict/Lax). Document the trade-off.

### F-05 — Backup import lacks schema validation · **Medium**
**Where:** `src/utils/data-transfer.js` → `importDatabase`.
**Detail:** Import accepts any doc whose `type ∈ {flight,aircraft,airport,license}` and whose `_id`
doesn't start with `_`, strips `_rev`, and upserts with **last-write-wins**, silently overwriting any
existing doc with the same `_id`. There is no validation of field shapes or value ranges.
**Impact (integrity):** A crafted or socially-engineered backup file could:
- overwrite **license** documents, altering `requirements`/`proficiency` to falsify the legal
  compliance verdict (make `INVALID` read `VALID`);
- inject malformed `flight` docs (missing `date`, negative/huge minute values) that skew statistics
  or crash a tab;
- clobber the user's existing records (no overwrite warning).
(Prototype-pollution via `_id`/keys was checked: `__proto__`-style `_id`s are rejected by the
`_`-prefix filter, and JSON-parsed `__proto__` keys become own data properties, not prototype writes —
low risk, but see fix.)
**Fix:** Validate every imported document against the `schema.js` factories before writing — required
fields present, `type`/`aircraftType` in their enums, minute fields finite & ≥ 0, `_id` matches the
expected `type::…` shape. Reject the file (or skip the doc) on failure. Surface an explicit count and
a confirmation when an import would **overwrite** existing `_id`s rather than silently last-write-wins.

### F-06 — Dev-time dependency vulnerabilities · **Medium**
**Where:** `npm audit` — 10 moderate, all transitive.
- `GHSA-67mh-4wv8-2f99` — **esbuild** dev server lets any website send requests to it and read the
  responses (Vite dev dependency).
- `GHSA-4w7w-66w2-5vf9` — **Vite** path traversal in optimized-deps `.map` handling.
- `GHSA-w5hq-g745-h8pq` — **uuid** missing buffer bounds check (transitive via `pouchdb`).
**Impact:** The esbuild/Vite issues affect the **developer machine** running `npm run dev` (a malicious
site could read source/served responses if the dev server is reachable). They do **not** affect the
built production bundle. The `uuid` issue requires a caller-provided buffer, which PouchDB's usage does
not appear to hit.
**Fix:** `npm audit fix` (and/or bump Vite to a patched 5.x or 6.x); commit the updated lockfile and
re-run `npm run build`. Bind the dev server to `localhost` and avoid running it on untrusted networks.
Re-audit the `pouchdb → uuid` chain after the bump.

### F-07 — CI action pinned to a mutable tag · **Low–Medium**
**Where:** `.github/workflows/deploy.yml` → `peaceiris/actions-gh-pages@v4` (job `contents: write`).
**Detail:** A third-party action referenced by a moving tag runs with write access to the repo and the
`GITHUB_TOKEN`. If `v4` were retagged maliciously (or the action compromised), it could push arbitrary
content to `gh-pages` or exfiltrate the token.
**Impact:** Supply-chain compromise of the deployment.
**Fix:** Pin the action to a **full commit SHA** (`peaceiris/actions-gh-pages@<sha>`), and pin
`actions/checkout`/`actions/setup-node` to SHAs too. Better still, migrate to GitHub's native Pages
flow (`actions/upload-pages-artifact` + `actions/deploy-pages`) using the OIDC-scoped `pages: write`
token instead of `contents: write`. The workflow already does well to set `permissions: {}` at the top
and scope `contents: write` to the one job.

### F-08 — No Content-Security-Policy / security headers · **Low**
**Where:** `index.html`; GitHub Pages serves no custom headers.
**Detail:** There is no CSP and (on GitHub Pages) no `X-Frame-Options`/`Referrer-Policy`. With an
external font origin and no CSP, any future script-injection bug has no second line of defense, and
there's no clickjacking protection.
**Impact:** Defense-in-depth gap (no current XSS vector exists — see assurances).
**Fix:** Add a `<meta http-equiv="Content-Security-Policy">` with a tight policy:
`default-src 'self'; connect-src 'self' <couchdb-origin>; img-src 'self' data:; style-src 'self'
'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; object-src 'none';
base-uri 'self'`. Note `frame-ancestors` (clickjacking) can't be set via meta — acceptable for this
app, or self-host behind a proxy that can set headers. Consider self-hosting the fonts to drop the
external origins entirely and tighten CSP to `'self'`.

### F-09 — Smoke-test exposes the password in argv · **Low**
**Where:** `scripts/smoke-test.sh` — `BASE="http://user:${COUCHDB_PASSWORD}@localhost:5984"` and curl.
**Detail:** Credentials in a URL/argument are visible in the process list (`ps`) and may land in shell
history or CI logs. Local-dev only.
**Fix:** Pass credentials out-of-band: `curl -u "$USER:$PASS"` via a `--config`/stdin file or a
`~/.netrc`, or send an `Authorization` header built from an env var — never inline in the URL.

### F-10 — CORS origin hygiene · **Low**
**Where:** `docker/couchdb-config/local.ini` `[cors]`.
**Detail:** `credentials = true` with an explicit origin list (no `*`) is correct. However the list
bundles dev/preview origins (`localhost`/`127.0.0.1` :5173/:4173) that should **not** remain in a
production CouchDB, the `YOUR_GITHUB_USERNAME` placeholder is unresolved, and `authorization` is allowed
cross-origin.
**Fix:** Maintain two configs (or a documented prod override): production CouchDB should list **only**
`https://<real-username>.github.io`. Drop dev origins and the placeholder before exposing CouchDB to
anything beyond localhost. Re-rate to Medium if a production server keeps the wildcard-ish dev origins.

### F-11 — No database `_security` document · **Low**
**Where:** DB creation (`curl -X PUT …/pilotlog`); no `_security` set.
**Detail:** The DB is created with empty `_security`, so access is governed solely by the single admin.
This is latent: the moment a non-admin user is introduced (F-01 fix), the DB must explicitly restrict
membership or any authenticated user could read/write it.
**Fix:** `PUT /pilotlog/_security` with the dedicated app user as the sole `members.names` (and no
extra admins). Add this as a one-time setup step in the README/`docker/README.md`.

### F-12 — Global shim · **Informational**
**Where:** `index.html` — `window.global = window.global || window`.
**Detail:** A deliberate workaround for PouchDB's `immediate` dep referencing Node's `global`. Not a
vulnerability; noted because it broadens the global object alias. No action required beyond keeping the
shim minimal.

---

## What was checked and looks good (assurances)

- **No XSS sinks:** no `dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function`, or
  `document.write` anywhere in `src/`. User text (notes/passengers) is rendered through React's
  auto-escaping JSX, including the `whitespace-pre` notes cell.
- **No secrets in source or Git:** no hardcoded passwords/tokens in `src/`; `.gitignore` excludes
  `docker/.env`, `docker/data/`, certs and keys; `local.ini` carries no real password (admin comes
  from env).
- **Credentials are not persisted client-side:** only the *mode* and the *CouchDB URL* live in
  `localStorage`; the password is read off the form and never stored in state/storage. Sync uses
  cookie auth with no creds in the remote URL.
- **No NoSQL injection:** `pouchdb-find` selectors are built from fixed fields; the only interpolated
  value (`year`) is `parseInt`-derived. Uniqueness checks scan in JS.
- **Import is bounded:** size cap (50 MB), JSON parse guard, export-version check, type allowlist, and
  rejection of internal/`_`-prefixed docs (the remaining gap is value/shape validation — F-05).
- **CORS is not wildcard;** the deploy workflow sets `permissions: {}` at the top level and scopes
  `contents: write` to a single job.

---

## Remediation plan (prioritized)

**P0 — do first (highest risk / low effort):**
- **F-01** create a non-admin CouchDB user + **F-11** DB `_security` (closes the privilege-escalation
  blast radius). *Config + README; no app code change.*
- **F-06** `npm audit fix` / bump Vite; commit lockfile; rebuild. *Dependency bump.*

**P1 — strongly recommended:**
- **F-02 / F-04** TLS (reverse proxy or Tailscale) + `https://` URL + `Secure` cookie + shorter
  `timeout`. *Infra + config + README.*
- **F-03** restrict CouchDB exposure (bind/publish to localhost/VPN, firewall, rate-limit). *Compose +
  infra.*
- **F-05** validate imported documents against `schema.js` and warn on overwrite. *App code
  (`data-transfer.js`).*

**P2 — defense-in-depth / hardening:**
- **F-07** pin CI action to a SHA (or migrate to `deploy-pages`). *Workflow.*
- **F-08** add a CSP meta (and consider self-hosting fonts). *`index.html`.*
- **F-10** production-only CORS origin list; resolve the username placeholder. *`local.ini` / docs.*
- **F-09** keep the smoke-test password out of argv. *Script.*

**Sequencing note:** F-02/F-03/F-04 are interdependent — implementing TLS (F-02) is what lets the
session cookie be `Secure` (F-04) and pairs naturally with restricting exposure (F-03). Tackle the
non-admin user (F-01/F-11) and the dependency bump (F-06) first since they're isolated and high-value.

## Notes & limitations

- Severities are calibrated to a single-user personal logbook on a home network. F-01/F-02 rise to
  **Critical** if the CouchDB server is ever exposed to the internet (port-forwarded or cloud-hosted)
  with the admin account over plaintext HTTP — avoid that configuration.
- This audit reviewed configuration and source; it did not perform live/dynamic testing against a
  running CouchDB instance (out of scope for a code review). A follow-up DAST pass (auth brute-force,
  cookie attribute inspection, CORS probing) against the deployed server is recommended.
