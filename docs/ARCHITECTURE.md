# Architecture

```
┌────────────── mobile (Expo / React Native / TypeScript) ──────────────┐        ┌──────── backend (Node 20 / Express 5) ────────┐
│ screens/*  ──uses──▶  api (services/*) ─▶ http.ts ─▶ fetch  ───HTTPS──┼───────▶│ app.js ─▶ routes/*.js ─▶ db.js ─▶ PostgreSQL  │
│ navigation/ (role-specific stacks + tabs)      ▲ token                │        │          │ lib.js: authenticate, roles, mappers │
│ context/AuthContext (session state)  ──────────┘ client.ts/SecureStore│        │          │ uploads.js → disk   mailer.js → SMTP │
│ hooks/useFetch (load-on-focus, stale-safe)                            │        │          └ payment-service.js → PayMongo        │
└───────────────────────────────────────────────────────────────────────┘        └───────────────────────────────────────────────┘
```

**Why React Native was kept:** it already implements the product (≈45 screens, real backend, secure token storage, payments) and the decision to retain it was made in Phase 1. A Kotlin rewrite would have discarded working code.

## Mobile
- **Navigation** (`navigation/RootNavigator.tsx`): signed-out stack; separate student and employer stacks (the two roles can never reach each other's screens). Deep link `skilllink://reset-password?token=…`.
- **State**: no global store. `AuthContext` holds the user/session; screens fetch with `useFetch` (reloads on focus, ignores outdated responses, supports pull-to-refresh) and keep form state locally. UI states: loading, error (with retry), empty, offline-at-start, session-expired.
- **Networking**: only through `src/api/**` (see `API_INTEGRATION.md`). `http.ts` has no React Native imports, which is why it can be tested against a real HTTP server.
- **Theme**: `theme/` (brand greens `#0A2E1A/#1B5E3C/#2D7A56`, light/dark) and shared components in `components/ui.tsx`.
- **Content that lives in the app** (not the database): roadmaps (`data/roadmaps.ts`), certificate catalogue (`data/certifications.ts`) – only progress is stored on the server.

## Backend
- `app.js` builds the Express app (testable); `index.js` only listens.
- Auth: bcrypt (or Argon2id, opt-in) → JWT with `typ`/`tv` claims → `authenticate` re-checks the account every request.
- Authorization: `requireRole`, and **ownership is enforced in SQL** (`WHERE id=$1 AND employer_id=$2`) so another employer's ids return 404.
- Input: parameterised SQL everywhere (no string-built values), `str/strList/normalizeUrl/validatePassword` helpers, whitelists for enums.
- Money: prices computed server-side; payments change state only via the provider webhook (HMAC-verified) or a server-initiated provider status check; `applyPaymentResult` is idempotent and transactional.
- Files: stored under random names outside any web root, type-verified by content, delivered through short-lived signed links.
- Migrations: `backend/migrations/*.sql`, applied in order by `npm run migrate` (tracked in `schema_migrations`).

## Data model (PostgreSQL)
`auth_accounts` (+`token_version`) 1—1 `profiles`; `user_skills`, `documents`, `certifications`, `roadmap_*` per user; `jobs` → `applications`, `saved_jobs`, `job_views`; `conversations` → `messages`; `recruitment_requests` → `recruitment_opportunities`; `payments` (→ request or job); `password_reset_tokens`; `feedback`.

## Adding a feature (recipe)
1. Migration `backend/migrations/00N_*.sql`. 2. Route + validation + ownership check. 3. Integration test. 4. `services/*Api.ts` line + type in `types.ts`. 5. Screen + register in `RootNavigator` and `navigation/types.ts`. 6. `node scripts/check-api-contract.mjs`.
