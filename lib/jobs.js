import "server-only";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { sendReminderEmail } from "@/lib/email";
import { nextOccurrence } from "@/lib/rrule";
import { reminderSchedule } from "@/lib/reminders";
import { slugify, withSuffix } from "@/lib/slug";

async function createUniquePoll(tx, data, baseValue) {
  const base = slugify(baseValue);

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const slug = attempt === 0 ? base : withSuffix(base, randomUUID().replace(/-/g, ""));

    try {
      return await tx.poll.create({ data: { ...data, slug }, select: { id: true, slug: true } });
    } catch (error) {
      if (error.code !== "P2002") throw error;
    }
  }

  throw new Error("Could not create a unique poll link.");
}

export async function runReminderJob() {
  const now = new Date();
  const polls = await prisma.poll.findMany({
    where: {
      status: "OPEN",
      OR: [{ closesAt: null }, { closesAt: { gt: now } }],
    },
    include: {
      members: { include: { user: { select: { email: true, name: true } } } },
      ballots: { select: { userId: true } },
    },
  });

  let sent = 0;
  let skipped = 0;

  for (const poll of polls) {
    const votedUserIds = new Set(poll.ballots.map((ballot) => ballot.userId));
    const members = poll.members.filter((member) => member.reminderOptIn);

    for (const member of members) {
      const schedule = reminderSchedule({
        createdAt: poll.createdAt,
        closesAt: poll.closesAt,
        now,
      });

      for (const { nudge, dueAt } of schedule) {
        const reminder = await prisma.reminder.upsert({
          where: {
            pollId_memberId_nudge: { pollId: poll.id, memberId: member.id, nudge },
          },
          update: {},
          create: {
            pollId: poll.id,
            memberId: member.id,
            nudge,
            scheduledAt: dueAt,
            status: "PENDING",
          },
        });

        if (reminder.status === "SENT" || reminder.sentAt) continue;

        if (votedUserIds.has(member.userId)) {
          await prisma.reminder.update({
            where: { id: reminder.id },
            data: { status: "SKIPPED" },
          });
          skipped += 1;
          continue;
        }

        const result = await sendReminderEmail({
          email: member.user.email,
          question: poll.question,
          slug: poll.slug,
          nudge,
        });

        await prisma.reminder.update({
          where: { id: reminder.id },
          data: { status: result.delivered ? "SENT" : "SKIPPED", sentAt: result.delivered ? now : null },
        });

        if (result.delivered) sent += 1;
        else skipped += 1;
      }
    }
  }

  return { sent, skipped };
}

export async function runRecurringJob() {
  const now = new Date();
  const due = await prisma.recurringPoll.findMany({
    where: { active: true, nextRunAt: { lte: now } },
    include: {
      sourcePoll: {
        include: {
          options: { orderBy: { position: "asc" } },
          members: { select: { userId: true, role: true } },
        },
      },
    },
  });

  let created = 0;

  for (const recurrence of due) {
    const originalRunAt = recurrence.nextRunAt;
    const nextRunAt = nextOccurrence(recurrence.rrule, originalRunAt);
    const source = recurrence.sourcePoll;

    await prisma.$transaction(async (tx) => {
      const claim = await tx.recurringPoll.updateMany({
        where: { id: recurrence.id, active: true, nextRunAt: originalRunAt },
        data: { nextRunAt },
      });

      if (claim.count === 0) return;

      const poll = await createUniquePoll(
        tx,
        {
          question: source.question,
          type: source.type,
          status: "OPEN",
          visibility: source.visibility,
          creatorId: source.creatorId,
          closesAt: null,
          maxSelections: source.maxSelections,
          anonymous: source.anonymous,
          hideResults: source.hideResults,
          revealCondition: source.revealCondition,
          passwordHash: source.passwordHash,
          allowChange: source.allowChange,
          allowAddOptions: source.allowAddOptions,
          allowComments: source.allowComments,
          quorum: source.quorum,
          scaleMax: source.scaleMax,
          collectionId: source.collectionId,
          groupDecision: source.groupDecision,
          options: {
            create: source.options.map((option) => ({
              label: option.label,
              value: option.value ?? undefined,
              position: option.position,
              status: option.status,
            })),
          },
          members: {
            create: source.members.map((member) => ({
              userId: member.userId,
              role: member.role,
            })),
          },
        },
        `${source.question} (recurring)`,
      );

      await tx.recurringPoll.update({
        where: { id: recurrence.id },
        data: { lastPollId: poll.id },
      });
      await tx.auditLog.create({
        data: {
          pollId: poll.id,
          actorId: source.creatorId,
          action: "recurring.created",
          metadata: { sourceSlug: source.slug, recurringId: recurrence.id },
        },
      });

      created += 1;
    });
  }

  return { created };
}

export async function cleanupExpiredRateLimits() {
  const cutoff = new Date(Date.now() - 60 * 60 * 1000);
  const result = await prisma.rateLimitEvent.deleteMany({
    where: { createdAt: { lt: cutoff } },
  });

  return { deleted: result.count };
}
