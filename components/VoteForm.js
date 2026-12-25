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

export default function VoteForm({ poll, action = castVote, label = "Submit vote" }) {
  const type = poll.type;
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const [state, formAction] = useActionState(action, null);
  const [selected, setSelected] = useState(poll.myOptionIds ?? []);
  const [ranks, setRanks] = useState(
    poll.myRanks ?? Object.fromEntries(poll.options.map((option, index) => [option.id, index + 1])),
  );
  const [scores, setScores] = useState(
    poll.myScores ?? Object.fromEntries(poll.options.map((option) => [option.id, poll.scaleMax])),
  );
  const [answer, setAnswer] = useState(poll.myTextValues?.[0] ?? "");
  const singleChoice = type === "SINGLE" || type === "YES_NO_MAYBE";
  const countType = ["SINGLE", "MULTIPLE", "DATE_TIME", "YES_NO_MAYBE"].includes(type);
  const allOptionIds = poll.options.map((option) => option.id);

  function toggle(id) {
    setSelected((current) => {
      if (singleChoice) return [id];

      if (current.includes(id)) {
        return current.filter((item) => item !== id);
      }

      return current.length < poll.maxSelections ? [...current, id] : current;
    });
  }

  const ranksReady =
    allOptionIds.length > 0 &&
    allOptionIds.every((id) => Number.isInteger(ranks[id]) && ranks[id] >= 1) &&
    new Set(allOptionIds.map((id) => ranks[id])).size === allOptionIds.length;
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
          <div className="space-y-3">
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
                      ? "border-indigo-500 bg-indigo-50 text-indigo-950"
                      : "border-slate-200 bg-white text-slate-800 hover:border-slate-400"
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center border ${
                      singleChoice ? "rounded-full" : "rounded"
                    } ${active ? "border-indigo-600 bg-indigo-600" : "border-slate-300"}`}
                  >
                    {active ? <span className="h-2 w-2 rounded-full bg-white" /> : null}
                  </span>
                  <span>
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
            <p className="text-center text-xs text-slate-400">
              Choose up to {poll.maxSelections} options.
            </p>
          )}
          <SubmitButton disabled={selected.length === 0} label={label} />
        </>
      ) : null}

      {type === "RANKED" ? (
        <>
          {allOptionIds.map((id) => (
            <input key={id} type="hidden" name="optionIds" value={id} />
          ))}
          <div className="space-y-3">
            {poll.options.map((option) => (
              <div
                key={option.id}
                className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 px-4 py-3"
              >
                <span className="text-sm text-slate-800">{option.label}</span>
                <select
                  aria-label={`Rank for ${option.label}`}
                  name="ranks"
                  value={ranks[option.id] ?? 1}
                  onChange={(event) =>
                    setRanks((current) => ({
                      ...current,
                      [option.id]: Number.parseInt(event.target.value, 10),
                    }))
                  }
                  className="rounded-lg border border-slate-300 px-2 py-1 text-sm"
                >
                  {poll.options.map((_, index) => (
                    <option key={index} value={index + 1}>
                      {index + 1}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
          <SubmitButton disabled={!ranksReady} label={label} />
        </>
      ) : null}

      {type === "RATING" ? (
        <>
          {allOptionIds.map((id) => (
            <input key={id} type="hidden" name="optionIds" value={id} />
          ))}
          <div className="space-y-3">
            {poll.options.map((option) => (
              <div
                key={option.id}
                className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 px-4 py-3"
              >
                <span className="text-sm text-slate-800">{option.label}</span>
                <select
                  aria-label={`Score for ${option.label}`}
                  name="scores"
                  value={scores[option.id] ?? poll.scaleMax}
                  onChange={(event) =>
                    setScores((current) => ({
                      ...current,
                      [option.id]: Number.parseInt(event.target.value, 10),
                    }))
                  }
                  className="rounded-lg border border-slate-300 px-2 py-1 text-sm"
                >
                  {Array.from({ length: poll.scaleMax }, (_, index) => index + 1).map((score) => (
                    <option key={score} value={score}>
                      {score}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
          <SubmitButton disabled={!scoresReady} label={label} />
        </>
      ) : null}

      {type === "OPEN" ? (
        <>
          <input type="hidden" name="optionIds" value={poll.options[0]?.id ?? ""} />
          <textarea
            aria-label="Your answer"
            name="textValues"
            value={answer}
            onChange={(event) => setAnswer(event.target.value)}
            maxLength={500}
            rows={4}
            placeholder="Your answer"
            className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm"
          />
          <SubmitButton disabled={answer.trim().length === 0} label={label} />
        </>
      ) : null}
    </form>
  );
}
