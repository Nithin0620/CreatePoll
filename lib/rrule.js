const DAY = 24 * 60 * 60 * 1000;
const WEEKDAY_INDEX = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };

export function makeRRule({ frequency, interval = 1, weekday = "MO" }) {
  const freq = String(frequency).toUpperCase();
  const count = Number.parseInt(interval, 10) || 1;

  if (!["DAILY", "WEEKLY"].includes(freq)) {
    throw new Error("invalid recurrence frequency");
  }

  if (count < 1 || count > 52) {
    throw new Error("invalid recurrence interval");
  }

  if (freq === "WEEKLY") {
    const day = String(weekday).toUpperCase();
    if (!(day in WEEKDAY_INDEX)) throw new Error("invalid recurrence weekday");
    return `FREQ=WEEKLY;INTERVAL=${count};BYDAY=${day}`;
  }

  return `FREQ=DAILY;INTERVAL=${count}`;
}

export function parseRRule(value) {
  const parts = String(value ?? "")
    .toUpperCase()
    .split(";")
    .map((part) => part.split("="));
  const values = Object.fromEntries(parts.filter((part) => part.length === 2));
  const freq = values.FREQ;
  const interval = Number.parseInt(values.INTERVAL ?? "1", 10);

  if (!["DAILY", "WEEKLY"].includes(freq) || !Number.isInteger(interval) || interval < 1) {
    throw new Error("invalid recurrence rule");
  }

  const byDay = values.BYDAY ?? "";
  if (freq === "WEEKLY" && byDay && !(byDay in WEEKDAY_INDEX)) {
    throw new Error("invalid recurrence rule");
  }

  return { freq, interval, byDay: byDay || null };
}

function timeOfDay(date) {
  return (
    date.getUTCHours() * 60 * 60 * 1000 +
    date.getUTCMinutes() * 60 * 1000 +
    date.getUTCSeconds() * 1000 +
    date.getUTCMilliseconds()
  );
}

export function nextOccurrence(rrule, from = new Date()) {
  const rule = parseRRule(rrule);
  const anchor = from instanceof Date ? from : new Date(from);

  if (rule.freq === "DAILY") {
    return new Date(anchor.getTime() + rule.interval * DAY);
  }

  if (!rule.byDay) {
    return new Date(anchor.getTime() + rule.interval * 7 * DAY);
  }

  const targetDay = WEEKDAY_INDEX[rule.byDay];
  const midnight = Date.UTC(
    anchor.getUTCFullYear(),
    anchor.getUTCMonth(),
    anchor.getUTCDate(),
  );
  const delta = (targetDay - anchor.getUTCDay() + 7) % 7;
  let candidate = midnight + delta * DAY + timeOfDay(anchor);

  while (candidate <= anchor.getTime()) {
    candidate += rule.interval * 7 * DAY;
  }

  return new Date(candidate);
}
