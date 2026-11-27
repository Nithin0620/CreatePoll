export function formatSlot(value, timeZone = "UTC") {
  const raw = typeof value === "string" ? value : value?.start;
  const date = new Date(raw ?? "");

  if (Number.isNaN(date.getTime())) return "Invalid time";

  const formatter = value?.allDay
    ? new Intl.DateTimeFormat("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        timeZone,
      })
    : new Intl.DateTimeFormat("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        timeZoneName: "short",
        timeZone,
      });

  return formatter.format(date);
}
