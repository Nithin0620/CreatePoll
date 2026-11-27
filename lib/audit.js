import "server-only";
import { prisma } from "@/lib/prisma";

export async function writeAuditLog({ pollId = null, actorId = null, action, metadata = null }) {
  await prisma.auditLog.create({
    data: {
      pollId,
      actorId,
      action,
      metadata: metadata ?? undefined,
    },
  });
}
