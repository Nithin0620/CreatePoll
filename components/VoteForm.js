"use client";

import Script from "next/script";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { castVote } from "@/app/actions/polls";
import LoadingSpinner from "@/components/LoadingSpinner";
import LocalSlot from "@/components/LocalSlot";

function SubmitButton({ disabled, label }) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={disabled || pending}
      aria-busy={pending}
      className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
    >
      {pending ? (
        <>
          <LoadingSpinner size="sm" />
          <span>Submitting…</span>
        </>
      ) : (
        label
      )}
    </button>
  );
}

function optionText(option, type) {
  return type === "DATE_TIME" ? <LocalSlot value={option.value} /> : option.label;
}

function initialOrder(poll) {
  const ids = poll.options.map((option) => option.id);
  if (!poll.myRanks) return ids;
  return [...ids].sort((a, b) => (poll.myRanks[a] ?? 999) - (poll.myRanks[b] ?? 999));
}

export default function VoteForm({ poll, action = castVote, label = "Submit vote" }) {
  const type = poll.type;
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const [state, formAction] = useActionState(action, null);
  const [selected, setSelected] = useState(poll.myOptionIds ?? []);
  const [orderedIds, setOrderedIds] = useState(() => initialOrder(poll));
  const [dragIndex, setDragIndex] = useState(null);
  const [scores, setScores] = useState(
    poll.myScores ?? Object.fromEntries(poll.options.map((option) => [option.id, poll.scaleMax])),
  );
  const [answer, setAnswer] = useState(poll.myTextValues?.[0] ?? "");
  const singleChoice = type === "SINGLE" || type === "YES_NO_MAYBE";
  const countType = ["SINGLE", "MULTIPLE", "DATE_TIME", "YES_NO_MAYBE"].includes(type);
  const allOptionIds = poll.options.map((option) => option.id);
  const optionById = new Map(poll.options.map((option) => [option.id, option]));

  function toggle(id) {
    setSelected((current) => {
      if (singleChoice) return [id];

      if (current.includes(id)) {
        return current.filter((item) => item !== id);
      }

      return current.length < poll.maxSelections ? [...current, id] : current;
    });
  }

  function moveRank(fromIndex, toIndex) {
    if (toIndex < 0 || toIndex >= orderedIds.length || fromIndex === toIndex) return;
    setOrderedIds((current) => {
      const next = [...current];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  }

  const scoresReady = allOptionIds.every(
    (id) => Number.isInteger(scores[id]) && scores[id] >= 1 && scores[id] <= poll.scaleMax,
  );

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="slug" value={poll.slug} />

      {state?.error ? (
        <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{state.error}</p>
      ) : null}
      {state?.ok ? (
        <p className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{state.message}</p>
      ) : null}

      {siteKey ? (
        <div>
          <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" strategy="afterInteractive" />
          <div className="cf-turnstile" data-sitekey={siteKey} />
        </div>
      ) : null}

      {countType ? (
        <>
          {selected.map((id) => (
            <input key={id} type="hidden" name="optionIds" value={id} />
          ))}
          <div className="space-y-2.5">
            {poll.options.map((option) => {
              const active = selected.includes(option.id);

              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => toggle(option.id)}
                  aria-pressed={active}
                  className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3.5 text-left text-base transition ${
                    active
                      ? "border-indigo-500 bg-indigo-50 text-indigo-950 shadow-xs"
                      : "border-slate-200 bg-white text-slate-800 hover:border-slate-400"
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center border ${
                      singleChoice ? "rounded-full" : "rounded"
                    } ${active ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-300"}`}
                  >
                    {active ? (
                      singleChoice ? (
                        <span className="h-2 w-2 rounded-full bg-white" />
                      ) : (
                        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 fill-none stroke-current stroke-2">
                          <path d="m3.5 8.5 3 3 6-6.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )
                    ) : null}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block">{optionText(option, type)}</span>
                    {option.addedBy ? (
                      <span className="mt-0.5 block text-xs text-slate-400">
                        Added by {option.addedBy}
                      </span>
                    ) : null}
                  </span>
                </button>
              );
            })}
          </div>
          {singleChoice ? null : (
            <p className="text-center text-xs text-slate-500">
              {selected.length} of {poll.maxSelections} max {poll.maxSelections === 1 ? "choice" : "choices"} selected
            </p>
          )}
          <SubmitButton disabled={selected.length === 0} label={label} />
        </>
      ) : null}

      {type === "RANKED" ? (
        <>
          {orderedIds.map((id, index) => (
            <div key={id} className="hidden">
              <input type="hidden" name="optionIds" value={id} />
              <input type="hidden" name="ranks" value={index + 1} />
            </div>
          ))}
          <p className="text-xs text-slate-500">
            Drag options or use arrows to order from your #1 choice down.
          </p>
          <div className="space-y-2.5">
            {orderedIds.map((id, index) => {
              const option = optionById.get(id);
              if (!option) return null;

              return (
                <div
                  key={id}
                  draggable
                  onDragStart={() => setDragIndex(index)}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={() => {
                    if (dragIndex !== null) moveRank(dragIndex, index);
                    setDragIndex(null);
                  }}
                  onDragEnd={() => setDragIndex(null)}
                  className={`flex items-center justify-between gap-3 rounded-xl border bg-white px-4 py-3 transition ${
                    dragIndex === index
                      ? "border-indigo-400 opacity-70"
                      : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
                      {index + 1}
                    </span>
                    <span className="truncate text-sm font-medium text-slate-800">
                      {option.label}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveRank(index, index - 1)}
                      disabled={index === 0}
                      aria-label={`Move ${option.label} up`}
                      className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-30"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      onClick={() => moveRank(index, index + 1)}
                      disabled={index === orderedIds.length - 1}
                      aria-label={`Move ${option.label} down`}
                      className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-30"
                    >
                      ↓
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          <SubmitButton disabled={orderedIds.length === 0} label={label} />
        </>
      ) : null}

      {type === "RATING" ? (
        <>
          {allOptionIds.map((id) => (
            <div key={id} className="hidden">
              <input type="hidden" name="optionIds" value={id} />
              <input type="hidden" name="scores" value={scores[id] ?? poll.scaleMax} />
            </div>
          ))}
          <div className="space-y-3">
            {poll.options.map((option) => {
              const current = scores[option.id] ?? poll.scaleMax;

              return (
                <div
                  key={option.id}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-3.5"
                >
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-slate-800">{option.label}</span>
                    <span className="text-xs font-semibold text-indigo-600">
                      {current} / {poll.scaleMax}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label={`Score for ${option.label}`}>
                    {Array.from({ length: poll.scaleMax }, (_, index) => index + 1).map((score) => {
                      const active = current === score;
                      return (
                        <button
                          key={score}
                          type="button"
                          onClick={() =>
                            setScores((prev) => ({
                              ...prev,
                              [option.id]: score,
                            }))
                          }
                          aria-pressed={active}
                          className={`h-9 min-w-9 flex-1 rounded-lg border text-xs font-semibold transition ${
                            active
                              ? "border-indigo-600 bg-indigo-600 text-white"
                              : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300"
                          }`}
                        >
                          {score}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
          <SubmitButton disabled={!scoresReady} label={label} />
        </>
      ) : null}

      {type === "OPEN" ? (
        <>
          <input type="hidden" name="optionIds" value={poll.options[0]?.id ?? ""} />
          <div>
            <textarea
              aria-label="Your answer"
              name="textValues"
              value={answer}
              onChange={(event) => setAnswer(event.target.value)}
              maxLength={500}
              rows={4}
              placeholder="Write your answer…"
              className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
            <p className="mt-1.5 text-right text-xs text-slate-400">{answer.length}/500</p>
          </div>
          <SubmitButton disabled={answer.trim().length === 0} label={label} />
        </>
      ) : null}
    </form>
  );
}
