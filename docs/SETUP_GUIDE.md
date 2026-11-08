# Setup guide

Everything here is written from the code; commands marked ⚠️ were **not executed** by the author of this guide (no network in the authoring environment) – run them and fix anything that differs on your machine.

## 1 · Prerequisites
Node 20+ (22 recommended), Docker (or any PostgreSQL 13+), Git, a phone with **Expo Go** or an Android emulator. For APKs: a free Expo account.

## 2 · Database
```bash
docker compose up -d        # PostgreSQL 16 on :5432, database "skilllink"   ⚠️
```

## 3 · Backend
```bash
cd backend
cp .env.example .env        # fill JWT_SECRET, APP_BASE_URL (see below). SMTP/PayMongo can stay empty at first.
npm install                 # ⚠️
npm run migrate             # ⚠️ applies 001…004. REQUIRED after upgrading: 004 adds token_version, which the server now reads.
npm run dev                 # http://localhost:4000/health  → {"status":"ok","database":"connected"}   ⚠️
```
- `JWT_SECRET`: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`
- `APP_BASE_URL`: `http://<your-LAN-IP>:4000` when a phone will connect (used in reset e-mails and payment return pages).
- Without SMTP, "Forgot password" answers *"not available right now"* (503). Without PayMongo keys, checkout answers 503. Neither pretends to work.

### Optional: Argon2id
`cd backend && npm install @node-rs/argon2`, set `PASSWORD_HASH=argon2id`, restart. Existing accounts upgrade on their next login. Set back to `bcrypt` to roll back. ⚠️ untested here.

## 4 · Tests
```bash
cd backend && npm test                     # 18 unit tests, no database needed          (ran: pass)
createdb skilllink_test                    # or: docker exec … createdb -U postgres skilllink_test
TEST_DATABASE_URL=postgres://postgres:postgres@localhost:5432/skilllink_test npm run test:integration   # ⚠️ never run yet
cd ../mobile && npm test                   # 14 service tests against a local HTTP server  (ran: pass)
npm run typecheck                          # ⚠️ run this first after `npm install`
node ../scripts/check-api-contract.mjs     # mobile calls vs backend routes               (ran: 60/60)
```
The integration suite refuses to run unless the database name contains `test`. Payment checkout against PayMongo is not covered (needs real keys); the webhook, idempotency and ownership rules are.

## 5 · Mobile (development)
```bash
cd mobile
cp .env.example .env        # set EXPO_PUBLIC_API_PROFILE and the matching URL (docs/API_INTEGRATION.md §1)
npm install && npx expo install --fix       # ⚠️
npx expo start -c           # scan the QR code with Expo Go
```

## 6 · Approving employers and recruitment requests (admin)
Employers must be verified before publishing jobs. Without writing curl commands:
```bash
cd backend
npm run admin -- employers              # pending employers (user id, company, #documents)
npm run admin -- verify <userId>        # or: reject <userId> "reason shown to the employer"
npm run admin -- requests               # recruitment requests awaiting review
npm run admin -- approve <requestId> "Approved"      # employer can now pay
```
To *read* a verification document, use `GET /api/admin/documents/:id/link` with the `x-admin-key` header (README). For throw-away local demos only you may set `REQUIRE_EMPLOYER_VERIFICATION=false`.

## 7 · Building an installable Android APK (EAS) ⚠️
```bash
npm i -g eas-cli && eas login
cd mobile && eas init                         # creates the project id in app config
# The .env file is NOT uploaded to EAS, so give the build its settings (check `eas env:create --help` for your CLI version):
eas env:create --environment preview --name EXPO_PUBLIC_API_URL_DEVICE --value https://YOUR-BACKEND --visibility plaintext
eas env:create --environment preview --name GOOGLE_MAPS_API_KEY --value <key> --visibility plaintext   # only for the map screen
eas build -p android --profile preview        # → downloadable .apk
```
- `preview` builds an **APK** with profile `device`; `production` builds an app bundle (`.aab`) with profile `production` (https required; set `EXPO_PUBLIC_API_URL_PRODUCTION`).
- The URL is compiled in. A demo APK pointing at `http://192.168.x.x:4000` only works while the phone can reach that computer (same Wi-Fi / hotspot). For a panel demo prefer a hosted **https** backend (Render, Railway, Fly.io) with a Postgres database and a persistent upload volume, and use `PRODUCTION`.
- Maps: enable *Maps SDK for Android*, restrict the key to `com.skilllink.app` + the build's SHA-1. Without a key the list view of "Jobs near you" still works; the map is blank.
- Password-reset links open the installed app (`skilllink://`). In Expo Go, paste the link into *Forgot password → I have my reset link*.

## 8 · Demo / acceptance walkthrough (run this on a real phone before presenting)
1. Backend `/health` OK from the phone's browser. 2. Sign up a **student** → profile photo, 3 skills, a certification, upload a PDF resume (mark visible). 3. Sign up an **employer** (second phone/emulator) → upload a verification document → submit. 4. `npm run admin -- verify <id>`; bring the employer app to the foreground → badge turns *Verified* (no restart needed). 5. Employer posts an on-site job (geocoded address) → student sees it in the feed and in *Jobs near you*. 6. Student saves, applies; employer opens the application, shortlists, messages the student; student replies. 7. Student: *Settings → Change password* with a wrong current password → error shown, **still signed in**; with the right one → success. 8. Airplane mode → pull to refresh shows a retry message; kill and reopen the app offline → *Try again* screen, not the login screen. 9. (Needs PayMongo test keys + public webhook URL) recruitment request → admin approve → pay with a test wallet, then also close the payment page without paying → request can be paid again.

## 9 · Troubleshooting
| Symptom | Likely cause |
|---|---|
| App says "No backend URL set…" | `.env` missing/blank for the chosen profile; restart with `-c` |
| "Can't reach the SkillLink server" | wrong IP, different Wi-Fi, firewall, backend not running, or `http://` used with profile `production` |
| Every request returns 500 right after upgrading | migration 004 not applied → `npm run migrate` |
| Everyone was signed out after deploying | only if `JWT_SECRET` changed; the upgrade itself keeps old tokens valid until their original expiry |
| "Too many requests" on campus Wi-Fi | raise `API_RATE_LIMIT_PER_MIN` / `AUTH_RATE_LIMIT_PER_IP`; set `TRUST_PROXY` correctly behind a proxy |
| Employer cannot publish | not verified yet (step 4) |
