export const REMINDER_INTERVAL_MS = 2 * 24 * 60 * 60 * 1000;
export const MAX_REMINDERS = 2;

export function reminderSchedule({ createdAt, closesAt = null, now = new Date() }) {
  const start = createdAt instanceof Date ? createdAt.getTime() : new Date(createdAt).getTime();
  const close = closesAt ? new Date(closesAt).getTime() : null;
  const current = now instanceof Date ? now.getTime() : new Date(now).getTime();

  if (!Number.isFinite(start) || (close !== null && !Number.isFinite(close))) {
    throw new Error("invalid reminder schedule");
  }

  return Array.from({ length: MAX_REMINDERS }, (_, index) => {
    const nudge = index + 1;
    const dueAt = new Date(start + nudge * REMINDER_INTERVAL_MS);
    return { nudge, dueAt };
  }).filter(({ dueAt }) => dueAt.getTime() <= current && (close === null || dueAt.getTime() < close));
}

export function reminderKey(pollId, userId, nudge) {
  return `${pollId}:${userId}:${nudge}`;
}
