import "server-only";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { readSignedValue } from "@/lib/signed-cookie";

export function passwordCookieName(pollId) {
  return `poll_access_${pollId}`;
}

export async function hasPasswordAccess(poll) {
  if (!poll.passwordHash) return true;

  const cookieStore = await cookies();
  const payload = readSignedValue(cookieStore.get(passwordCookieName(poll.id))?.value);
  return payload?.pollId === poll.id;
}

export async function isRestrictedMember(pollId, userId) {
  if (!pollId || !userId) return false;

  const member = await prisma.pollMember.findUnique({
    where: { pollId_userId: { pollId, userId } },
    select: { id: true },
  });

  return Boolean(member);
}

export async function canAccessPoll(poll, userId) {
  if (poll.creatorId === userId) return true;

  if (
    poll.visibility === "RESTRICTED" &&
    !(await isRestrictedMember(poll.id, userId))
  ) {
    return false;
  }

  if (poll.passwordHash && !(await hasPasswordAccess(poll))) {
    return false;
  }

  return true;
}
