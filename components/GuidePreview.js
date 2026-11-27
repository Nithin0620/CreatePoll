"use client";

import { useState } from "react";
import { formatSlot } from "@/lib/datetime";

const TYPES = [
  { value: "SINGLE", label: "Single", hint: "One answer" },
  { value: "MULTIPLE", label: "Multiple", hint: "Several answers" },
  { value: "DATE_TIME", label: "Date / time", hint: "Best slot" },
  { value: "RANKED", label: "Ranked", hint: "Order favorites" },
  { value: "RATING", label: "Rating", hint: "Score options" },
  { value: "YES_NO_MAYBE", label: "Yes / No / Maybe", hint: "Quick signal" },
  { value: "OPEN", label: "Open", hint: "Written answer" },
];

const QUESTIONS = {
  SINGLE: "Where should we go this weekend?",
  MULTIPLE: "Which skills should we focus on next?",
  DATE_TIME: "When should we run the planning session?",
  RANKED: "Rank next quarter's priorities.",
  RATING: "How strong is each proposal?",
  YES_NO_MAYBE: "Can you join the team dinner?",
  OPEN: "What should we improve first?",
};

const OPTIONS = {
  SINGLE: ["Goa", "Manali", "Pondicherry"],
  MULTIPLE: ["Writing", "Design", "Testing", "Documentation"],
  DATE_TIME: ["2026-12-05T10:00:00Z", "2026-12-05T16:00:00Z", "2026-12-06T10:00:00Z"],
  RANKED: ["Onboarding", "Performance", "Mobile", "Reporting"],
  RATING: ["Idea A", "Idea B", "Idea C"],
  YES_NO_MAYBE: ["Yes", "No", "Maybe"],
  OPEN: ["Answer"],
};

const RESULT_VALUES = [18, 12, 8, 5];
const LABELS = Object.fromEntries(TYPES.map((type) => [type.value, type.label]));
const FIXED_TYPES = new Set(["YES_NO_MAYBE", "OPEN"]);
const PICK_TYPES = new Set(["SINGLE", "YES_NO_MAYBE"]);
const CHECK_TYPES = new Set(["MULTIPLE", "DATE_TIME"]);

function inputValue(value, type) {
  if (type !== "DATE_TIME") return value;
  return String(value).slice(0, 16);
}

function formValue(value, type) {
  if (type !== "DATE_TIME") return value;
  return value.length === 16 ? `${value}:00Z` : value;
}

function optionText(value, type) {
  if (type === "DATE_TIME") return formatSlot(value, "UTC");
  return value;
}

function resultText(index, type, scaleMax) {
  if (type === "RANKED") return `${4 - (index % 4)} pts`;
  if (type === "RATING") return `${(scaleMax - index * 0.4).toFixed(1)}/${scaleMax}`;
  return `${RESULT_VALUES[index % RESULT_VALUES.length]} votes`;
}

function toggleClass(active) {
  return `flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left text-xs transition ${
    active
      ? "border-indigo-400 bg-indigo-50 text-indigo-950"
      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
  }`;
}

function SettingToggle({ label, hint, checked, onChange }) {
  return (
    <button type="button" onClick={() => onChange(!checked)} aria-pressed={checked} className={toggleClass(checked)}>
      <span>
        <span className="block font-semibold">{label}</span>
        {hint ? <span className="mt-0.5 block text-[11px] text-slate-400">{hint}</span> : null}
      </span>
      <span className={`relative h-5 w-9 shrink-0 rounded-full transition ${checked ? "bg-indigo-600" : "bg-slate-200"}`}>
        <span
          className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${
            checked ? "left-[18px]" : "left-0.5"
          }`}
        />
      </span>
    </button>
  );
}

export default function GuidePreview() {
  const [type, setType] = useState("SINGLE");
  const [question, setQuestion] = useState(QUESTIONS.SINGLE);
  const [options, setOptions] = useState([...OPTIONS.SINGLE]);
  const [scaleMax, setScaleMax] = useState(5);
  const [view, setView] = useState("ballot");
  const [selected, setSelected] = useState("Goa");
  const [multi, setMulti] = useState([]);
  const [rating, setRating] = useState(4);
  const [answer, setAnswer] = useState("");
  const [restricted, setRestricted] = useState(false);
  const [anonymous, setAnonymous] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [allowChange, setAllowChange] = useState(false);
  const [groupDecision, setGroupDecision] = useState(true);

  function selectType(nextType) {
    setType(nextType);
    setQuestion(QUESTIONS[nextType]);
    setOptions([...OPTIONS[nextType]]);
    setView("ballot");
    setSelected("");
    setMulti([]);
    setRating(4);
    setAnswer("");
  }

  function updateOption(index, value) {
    setOptions((current) => current.map((option, i) => (i === index ? formValue(value, type) : option)));
  }

  function toggleMulti(value) {
    setMulti((current) =>
      current.includes(value)
        ? current.filter((item) => item !== value)
        : current.length < 2
          ? [...current, value]
          : current,
    );
  }

  function resetPreview() {
    setType("SINGLE");
    setQuestion(QUESTIONS.SINGLE);
    setOptions([...OPTIONS.SINGLE]);
    setScaleMax(5);
    setView("ballot");
    setSelected("");
    setMulti([]);
    setRating(4);
    setAnswer("");
    setRestricted(false);
    setAnonymous(false);
    setHidden(false);
    setAllowChange(false);
    setGroupDecision(true);
  }

  const previewOptions = options.length ? options : OPTIONS[type];
  const maxResult = Math.max(...RESULT_VALUES);

  return (
    <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-900/10">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-950 px-5 py-4 text-white sm:px-7">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-lime-300">Live preview</p>
          <p className="mt-1 text-sm text-slate-400">Change a setting and watch the voter view update.</p>
        </div>
        <button
          type="button"
          onClick={resetPreview}
          className="rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
        >
          Reset preview
        </button>
      </div>

      <div className="grid gap-8 p-5 sm:p-7 lg:grid-cols-[.88fr_1.12fr]">
        <div className="space-y-6">
          <div>
            <label htmlFor="guideQuestion" className="mb-2 block text-xs font-semibold text-slate-600">
              Question
            </label>
            <input
              id="guideQuestion"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              maxLength={120}
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div>
            <span className="mb-2 block text-xs font-semibold text-slate-600">Poll type</span>
            <div className="grid grid-cols-2 gap-2">
              {TYPES.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  aria-pressed={type === item.value}
                  onClick={() => selectType(item.value)}
                  className={`rounded-xl border px-3 py-2.5 text-left transition ${
                    type === item.value
                      ? "border-indigo-500 bg-indigo-50 text-indigo-950"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                  }`}
                >
                  <span className="block text-xs font-semibold">{item.label}</span>
                  <span className="mt-0.5 block text-[11px] text-slate-400">{item.hint}</span>
                </button>
              ))}
            </div>
          </div>

          {FIXED_TYPES.has(type) ? null : (
            <div>
              <span className="mb-2 block text-xs font-semibold text-slate-600">
                {type === "DATE_TIME" ? "Time slots" : "Options"}
              </span>
              <div className="space-y-2">
                {previewOptions.map((option, index) => (
                  <input
                    key={index}
                    type={type === "DATE_TIME" ? "datetime-local" : "text"}
                    value={inputValue(option, type)}
                    onChange={(event) => updateOption(index, event.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                ))}
              </div>
            </div>
          )}

          {type === "RATING" ? (
            <div>
              <label htmlFor="guideScale" className="mb-2 block text-xs font-semibold text-slate-600">
                Rating scale
              </label>
              <select
                id="guideScale"
                value={scaleMax}
                onChange={(event) => setScaleMax(Number(event.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value={5}>1 to 5</option>
                <option value={10}>1 to 10</option>
              </select>
            </div>
          ) : null}

          <div className="space-y-2">
            <span className="block text-xs font-semibold text-slate-600">Settings</span>
            <SettingToggle
              label="Invite only"
              hint="Restricted voters"
              checked={restricted}
              onChange={setRestricted}
            />
            <SettingToggle
              label="Anonymous"
              hint="Hide voter identities"
              checked={anonymous}
              onChange={setAnonymous}
            />
            <SettingToggle
              label="Hide results"
              hint="Reveal when you choose"
              checked={hidden}
              onChange={(next) => {
                setHidden(next);
                if (next) setView("ballot");
              }}
            />
            <SettingToggle
              label="Allow vote changes"
              hint="Edit a submitted answer"
              checked={allowChange}
              onChange={setAllowChange}
            />
            <SettingToggle
              label="Group decision"
              hint="Record the winner at close"
              checked={groupDecision}
              onChange={setGroupDecision}
            />
          </div>
        </div>

        <div className="lg:sticky lg:top-6 lg:self-start">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                <span className="rounded-full bg-indigo-100 px-2.5 py-1 text-[11px] font-semibold text-indigo-700">
                  {LABELS[type]}
                </span>
                <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600">
                  {restricted ? "Invite only" : "Anyone with the link"}
                </span>
                {anonymous ? (
                  <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600">
                    Anonymous
                  </span>
                ) : null}
              </div>
              <div className="flex rounded-lg bg-white p-1 shadow-sm">
                {["ballot", "results"].map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setView(mode)}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold capitalize transition ${
                      view === mode ? "bg-slate-900 text-white" : "text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="text-xl font-semibold leading-snug text-slate-950">
                {question || "Your question"}
              </h3>
              <p className="mt-1 text-xs text-slate-400">Created by You · Closes in 2 days</p>

              {view === "results" && hidden ? (
                <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4">
                  <p className="text-sm font-semibold text-amber-900">Results are hidden.</p>
                  <p className="mt-1 text-xs text-amber-700">
                    Voters cannot see the tally until you reveal it or the reveal condition is met.
                  </p>
                  <button
                    type="button"
                    onClick={() => setHidden(false)}
                    className="mt-3 rounded-lg bg-amber-900 px-3 py-2 text-xs font-semibold text-white"
                  >
                    Simulate reveal
                  </button>
                </div>
              ) : null}

              {view === "results" && !hidden ? (
                <div className="mt-6 space-y-4">
                  {type === "OPEN" ? (
                    previewOptions.map((option, index) => (
                      <div key={index} className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">
                        {index === 0 ? "Try a longer weekend with one base city." : `Idea ${index + 1}: ${option}`}
                      </div>
                    ))
                  ) : (
                    previewOptions.map((option, index) => {
                      const value = RESULT_VALUES[index % RESULT_VALUES.length];
                      return (
                        <div key={index}>
                          <div className="mb-1 flex justify-between text-sm">
                            <span className="text-slate-700">{optionText(option, type)}</span>
                            <span className="font-semibold text-slate-900">{resultText(index, type, scaleMax)}</span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-sky-400"
                              style={{ width: `${(value / maxResult) * 100}%` }}
                            />
                          </div>
                        </div>
                      );
                    })
                  )}
                  {groupDecision ? (
                    <div className="rounded-xl bg-indigo-50 px-4 py-3 text-xs font-semibold text-indigo-800">
                      Decision recorded: {optionText(previewOptions[0], type)}
                    </div>
                  ) : null}
                </div>
              ) : null}

              {view === "ballot" ? (
                <div className="mt-6 space-y-3">
                  {previewOptions.map((option, index) => {
                    const label = optionText(option, type);

                    if (PICK_TYPES.has(type)) {
                      return (
                        <button
                          key={index}
                          type="button"
                          onClick={() => setSelected(label)}
                          className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-sm transition ${
                            selected === label
                              ? "border-indigo-500 bg-indigo-50 text-indigo-950"
                              : "border-slate-200 text-slate-700 hover:border-slate-300"
                          }`}
                        >
                          <span
                            className={`h-4 w-4 shrink-0 rounded-full border ${
                              selected === label ? "border-4 border-indigo-600" : "border-slate-300"
                            }`}
                          />
                          {label}
                        </button>
                      );
                    }

                    if (CHECK_TYPES.has(type)) {
                      const checked = multi.includes(label);
                      return (
                        <button
                          key={index}
                          type="button"
                          onClick={() => toggleMulti(label)}
                          className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-sm transition ${
                            checked
                              ? "border-indigo-500 bg-indigo-50 text-indigo-950"
                              : "border-slate-200 text-slate-700 hover:border-slate-300"
                          }`}
                        >
                          <span
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                              checked ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-300"
                            }`}
                          >
                            {checked ? "x" : ""}
                          </span>
                          {label}
                        </button>
                      );
                    }

                    if (type === "RANKED") {
                      return (
                        <div key={index} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-3 py-2.5 text-sm">
                          <span className="text-slate-700">{label}</span>
                          <span className="rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-600">
                            Rank {index + 1}
                          </span>
                        </div>
                      );
                    }

                    if (type === "RATING") {
                      return (
                        <div key={index} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-3 py-2.5 text-sm">
                          <span className="text-slate-700">{label}</span>
                          <span className="text-xs font-semibold text-slate-500">{rating} / {scaleMax}</span>
                        </div>
                      );
                    }

                    return null;
                  })}

                  {type === "RATING" ? (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {Array.from({ length: scaleMax }, (_, index) => index + 1).map((score) => (
                        <button
                          key={score}
                          type="button"
                          onClick={() => setRating(score)}
                          className={`h-9 w-9 rounded-lg text-xs font-bold transition ${
                            rating === score ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                          }`}
                        >
                          {score}
                        </button>
                      ))}
                    </div>
                  ) : null}

                  {type === "OPEN" ? (
                    <textarea
                      value={answer}
                      onChange={(event) => setAnswer(event.target.value)}
                      rows={3}
                      placeholder="Write a short answer"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                    />
                  ) : null}

                  <button
                    type="button"
                    className="w-full cursor-default rounded-xl bg-slate-950 px-4 py-3 text-sm font-semibold text-white"
                  >
                    Submit vote
                  </button>
                </div>
              ) : null}

              <div className="mt-5 border-t border-slate-100 pt-4 text-xs leading-5 text-slate-500">
                {allowChange ? "Voters can update their answer while open. " : "One vote per person. "}
                {groupDecision ? "A decision is recorded at close. " : ""}
                {CHECK_TYPES.has(type) ? "Choose up to two options. " : ""}
                {restricted ? "Invite link required." : "Link is public."}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
