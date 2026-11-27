"use client";

import { useState } from "react";
import Image from "next/image";

export default function SharePanel({ url }) {
  const [copied, setCopied] = useState(false);
  const encoded = encodeURIComponent(url);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  async function share() {
    if (!navigator.share) {
      await copy();
      return;
    }

    try {
      await navigator.share({ title: "CreatePoll", url });
    } catch {
      return;
    }
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="mb-3 text-sm font-semibold text-slate-700">Share this poll</h2>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <input
          readOnly
          value={url}
          onFocus={(event) => event.target.select()}
          className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600"
        />
        <button
          type="button"
          onClick={copy}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          <span aria-live="polite">{copied ? "Copied" : "Copy link"}</span>
        </button>
        <button
          type="button"
          onClick={share}
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Share
        </button>
      </div>
      <div className="mt-3 flex flex-wrap gap-4 text-sm font-medium text-indigo-600">
        <a href={`https://wa.me/?text=${encoded}`} target="_blank" rel="noreferrer">
          WhatsApp
        </a>
        <a href={`https://twitter.com/intent/tweet?url=${encoded}`} target="_blank" rel="noreferrer">
          X
        </a>
      </div>
      <div className="mt-4 flex items-center gap-4">
        <Image
          src={`/api/qr?text=${encodeURIComponent(url)}`}
          alt="QR code for this poll"
          width={110}
          height={110}
          unoptimized
          className="rounded-lg border border-slate-200"
        />
        <p className="text-xs leading-5 text-slate-500">
          Scan to open on another device, or paste the link anywhere.
        </p>
      </div>
    </div>
  );
}
