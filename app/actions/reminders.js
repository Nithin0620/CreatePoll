"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { parseBoolean } from "@/lib/validation";

export async function setReminderOptIn(formData) {
  const user = await requireUser();
  const slug = String(formData.get("slug") ?? "");
  const memberId = String(formData.get("memberId") ?? "") || null;
  const enabled = parseBoolean(formData.get("enabled"));

  const poll = await prisma.poll.findUnique({
    where: { slug },
    select: {
      id: true,
      creatorId: true,
      members: { select: { id: true, userId: true } },
    },
  });

  if (!poll) redirect(`/p/${slug}?error=invalid-poll`);

  const isCreator = poll.creatorId === user.id;
  const ownMember = poll.members.find((member) => member.userId === user.id);
  const targetMember =
    memberId && isCreator
      ? poll.members.find((member) => member.id === memberId)
      : ownMember;

  if (!targetMember || (!isCreator && memberId && memberId !== ownMember?.id)) {
    redirect(`/p/${slug}?error=unauthorized`);
  }

  await prisma.pollMember.update({
    where: { id: targetMember.id },
    data: { reminderOptIn: enabled },
  });
  after(() =>
    writeAuditLog({
      pollId: poll.id,
      actorId: user.id,
      action: enabled ? "reminder.opt-in" : "reminder.opt-out",
      metadata: { memberId: targetMember.id },
    }),
  );

  revalidatePath(`/p/${slug}`);
}
