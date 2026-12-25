"use client";

import { useRef, useState, useSyncExternalStore } from "react";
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
  const values = Array.isArray(list) && list.length >= 2 ? list.map(String) : ["", ""];
  return values.map((value, index) => ({ id: `opt-${index + 1}`, value }));
}

function initialSlotsFrom(template) {
  const list = template?.payload?.slots;
  const values =
    Array.isArray(list) && list.length >= 2
      ? list.map((slot) => {
          const raw = typeof slot === "string" ? slot : slot?.start;
          const date = raw ? new Date(raw) : null;
          return date && !Number.isNaN(date.getTime()) ? date.toISOString().slice(0, 16) : "";
        })
      : ["", ""];
  return values.map((value, index) => ({ id: `slot-${index + 1}`, value }));
}

function formatPreviewSlot(value) {
  if (!value) return "Pick a date & time";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function CreatePollForm({ error, collections = [], initialTemplate = null }) {
  const nextRowId = useRef(100);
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
  const [anonymous, setAnonymous] = useState(false);
  const [clientError, setClientError] = useState("");
  const timezoneOffset = useSyncExternalStore(
    emptySubscribe,
    () => new Date().getTimezoneOffset(),
    () => 0,
  );

  function nextId(prefix) {
    nextRowId.current += 1;
    return `${prefix}-${nextRowId.current}`;
  }

  function updateOption(id, value) {
    setClientError("");
    setOptions((current) => current.map((row) => (row.id === id ? { ...row, value } : row)));
  }

  function addOptionRow() {
    if (options.length >= 20) return;
    setOptions((current) => [...current, { id: nextId("opt"), value: "" }]);
  }

  function removeOption(id) {
    setOptions((current) => (current.length > 2 ? current.filter((row) => row.id !== id) : current));
  }

  function updateSlot(id, value) {
    setClientError("");
    setSlots((current) => current.map((row) => (row.id === id ? { ...row, value } : row)));
  }

  function addSlotRow() {
    if (slots.length >= 20) return;
    setSlots((current) => [...current, { id: nextId("slot"), value: "" }]);
  }

  function removeSlot(id) {
    setSlots((current) => (current.length > 2 ? current.filter((row) => row.id !== id) : current));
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

  function handleSubmit(event) {
    const trimmedQuestion = question.trim();
    if (trimmedQuestion.length < 3) {
      event.preventDefault();
      setClientError("Question must be at least 3 characters.");
      return;
    }

    if (["SINGLE", "MULTIPLE", "RANKED", "RATING"].includes(type)) {
      const filled = options.map((row) => row.value.trim()).filter(Boolean);
      const unique = new Set(filled.map((item) => item.toLowerCase()));
      if (filled.length < 2) {
        event.preventDefault();
        setClientError("Add at least 2 options.");
        return;
      }
      if (unique.size !== filled.length) {
        event.preventDefault();
        setClientError("Options must be unique.");
        return;
      }
    }

    if (type === "DATE_TIME") {
      const filledSlots = slots.map((row) => row.value.trim()).filter(Boolean);
      if (filledSlots.length < 2) {
        event.preventDefault();
        setClientError("Add at least 2 time slots.");
      }
    }
  }

  const displayError = clientError || error;
  const activeType = TYPES.find((item) => item.value === type) ?? TYPES[0];
  const previewOptions =
    type === "YES_NO_MAYBE"
      ? ["Yes", "No", "Maybe"]
      : type === "DATE_TIME"
        ? slots.map((slot, index) =>
            slot.value ? formatPreviewSlot(slot.value) : `Time slot ${index + 1}`,
          )
        : options.map((option, index) => option.value.trim() || `Option ${index + 1}`);

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[1.25fr_0.75fr]">
      <form action={createPoll} onSubmit={handleSubmit} className="space-y-7">
        <input type="hidden" name="timezoneOffsetMinutes" value={timezoneOffset} />
        {displayError ? (
          <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{displayError}</p>
        ) : null}

        <div>
          <div className="mb-2 flex items-center justify-between">
            <label htmlFor="question" className="text-sm font-medium text-slate-700">
              Your question
            </label>
            <span className="text-xs text-slate-400">{question.length}/200</span>
          </div>
          <input
            id="question"
            name="question"
            required
            minLength={3}
            maxLength={200}
            value={question}
            onChange={(event) => {
              setClientError("");
              setQuestion(event.target.value);
            }}
            placeholder="Where should we go this weekend?"
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-lg text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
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
                  onChange={() => {
                    setClientError("");
                    setType(item.value);
                  }}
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
                <div key={slot.id} className="flex items-center gap-2">
                  <input
                    name="slots"
                    type="datetime-local"
                    value={slot.value}
                    onChange={(event) => updateSlot(slot.id, event.target.value)}
                    required
                    className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-slate-900"
                  />
                  {slots.length > 2 ? (
                    <button
                      type="button"
                      onClick={() => removeSlot(slot.id)}
                      aria-label={`Remove slot ${index + 1}`}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm text-slate-500 hover:bg-slate-100 hover:text-slate-800"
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
                onClick={addSlotRow}
                className="mt-3 text-sm font-medium text-indigo-600 hover:text-indigo-800"
              >
                + Add time slot
              </button>
            ) : null}
          </div>
        ) : (
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-medium text-slate-700">Options</span>
              <span className="text-xs text-slate-400">Press Enter to add another</span>
            </div>
            <div className="space-y-2">
              {options.map((option, index) => (
                <div key={option.id} className="flex items-center gap-2">
                  <input
                    name="options"
                    value={option.value}
                    onChange={(event) => updateOption(option.id, event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        addOptionRow();
                      }
                    }}
                    required
                    maxLength={120}
                    placeholder={`Option ${index + 1}`}
                    className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                  {options.length > 2 ? (
                    <button
                      type="button"
                      onClick={() => removeOption(option.id)}
                      aria-label={`Remove option ${index + 1}`}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm text-slate-500 hover:bg-slate-100 hover:text-slate-800"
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
                onClick={addOptionRow}
                className="mt-3 text-sm font-medium text-indigo-600 hover:text-indigo-800"
              >
                + Add option
              </button>
            ) : null}
          </div>
        )}

        <details className="rounded-xl border border-slate-200 bg-white px-4 py-3">
          <summary className="cursor-pointer text-sm font-medium text-slate-700">
            Advanced settings
          </summary>

          <div className="mt-4 space-y-5 border-t border-slate-100 pt-4">
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                Access & privacy
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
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
              </div>
              <div className="mt-3 grid gap-2 text-sm text-slate-700 sm:grid-cols-2">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    name="requireSignIn"
                    checked={requireSignIn}
                    disabled={visibility === "RESTRICTED"}
                    onChange={(event) => setRequireSignIn(event.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Require Google sign-in
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    name="anonymous"
                    checked={anonymous}
                    onChange={(event) => setAnonymous(event.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Anonymous votes and comments
                </label>
              </div>
              {visibility === "RESTRICTED" ? (
                <p className="mt-2 text-xs text-slate-500">
                  You can create invite links after the poll is created.
                </p>
              ) : null}
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                Voting rules
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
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
              </div>
              <div className="mt-3 grid gap-2 text-sm text-slate-700 sm:grid-cols-2">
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
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                Results & decision
              </p>
              <div>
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
              <div className="mt-3 grid gap-2 text-sm text-slate-700 sm:grid-cols-2">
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
                  <input type="checkbox" name="groupDecision" className="rounded border-slate-300" />
                  Record automatic decision when closed
                </label>
              </div>
            </div>
          </div>
        </details>

        <SubmitButton
          pendingText="Creating poll…"
          className="w-full rounded-xl bg-slate-900 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-500"
        >
          Create and share
        </SubmitButton>
      </form>

      <aside className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:sticky lg:top-24">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
            Voter preview
          </span>
          <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-[11px] font-medium text-indigo-700">
            {activeType.label}
          </span>
          {anonymous ? (
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
              Anonymous
            </span>
          ) : null}
          {!requireSignIn && visibility === "PUBLIC" ? (
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700">
              Guest voting
            </span>
          ) : null}
        </div>

        <h2 className="mt-4 text-xl font-semibold leading-snug text-slate-900">
          {question.trim() || "Your question will appear here"}
        </h2>

        <div className="mt-5 space-y-2">
          {type === "OPEN" ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center text-xs text-slate-400">
              Voters will type a short answer here
            </div>
          ) : (
            previewOptions.map((label, index) => (
              <div
                key={index}
                className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-700"
              >
                <span className="truncate">{label}</span>
                {type === "RANKED" ? (
                  <span className="text-xs font-semibold text-slate-400">#{index + 1}</span>
                ) : type === "RATING" ? (
                  <span className="text-xs text-slate-400">1–{scaleMax}</span>
                ) : null}
              </div>
            ))
          )}
        </div>

        <p className="mt-4 text-xs text-slate-400">
          {hideResults ? "Results hidden until reveal." : "Results appear as votes arrive."}
        </p>
      </aside>
    </div>
  );
}
