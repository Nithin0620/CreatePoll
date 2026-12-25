"use client";

import { useState } from "react";

export default function NoticeBanner({ message, isError = false }) {
  const [dismissed, setDismissed] = useState(false);

  if (!message || dismissed) return null;

  function dismiss() {
    setDismissed(true);
    if (typeof window !== "undefined" && window.location.search) {
      window.history.replaceState(null, "", window.location.pathname);
    }
  }

  return (
    <div
      role="status"
      className={`flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm shadow-xs ${
        isError ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-800"
      }`}
    >
      <span>{message}</span>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss notice"
        className="rounded-md px-1.5 py-0.5 text-xs font-semibold opacity-70 hover:opacity-100"
      >
        ×
      </button>
    </div>
  );
}
