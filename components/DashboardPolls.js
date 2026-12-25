"use client";

import { useState } from "react";
import PollCard from "@/components/PollCard";

const TABS = [
  { id: "active", label: "Active" },
  { id: "closed", label: "Closed" },
  { id: "participated", label: "Voted in" },
  { id: "all", label: "All" },
];

export default function DashboardPolls({ active, closed, participated, collections }) {
  const [tab, setTab] = useState("active");
  const [query, setQuery] = useState("");
  const [collectionId, setCollectionId] = useState("");

  const allOwnedIds = new Set([...active, ...closed].map((poll) => poll.id));
  const uniqueParticipated = participated.filter((poll) => !allOwnedIds.has(poll.id));
  const allPolls = [...active, ...closed, ...uniqueParticipated];

  const source =
    tab === "active"
      ? active
      : tab === "closed"
        ? closed
        : tab === "participated"
          ? participated
          : allPolls;

  const normalizedQuery = query.trim().toLowerCase();
  const filtered = source.filter((poll) => {
    if (collectionId && poll.collectionId !== collectionId) return false;
    if (normalizedQuery && !poll.question.toLowerCase().includes(normalizedQuery)) return false;
    return true;
  });

  const counts = {
    active: active.length,
    closed: closed.length,
    participated: participated.length,
    all: allPolls.length,
  };

  const emptyMessage =
    normalizedQuery || collectionId
      ? "No polls match your filters."
      : tab === "active"
        ? "No active polls. Create one in ten seconds."
        : tab === "closed"
          ? "Closed polls will appear here."
          : tab === "participated"
            ? "Polls you participate in will appear here."
            : "No polls yet.";

  return (
    <section className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                tab === item.id
                  ? "bg-slate-900 text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
              }`}
            >
              {item.label} ({counts[item.id]})
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search polls…"
            aria-label="Search polls"
            className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm sm:w-48"
          />
          {collections.length > 0 ? (
            <select
              value={collectionId}
              onChange={(event) => setCollectionId(event.target.value)}
              aria-label="Filter by collection"
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
            >
              <option value="">All collections</option>
              {collections.map((collection) => (
                <option key={collection.id} value={collection.id}>
                  {collection.name}
                </option>
              ))}
            </select>
          ) : null}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-white px-6 py-10 text-center text-sm text-slate-400">
          {emptyMessage}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((poll) => (
            <PollCard key={poll.id} poll={poll} allowDuplicate={allOwnedIds.has(poll.id)} />
          ))}
        </div>
      )}
    </section>
  );
}
