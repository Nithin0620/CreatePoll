"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { setPollCollection } from "@/app/actions/collections";
import { moderateAnswer, moderateComment } from "@/app/actions/moderation";
import { closePoll, deletePoll, editPoll, reopenPoll } from "@/app/actions/polls";
import { createInvite, revealPoll, revokeInvite } from "@/app/actions/privacy";
import { createRecurringPoll, toggleRecurringPoll } from "@/app/actions/recurring";
import { setReminderOptIn } from "@/app/actions/reminders";
import { saveTemplate } from "@/app/actions/templates";
import SubmitButton from "@/components/SubmitButton";

const emptySubscribe = () => () => {};

function toLocalInputValue(iso) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

export default function CreatorPanel({
  poll,
  collections,
  recurring,
  inviteToken,
  origin,
}) {
  const [tab, setTab] = useState(inviteToken ? "invites" : "controls");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [optimisticStatus, setOptimisticStatus] = useState(poll.status);
  const timezoneOffset = useSyncExternalStore(
    emptySubscribe,
    () => new Date().getTimezoneOffset(),
    () => 0,
  );
  const canEditOptions =
    poll.totalVotes === 0 && ["SINGLE", "MULTIPLE", "RANKED", "RATING"].includes(poll.type);

  const hasModerationItems =
    poll.answers.length > 0 ||
    poll.comments.length > 0 ||
    poll.hiddenAnswers.length > 0 ||
    poll.hiddenComments.length > 0;

  const tabs = [
    { id: "controls", label: "Controls" },
    ...(poll.visibility === "RESTRICTED" || poll.invites.length > 0
      ? [{ id: "invites", label: `Invites (${poll.invites.length})` }]
      : []),
    ...(hasModerationItems || poll.members.length > 0
      ? [{ id: "moderation", label: "Moderation & Reminders" }]
      : []),
    { id: "organize", label: "Organize & Repeat" },
  ];

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Manage poll</h2>
          <p className="text-xs text-slate-400">Creator-only settings and moderation.</p>
        </div>
        <Link href={`/p/${poll.slug}/audit`} className="text-xs font-semibold text-indigo-600 hover:text-indigo-800">
          Audit log →
        </Link>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              tab === item.id
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === "controls" ? (
        <div className="mt-5 space-y-5">
          {poll.hideResults && poll.revealCondition === "MANUAL" && !poll.resultsRevealedAt ? (
            <form
              action={revealPoll}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-indigo-50 px-4 py-3"
            >
              <input type="hidden" name="slug" value={poll.slug} />
              <span className="text-sm font-medium text-indigo-950">Ready to show the results?</span>
              <SubmitButton
                pendingText="Revealing…"
                className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Reveal results
              </SubmitButton>
            </form>
          ) : null}

          <form action={editPoll} className="space-y-3">
            <input type="hidden" name="slug" value={poll.slug} />
            <input type="hidden" name="timezoneOffsetMinutes" value={timezoneOffset} />
            <div>
              <label htmlFor="edit-question" className="mb-1 block text-xs font-medium text-slate-600">
                Question
              </label>
              <input
                id="edit-question"
                name="question"
                required
                minLength={3}
                maxLength={200}
                defaultValue={poll.question}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="edit-closesAt" className="mb-1 block text-xs font-medium text-slate-600">
                  Closes at
                </label>
                <input
                  id="edit-closesAt"
                  name="closesAt"
                  type="datetime-local"
                  defaultValue={toLocalInputValue(poll.closesAt)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="edit-quorum" className="mb-1 block text-xs font-medium text-slate-600">
                  Minimum votes (quorum)
                </label>
                <input
                  id="edit-quorum"
                  name="quorum"
                  type="number"
                  min={1}
                  max={10000}
                  defaultValue={poll.quorum ?? 1}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            {canEditOptions ? (
              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-600">
                  Options (editable before the first vote)
                </p>
                {poll.options.map((option, index) => (
                  <input
                    key={option.id}
                    name="options"
                    defaultValue={option.label}
                    required
                    maxLength={120}
                    placeholder={`Option ${index + 1}`}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                ))}
              </div>
            ) : null}
            <SubmitButton
              pendingText="Saving…"
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
            >
              Save changes
            </SubmitButton>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <form
              action={async (formData) => {
                const nextStatus = optimisticStatus === "OPEN" ? "CLOSED" : "OPEN";
                setOptimisticStatus(nextStatus);
                if (nextStatus === "CLOSED") {
                  await closePoll(formData);
                } else {
                  await reopenPoll(formData);
                }
              }}
            >
              <input type="hidden" name="slug" value={poll.slug} />
              <SubmitButton
                pendingText={optimisticStatus === "OPEN" ? "Closing…" : "Reopening…"}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                {optimisticStatus === "OPEN" ? "Close poll early" : "Reopen poll"}
              </SubmitButton>
            </form>

            {confirmDelete ? (
              <div className="flex items-center gap-2">
                <span className="text-xs text-red-600">Delete permanently?</span>
                <form action={deletePoll}>
                  <input type="hidden" name="slug" value={poll.slug} />
                  <SubmitButton
                    pendingText="Deleting…"
                    className="rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700"
                  >
                    Confirm delete
                  </SubmitButton>
                </form>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50"
              >
                Delete poll
              </button>
            )}
          </div>
        </div>
      ) : null}

      {tab === "invites" ? (
        <div className="mt-5 space-y-4">
          <form action={createInvite} className="flex flex-col gap-2 sm:flex-row">
            <input type="hidden" name="slug" value={poll.slug} />
            <input
              name="email"
              type="email"
              placeholder="Optional: email to send invite directly"
              className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <SubmitButton
              pendingText="Creating link…"
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
            >
              Create invite link
            </SubmitButton>
          </form>

          {inviteToken ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
              <p className="text-xs font-medium text-emerald-800">New invite link (copy now):</p>
              <input
                readOnly
                value={`${origin}/invite/${inviteToken}`}
                onFocus={(event) => event.target.select()}
                className="mt-1.5 w-full rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs text-slate-700"
              />
            </div>
          ) : null}

          {poll.invites.length === 0 ? (
            <p className="text-xs text-slate-400">No invite links generated yet.</p>
          ) : (
            <ul className="space-y-2">
              {poll.invites.map((invite) => (
                <li
                  key={invite.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs"
                >
                  <div>
                    <span
                      className={`mr-2 inline-block rounded-full px-2 py-0.5 font-semibold ${
                        invite.status === "Pending"
                          ? "bg-amber-50 text-amber-700"
                          : invite.status === "Used"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {invite.status}
                    </span>
                    <span className="text-slate-500">
                      {invite.email ? `${invite.email} · ` : ""}
                      Created {new Date(invite.createdAt).toLocaleDateString("en-US")}
                    </span>
                  </div>
                  {invite.status === "Pending" ? (
                    <form action={revokeInvite}>
                      <input type="hidden" name="slug" value={poll.slug} />
                      <input type="hidden" name="inviteId" value={invite.id} />
                      <SubmitButton
                        pendingText="Revoking…"
                        spinnerSize="xs"
                        className="font-semibold text-red-600 hover:text-red-800"
                      >
                        Revoke
                      </SubmitButton>
                    </form>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}

      {tab === "moderation" ? (
        <div className="mt-5 space-y-5">
          {poll.members.length > 0 ? (
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Member reminder settings
              </p>
              <ul className="mt-2 space-y-2">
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
            </div>
          ) : null}

          {poll.answers.length ? (
            <div className="space-y-2">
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
            <div className="space-y-2">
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
            <div className="space-y-2">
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
            <div className="space-y-2">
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
        </div>
      ) : null}

      {tab === "organize" ? (
        <div className="mt-5 space-y-6">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Collection</p>
            <form action={setPollCollection} className="mt-2 flex flex-wrap gap-2">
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
          </div>

          <div className="border-t border-slate-100 pt-5">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Recurring schedule</p>
            <form action={createRecurringPoll} className="mt-2 flex flex-wrap gap-2">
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
              <ul className="mt-3 space-y-2">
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
          </div>

          <div className="border-t border-slate-100 pt-5">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Save as template</p>
            <form action={saveTemplate} className="mt-2 flex flex-col gap-2 sm:flex-row">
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
          </div>
        </div>
      ) : null}
    </section>
  );
}
