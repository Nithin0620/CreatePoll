# CreatePoll

Create. Share. Vote. Decide.

Phase 2 is implemented: Next.js (JavaScript), Neon PostgreSQL via Prisma, Google-only auth via Auth.js, single/multiple choice polls, share links with QR + OpenGraph preview, one vote per person, expiry, live results, poll duplication, anonymous mode, hidden/gated results, password protection, invite-only polls, vote changes, participant options, and comments.

## Setup

1. Copy `.env.example` to `.env` and fill in:

   - `DATABASE_URL` — Neon pooled connection string
   - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` — Google OAuth credentials
   - `AUTH_SECRET` — long random string
   - `NEXT_PUBLIC_APP_URL` — local or deployed origin
   - `CRON_SECRET` — secret used by the close-expired cron route

2. Add `NEXT_PUBLIC_APP_URL/api/auth/callback/google` as an authorized redirect URI in Google OAuth.

3. Apply the generated migration:

   ```bash
   npx prisma migrate deploy
   ```

## Commands

```bash
npm run dev
npm run lint
npm test
DATABASE_URL_TEST=<test-branch-url> npm run test:db
npm run build
```

For production, run `npx prisma migrate deploy` and call `POST /api/cron/close-expired` with `Authorization: Bearer $CRON_SECRET` every minute.

## Structure

- `app/p/[slug]` — the shareable voting page
- `app/invite/[token]` — invite acceptance flow
- `app/new` — poll creation
- `app/actions` — authenticated server actions
- `lib/data.js` — server-only DAL that returns sanitized DTOs
- `lib/access.js` — password-cookie and restricted-membership checks
- `lib/reveal.js` — result-gating rules
- `prisma/schema.prisma` — database schema
- `prisma/migrations` — generated SQL migrations
- `plan.md` — full five-phase product plan
