# CreatePoll

Create. Share. Vote. Decide.

CreatePoll turns a question into one clean, shareable link. Voters sign in with Google, answer once, and creators get live results, hidden-result controls, and recorded decisions without a dashboard in the voting flow.
## Current status
- Next.js 16 App Router, React 19, Tailwind CSS 4, Turbopack, JavaScript only
- Neon PostgreSQL through Prisma Client 6; migrations live in `prisma/migrations`
- Auth.js v5 with Google as the only sign-in provider
- Seven poll types, privacy controls, templates, collections, history, reminders, recurring polls, moderation, decisions, and audit logs
- Logged-out landing page at `/`, logged-in dashboard at `/`, and interactive `/guide` with a live voter-view preview

## Product contract
- Logged-out `/` explains the product; signed-in `/` lists owned, closed, and participated polls.
- `/p/[slug]` is the primary voting surface and stays focused on question, options, submit, confirmation.
- Every poll has a slug, QR code, and OpenGraph image so the link is the product.
- One Google account gets one ballot per poll; vote changes are optional.

## Features
- Seven types: `SINGLE`, `MULTIPLE`, `DATE_TIME`, `RANKED`, `RATING`, `YES_NO_MAYBE`, `OPEN`.
- Privacy: public or restricted links, hashed invite tokens, password gate with signed HttpOnly cookie, anonymous voting, hidden/gated results.
- Participation: vote changes, comments, participant-added options, IP rate limits, and optional Turnstile verification.
- Decisions: quorum-aware winner announcements, tie handling, and recorded group decisions.
- Organization: templates, collections, decision history, duplicate poll, and per-poll audit log.
- Automation: reminder nudges, recurring poll generation, and automatic close of expired polls.
- Hardening: hidden answers/comments, sanitized DTOs, creator-only writes, and unique ballot constraints.

## Requirements
Node.js 20+, npm, a PostgreSQL/Neon database, Google OAuth credentials, and Vercel or another scheduler for the cron routes.

## Local setup
1. Install dependencies:
```bash
npm install
```
2. Copy the environment template:
```bash
cp .env.example .env
```
3. Set the required values:
- `DATABASE_URL` — Neon pooled connection string.
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` — Google OAuth credentials.
- `AUTH_SECRET` — long random string, for example from `openssl rand -base64 32`.
- `NEXT_PUBLIC_APP_URL` — local origin, usually `http://localhost:3000`.
- `CRON_SECRET` — long random string used by cron authorization.

4. Add this callback URL in Google OAuth:
```text
http://localhost:3000/api/auth/callback/google
```
Add the matching production URL too. Callback URLs are configured in Google OAuth, not derived from `NEXT_PUBLIC_APP_URL`; set `AUTH_URL` explicitly if Auth.js chooses the wrong origin.

5. Apply migrations and generate the Prisma client:
```bash
npx prisma migrate deploy
npx prisma generate
```
6. Start the app:
```bash
npm run dev
```
Open `http://localhost:3000`. Guests see the landing page; signed-in users see the dashboard.

## Environment variables
| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Prisma connection string. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Yes | Google OAuth credentials. |
| `AUTH_SECRET` | Yes | Auth.js secret. |
| `NEXT_PUBLIC_APP_URL` | Yes | Public origin used by app links. |
| `CRON_SECRET` | Yes | Bearer secret for cron routes. |
| `AUTH_URL` | No | Explicit Auth.js origin. |
| `DATABASE_URL_TEST` | No | Test database; DB tests skip without it. |
| `REMINDER_WEBHOOK_URL` | No | Webhook that delivers reminder emails. |
| `TURNSTILE_SECRET_KEY`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | No | Enable Turnstile verification. |
| `VOTE_RATE_LIMIT` | No | Vote attempts per poll/IP/hour; defaults to 20. |

Never commit real credentials. Keep `.env` local and store deployment secrets in the host's environment settings.

## Commands
```bash
npm run dev          # development server
npm run build        # production build
npm run start        # production server
npm run lint         # ESLint
npm test             # unit tests
npm run test:db      # DB tests, skipped without DATABASE_URL_TEST
npx prisma migrate status
npx prisma generate
npx prisma studio
```
`postinstall` runs `prisma generate`, so a fresh install normally creates the client automatically.

## CI
`.github/workflows/ci.yml` runs `npm ci`, Prisma generation, lint, unit tests, and build on pushes and pull requests. It uses placeholder app env values; database tests stay skipped unless a `DATABASE_URL_TEST` repository secret is set.

## Routes
| Route | Purpose |
| --- | --- |
| `/` | Landing page for guests; dashboard for owners. |
| `/guide` | How-to guide with interactive live preview. |
| `/signin` | Google sign-in entry point. |
| `/new` | Poll creation form. |
| `/p/[slug]` | Shareable voting page. |
| `/p/[slug]/results` | Results view. |
| `/p/[slug]/audit` | Creator audit log. |
| `/invite/[token]` | Restricted-poll invite acceptance. |
| `/collections/[id]` | Collection detail view. |
| `/history` | Recorded decisions. |
| `/api/auth/[...nextauth]` | Auth.js handlers. |
| `/api/polls/[slug]/results` | Sanitized live-results JSON. |
| `/api/qr` | QR image endpoint. |
| `/p/[slug]/opengraph-image` | Dynamic share image. |

## Jobs
`vercel.json` schedules `/api/cron/daily` once per day. It runs `closeExpiredPolls()`, `runReminderJob()`, and `runRecurringJob()` with `Promise.allSettled`. Dedicated routes `/api/cron/close-expired`, `/api/cron/reminders`, and `/api/cron/recurring` are available for external schedulers or manual runs. All cron routes require `Authorization: Bearer $CRON_SECRET` and support GET and POST. Reminders are skipped unless `REMINDER_WEBHOOK_URL` is set.

## Architecture
- `app/actions/*.js` — authenticated server actions for mutations.
- `app/api/**` — auth, results, QR, OpenGraph, and cron handlers.
- `components/` — landing page, guide preview, forms, vote UI, results, and share panel.
- `lib/prisma.js` — server-only Prisma singleton.
- `lib/data.js` — server-only DAL that builds sanitized DTOs.
- `lib/validation.js`, `lib/tally.js`, `lib/decision.js` — input rules and decision logic.
- `lib/access.js`, `lib/reveal.js`, `lib/invite.js`, `lib/password.js` — privacy gates.
- `lib/rrule.js`, `lib/reminders.js`, `lib/email.js`, `lib/jobs.js` — automation.
- `lib/rate-limit.js`, `lib/rate-limit-key.js`, `lib/captcha.js`, `lib/audit.js` — hardening.
- `prisma/` — schema and migrations; `tests/` — unit and database tests.

Client reads go through DTOs. Ballot rows, voter IDs, password hashes, invite token hashes, and private settings are never serialized. Writes happen in server actions that re-check the current user and ownership.

## Data model
Core models are `User`, `Account`, `Session`, `VerificationToken`, `Poll`, `PollOption`, `Ballot`, and `BallotSelection`. Privacy adds `PollMember`, `PollInvite`, and `PollComment`. Power features add `Template`, `Collection`, `PollDecision`, `Reminder`, `RecurringPoll`, `AuditLog`, and `RateLimitEvent`. A unique `(pollId, userId)` constraint enforces one ballot per user.

## Testing
`npm test` runs 23 unit tests covering slugs, validation, privacy parsing, password hashing, signed cookies, invite tokens, poll inputs, tally rules, decisions, recurrence, reminders, rate-limit keys, captcha fallback, and reveal rules. `npm run test:db` runs database tests only when `DATABASE_URL_TEST` is set; use a disposable database because those tests create and delete rows. Interactive Google OAuth and full browser E2E flows are not automated.

Before shipping, run `npm run lint`, `npm test`, `npm run build`, and `npx prisma migrate status`.

## Deployment
Deploy to Vercel, point `DATABASE_URL` at Neon, add every required environment variable, add the production Google callback URL, then run `npx prisma migrate deploy`. For local production verification, run `npm run build && npm run start` and smoke-check `/`, `/guide`, `/new`, `/signin`, and `/api/qr?text=hello`.

## Conventions
- JavaScript only; no TypeScript source files or generated types.
- No Supabase, no RLS, and no direct Prisma imports in Client Components.
- Prefer server actions plus `lib/data.js` DTOs for reads and writes.
- Cache Components are enabled; dynamic pages use `export const instant = false`.
- Keep voting pages minimal and put explanatory UI on `/guide`.

## Troubleshooting
- `redirect_uri_mismatch`: add the exact callback URL to Google OAuth, including protocol, host, and port.
- Prisma reports a missing field after migration: stop the dev server, run `npx prisma generate`, remove `.next`, restart.
- DB tests skip: set `DATABASE_URL_TEST` to a disposable database URL.
- Reminders never arrive: set `REMINDER_WEBHOOK_URL`; otherwise the job marks them skipped.
- Cron returns `401`: send `Authorization: Bearer $CRON_SECRET`.
- Build warns about `package-lock.json` outside Git: set `turbopack.root` in `next.config.mjs` if needed.
