# SkillLink – Audit report (Phase 2)

Scope: the whole project in `skilllink.zip` (React Native/Expo app in `mobile/`, Express + PostgreSQL API in `backend/`).
Method: every backend route, migration and mobile screen was read; mobile↔backend calls were then cross-checked by a script
(`scripts/check-api-contract.mjs`, output in `API_CONTRACT_REPORT.md`).

## 1 · What was verified in this audit and what was not

This audit ran in a sandbox **without internet access, without PostgreSQL, and without an Android device**. So:

| Check | Status |
|---|---|
| Backend unit tests (`cd backend && npm test`) – 18 tests | ✅ **Ran, all pass** |
| Mobile service tests (`cd mobile && npm test`) – 14 tests, real local HTTP server | ✅ **Ran, all pass** |
| Syntax check of every backend `.js` file (`node --check`) | ✅ Ran, clean |
| Strict TypeScript check of `mobile/src/api/**` (with stubs for Expo-only modules) | ✅ Ran, 0 errors |
| Mobile↔backend contract check (`node scripts/check-api-contract.mjs`) | ✅ Ran: 60 calls, 60 matched, 0 missing |
| `npm install` (backend / mobile) | ❌ Not possible offline – **not run** |
| Starting the backend against PostgreSQL, running migration 004 | ❌ **Not run** |
| Backend integration tests (`npm run test:integration`, 5 files) | ⚠️ **Written, never executed.** Need a Postgres test database. Expect to fix small problems on first run. |
| Full mobile `npm run typecheck` (screens, navigation) | ❌ **Not run** – React Native type packages unavailable. I edited ~12 screens; run this first. |
| Expo bundle / APK build / on-device behaviour | ❌ **Not run** |
| PayMongo calls (checkout, status, `expire`), SMTP email | ❌ **Not run** – need real keys and network |
| Real bcrypt / Argon2id hashing | ❌ Not run. The unit tests for password migration use stand-in hashers and only verify the *decision logic*. |

Nothing below should be read as "tested on a phone". Treat the code changes as reviewed and partially unit-tested, not field-proven.

## 2 · Existing functionality (found working by reading the code)

Auth (register/login/forgot/reset, JWT in SecureStore) · student profile, skills, certifications, documents, roadmap progress ·
job feed with search/type/category filters, server-side distance search and map · save/apply/withdraw · employer job CRUD,
applicants, status changes · messaging (polling) · recruitment service with server-side matching · PayMongo checkout + signed webhook ·
employer verification via admin API · feedback · light/dark theme. Every list is database-driven; **no mock data or fake success paths exist**
(searched for TODO/mock/dummy/lorem: none). Every button found had a handler.

## 3 · Defects and risks found, and what was done

### Fixed in code

| # | Sev | Finding | Fix |
|---|---|---|---|
| 1 | High | Wrong *current password* in Settings (change password / delete account) returned HTTP 401; the app treats any 401 as "session expired" and **logged the user out**. | Wrong passwords now 403. The app logs out only when the server sends `code: "session_invalid"`. |
| 2 | High | Employer's `isVerified` was loaded once at app start and `refresh()` was never called anywhere, so after an admin approved a company the **Publish button stayed disabled until the app was killed**. | Account is re-read on app foreground, on Dashboard and Post-Job focus. |
| 3 | High | Closing/cancelling the payment page left a recruitment request in "Payment Processing" with **no way to retry or cancel**. | New `POST /api/payments/:id/cancel`; checkout settles any earlier pending attempt first (asks provider; if paid → applies, else expires checkout). Refuses to guess if the provider is unreachable (prevents double charge). *Provider calls unverified – see §1.* |
| 4 | High | **Sessions could not be revoked.** Password change/reset and account deletion left old 30-day tokens valid. | `auth_accounts.token_version` (migration 004). Tokens carry it; mismatch → 401. Change-password returns a fresh token for the current device. Default expiry 30 d → 7 d. Role is read from the DB, not the token. Old tokens (no version claim) keep working, so nobody is logged out by the upgrade. |
| 5 | Med | Signed file-link tokens used the same secret and shape as login tokens (no type claim). | `typ` claim; `authenticate` rejects file tokens; file endpoint rejects login tokens; algorithm pinned to HS256. |
| 6 | Med | Uploads trusted the client-declared MIME type (an HTML file declared as PDF was accepted and later served inline). | Magic-byte sniffing for PDF/DOC/DOCX/PNG/JPEG/WebP; rejected files are deleted; served type = detected type; `nosniff` + `CSP: sandbox`. |
| 7 | Med | Passwords: no maximum (bcrypt silently ignores bytes beyond 72), no common-password check. | `validatePassword`: 8–72 bytes, common list, not equal to email name – on register, change and reset (never at login). |
| 8 | Med | Login timing revealed whether an email had an account. | Dummy hash verification for unknown emails. |
| 9 | Med | Rate limiting existed only on a few auth routes; admin key could be brute-forced; limit responses were plain text. | Global API limiter (generous: campus Wi-Fi shares one IP), per-account failed-login limiter, admin limiter, JSON 429 messages. All tunable by env. |
| 10 | Med | Admin key compared with `!==`. | Constant-time comparison. |
| 11 | Med | Profile link fields accepted any text (`javascript:`, `tel:`…) and the app opens them. | `normalizeUrl`: http(s) or bare domain only. |
| 12 | Med | Server crashed at start unless SMTP and PORT were set; "forgot password" failed obscurely. | SMTP optional; endpoint answers 503 with a clear message (same answer for every email). |
| 13 | Med | Payment bridge page accepted any `exp://` redirect in production. | Only `skilllink://` in production. |
| 14 | Med | `console.error(err)` can print database error detail (emails). | Logs method, path, code, message and 3 stack lines only. |
| 15 | Low | "Jobs near you" spun forever if GPS failed. | Shows an empty state with retry. |
| 16 | Low | `useFetch` could show an older response after switching filter tabs, and showed the previous tab's data while loading. | Latest-request guard + loading reset. |
| 17 | Low | Save/unsave failures on Home and Saved jobs were swallowed or unhandled. | Error alert. |
| 18 | Low | Starting the app offline showed the login screen. | Retry screen that keeps the saved session. |
| 19 | Low | Inbox ran 1 + N queries; hot filters lacked indexes. | Single JOIN; 6 indexes in migration 004. |
| 20 | Build | No `eas.json` (so no APK profile); `.env` is git-ignored so EAS cloud builds had **no API URL**; one URL for every situation. | `eas.json` (preview = APK, production = AAB); profiles `local/emulator/device/production`; cleartext enabled only when needed; production must be https; misconfiguration shows an on-screen explanation. |
| 21 | Low | Android auto-backup was left at its default (on), so the saved session token could be copied into a device backup. | `allowBackup: false`. |
| 22 | Low | Generic error text for 429/5xx; timeouts and offline looked identical. | Distinct messages. |

### Evaluated: bcrypt → Argon2id

bcrypt cost 12 (what the project used) is still acceptable under OWASP guidance; Argon2id is preferred. A forced migration would be risky, so it is **opt-in and reversible**:
set `PASSWORD_HASH=argon2id` after `npm install @node-rs/argon2` (prebuilt binaries, OWASP-minimum parameters 19 MiB / 2 passes / 1 lane).
Verification accepts both formats; a correct login with a bcrypt hash silently re-hashes to Argon2id; setting the variable back to `bcrypt` works the same in reverse.
The server refuses to start if Argon2id is requested but the package is missing, rather than locking users out. Default stays bcrypt until you decide.

### Found and NOT fixed (open items)

| Item | Why it is open |
|---|---|
| No e-mail verification at sign-up | No backend route exists; inventing one needs product decisions (domain rules, resend limits). |
| No push notifications | In-app notifications exist (application status changes, recruitment contact/hire); push (APNs/FCM) is not wired up. |
| Featured-job prices are duplicated in `mobile/src/data/constants.ts` and `backend/src/config.js` | If they drift, the screen shows a wrong price (the server still charges its own). Suggest a `GET /api/payments/featured-tiers`. |
| Student Jobs screen has no work-mode filter | API supports `mode`; adding the control changes the UI design. |
| A hired candidate has no dedicated offer/contract step | Hiring marks the opportunity `Completed`, notifies the student and completes the request once enough candidates are hired; terms are agreed over chat. |
| Avatar images are readable by anyone who knows a user id, even for "private" profiles | UUIDs are unguessable but not secret. Needs signed URLs. |
| Refunds are request-only (admin completes manually); a featured-job refund does not remove the featured status | Business-policy decision. |
| Uploaded files live on local disk | Move to S3/Cloudinary before multi-server deploys. |
| No `package-lock.json` files in the zip | Run `npm install` once and commit them for reproducible builds. |
| Payment webhook has no timestamp-age check | Handling is idempotent, so a replay changes nothing; add if you want defence in depth. |
| Android keyboard overlap (edge-to-edge) and Google Maps on an installed APK | Cannot be judged without a device. Maps need `GOOGLE_MAPS_API_KEY`. |
| No component/navigation tests | No React renderer available here. |
| Chat uses 4-second polling | Fine for a demo; use WebSockets/push for scale. |
| Pagination only on the job feed | Other lists are small today. |

## 4 · Checklist

- [x] 2A Audit and this report
- [x] 2B API configuration system (`mobile/src/api/config.ts`, `resolve.ts`, `http.ts`, `services/*`)
- [x] 2C Contract check (60/60 calls match) and fixes (payments cancel route, token rotation)
- [x] 2D Security fixes #4–#14 above; Argon2id path (opt-in)
- [x] 2E Tests written: 18 backend unit ✅ran, 14 mobile ✅ran, 5 backend integration files ⚠️not run
- [x] 2F Docs
- [ ] **You:** `npm install` both apps, `npm run migrate`, `npm test`, `npm run test:integration`, `npm run typecheck`
- [ ] **You:** build the APK and walk through `SETUP_GUIDE.md` §8 on a real phone
- [ ] Decide on the open items in §3
