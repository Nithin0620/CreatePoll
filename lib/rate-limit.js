import "server-only";
import { prisma } from "@/lib/prisma";
import { rateLimitBucket, rateLimitKey } from "@/lib/rate-limit-key";

export function clientIp(requestHeaders) {
  const forwarded = requestHeaders.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return requestHeaders.get("x-real-ip") || "unknown";
}

export async function allowVoteAttempt({ pollId, ip }) {
  const now = new Date();
  const bucket = rateLimitBucket(now);
  const limit = Number.parseInt(process.env.VOTE_RATE_LIMIT ?? "20", 10) || 20;
  const keyHash = rateLimitKey(pollId, ip, bucket);

  const event = await prisma.rateLimitEvent.upsert({
    where: { keyHash },
    update: { count: { increment: 1 } },
    create: { keyHash, pollId, count: 1 },
    select: { count: true },
  });

  return event.count <= limit;
}
