"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { makeRRule, nextOccurrence } from "@/lib/rrule";

export async function createRecurringPoll(formData) {
  const user = await requireUser();
  const slug = String(formData.get("slug") ?? "");

  const poll = await prisma.poll.findUnique({
    where: { slug },
    select: { id: true, creatorId: true },
  });

  if (!poll || poll.creatorId !== user.id) {
    redirect(`/p/${slug}?error=unauthorized`);
  }

  let rrule;
  let nextRunAt;
  try {
    rrule = makeRRule({
      frequency: formData.get("frequency"),
      interval: formData.get("interval"),
      weekday: formData.get("weekday"),
    });
    nextRunAt = nextOccurrence(rrule, new Date());
  } catch (error) {
    redirect(`/p/${slug}?error=${encodeURIComponent(error.message)}`);
  }

  await prisma.recurringPoll.create({
    data: { sourcePollId: poll.id, rrule, nextRunAt },
  });
  after(() =>
    writeAuditLog({
      pollId: poll.id,
      actorId: user.id,
      action: "recurring.created",
      metadata: { rrule },
    }),
  );

  revalidatePath(`/p/${slug}`);
}

export async function toggleRecurringPoll(formData) {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  const slug = String(formData.get("slug") ?? "");

  const rule = await prisma.recurringPoll.findUnique({
    where: { id },
    include: { sourcePoll: { select: { creatorId: true } } },
  });

  if (!rule || rule.sourcePoll.creatorId !== user.id) {
    redirect(`/p/${slug}?error=unauthorized`);
  }

  await prisma.recurringPoll.update({
    where: { id },
    data: { active: !rule.active },
  });
  after(() =>
    writeAuditLog({
      pollId: rule.sourcePollId,
      actorId: user.id,
      action: rule.active ? "recurring.paused" : "recurring.resumed",
      metadata: { recurringId: id },
    }),
  );

  revalidatePath(`/p/${slug}`);
}
