"use client";

import { useSyncExternalStore } from "react";
import { formatSlot } from "@/lib/datetime";

const emptySubscribe = () => () => {};

export default function LocalSlot({ value }) {
  const timeZone = useSyncExternalStore(
    emptySubscribe,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
    () => "UTC",
  );

  return <span>{formatSlot(value, timeZone)}</span>;
}
