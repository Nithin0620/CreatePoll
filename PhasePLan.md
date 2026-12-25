# CreatePoll — 5-Phase Revamp Plan

A complete, end-to-end revamp covering **performance/DB latency**, **broken or incomplete functionality**, **voting & creation UX**, **creator management**, and a **unified UI design system**.

---

## Phase 1: Performance & Database Bottleneck Elimination
**Goal:** Bring page loads and button clicks from 5–10s down to <300ms.

1. **Remove `closeExpiredPolls()` from read/vote hot paths (`lib/data.js`, `app/actions/polls.js`):**
   - Stop running `prisma.poll.updateMany` + `finalizePollDecisions()` on every `getHomeDTO()`, `getPollDTO()`, `getInviteDTO()`, and `submitBallot()`.
   - Instead, check `poll.closesAt && poll.closesAt <= now` lazily for the single poll being viewed/voted on, and let cron handle batch closing + decision finalization.
2. **Switch NextAuth to JWT sessions (`auth.js`):**
   - Change `session: { strategy: "database" }` to `session: { strategy: "jwt" }` (storing `user.id` in the JWT callback) so every page load, Server Action, and API poll doesn't execute a DB session lookup.
3. **Lightweight `/api/polls/[slug]/results` endpoint (`lib/data.js`, `app/api/polls/[slug]/results/route.js`):**
   - Replace `getPollDTO()` inside `getPollResultsDTO()` with a lean query that only fetches poll status, options, and ballot counts/selections—skipping `closeExpiredPolls()`, comments, members, and `isRestrictedMember()`.
   - In `components/LiveResults.js`, pause polling when the tab is hidden (`document.visibilityState`) and stop polling once `status === "CLOSED"`.
4. **Optimize `getPollDTO()` & `allowVoteAttempt()` (`lib/data.js`, `lib/rate-limit.js`):**
   - Reuse already-fetched `poll.members` to check membership instead of running a redundant `isRestrictedMember()` query.
   - Parallelize independent queries (`getRecurringDTO`, `getCollectionsDTO`) with `Promise.all()`.
   - Remove `prisma.rateLimitEvent.deleteMany()` from `allowVoteAttempt()` and move expired rate-limit cleanup to `/api/cron/daily`.
5. **Eliminate full-page `redirect()` reloads for inline actions:**
   - Convert in-page actions (voting, commenting, adding options, moderating, reminders, collection assignment, saving templates) to return `{ ok, error, message }` state via `useActionState` + `router.refresh()` or optimistic UI instead of `redirect()` + `app/loading.js`.

---

## Phase 2: Core Functionality & End-to-End Bug Fixes
**Goal:** Fix broken logic, timezone bugs, and missing poll lifecycle controls.

1. **Fix `hideResults` + `revealCondition` form bug (`components/CreatePollForm.js`, `lib/validation.js`):**
   - When `hideResults` is checked, automatically switch `revealCondition` from `"IMMEDIATE"` to `"CLOSED"` (or `"MANUAL"`) so submitting doesn't fail validation.
2. **Fix timezone handling (`components/CreatePollForm.js`, `components/VoteForm.js`, `app/p/[slug]/page.js`, `lib/validation.js`, `lib/datetime.js`):**
   - Capture the creator's IANA timezone (or UTC offset) in `CreatePollForm` so `closesAt` (`datetime-local`) and `DATE_TIME` slots are parsed accurately instead of assuming server timezone or forcing manual UTC math.
   - Display `DATE_TIME` slots in the voter's local timezone on `VoteForm` and `PollPage` (with a clear timezone label).
3. **Add `quorum` support (`components/CreatePollForm.js`, `app/actions/polls.js`):**
   - Expose an optional `quorum` number input in `CreatePollForm` and persist it in `buildPollValues()`, matching `schema.prisma` and `lib/tally.js`.
4. **Add creator poll lifecycle controls (`app/actions/polls.js`, `app/p/[slug]/page.js`, `components/PollCard.js`):**
   - Add Server Actions + UI for creators to **Close poll early**, **Reopen poll**, **Edit question/closing time**, and **Delete poll** (with confirmation).
5. **Fix Templates flow (`app/new/page.js`, `app/actions/polls.js`, `components/CreatePollForm.js`):**
   - Change *"Use template"* to navigate to `/new?template=<id>` and pre-fill `CreatePollForm` so users can review and edit the question/options before publishing, instead of immediately creating a live poll with placeholder text.
6. **Optional Guest / Anonymous Voting for Public Polls (`app/p/[slug]/page.js`, `app/actions/polls.js`, `prisma/schema.prisma`):**
   - Allow creators to enable *"No sign-in required"* on `PUBLIC` polls (tracked via signed voter cookie + rate limiting) so the app matches the *"No voter signup form"* promise on the landing page, while keeping Google Sign-In for restricted/verified polls.
7. **Complete Audit Logging (`lib/audit.js`, `app/actions/polls.js`, `app/actions/privacy.js`):**
   - Record audit events for poll creation, closing/reopening, voting, invite creation/use, password verification, and result reveals so `/p/[slug]/audit` is genuinely useful.

---

## Phase 3: Creation & Voting Experience Revamp
**Goal:** Make creating and voting feel fast, intuitive, and modern.

1. **Redesign `CreatePollForm.js`:**
   - Add a **remove button** on option and date/time rows, keyboard shortcuts (`Enter` to add option), and stable unique keys instead of array indices.
   - Add inline client-side validation and a **live voter preview card** alongside the form on desktop.
   - Group advanced settings cleanly (Access & Privacy, Voting Rules, Results & Decision, Automation).
2. **Redesign `VoteForm.js` for all 7 poll types:**
   - **Ranked choice (`RANKED`):** Replace duplicate-prone `<select>` dropdowns with drag-and-drop + accessible up/down reorder buttons.
   - **Rating (`RATING`):** Replace `<select>` dropdowns with interactive star/number pill buttons (`1–5` or `1–10`).
   - **Single / Multiple / Yes-No-Maybe:** Polished interactive option cards with clear selection limits and keyboard navigation.
   - **Open answer (`OPEN`):** Character counter and clean submission feedback.
3. **Add `Results` & `Share` polish (`components/LiveResults.js`, `components/SharePanel.js`, `app/p/[slug]/results/page.js`):**
   - Link `/p/[slug]` directly to `/p/[slug]/results` when results are visible.
   - Show percentage bars + vote counts + winner/tie badges clearly.

---

## Phase 4: Poll Page, Dashboard, Invites & History Restructure
**Goal:** Declutter `/p/[slug]` and make the dashboard, collections, and history genuinely useful.

1. **Restructure `/p/[slug]` (`app/p/[slug]/page.js`):**
   - Separate the voter view (Question, VoteForm/Results, Discussion, Share) from Creator Controls using clean tabs or a dedicated **Manage** panel (Access & Invites, Moderation, Automation/Recurring, Collection, Template, Danger Zone).
   - Add `<Header />` consistently to `/p/[slug]`, `/p/[slug]/results`, `/invite/[token]`, and `/signin`.
2. **Persistent Invite Management (`app/actions/privacy.js`, `lib/data.js`):**
   - Display a list of generated invite links with status (`Pending`, `Used`, `Expired`), copy button, and a **Revoke** action, plus optional email-targeted invites.
3. **Revamp Dashboard (`app/page.js`, `components/PollCard.js`):**
   - Put **Active Polls** at the top, with search, status filter (`Active`, `Closed`, `Participated`), and collection filter.
   - Move templates into a compact collapsible drawer or modal triggered by *"Start from template"*.
   - Show collection badge and quick actions (Share, Close, Delete, Duplicate) on `PollCard`.
4. **Fix Decision History & Collections (`app/history/page.js`, `app/collections/[id]/page.js`):**
   - Include **all closed polls** in Decision History (showing the winning option/tally even if `groupDecision` wasn't enabled), with a filter for recorded decisions vs. all closed polls.
   - Allow editing collection color in `CollectionPage` and add a confirmation modal for `deleteCollection`.

---

## Phase 5: Unified UI Design System, Cron & Polish
**Goal:** Unify the visual language across the entire app and make background jobs reliable.

1. **Unified Design System (`app/globals.css`, `app/layout.js`, `components/Header.js`):**
   - Replace `Arial, Helvetica, sans-serif` with a clean font pairing (e.g., `Geist` / `Plus Jakarta Sans` + `Instrument Serif` or `Inter` via `next/font`) and consistent design tokens matching the landing page (`#f7f5f0` warm stone, `slate-950`, `lime-300` / `indigo-600` accents).
   - Align landing page copy (`components/LandingPage.js`) with actual product behavior.
   - Add a reusable **Toast notification system** to replace raw `?error=...` / `?voted=1` query banner redirects.
2. **Reliable Cron & Notifications (`vercel.json`, `lib/jobs.js`, `lib/email.js`):**
   - Update `vercel.json` schedule (or external cron trigger) to run closing, recurring, and reminder jobs more frequently than once per day, and log/surface when `REMINDER_WEBHOOK_URL` is unconfigured.
3. **Verification & Testing (`tests/unit.test.mjs`, `tests/db.test.mjs`):**
   - Expand unit and integration tests for new poll lifecycle actions, timezone parsing, guest voting, and invite revocation.
   - Verify `npm run lint`, `npm test`, and `npm run build` pass cleanly at the end of each phase.
