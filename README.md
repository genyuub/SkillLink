# SkillLink — mobile app + backend

A real React Native (Expo, TypeScript) app for the SkillLink prototype, backed by a Node/Express + PostgreSQL API.
**There are no demo accounts or seeded data** — everyone signs up for real, and every list is driven by the database.

```
skilllink/
├─ mobile/    Expo app (iOS + Android)         ← student and employer experiences
├─ backend/   Express API + PostgreSQL         ← auth, jobs, messaging, payments, uploads
└─ skilllink.code-workspace                    ← open THIS in VS Code
```

> **Docs:** [Setup guide](docs/SETUP_GUIDE.md) · [API integration](docs/API_INTEGRATION.md) · [Architecture](docs/ARCHITECTURE.md) · [Audit report](docs/AUDIT_REPORT.md) · [API contract report](docs/API_CONTRACT_REPORT.md)
> After upgrading from an earlier version run `npm run migrate` in `backend/` before starting the server.

## Requirements
Node 20+, Docker (or any PostgreSQL 13+), VS Code, and the **Expo Go** app on your phone (or an Android/iOS emulator).

## 1 · Backend
```bash
docker compose up -d                 # PostgreSQL on :5432
cd backend
cp .env.example .env                 # then fill it in (see below)
npm install
npm run migrate                      # creates all tables
npm run dev                          # http://localhost:4000  (check /health)
```
`.env` values you must provide:

| Variable | What |
|---|---|
| `JWT_SECRET` | 32+ random chars: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` |
| `APP_BASE_URL` | Public URL of the backend. For a phone on Wi-Fi: `http://<your-PC-LAN-IP>:4000` |
| `SMTP_*` | Optional. Any SMTP account — used for password-reset emails (without it, reset answers 503) |
| `PAYMENT_SECRET_KEY`, `PAYMENT_WEBHOOK_SECRET` | PayMongo keys (see Payments) |
| `ADMIN_API_KEY` | Long random string for the admin endpoints |
| `STUDENT_EMAIL_DOMAIN` | Optional, e.g. `uv.edu.ph`, to restrict student sign-ups |

## 2 · Mobile
```bash
cd mobile
cp .env.example .env                 # choose EXPO_PUBLIC_API_PROFILE + its URL (see docs/API_INTEGRATION.md)
npm install
npx expo install --fix               # aligns every package to your Expo SDK
npx expo start                       # scan the QR code with Expo Go
```
In VS Code: **Terminal → Run Task…** has one-click tasks for each step above.
Backend URL by profile: `emulator` → `http://10.0.2.2:4000` · `local` → `http://localhost:4000` · `device` → `EXPO_PUBLIC_API_URL_DEVICE=http://<LAN-IP>:4000` · `production` → https only.

## 3 · Activating an employer (admin steps)
Employers must be verified before they can publish jobs, and recruitment requests must be approved before payment:
```bash
cd backend
npm run admin -- employers                 # pending employers
npm run admin -- verify <userId>           # or: reject <userId> "reason"
npm run admin -- requests                  # pending recruitment requests
npm run admin -- approve <requestId> "Approved"
```
The HTTP admin API (`x-admin-key` header, `/api/admin/*`) is still available, e.g. to view a verification document: `curl -H "x-admin-key: …" $API/api/admin/documents/<docId>/link`.
To skip verification in throw-away local demos only, set `REQUIRE_EMPLOYER_VERIFICATION=false`.

## 4 · Tests
`cd backend && npm test` (unit) · `npm run test:integration` (needs `TEST_DATABASE_URL`) · `cd mobile && npm test` · `node scripts/check-api-contract.mjs`. See [Setup guide §4](docs/SETUP_GUIDE.md) for exactly what has and has not been run.

## Payments (PayMongo — GCash, Maya, cards, online banking)
1. Create a PayMongo account → Developers → copy the **secret key** (test mode `sk_test_…` first).
2. Webhooks → add `{APP_BASE_URL}/api/payments/webhook` for event `checkout_session.payment.paid` → copy the signing secret into `PAYMENT_WEBHOOK_SECRET`. (Needs a public URL; use a tunnel such as ngrok/cloudflared locally.)
3. Checkout happens on PayMongo's hosted page inside the app; card/wallet data never touches SkillLink.
Even without a reachable webhook, the app asks the server to re-check the payment after checkout, so local testing still completes.
Prices are computed **on the server** (`RECRUITMENT_FEE_PER_CANDIDATE` × candidates; featured tiers ₱199/349/599).

## Which "APIs" the app uses
| Capability | Implementation |
|---|---|
| Auth + sessions | JWT (7 d) in `expo-secure-store`; revoked server-side on password change/reset/delete |
| Password reset | SMTP email (Nodemailer) → link → in-app screen (deep link `skilllink://reset-password`) |
| Nearby jobs | `expo-location` (GPS) + `react-native-maps` + server-side distance search |
| Job addresses → map pins | `expo-location` geocoding when an employer posts a job |
| Profile photo / company logo | `expo-image-picker` → server upload |
| Resumes, verification files | `expo-document-picker` → server upload; employers open them via 5-minute signed links |
| Payments | PayMongo Checkout Sessions + signed webhook |
| Certificates & courses | Official provider links opened in the in-app browser (`expo-web-browser`) |
| Messaging | REST + polling (4 s) |

## Notes for release
* Expo Go can't test the `skilllink://` password-reset deep link (it uses `exp://`). In Expo Go, tap the email link, copy it, and paste it into **Forgot password → I have my reset link**. Dev builds / production handle the link automatically.
* Android maps in a dev/production build need `GOOGLE_MAPS_API_KEY` in `mobile/.env`.
* Uploaded files are stored on local disk (`UPLOAD_DIR`). Use a persistent volume, or swap `backend/src/uploads.js` for S3/Cloudinary, before deploying.
* Add real `EXPO_PUBLIC_PRIVACY_URL` / `EXPO_PUBLIC_TERMS_URL` (required by both app stores). Deploy the backend over HTTPS (Render, Railway, Fly.io…) and point `EXPO_PUBLIC_API_URL` at it.
* Build an APK: `cd mobile && eas build -p android --profile preview` (needs `eas.json` env — see [Setup guide §7](docs/SETUP_GUIDE.md)). The `.env` file is not uploaded to EAS.
