import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { setReminderOptIn } from "@/app/actions/reminders";
import { addComment, addOption, verifyPollPassword } from "@/app/actions/privacy";
import { changeVote } from "@/app/actions/polls";
import Countdown from "@/components/Countdown";
import CreatorPanel from "@/components/CreatorPanel";
import GoogleButton from "@/components/GoogleButton";
import Header from "@/components/Header";
import LiveResults from "@/components/LiveResults";
import LocalSlot from "@/components/LocalSlot";
import SharePanel from "@/components/SharePanel";
import VoteForm from "@/components/VoteForm";
import SubmitButton from "@/components/SubmitButton";
import { getCurrentUser } from "@/lib/auth";
import { getCollectionsDTO, getPollDTO, getRecurringDTO } from "@/lib/data";

export const instant = false;

const TYPE_LABELS = {
  SINGLE: "Choose one",
  MULTIPLE: "Choose several",
  DATE_TIME: "Pick a time slot",
  RANKED: "Rank your favorites",
  RATING: "Rate each option",
  YES_NO_MAYBE: "Yes, No, or Maybe",
  OPEN: "Open answers",
};

function optionText(option, type) {
  return type === "DATE_TIME" ? <LocalSlot value={option.value} /> : option.label;
}

const messages = {
  created: "Poll created. Share the link below.",
  voted: "Your vote is recorded.",
  joined: "You joined this private poll.",
  revealed: "Results are now visible.",
  optionAdded: "Your option was added.",
  commentAdded: "Your comment was added.",
  templateSaved: "Template saved. Find it on your dashboard.",
  reminderUpdated: "Reminder preference saved.",
  recurringCreated: "Recurring schedule created.",
  recurringUpdated: "Recurring schedule updated.",
  collectionUpdated: "Collection updated.",
  moderated: "Moderation saved.",
  "rate-limited": "Too many attempts. Please wait a moment and try again.",
  "captcha-failed": "Please complete the verification and try again.",
  duplicate: "You have already voted in this poll.",
  closed: "This poll is closed.",
  "invalid-selection": "Please check your selection and try again.",
  unauthorized: "You do not have access to that action.",
  "poll-not-found": "That poll no longer exists.",
  "access-denied": "You do not have access to this poll.",
  "wrong-password": "That password is not correct.",
  "option-adding-closed": "Options can no longer be added.",
  "option-limit": "Option limit reached.",
  "duplicate-option": "That option already exists.",
  "comments-closed": "Comments are not open on this poll.",
  "invalid-comment": "Enter a comment of 500 characters or fewer.",
  "comment-limit": "You have reached the comment limit.",
  "template-name-too-long": "Template names must be 120 characters or fewer.",
  "nothing-to-change": "There is no vote to change yet.",
};

const noticeClass =
  "rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800";
const errorClass = "rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700";

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const poll = await getPollDTO(slug);

  if (!poll) return { title: "Poll not found" };
  if (poll.gate) return { title: "Private poll" };

  return {
    title: poll.question,
    description: `Vote on “${poll.question}” — ${poll.options.length} options.`,
    openGraph: {
      title: poll.question,
      description: "Create. Share. Vote. Decide.",
      url: `/p/${poll.slug}`,
    },
  };
}

export default async function PollPage({ params, searchParams }) {
  const { slug } = await params;
  const query = await searchParams;
  const user = await getCurrentUser();
  const poll = await getPollDTO(slug, user?.id ?? null);

  if (!poll) notFound();

  const requestHeaders = await headers();
  const host =
    requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host") ?? "localhost:3000";
  const protocol = requestHeaders.get("x-forwarded-proto") ?? "http";
  const shareUrl = `${protocol}://${host}/p/${poll.slug}`;
  const rawError = query.error ? decodeURIComponent(String(query.error)) : null;
  const hasVoted = poll.myOptionIds !== null;
  const votedNotice =
    query.voted && poll.hideResults && !poll.gate
      ? `${messages.voted} ${poll.revealMessage}`
      : messages.voted;
  const notice =
    messages[String(query.error)] ||
    rawError ||
    (query.joined ? messages.joined : null) ||
    (query.created ? messages.created : null) ||
    (query.voted ? votedNotice : null) ||
    (query.revealed ? messages.revealed : null) ||
    (query.optionAdded ? messages.optionAdded : null) ||
    (query.commentAdded ? messages.commentAdded : null) ||
    (query.templateSaved ? messages.templateSaved : null) ||
    (query.reminderUpdated ? messages.reminderUpdated : null) ||
    (query.recurringCreated ? messages.recurringCreated : null) ||
    (query.recurringUpdated ? messages.recurringUpdated : null) ||
    (query.collectionUpdated ? messages.collectionUpdated : null) ||
    (query.moderated ? messages.moderated : null);

  const isError = Boolean(query.error);
  const needsSignIn = poll.requireSignIn || poll.visibility === "RESTRICTED";
  const canGuestVote = !needsSignIn && !user;
  const canVote = (Boolean(user) || canGuestVote) && !hasVoted && poll.status === "OPEN";
  const showResults =
    poll.revealed && (hasVoted || poll.status === "CLOSED" || poll.isCreator);
  const [recurring, collections] = await Promise.all([
    poll.gate || !poll.isCreator ? Promise.resolve([]) : getRecurringDTO(slug, user?.id ?? null),
    poll.isCreator ? getCollectionsDTO(user.id) : Promise.resolve([]),
  ]);

  const headerUser = user ? { name: user.name, email: user.email } : null;

  if (poll.gate) {
    return (
      <div className="min-h-screen bg-[#f7f5f0]">
        <Header user={headerUser} />
        <main className="px-5 py-10">
          <div className="mx-auto w-full max-w-xl space-y-6">
            {notice ? <p className={isError ? errorClass : noticeClass}>{notice}</p> : null}

            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                This poll is private
              </h1>
              {poll.gate === "invite" ? (
                <>
                  <p className="mt-3 text-sm text-slate-500">
                    Ask the creator for an invite link to see the question and vote.
                  </p>
                  {!user ? (
                    <div className="mt-6">
                      <GoogleButton next={`/p/${poll.slug}`} label="Sign in with an invited account" />
                    </div>
                  ) : null}
                </>
              ) : (
                <>
                  <p className="mt-3 text-sm text-slate-500">
                    Enter the password to continue.
                  </p>
                  <form action={verifyPollPassword} className="mt-6 space-y-3">
                    <input type="hidden" name="slug" value={poll.slug} />
                    <input
                      name="password"
                      type="password"
                      required
                      minLength={3}
                      placeholder="Poll password"
                      className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm"
                    />
                    <SubmitButton
                      pendingText="Verifying…"
                      className="w-full rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white"
                    >
                      Continue
                    </SubmitButton>
                  </form>
                </>
              )}
            </section>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f5f0]">
      <Header user={headerUser} />
      <main className="px-5 py-10">
        <div className="mx-auto w-full max-w-xl space-y-6">
          <div className="flex items-center justify-between">
            <Link href="/" className="text-xs font-semibold text-slate-500 hover:text-slate-900">
              ← Dashboard
            </Link>
            <span className="text-xs text-slate-400">
              <Countdown closesAt={poll.closesAt} status={poll.status} />
            </span>
          </div>

        {notice ? <p className={isError ? errorClass : noticeClass}>{notice}</p> : null}

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
              {poll.status === "OPEN" ? "Active poll" : "Closed poll"}
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
              {TYPE_LABELS[poll.type] ?? poll.type}
            </span>
            {poll.visibility === "RESTRICTED" ? (
              <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700">
                Invite only
              </span>
            ) : null}
            {poll.anonymous ? (
              <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700">
                Anonymous
              </span>
            ) : null}
            {poll.groupDecision ? (
              <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700">
                Group decision
              </span>
            ) : null}
            {poll.collection ? (
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                {poll.collection.name}
              </span>
            ) : null}
          </div>

          <h1 className="text-2xl font-semibold leading-snug tracking-tight text-slate-900 sm:text-3xl">
            {poll.question}
          </h1>
          <p className="mt-3 text-sm text-slate-500">Created by {poll.creatorName}</p>
          {poll.hideResults ? (
            <p className="mt-2 text-xs text-slate-400">{poll.revealMessage}</p>
          ) : null}

          <div className="mt-8">
            {!user && needsSignIn && !hasVoted ? (
              <>
                <ul className="space-y-2">
                  {poll.options.map((option) => (
                    <li
                      key={option.id}
                      className="rounded-xl border border-slate-200 px-4 py-3 text-slate-800"
                    >
                      {optionText(option, poll.type)}
                      {option.addedBy ? (
                        <span className="mt-0.5 block text-xs text-slate-400">
                          Added by {option.addedBy}
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
                <div className="mt-6 border-t border-slate-100 pt-6 text-center">
                  <GoogleButton next={`/p/${poll.slug}`} label="Sign in to vote" />
                  <p className="mt-3 text-xs text-slate-400">Your selection is private.</p>
                </div>
              </>
            ) : canVote ? (
              <>
                <VoteForm poll={poll} />
                <p className="mt-3 text-center text-xs text-slate-400">
                  {canGuestVote
                    ? "Voting as guest — one ballot per browser."
                    : "Your selection is private."}
                </p>
              </>
            ) : poll.canChangeVote ? (
              <div className="space-y-4">
                <div className="rounded-xl bg-slate-50 px-4 py-4 text-sm text-slate-700">
                  Your current vote can be changed while this poll is open.
                </div>
                <VoteForm
                  poll={poll}
                  action={changeVote}
                  label="Update vote"
                />
              </div>
            ) : (
              <div className="rounded-xl bg-slate-50 px-4 py-5 text-center">
                <p className="text-sm font-medium text-slate-700">
                  {hasVoted ? "Thanks for voting." : "Voting has ended."}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  {hasVoted ? "Your vote is saved." : "Check back later for results."}
                </p>
              </div>
            )}
          </div>
        </section>

        {poll.canAddOption ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <h2 className="text-sm font-semibold text-slate-900">Add an option</h2>
            <form action={addOption} className="mt-3 flex gap-2">
              <input type="hidden" name="slug" value={poll.slug} />
              <input
                name="label"
                required
                maxLength={120}
                placeholder="A missing choice"
                className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <SubmitButton
                pendingText="Adding…"
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
              >
                Add
              </SubmitButton>
            </form>
            <p className="mt-2 text-xs text-slate-400">Up to 3 options per person.</p>
          </section>
        ) : null}

        {showResults ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <LiveResults
              slug={poll.slug}
              initialResults={poll.results}
              initialVotes={poll.totalVotes}
              initialRevealMessage={poll.revealMessage}
              initialAnswers={poll.answers}
              initialAnnouncement={poll.announcement}
              initialWinnerIds={poll.winnerIds}
              type={poll.type}
              scaleMax={poll.scaleMax}
            />
            <div className="mt-4 border-t border-slate-100 pt-3 text-right">
              <Link
                href={`/p/${poll.slug}/results`}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
              >
                Open full results view →
              </Link>
            </div>
          </section>
        ) : poll.hideResults ? (
          <section className="rounded-xl border border-slate-200 bg-white px-4 py-4 text-sm text-slate-500">
            {poll.revealMessage}
          </section>
        ) : null}

        {poll.decision ? (
          <section className="rounded-2xl border border-indigo-200 bg-indigo-50 p-6 shadow-sm sm:p-8">
            <h2 className="text-sm font-semibold text-indigo-900">Decision</h2>
            <p className="mt-2 text-lg font-semibold text-indigo-950">{poll.decision.announcement}</p>
            <label className="mt-4 block text-xs font-medium text-indigo-800" htmlFor="decisionText">
              Shareable decision text
            </label>
            <input
              id="decisionText"
              readOnly
              value={`${poll.question} — ${poll.decision.announcement}`}
              className="mt-1 w-full rounded-lg border border-indigo-200 bg-white px-3 py-2 text-sm text-slate-700"
            />
            <p className="mt-2 text-xs text-indigo-700">
              Recorded {new Date(poll.decision.decidedAt).toLocaleString("en-US")} · {poll.decision.method}
            </p>
          </section>
        ) : null}

        {user && poll.myMemberId && !poll.gate ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <h2 className="text-sm font-semibold text-slate-900">Reminders</h2>
            <p className="mt-1 text-xs text-slate-500">
              Opt in to receive up to two nudges before this poll closes.
            </p>
            <form action={setReminderOptIn} className="mt-4">
              <input type="hidden" name="slug" value={poll.slug} />
              <input type="hidden" name="memberId" value={poll.myMemberId} />
              <input type="hidden" name="enabled" value={poll.myReminderOptIn ? "" : "true"} />
              <SubmitButton
                pendingText="Updating…"
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                {poll.myReminderOptIn ? "Turn reminders off" : "Turn reminders on"}
              </SubmitButton>
            </form>
          </section>
        ) : null}

        {poll.comments.length || poll.canComment ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <h2 className="text-sm font-semibold text-slate-900">Discussion</h2>
            {poll.comments.length ? (
              <ul className="mt-4 space-y-3">
                {poll.comments.map((comment) => (
                  <li key={comment.id} className="rounded-lg bg-slate-50 px-3 py-2">
                    <div className="text-xs font-medium text-slate-500">
                      {comment.authorLabel}
                    </div>
                    <p className="mt-1 text-sm text-slate-800">{comment.body}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-slate-400">No comments yet.</p>
            )}
            {poll.canComment ? (
              <form action={addComment} className="mt-4 space-y-2">
                <input type="hidden" name="slug" value={poll.slug} />
                <textarea
                  name="body"
                  required
                  maxLength={500}
                  rows={3}
                  placeholder="Ask a question or share a thought"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <SubmitButton
                  pendingText="Posting…"
                  className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
                >
                  Post comment
                </SubmitButton>
              </form>
            ) : null}
          </section>
        ) : null}

        {poll.isCreator ? (
          <CreatorPanel
            poll={poll}
            collections={collections}
            recurring={recurring}
            inviteToken={query.invite ? String(query.invite) : null}
            origin={`${protocol}://${host}`}
          />
        ) : null}

        <SharePanel url={shareUrl} />
        </div>
      </main>
    </div>
  );
}
