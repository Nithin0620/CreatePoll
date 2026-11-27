# CreatePoll — 5-phase end-to-end build plan

## Product contract

> Create. Share. Vote. Decide.

Creating a poll takes ~10 seconds; voting takes less. The share link is the product.

- `yourapp.com/p/should-we-goa-this-weekend` is the primary surface.
- Logged out: question + options + one minimal **Sign in** button. No sign-up form, no nav.
- Logged in: question + options + submit. No sidebar, no profile clutter, no ads.
- Dashboard exists only at `/` for poll owners. It never appears in the voting flow.
- Every phase is independently shippable and starts with a re-check of the current repo state.

## Stack decisions

- Next.js App Router, **JavaScript only** (`.js` / `.jsx`; no TypeScript).
- Neon PostgreSQL via **Prisma Client** (schema in `prisma/schema.prisma`, migrations via `prisma migrate`).
- **Auth.js (next-auth v5)** with Google as the only sign-in provider, Prisma adapter, database sessions.
- Tailwind CSS for styling; Vercel for deployment.
- Authorization and validation live in server actions / DAL; no Supabase RLS and no generated types.

## Decisions made up front (conflicts resolved)

| Conflict | Decision |
| --- | --- |
| Live results vs hide results | Per-poll `reveal_condition`: `immediate` / `all_voted` / `closed` / `manual`. Hidden overrides live. Clients never receive raw vote rows; only sanitized aggregates. |
| "Everyone has voted" | Requires a defined roster. Only `restricted` polls with `poll_members` can use `all_voted`. UI disables it for open links. |
| Anonymous vs duplicate protection | Identity is stored server-side (`ballots.voter_id`, hashed guest key) and never returned to participants. Dedupe uses DB unique constraints, not UI checks. |
| Anonymous vs comments / added options | Stored with private author id; public views render `Anonymous`. Rate-limited and audited. |
| Identity leakage | All client reads go through server-side DTOs; ballots/voter ids are never serialized. DB unique constraints enforce one ballot per user. |
| Multiple votes vs one vote per person | `max_selections` = options per ballot. `ballots_per_voter = 1` always (one editable ballot via `allow_change`). |
| Expiry | Enforced server-side by a cron route updating via Prisma; client countdown is display-only. |
| Password protection | Hashed server-side; short-lived HttpOnly signed cookie scoped to one poll. |
| Winner | Deterministic rules per type (see Counting rules). `quorum` and ties produce "No clear decision" instead of a false winner. |

## Final target data model (introduced incrementally)

Enums: `poll_type` = `single | multiple | date_time | ranked | rating | yes_no_maybe | open`, `poll_status` = `draft | open | closed`, `visibility` = `public | restricted`, `reveal_condition` = `immediate | all_voted | closed | manual`, `member_role` = `creator | member`.

- **users / accounts / sessions / verification_tokens** — Auth.js Prisma adapter models; Google is the only account provider.
- **polls** — `id`, `slug` (unique), `creator_id`, `question`, `type`, `status`, `visibility`, `closes_at`, `closed_at`, `anonymous`, `hide_results`, `reveal_condition`, `password_hash`, `max_selections`, `scale_max`, `quorum`, `allow_change`, `allow_add_options`, `allow_comments`, `show_confirmation`, `group_decision`, `collection_id`, `created_at`.
- **poll_options** — `id`, `poll_id`, `label`, `position`, `value jsonb` (date/time payload), `created_by`, `status` (`approved | pending`), `created_at`.
- **poll_members** — `poll_id`, `user_id`, `role`, `status` (`invited | joined`), `reminder_opt_in`, `invited_at`.
- **invite_tokens** — `id`, `poll_id`, `token_hash`, `email`, `expires_at`, `used_at`.
- **poll_access_tokens** — `id`, `poll_id`, `token_hash`, `kind` (`password | guest`), `expires_at`.
- **ballots** — `id`, `poll_id`, `voter_id` (private), `guest_key_hash` (private), `submitted_at`, `updated_at`; `unique (poll_id, voter_id)` and `unique (poll_id, guest_key_hash)`.
- **ballot_selections** — `ballot_id`, `option_id`, `rank`, `score`, `text_value`; `unique (ballot_id, option_id)`.
- **poll_comments** — `id`, `poll_id`, `author_id` (private), `guest_key_hash` (private), `body`, `parent_id`, `is_hidden`, `created_at`.
- **results (derived)** — computed from ballots with Prisma `groupBy`; no voter-level rows ever reach the client.
- **poll_decisions** — `poll_id`, `winner_option_id`, `method`, `announcement`, `decided_at`.
- **collections** — `id`, `owner_id`, `name`, `color`, `created_at`.
- **templates** — `id`, `owner_id` (null = system), `name`, `type`, `payload jsonb`, `is_public`, `created_at`.
- **reminders** — `id`, `poll_id`, `member_id`, `scheduled_at`, `sent_at`, `status`.
- **recurring_polls** — `id`, `source_poll_id`, `rrule`, `next_run_at`, `active`, `last_poll_id`.
- **audit_log** — `id`, `poll_id`, `actor_id`, `action`, `metadata jsonb`, `created_at`.

Indexes: `polls(slug)`, `polls(status, closes_at)`, `poll_options(poll_id, position)`, `ballots(poll_id)`, `ballots(poll_id, user_id)` (unique), `ballot_selections(ballot_id)`, `poll_comments(poll_id, created_at)`, `poll_members(user_id)`.

## Write path and authorization matrix

All mutations go through server actions in `app/actions/*.js` calling a server-only DAL in `lib/data/`. Every action calls `requireUser()` and re-checks ownership; the Prisma client is never imported into a Client Component.

| Area | Read | Write |
| --- | --- | --- |
| `polls` | public DTO via DAL; private settings stripped | creator only |
| `poll_options` | same as parent poll | creator; participant via `addOption` (Phase 2) |
| `ballots`, `ballot_selections` | only the viewer's own ballot via `getMyBallot` | `castVote` / `changeVote` actions only |
| `poll_comments` | masked DTO (`Anonymous` when applicable) | `addComment` action |
| `poll_members` | self + creator | creator via invite action |
| `collections`, `templates`, `reminders` | owner/member only | owner only |

`castVote` validates: poll open, `closes_at > now()`, option belongs to poll, selection count <= `max_selections`, membership when restricted, password cookie when protected, rank/score bounds, and conflict behavior based on `allow_change`.

## Counting and announcement rules

| Type | Ballot shape | Tally | Winner / announcement |
| --- | --- | --- | --- |
| Single | one `option_id` | count per option | highest count; tie → tie |
| Multiple | up to `max_selections` ids | count per option | most-selected option; tie → tie |
| Yes / No / Maybe | fixed three options | count per option | highest count; Yes lead → "Looks like yes", else "No clear decision" |
| Date / time | slot ids | count per slot | best slot rendered in viewer's timezone; full roster participation → "X works for everyone" |
| Ranked | `rank` per option | Borda points (`n - rank`) | highest score; tie → tie |
| Rating | `score` 1..`scale_max` | average + distribution | highest average with >= `quorum` votes |
| Open | `text_value` | list of answers | no winner; `group_decision` disabled; moderation queue |

`quorum` is checked before any announcement. Below quorum or on tie: "No clear decision yet." Date/time stores UTC instants + IANA timezone + `all_day`; display via `Intl` in the viewer's timezone, with DST cases in tests.

## Routes and jobs

- Pages: `/` (dashboard), `/new` (create), `/p/[slug]` (vote), `/p/[slug]/results`, `/p/[slug]/edit`, `/collections/[id]`, `/templates`, `/history`, `/invite/[token]`, `/account`.
- Route handlers: `/og/[slug]` (dynamic share image), `/api/cron/close-expired`, `/api/cron/reminders`, `/api/cron/recurring`.
- Vercel Cron calls the cron route handlers: close expired polls every minute; reminder and recurrence jobs every 15 minutes.
- Live results: `/api/polls/[slug]/results` returns a sanitized DTO; the vote page polls it every few seconds. Never expose ballot rows.

---

## Phase 1 — Link-first MVP

**Goal:** one shareable poll that can be created in 10 seconds and voted on in less.

**Features shipped:** single choice, multiple choice, one vote per person, Google-only auth via Auth.js, logged-out gate, vote confirmation, share link + copy link + QR code + OpenGraph preview, live results after voting, expiry timer + auto-close, duplicate poll, minimal dashboard (active / recently closed / participated), user profiles.

**Schema:** Auth.js `users` / `accounts` / `sessions` / `verification_tokens`, `polls` (core columns, `type` limited to single/multiple), `poll_options`, `ballots`, `ballot_selections`; results derived with Prisma `groupBy`.

**Server actions / DAL:** `createPoll`, `castVote`, `getPollResults`, `getMyBallot`, `getPollDTO`, `duplicatePoll`, `closeExpiredPolls`.

**UI:** Home with Create button and three poll lists; Create flow with question → type → options → collapsed advanced settings (`closes_at`, `max_selections`) → create and share; voting page exactly as specified with countdown, badges, submit, confirmation; inline results after vote.

**Security:** creator-only poll writes; unique ballot constraints; no direct ballot reads; WhatsApp link preview via generated metadata.

**Verification:** scaffold Next.js + Prisma (JavaScript); add `lint`, `test`, `test:e2e` scripts to `package.json`; unit tests for slug/validation; DB tests against a Neon test branch for unique-ballot and authorization; Playwright for create → share → vote → revote-blocked → close; check OG preview with a real messaging link.

**Exit criteria:** 10-second create path; <10-second vote after auth; second vote rejected by DB; countdown closes poll on time; lint/tests green.

---

## Phase 2 — Trust and control

**Goal:** make private and controlled decisions safe enough to share with a real group.

**Status:** implemented in code; migration generated at `prisma/migrations/20261127000000_init/migration.sql`; not applied until a real Neon `DATABASE_URL` is provided.

**Features shipped:** anonymous mode, hide results until everyone voted / poll closes / manual reveal, password-protected polls, restricted access with invites, vote changing, add own option, comments, vote confirmation refinement ("recorded, results reveal when…"), live-results gating.

**Schema changes:** extend `polls` with `anonymous`, `hide_results`, `reveal_condition`, `visibility`, `password_hash`, `allow_change`, `allow_add_options`, `allow_comments`, `quorum`; add `poll_members`, `poll_invites`, `poll_comments`; password access uses a short-lived signed HttpOnly cookie instead of `poll_access_tokens`. Masking happens in DTOs, not DB views.

**Server actions:** `verifyPollPassword`, `createInvite`, `joinWithInvite`, `changeVote`, `addOption`, `addComment`, `revealPoll`.

**Rules:** `all_voted` only for restricted polls; hidden results never send counts or "who voted" over the live-results endpoint; anonymous mode masks comment/option authors and hides voter list even from the creator; vote changes allowed until close and reuse the same ballot; max 3 participant-added options and 20 comments per voter per poll.

**UI:** settings accordion with plain-language toggles; "Anonymous voting" and "Results hidden" badges on the vote page; password gate; invite sheet; comments and add-option controls; reveal-state copy.

**Verification:** unit tests for hashing, signed cookies, invite tokens, and reveal rules pass; DTO regression suite asserting zero identity/count leakage in hidden+anonymous mode, concurrent double-vote test, password bypass and invite-scope tests, and live-results payload assertions still need a real Neon test branch.

**Exit criteria:** hidden poll leaks nothing via DB, API, or socket; access controls hold under direct client calls; all toggles compose correctly.

---

## Phase 3 — Poll types beyond multiple choice

**Goal:** support every poll type in the brief with one consistent ballot model.

**Features shipped:** date/time polls, ranked choice, rating (1–5 / 1–10), Yes/No/Maybe, open-ended polls, system + user poll templates, template reuse from create flow and duplicate.

**Schema changes:** extend `poll_type` enum; `polls.scale_max`; `poll_options.value jsonb`; `ballot_selections.rank`, `.score`, `.text_value`; `templates`; `poll_options.status` for suggested options.

**Logic:** pure tally functions (unit-tested) mirrored by DB result updates; Borda scoring; rating distribution; timezone conversion with DST cases; open-ended rate limit + `is_hidden` moderation flag; hide-results applies uniformly to all types.

**UI:** type selector with short descriptions; dynamic option editor; date/time slot picker with timezone label; drag-to-rank; star/number rating; text answer input; templates gallery on Home and in Create.

**Verification:** matrix tests for all 6 types × single/multiple/hide/anonymous; timezone tests (UTC, Asia/Kolkata, America/Los_Angeles, DST boundary); tie and quorum cases; template payload validation.

**Exit criteria:** each type can be created, voted on, tallied, and shared; no type bypasses hidden results.

---

## Phase 4 — Decide, organize, automate

**Goal:** turn poll results into decisions and reduce repeat setup work.

**Features shipped:** group decision mode with automatic winner announcement, poll collections, decision history, smart reminders, recurring polls.

**Schema changes:** `poll_decisions`, `collections`, `polls.collection_id`, `reminders`, `recurring_polls`, `audit_log`.

**Jobs:** close job generates `poll_decisions` using the rules table; reminder job emails opted-in members who have not voted, max two nudges, never after close; recurrence job creates the next poll from a source poll/template with settings, members, and collection carried forward, exactly once per period.

**UI:** results page announcement + shareable decision text; collections navigation on the dashboard only; `/history` with winner, creator, close date and collection filter; reminder opt-in in invite/settings; recurring schedule editor.

**Rules:** below quorum or tie → "No clear decision yet"; reminders require explicit opt-in and are idempotent per poll/member; decision history is append-only; recurring polls create new rows and never mutate closed ones.

**Verification:** announcement snapshots per type and tie case; idempotency tests for both cron jobs; immutable-history test; run jobs twice and assert no duplicate side effects.

**Exit criteria:** winner text is correct for every type; reminders and recurrences are idempotent; history is complete and read-only.

---

## Phase 5 — Hardening and launch

**Goal:** make the whole feature set reliable, fast, safe, and documented.

**Work shipped:** refined share sheet and dynamic OG images; accessibility pass on vote/create flows; mobile-first spacing; pagination and index tuning; rate limiting and optional CAPTCHA on public vote links; moderation queue for comments and open-ended answers; creator audit-log viewer; Vercel + Neon log review; backup/restore drill; migration squash; README and runbook; full QA matrix.

**Verification:** `npm run lint`, `npm run test`, `npm run test:e2e`; `prisma migrate reset` on a test Neon branch + DTO suite from a clean database; load test (100 concurrent votes on one poll); Lighthouse on `/p/[slug]`; production preview smoke test through a real WhatsApp link; deployment to Vercel with env checks.

**Exit criteria:** every feature from the coverage matrix passes in staging; no sensitive identity data reachable by any client role; rollback/restored backup verified; launch-ready.

---

## Coverage matrix

| Requested feature | Phase |
| --- | --- |
| Single choice | 1 |
| Multiple choice / multiple selections | 1 |
| Google-only auth, logged-out gate | 1 |
| One vote per person | 1 |
| Vote confirmation | 1, 2 |
| Live results | 1, gated in 2 |
| Expiry timer / auto-close | 1 |
| QR code | 1 |
| Duplicate poll | 1 |
| Dashboard: active / closed / participated | 1 |
| Create flow: question / type / options / settings / share | 1 |
| Minimal voting page | 1 |
| Anonymous voting + anonymous mode | 2 |
| Hide results until everyone voted / closed | 2 |
| Password protected | 2 |
| Restricted access / invites | 2 |
| Vote changing | 2 |
| Add own option | 2 |
| Comments | 2 |
| Date and time polls | 3 |
| Ranked choice | 3 |
| Rating poll (1–5 / 1–10) | 3 |
| Yes / No / Maybe | 3 |
| Open-ended poll | 3 |
| Poll templates | 3 |
| Group decision mode | 4 |
| Poll collections | 4 |
| Decision history | 4 |
| Smart reminders | 4 |
| Recurring polls | 4 |
| Hardening, moderation, observability, launch | 5 |

## Risks to watch

- Identity leakage: DTOs must never include voter ids; DB unique constraints enforce dedupe.
- Live-results leak: sanitized DTO only, never ballot rows.
- Cron reliability: server-side enforcement is the only source of truth for closing/reveal.
- Abuse on public links: rate limits, option/comment caps, moderation.
- Timezone/DST bugs in date/time polls.
- Scope creep: do not pull Phase 3–5 work into earlier phases.

## Commands to establish in Phase 1

`npx prisma migrate dev`, `npx prisma generate`, `npm run lint`, `npm run test`, `npm run test:e2e`, `npm run dev`, `npx prisma migrate deploy` (production). Environment: `DATABASE_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `AUTH_SECRET`, `NEXT_PUBLIC_APP_URL`.
