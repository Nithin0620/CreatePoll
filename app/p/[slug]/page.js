import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { setPollCollection } from "@/app/actions/collections";
import { moderateAnswer, moderateComment } from "@/app/actions/moderation";
import { createRecurringPoll, toggleRecurringPoll } from "@/app/actions/recurring";
import { setReminderOptIn } from "@/app/actions/reminders";
import { addComment, addOption, createInvite, revealPoll, verifyPollPassword } from "@/app/actions/privacy";
import { changeVote, closePoll, deletePoll, editPoll, reopenPoll } from "@/app/actions/polls";
import { saveTemplate } from "@/app/actions/templates";
import Countdown from "@/components/Countdown";
import GoogleButton from "@/components/GoogleButton";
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

  if (poll.gate) {
    return (
      <main className="min-h-screen bg-slate-50 px-5 py-10">
        <div className="mx-auto w-full max-w-xl space-y-6">
          <Link href="/" className="text-sm font-semibold tracking-tight text-slate-900">
            CreatePoll
          </Link>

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
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 px-5 py-10">
      <div className="mx-auto w-full max-w-xl space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/" className="text-sm font-semibold tracking-tight text-slate-900">
            CreatePoll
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

        {poll.isCreator && poll.hideResults && poll.revealCondition === "MANUAL" && !poll.resultsRevealedAt ? (
          <section className="rounded-xl border border-slate-200 bg-white px-4 py-4">
            <form action={revealPoll} className="flex items-center justify-between gap-3">
              <input type="hidden" name="slug" value={poll.slug} />
              <span className="text-sm text-slate-600">Ready to show the results?</span>
              <SubmitButton
                pendingText="Revealing…"
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
              >
                Reveal results
              </SubmitButton>
            </form>
          </section>
        ) : null}

        {poll.isCreator && poll.visibility === "RESTRICTED" ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <h2 className="text-sm font-semibold text-slate-900">Invite voters</h2>
            <form action={createInvite} className="mt-3">
              <input type="hidden" name="slug" value={poll.slug} />
              <SubmitButton
                pendingText="Creating link…"
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
              >
                Create invite link
              </SubmitButton>
            </form>
            {query.invite ? (
              <input
                readOnly
                value={`${protocol}://${host}/invite/${String(query.invite)}`}
                className="mt-3 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-700"
              />
            ) : null}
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

        {poll.isCreator && poll.members.length > 0 ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <h2 className="text-sm font-semibold text-slate-900">Member reminder settings</h2>
            <ul className="mt-4 space-y-2">
              {poll.members.map((member) => (
                <li
                  key={member.id}
                  className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2"
                >
                  <span className="text-sm text-slate-700">{member.label}</span>
                  <form action={setReminderOptIn}>
                    <input type="hidden" name="slug" value={poll.slug} />
                    <input type="hidden" name="memberId" value={member.id} />
                    <input type="hidden" name="enabled" value={member.reminderOptIn ? "" : "true"} />
                    <SubmitButton
                      pendingText="Updating…"
                      spinnerSize="xs"
                      className="text-xs font-medium text-indigo-600"
                    >
                      {member.reminderOptIn ? "Opted in" : "Opted out"}
                    </SubmitButton>
                  </form>
                </li>
              ))}
            </ul>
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

        {poll.isCreator &&
        (poll.answers.length > 0 ||
          poll.comments.length > 0 ||
          poll.hiddenAnswers.length > 0 ||
          poll.hiddenComments.length > 0) ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <h2 className="text-sm font-semibold text-slate-900">Moderation</h2>
            {poll.answers.length ? (
              <div className="mt-4 space-y-2">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Visible answers</p>
                {poll.answers.map((answer) => (
                  <div
                    key={answer.id}
                    className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2"
                  >
                    <span className="text-sm text-slate-700">{answer.textValue}</span>
                    <form action={moderateAnswer}>
                      <input type="hidden" name="slug" value={poll.slug} />
                      <input type="hidden" name="selectionId" value={answer.id} />
                      <input type="hidden" name="hidden" value="true" />
                      <SubmitButton
                        pendingText="Hiding…"
                        spinnerSize="xs"
                        className="text-xs font-medium text-red-600"
                      >
                        Hide
                      </SubmitButton>
                    </form>
                  </div>
                ))}
              </div>
            ) : null}
            {poll.comments.length ? (
              <div className="mt-4 space-y-2">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Visible comments</p>
                {poll.comments.map((comment) => (
                  <div
                    key={comment.id}
                    className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2"
                  >
                    <span className="text-sm text-slate-700">{comment.body}</span>
                    <form action={moderateComment}>
                      <input type="hidden" name="slug" value={poll.slug} />
                      <input type="hidden" name="commentId" value={comment.id} />
                      <input type="hidden" name="hidden" value="true" />
                      <SubmitButton
                        pendingText="Hiding…"
                        spinnerSize="xs"
                        className="text-xs font-medium text-red-600"
                      >
                        Hide
                      </SubmitButton>
                    </form>
                  </div>
                ))}
              </div>
            ) : null}
            {poll.hiddenAnswers.length ? (
              <div className="mt-4 space-y-2">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Hidden answers</p>
                {poll.hiddenAnswers.map((answer) => (
                  <div
                    key={answer.id}
                    className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2"
                  >
                    <span className="text-sm text-slate-700">{answer.textValue}</span>
                    <form action={moderateAnswer}>
                      <input type="hidden" name="slug" value={poll.slug} />
                      <input type="hidden" name="selectionId" value={answer.id} />
                      <SubmitButton
                        pendingText="Restoring…"
                        spinnerSize="xs"
                        className="text-xs font-medium text-indigo-600"
                      >
                        Restore
                      </SubmitButton>
                    </form>
                  </div>
                ))}
              </div>
            ) : null}
            {poll.hiddenComments.length ? (
              <div className="mt-4 space-y-2">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Hidden comments</p>
                {poll.hiddenComments.map((comment) => (
                  <div
                    key={comment.id}
                    className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2"
                  >
                    <span className="text-sm text-slate-700">{comment.body}</span>
                    <form action={moderateComment}>
                      <input type="hidden" name="slug" value={poll.slug} />
                      <input type="hidden" name="commentId" value={comment.id} />
                      <SubmitButton
                        pendingText="Restoring…"
                        spinnerSize="xs"
                        className="text-xs font-medium text-indigo-600"
                      >
                        Restore
                      </SubmitButton>
                    </form>
                  </div>
                ))}
              </div>
            ) : null}
          </section>
        ) : null}

        {poll.isCreator ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-slate-900">Organize and repeat</h2>
              <Link href={`/p/${poll.slug}/audit`} className="text-xs font-medium text-indigo-600">
                Audit log →
              </Link>
            </div>
            <form action={setPollCollection} className="mt-4 flex flex-wrap gap-2">
              <input type="hidden" name="slug" value={poll.slug} />
              <select
                name="collectionId"
                defaultValue={poll.collection?.id ?? ""}
                className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">No collection</option>
                {collections.map((collection) => (
                  <option key={collection.id} value={collection.id}>
                    {collection.name}
                  </option>
                ))}
              </select>
              <SubmitButton
                pendingText="Saving…"
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
              >
                Save collection
              </SubmitButton>
            </form>
            <form action={createRecurringPoll} className="mt-5 flex flex-wrap gap-2">
              <input type="hidden" name="slug" value={poll.slug} />
              <select name="frequency" defaultValue="WEEKLY" className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="WEEKLY">Weekly</option>
                <option value="DAILY">Daily</option>
              </select>
              <input
                name="interval"
                type="number"
                min="1"
                max="52"
                defaultValue="1"
                className="w-20 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <select name="weekday" defaultValue="MO" className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="MO">Monday</option>
                <option value="TU">Tuesday</option>
                <option value="WE">Wednesday</option>
                <option value="TH">Thursday</option>
                <option value="FR">Friday</option>
                <option value="SA">Saturday</option>
                <option value="SU">Sunday</option>
              </select>
              <SubmitButton
                pendingText="Repeating…"
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
              >
                Repeat poll
              </SubmitButton>
            </form>
            {recurring.length ? (
              <ul className="mt-4 space-y-2">
                {recurring.map((rule) => (
                  <li
                    key={rule.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600"
                  >
                    <span>
                      {rule.rrule} · next {new Date(rule.nextRunAt).toLocaleString("en-US")}
                    </span>
                    <form action={toggleRecurringPoll}>
                      <input type="hidden" name="slug" value={poll.slug} />
                      <input type="hidden" name="id" value={rule.id} />
                      <SubmitButton
                        pendingText="Updating…"
                        spinnerSize="xs"
                        className="font-semibold text-indigo-600"
                      >
                        {rule.active ? "Pause" : "Resume"}
                      </SubmitButton>
                    </form>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ) : null}

        {poll.isCreator ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <h2 className="text-sm font-semibold text-slate-900">Save as template</h2>
            <form action={saveTemplate} className="mt-3 flex flex-col gap-2 sm:flex-row">
              <input type="hidden" name="slug" value={poll.slug} />
              <input
                name="name"
                maxLength={120}
                placeholder="Template name"
                className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <label className="flex items-center gap-2 text-sm text-slate-600">
                <input type="checkbox" name="isPublic" className="rounded border-slate-300" />
                Share publicly
              </label>
              <SubmitButton
                pendingText="Saving…"
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
              >
                Save
              </SubmitButton>
            </form>
          </section>
        ) : null}

        {poll.isCreator ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <h2 className="text-sm font-semibold text-slate-900">Poll controls</h2>
            <form action={editPoll} className="mt-4 flex flex-col gap-2 sm:flex-row">
              <input type="hidden" name="slug" value={poll.slug} />
              <input
                name="question"
                required
                minLength={3}
                maxLength={200}
                defaultValue={poll.question}
                className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <SubmitButton
                pendingText="Saving…"
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
              >
                Save question
              </SubmitButton>
            </form>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <form action={poll.status === "OPEN" ? closePoll : reopenPoll}>
                <input type="hidden" name="slug" value={poll.slug} />
                <SubmitButton
                  pendingText={poll.status === "OPEN" ? "Closing…" : "Reopening…"}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {poll.status === "OPEN" ? "Close poll early" : "Reopen poll"}
                </SubmitButton>
              </form>
              <form action={deletePoll}>
                <input type="hidden" name="slug" value={poll.slug} />
                <SubmitButton
                  pendingText="Deleting…"
                  className="rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50"
                >
                  Delete poll
                </SubmitButton>
              </form>
            </div>
          </section>
        ) : null}

        <SharePanel url={shareUrl} />
      </div>
    </main>
  );
}
