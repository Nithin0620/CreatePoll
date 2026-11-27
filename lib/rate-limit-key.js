import { createHash } from "node:crypto";

export const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;

export function rateLimitBucket(now = new Date()) {
  const time = now instanceof Date ? now.getTime() : new Date(now).getTime();
  return Math.floor(time / RATE_LIMIT_WINDOW_MS);
}

export function rateLimitKey(pollId, ip, bucket) {
  return createHash("sha256").update(`${pollId}:${ip}:${bucket}`).digest("hex");
}
