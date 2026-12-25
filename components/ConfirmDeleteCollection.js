"use client";

import { useState } from "react";
import { deleteCollection } from "@/app/actions/collections";
import SubmitButton from "@/components/SubmitButton";

export default function ConfirmDeleteCollection({ id }) {
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="text-sm font-medium text-red-600 hover:text-red-800"
      >
        Delete collection
      </button>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-red-600">Delete collection?</span>
      <form action={deleteCollection}>
        <input type="hidden" name="id" value={id} />
        <SubmitButton
          pendingText="Deleting…"
          spinnerSize="xs"
          className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
        >
          Confirm
        </SubmitButton>
      </form>
      <button
        type="button"
        onClick={() => setConfirming(false)}
        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
      >
        Cancel
      </button>
    </div>
  );
}
