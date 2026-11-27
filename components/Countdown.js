"use client";

import { useEffect, useState } from "react";

function format(iso) {
  if (!iso) return "No deadline";

  const diff = new Date(iso).getTime() - Date.now();
  if (diff <= 0) return "Closed";

  const minutes = Math.floor(diff / 60000);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;

  if (days > 0) return `Closes in ${days}d ${hours}h`;
  if (hours > 0) return `Closes in ${hours}h ${mins}m`;
  return `Closes in ${mins}m`;
}

export default function Countdown({ closesAt, status }) {
  const [label, setLabel] = useState(() => (status === "CLOSED" ? "Closed" : format(closesAt)));

  useEffect(() => {
    const interval = setInterval(() => {
      setLabel(status === "CLOSED" ? "Closed" : format(closesAt));
    }, 30000);

    return () => clearInterval(interval);
  }, [closesAt, status]);

  return <span>{label}</span>;
}
