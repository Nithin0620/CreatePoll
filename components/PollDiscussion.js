"use client";

import { useOptimistic, useRef } from "react";
import { addComment } from "@/app/actions/privacy";
import SubmitButton from "@/components/SubmitButton";

export default function PollDiscussion({ slug, comments, canComment }) {
  const formRef = useRef(null);
  const [optimisticComments, addOptimisticComment] = useOptimistic(
    comments,
    (current, newBody) => [
      ...current,
      {
        id: `optimistic-${current.length}`,
        body: newBody,
        authorLabel: "You (posting…)",
      },
    ],
  );

  async function handleAction(formData) {
    const body = String(formData.get("body") ?? "").trim();
    if (!body) return;
    addOptimisticComment(body);
    formRef.current?.reset();
    await addComment(formData);
  }

  if (optimisticComments.length === 0 && !canComment) {
    return null;
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <h2 className="text-sm font-semibold text-slate-900">Discussion</h2>
      {optimisticComments.length ? (
        <ul className="mt-4 space-y-3">
          {optimisticComments.map((comment) => (
            <li key={comment.id} className="rounded-lg bg-slate-50 px-3 py-2">
              <div className="text-xs font-medium text-slate-500">{comment.authorLabel}</div>
              <p className="mt-1 text-sm text-slate-800">{comment.body}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-slate-400">No comments yet.</p>
      )}
      {canComment ? (
        <form ref={formRef} action={handleAction} className="mt-4 space-y-2">
          <input type="hidden" name="slug" value={slug} />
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
  );
}
