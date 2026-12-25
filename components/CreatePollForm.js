"use client";

import { useState, useSyncExternalStore } from "react";
import { createPoll } from "@/app/actions/polls";
import SubmitButton from "@/components/SubmitButton";

const TYPES = [
  { value: "SINGLE", label: "Single choice", hint: "Pick one option" },
  { value: "MULTIPLE", label: "Multiple choice", hint: "Pick several options" },
  { value: "DATE_TIME", label: "Date / time", hint: "Find a slot that works" },
  { value: "RANKED", label: "Ranked choice", hint: "Order your favorites" },
  { value: "RATING", label: "Rating", hint: "Score each option" },
  { value: "YES_NO_MAYBE", label: "Yes / No / Maybe", hint: "Fixed three answers" },
  { value: "OPEN", label: "Open answer", hint: "Collect short text answers" },
];

const emptySubscribe = () => () => {};

function initialOptionsFrom(template) {
  const list = template?.payload?.options;
  if (Array.isArray(list) && list.length >= 2) return list.map(String);
  return ["", ""];
}

function initialSlotsFrom(template) {
  const list = template?.payload?.slots;
  if (Array.isArray(list) && list.length >= 2) {
    return list.map((slot) => {
      const raw = typeof slot === "string" ? slot : slot?.start;
      const date = raw ? new Date(raw) : null;
      return date && !Number.isNaN(date.getTime()) ? date.toISOString().slice(0, 16) : "";
    });
  }
  return ["", ""];
}

export default function CreatePollForm({ error, collections = [], initialTemplate = null }) {
  const [question, setQuestion] = useState(
    initialTemplate?.payload?.question ?? initialTemplate?.name ?? "",
  );
  const [type, setType] = useState(initialTemplate?.type ?? "SINGLE");
  const [options, setOptions] = useState(() => initialOptionsFrom(initialTemplate));
  const [slots, setSlots] = useState(() => initialSlotsFrom(initialTemplate));
  const [scaleMax, setScaleMax] = useState(String(initialTemplate?.payload?.scaleMax ?? "5"));
  const [visibility, setVisibility] = useState("PUBLIC");
  const [hideResults, setHideResults] = useState(false);
  const [revealCondition, setRevealCondition] = useState("IMMEDIATE");
  const [requireSignIn, setRequireSignIn] = useState(true);
  const timezoneOffset = useSyncExternalStore(
    emptySubscribe,
    () => new Date().getTimezoneOffset(),
    () => 0,
  );

  function updateOption(index, value) {
    setOptions((current) => current.map((option, i) => (i === index ? value : option)));
  }

  function removeOption(index) {
    setOptions((current) => (current.length > 2 ? current.filter((_, i) => i !== index) : current));
  }

  function updateSlot(index, value) {
    setSlots((current) => current.map((slot, i) => (i === index ? value : slot)));
  }

  function removeSlot(index) {
    setSlots((current) => (current.length > 2 ? current.filter((_, i) => i !== index) : current));
  }

  function handleHideResultsChange(checked) {
    setHideResults(checked);
    if (checked && revealCondition === "IMMEDIATE") {
      setRevealCondition("CLOSED");
    } else if (!checked) {
      setRevealCondition("IMMEDIATE");
    }
  }

  function handleVisibilityChange(nextVisibility) {
    setVisibility(nextVisibility);
    if (nextVisibility === "RESTRICTED") {
      setRequireSignIn(true);
    } else if (revealCondition === "ALL_VOTED") {
      setRevealCondition(hideResults ? "CLOSED" : "IMMEDIATE");
    }
  }

  return (
    <form action={createPoll} className="space-y-7">
      <input type="hidden" name="timezoneOffsetMinutes" value={timezoneOffset} />
      {error ? (
        <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      ) : null}

      <div>
        <label htmlFor="question" className="mb-2 block text-sm font-medium text-slate-700">
          Your question
        </label>
        <input
          id="question"
          name="question"
          required
          minLength={3}
          maxLength={200}
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="Where should we go this weekend?"
          className="w-full rounded-xl border border-slate-300 px-4 py-3 text-lg text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
        />
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-medium text-slate-700">Poll type</legend>
        <div className="grid grid-cols-2 gap-3">
          {TYPES.map((item) => (
            <label
              key={item.value}
              className={`cursor-pointer rounded-xl border px-4 py-3 transition ${
                type === item.value
                  ? "border-indigo-500 bg-indigo-50"
                  : "border-slate-200 bg-white hover:border-slate-300"
              }`}
            >
              <input
                type="radio"
                name="type"
                value={item.value}
                checked={type === item.value}
                onChange={() => setType(item.value)}
                className="sr-only"
              />
              <span className="block text-sm font-semibold text-slate-900">{item.label}</span>
              <span className="block text-xs text-slate-500">{item.hint}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {type === "YES_NO_MAYBE" || type === "OPEN" ? (
        <p className="rounded-xl bg-slate-100 px-4 py-3 text-sm text-slate-600">
          {type === "YES_NO_MAYBE"
            ? "This poll uses fixed answers: Yes, No, and Maybe."
            : "Participants will submit short text answers."}
        </p>
      ) : type === "DATE_TIME" ? (
        <div>
          <span className="mb-2 block text-sm font-medium text-slate-700">
            Time slots (your local time)
          </span>
          <div className="space-y-2">
            {slots.map((slot, index) => (
              <div key={index} className="flex items-center gap-2">
                <input
                  name="slots"
                  type="datetime-local"
                  value={slot}
                  onChange={(event) => updateSlot(index, event.target.value)}
                  required
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 px-4 py-2.5 text-slate-900"
                />
                {slots.length > 2 ? (
                  <button
                    type="button"
                    onClick={() => removeSlot(index)}
                    aria-label={`Remove slot ${index + 1}`}
                    className="rounded-lg border border-slate-200 px-2.5 py-2 text-sm text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                  >
                    ×
                  </button>
                ) : null}
              </div>
            ))}
          </div>
          {slots.length < 20 ? (
            <button
              type="button"
              onClick={() => setSlots((current) => [...current, ""])}
              className="mt-3 text-sm font-medium text-indigo-600 hover:text-indigo-800"
            >
              + Add time slot
            </button>
          ) : null}
        </div>
      ) : (
        <div>
          <span className="mb-2 block text-sm font-medium text-slate-700">Options</span>
          <div className="space-y-2">
            {options.map((option, index) => (
              <div key={index} className="flex items-center gap-2">
                <input
                  name="options"
                  value={option}
                  onChange={(event) => updateOption(index, event.target.value)}
                  required
                  maxLength={120}
                  placeholder={`Option ${index + 1}`}
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 px-4 py-2.5 text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                />
                {options.length > 2 ? (
                  <button
                    type="button"
                    onClick={() => removeOption(index)}
                    aria-label={`Remove option ${index + 1}`}
                    className="rounded-lg border border-slate-200 px-2.5 py-2 text-sm text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                  >
                    ×
                  </button>
                ) : null}
              </div>
            ))}
          </div>
          {options.length < 20 ? (
            <button
              type="button"
              onClick={() => setOptions((current) => [...current, ""])}
              className="mt-3 text-sm font-medium text-indigo-600 hover:text-indigo-800"
            >
              + Add option
            </button>
          ) : null}
        </div>
      )}

      <details className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
        <summary className="cursor-pointer text-sm font-medium text-slate-700">
          Advanced settings
        </summary>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="closesAt" className="mb-1 block text-xs font-medium text-slate-600">
              Closes at
            </label>
            <input
              id="closesAt"
              name="closesAt"
              type="datetime-local"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
          </div>
          {type === "RATING" ? (
            <div>
              <label htmlFor="scaleMax" className="mb-1 block text-xs font-medium text-slate-600">
                Rating scale
              </label>
              <select
                id="scaleMax"
                name="scaleMax"
                value={scaleMax}
                onChange={(event) => setScaleMax(event.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="5">1 to 5</option>
                <option value="10">1 to 10</option>
              </select>
            </div>
          ) : null}
          {type === "MULTIPLE" || type === "DATE_TIME" ? (
            <div>
              <label htmlFor="maxSelections" className="mb-1 block text-xs font-medium text-slate-600">
                Max choices per vote
              </label>
              <select
                id="maxSelections"
                name="maxSelections"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {(type === "DATE_TIME" ? slots : options).map((_, index) => (
                  <option key={index} value={index + 1}>
                    {index + 1}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          {collections.length ? (
            <div>
              <label htmlFor="collectionId" className="mb-1 block text-xs font-medium text-slate-600">
                Collection
              </label>
              <select
                id="collectionId"
                name="collectionId"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">No collection</option>
                {collections.map((collection) => (
                  <option key={collection.id} value={collection.id}>
                    {collection.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          <div>
            <label htmlFor="visibility" className="mb-1 block text-xs font-medium text-slate-600">
              Who can vote
            </label>
            <select
              id="visibility"
              name="visibility"
              value={visibility}
              onChange={(event) => handleVisibilityChange(event.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="PUBLIC">Anyone with the link</option>
              <option value="RESTRICTED">Only invited members</option>
            </select>
          </div>
          <div>
            <label htmlFor="quorum" className="mb-1 block text-xs font-medium text-slate-600">
              Minimum votes (quorum)
            </label>
            <input
              id="quorum"
              name="quorum"
              type="number"
              min={1}
              max={10000}
              defaultValue={1}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="password" className="mb-1 block text-xs font-medium text-slate-600">
              Password (optional)
            </label>
            <input
              id="password"
              name="password"
              type="password"
              minLength={3}
              maxLength={100}
              placeholder="Leave blank for no password"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="revealCondition" className="mb-1 block text-xs font-medium text-slate-600">
              When to show results
            </label>
            <select
              id="revealCondition"
              name="revealCondition"
              value={revealCondition}
              onChange={(event) => setRevealCondition(event.target.value)}
              disabled={!hideResults}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-100"
            >
              <option value="IMMEDIATE" disabled={hideResults}>
                As votes arrive
              </option>
              <option value="ALL_VOTED" disabled={visibility !== "RESTRICTED"}>
                After everyone invited votes
              </option>
              <option value="CLOSED">When the poll closes</option>
              <option value="MANUAL">When I reveal them</option>
            </select>
          </div>
        </div>
        <div className="mt-4 grid gap-2 text-sm text-slate-700 sm:grid-cols-2">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              name="requireSignIn"
              checked={requireSignIn}
              disabled={visibility === "RESTRICTED"}
              onChange={(event) => setRequireSignIn(event.target.checked)}
              className="rounded border-slate-300"
            />
            Require Google sign-in to vote
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" name="anonymous" className="rounded border-slate-300" />
            Anonymous votes and comments
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              name="hideResults"
              checked={hideResults}
              onChange={(event) => handleHideResultsChange(event.target.checked)}
              className="rounded border-slate-300"
            />
            Hide results until reveal time
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" name="allowChange" className="rounded border-slate-300" />
            Allow voters to change their vote
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" name="allowAddOptions" className="rounded border-slate-300" />
            Let participants add options
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" name="allowComments" className="rounded border-slate-300" />
            Allow comments
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" name="groupDecision" className="rounded border-slate-300" />
            Record an automatic decision when closed
          </label>
        </div>
        {visibility === "RESTRICTED" ? (
          <p className="mt-3 text-xs text-slate-500">
            You can create invite links after the poll is created.
          </p>
        ) : null}
      </details>

      <SubmitButton
        pendingText="Creating poll…"
        className="w-full rounded-xl bg-slate-900 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-500"
      >
        Create and share
      </SubmitButton>
    </form>
  );
}
