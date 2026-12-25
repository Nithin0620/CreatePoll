import Link from "next/link";
import { duplicatePoll } from "@/app/actions/polls";
import SubmitButton from "@/components/SubmitButton";

function shortDate(value) {
  if (!value) return "No deadline";

  return new Date(value).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function PollCard({ poll, allowDuplicate = false }) {
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-medium ${
              poll.status === "OPEN"
                ? "bg-emerald-50 text-emerald-700"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {poll.status === "OPEN" ? "Active" : "Closed"}
          </span>
          {poll.collectionName ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: poll.collectionColor || "#6366f1" }}
              />
              {poll.collectionName}
            </span>
          ) : null}
        </div>
        <span className="shrink-0 text-xs text-slate-400">{shortDate(poll.closesAt || poll.closedAt)}</span>
      </div>

      <Link
        href={`/p/${poll.slug}`}
        className="block text-base font-semibold text-slate-900 hover:text-indigo-600"
      >
        {poll.question}
      </Link>

      <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
        <span>
          {poll.voteCount} {poll.voteCount === 1 ? "vote" : "votes"} · {poll.optionCount} options
        </span>
        {allowDuplicate ? (
          <form action={duplicatePoll}>
            <input type="hidden" name="slug" value={poll.slug} />
            <SubmitButton
              pendingText="Duplicating…"
              spinnerSize="xs"
              className="font-medium text-indigo-600 hover:text-indigo-800"
            >
              Duplicate
            </SubmitButton>
          </form>
        ) : (
          <span>{poll.creatorName ? `by ${poll.creatorName}` : ""}</span>
        )}
      </div>
    </article>
  );
}
