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

  await prisma.rateLimitEvent.deleteMany({
    where: { createdAt: { lt: new Date(now.getTime() - 60 * 60 * 1000) } },
  });

  const existing = await prisma.rateLimitEvent.findUnique({ where: { keyHash } });
  if (existing && existing.count >= limit) return false;

  await prisma.rateLimitEvent.upsert({
    where: { keyHash },
    update: { count: { increment: 1 } },
    create: { keyHash, pollId, count: 1 },
  });

  return true;
}
