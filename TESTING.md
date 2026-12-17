# Testing Guide — Picnic Circle

## Stack

| Layer | Tool | Purpose |
|-------|------|---------|
| Unit | Vitest 3 | Zod, permissions, tokens, bootstrap, rate-limit helpers |
| UI (optional) | React Testing Library | Available via `@testing-library/react` |
| E2E smoke | Playwright | Browser reachability against production build |

## Prerequisites

```bash
npm install
npx playwright install chromium
```

For Supabase-backed integration work (not included in default unit suite):

1. Install [Supabase CLI](https://supabase.com/docs/guides/cli).
2. From repo root: `npx supabase start` (requires Docker).
3. Apply migrations: `npx supabase db reset` (applies `supabase/migrations/*`).
4. Copy local keys into `.env.local` from `supabase status`.

**Never** point destructive tests at production.

## Commands

```bash
npm run test          # Vitest unit tests
npm run test:watch    # Vitest watch mode
npm run test:e2e      # Playwright smoke (starts next start on :3100)
npm run test:all      # unit + e2e
npm run typecheck
npm run lint
npm run build
```

### Playwright notes

- Default base URL: `http://127.0.0.1:3100`
- Uses `next start` after a prior `npm run build`
- Injects demo Supabase URL/anon key if env vars are unset (smoke only)
- Skip auto server: `PLAYWRIGHT_SKIP_WEBSERVER=1 PLAYWRIGHT_BASE_URL=http://127.0.0.1:3000 npm run test:e2e`

## What is covered today

- Auth / family / picnic / member Zod schemas
- Invitation token generate → hash → verify lifecycle model
- Permission pure helpers (roles, invite, financial access gates)
- SUPER_ADMIN bootstrap authorization rules
- Rate-limit bucket key / threshold helpers
- E2E smoke: `/` and `/signin` respond without 5xx

## What still needs a local Supabase

- RPC `check_rate_limit` / `claim_invitation_by_token_hash` integration
- RLS policy regression against real Postgres
- Full invitation accept + bootstrap against live Auth
