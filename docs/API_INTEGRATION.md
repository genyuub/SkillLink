# API integration guide

The mobile app talks to **one** backend (Express, `backend/`). The app never contains database credentials or secrets.

## 1 · Where to change the backend URL

Edit `mobile/.env` (copy `mobile/.env.example`), then restart with `npx expo start -c`.

```ini
EXPO_PUBLIC_API_PROFILE=device                       # local | emulator | device | production
EXPO_PUBLIC_API_URL_DEVICE=http://192.168.1.20:4000  # physical phone on your Wi-Fi (your computer's LAN IP)
EXPO_PUBLIC_API_URL_EMULATOR=                        # blank = http://10.0.2.2:4000 (Android emulator)
EXPO_PUBLIC_API_URL_LOCAL=                           # blank = http://localhost:4000 (iOS simulator)
EXPO_PUBLIC_API_URL_PRODUCTION=https://api.example.com   # must be https
EXPO_PUBLIC_API_URL=                                 # optional override that beats the profile
```

| Situation | Profile | URL |
|---|---|---|
| Android emulator | `emulator` | `http://10.0.2.2:4000` (default) |
| iOS simulator | `local` | `http://localhost:4000` (default) |
| Real phone, same Wi-Fi, Expo Go or APK | `device` | `http://<LAN-IP>:4000` (find it with `ipconfig` / `ifconfig`) |
| Deployed server | `production` | `https://…` (http is rejected) |

Example – switch an installed demo APK from your laptop to a hosted server: change the `EXPO_PUBLIC_API_URL_PRODUCTION` value in EAS, set profile `production`, rebuild (the URL is compiled in).
If nothing valid is configured the app **shows what to set** on its first request instead of failing silently. The code is in `mobile/src/api/resolve.ts` (rules, tested) and `config.ts` (reads the variables).

Phone cannot connect? Same Wi-Fi? Windows firewall allows Node on port 4000? Backend started (`curl http://<LAN-IP>:4000/health`)? Campus Wi-Fi often blocks device-to-device traffic – use a phone hotspot or a tunnel (cloudflared/ngrok) and put that https URL in `EXPO_PUBLIC_API_URL`.

## 2 · Where the calls live

```
mobile/src/api/
  config.ts        reads EXPO_PUBLIC_* → resolveApiConfig()
  resolve.ts       pure URL/profile rules (unit-tested)
  http.ts          framework-free fetch wrapper: bearer token, timeout, error mapping, session handling (unit-tested)
  client.ts        wires http.ts to SecureStore token storage
  types.ts         response types
  services/
    authApi.ts          /api/auth/*
    usersApi.ts         profile, skills, photo, employer verification, feedback
    documentsApi.ts     documents upload/list/link
    certificationsApi.ts certifications + roadmap progress
    jobsApi.ts          student feed/save + employer job CRUD/dashboard
    applicationsApi.ts  apply/withdraw + employer applicants/decisions
    messagesApi.ts      conversations/messages
    notificationsApi.ts in-app notifications (list + mark read)
    recruitmentApi.ts   recruitment requests/opportunities
    paymentsApi.ts      checkout/cancel/history/refund
  index.ts         `api = { ...every service }` — screens keep using `import { api } from "@/api"`
```
Notifications are in-app only (no push): `GET /api/notifications`, `POST /api/notifications/:id/read`, `POST /api/notifications/read-all`.

### Adding an endpoint
1. Add the Express route in `backend/src/routes/<area>.js` (use `authenticate`, `requireRole`, validate input with `str/strList/normalizeUrl`).
2. Add one line to the matching `services/<area>Api.ts`, using the exact method and path.
3. Run `node scripts/check-api-contract.mjs` – it fails if the app calls a route that does not exist.
4. Add a case to `backend/test/integration/`.

## 3 · Authentication flow

1. `POST /api/auth/login|register` → `{ token, user }`. Token (JWT HS256, default 7 d) is stored in `expo-secure-store` (Keystore/Keychain). Passwords are never stored on the device.
2. Every request sends `Authorization: Bearer <token>` (`http.ts`).
3. The server checks signature, token type, that the account still exists, and that `tv` equals the account's `token_version`.
4. A response with **`code: "session_invalid"`** (expired, revoked, deleted) clears the token and returns to sign-in with a notice. Other 401/403s (wrong password etc.) do **not** sign the user out.
5. Changing a password returns a **new token** (this device keeps working; all others are signed out). Password reset does the same to everyone. Logout is local (token discarded); server tokens expire by themselves.
6. On start, the saved token is verified with `GET /api/auth/me`; if the phone is offline the app offers *Try again* instead of discarding the session.

Error shape for every failure: `{ "message": "...", "code"?: "..." }`.

## 4 · Endpoint map (summary – full generated table in `API_CONTRACT_REPORT.md`)

| Area | Endpoints (all under `/api`) | Auth |
|---|---|---|
| Auth | `POST auth/register`, `auth/login`, `auth/forgot-password`, `auth/reset-password`; `GET auth/me`, `auth/reset-password/validate`; `POST auth/change-password`; `DELETE auth/account` | public / token |
| Profile & users | `PUT profile`, `PUT profile/skills`, `POST profile/photo`, `GET avatars/:userId` (public image), `POST employer/verification/submit`, `POST feedback` | token |
| Documents | `GET/POST documents`, `PATCH/DELETE documents/:id`, `GET documents/:id/link` → 5-min signed `GET files/:token` | token / signed link |
| Certifications & roadmaps | `GET/POST certifications`, `PUT/DELETE certifications/:id`, `GET roadmaps/progress`, `PUT roadmaps/:fieldId/skills/:skillId`, `PUT roadmaps/:fieldId/follow` | student |
| Jobs (student) | `GET jobs` (`search,type,category,mode,lat,lng,radiusKm,sort,limit,offset`), `GET jobs/saved`, `GET jobs/:id`, `POST/DELETE jobs/:id/save` | student |
| Applications | `POST jobs/:id/apply`, `GET applications`, `DELETE applications/:id` | student |
| Employer | `GET employer/dashboard`, `GET/POST employer/jobs`, `GET/PUT/DELETE employer/jobs/:id`, `PATCH employer/jobs/:id/status`, `GET employer/jobs/:id/applications`, `GET/PATCH employer/applications/:id` | employer (publishing needs verification) |
| Messages | `GET/POST conversations`, `GET/POST conversations/:id/messages` | token + relationship rule |
| Notifications | `GET notifications`, `POST notifications/:id/read`, `POST notifications/read-all` | token |
| Recruitment | `GET recruitment/fee`, `GET/POST recruitment/requests`, `GET recruitment/requests/:id`, `POST …/cancel`, `POST …/candidates/:opportunityId/contact|hire`, `GET recruitment/opportunities[/:id]`, `POST recruitment/opportunities/:id/respond` | employer / student |
| Payments | `POST payments/checkout`, `GET payments`, `GET payments/:id`, `POST payments/:id/cancel`, `POST payments/:id/refund`; `POST payments/webhook` (provider only, signature-verified) | employer |
| Admin (not in the app) | `GET admin/employers`, `…/documents/:id/link`, `POST admin/employers/:userId/verify`, `GET admin/recruitment-requests`, `POST …/:id/decision`, `POST admin/payments/:id/refund-complete` — header `x-admin-key`. Or use `npm run admin` | admin key |

## 5 · Backend configuration

All in `backend/.env` (template: `backend/.env.example`). Required: `DATABASE_URL`, `JWT_SECRET` (≥32 chars), `APP_BASE_URL`. Everything else is optional and the server says what is unavailable (e.g. 503 for email/payments) rather than pretending.
