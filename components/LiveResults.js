"use client";

import { useEffect, useState } from "react";

export default function LiveResults({
  slug,
  initialResults,
  initialVotes,
  initialRevealMessage,
  initialAnswers = [],
  initialAnnouncement = "",
  initialWinnerIds = [],
  type = "SINGLE",
  scaleMax = 5,
}) {
  const [results, setResults] = useState(initialResults);
  const [totalVotes, setTotalVotes] = useState(initialVotes);
  const [revealMessage, setRevealMessage] = useState(initialRevealMessage ?? "");
  const [answers, setAnswers] = useState(initialAnswers);
  const [announcement, setAnnouncement] = useState(initialAnnouncement);
  const [winnerIds, setWinnerIds] = useState(initialWinnerIds);
  const [isClosed, setIsClosed] = useState(false);
  const metric = (result) =>
    type === "RANKED" ? result.points : type === "RATING" ? result.average : result.count;
  const max = Math.max(1, ...results.map(metric));

  useEffect(() => {
    if (isClosed) return;
    let active = true;

    async function refresh() {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") {
        return;
      }

      try {
        const response = await fetch(`/api/polls/${slug}/results`, { cache: "no-store" });
        if (!response.ok) return;

        const data = await response.json();
        if (!active) return;

        if (data.status === "CLOSED") {
          setIsClosed(true);
        }

        if (!data.revealed) {
          setResults([]);
          setRevealMessage(data.revealMessage ?? "Results are hidden.");
          return;
        }

        setResults(data.results);
        setAnswers(data.answers ?? []);
        setAnnouncement(data.announcement ?? "");
        setWinnerIds(data.winnerIds ?? []);
        setTotalVotes(data.totalVotes);
      } catch {
        return;
      }
    }

    const interval = setInterval(refresh, 5000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [slug, isClosed]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-700">Results</h2>
        <span className="text-xs text-slate-400">
          {totalVotes} {totalVotes === 1 ? "vote" : "votes"}
        </span>
      </div>

      {announcement ? (
        <p className="rounded-lg bg-indigo-50 px-4 py-3 text-sm font-medium text-indigo-900">
          {announcement}
        </p>
      ) : null}

      {results.length === 0 && answers.length === 0 ? (
        <p className="rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-500">
          {revealMessage || "Results are hidden."}
        </p>
      ) : null}

      {results.map((result) => (
        <div key={result.id}>
          <div className="mb-1 flex items-center justify-between text-sm">
            <span className="text-slate-700">
              {result.label}
              {winnerIds.includes(result.id) ? (
                <span className="ml-2 text-xs font-medium text-indigo-600">Leading</span>
              ) : null}
            </span>
            <span className="font-medium text-slate-900">
              {type === "RATING"
                ? `${result.average}/${scaleMax}`
                : type === "RANKED"
                  ? `${result.points} pts`
                  : result.count}
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-indigo-500 transition-all duration-500"
              style={{ width: `${(metric(result) / max) * 100}%` }}
            />
          </div>
        </div>
      ))}

      {answers.length ? (
        <ul className="space-y-2">
          {answers.map((answer) => (
            <li key={answer.id} className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">
              {answer.textValue}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
