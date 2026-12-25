import "server-only";
import { prisma } from "@/lib/prisma";
import { sendResultsPublishedEmail } from "@/lib/email";
import { tallyPoll } from "@/lib/tally";

export async function notifyPollResultsPublished(pollId) {
  const poll = await prisma.poll.findUnique({
    where: { id: pollId },
    select: {
      id: true,
      slug: true,
      question: true,
      type: true,
      scaleMax: true,
      quorum: true,
      creatorId: true,
      decision: { select: { announcement: true } },
      options: { orderBy: { position: "asc" }, select: { id: true, label: true } },
      members: {
        select: {
          userId: true,
          role: true,
          reminderOptIn: true,
          user: { select: { email: true } },
        },
      },
      ballots: {
        select: {
          userId: true,
          user: { select: { email: true } },
          selections: {
            select: {
              id: true,
              optionId: true,
              rank: true,
              score: true,
              textValue: true,
              isHidden: true,
            },
          },
        },
      },
    },
  });

  if (!poll) return { sent: 0 };

  const emails = new Set();
  for (const member of poll.members) {
    if (member.userId !== poll.creatorId && member.reminderOptIn && member.user?.email) {
      emails.add(member.user.email);
    }
  }
  for (const ballot of poll.ballots) {
    if (ballot.userId && ballot.userId !== poll.creatorId && ballot.user?.email) {
      emails.add(ballot.user.email);
    }
  }

  if (emails.size === 0) return { sent: 0 };

  let announcement = poll.decision?.announcement ?? "";
  if (!announcement) {
    const selections = poll.ballots
      .flatMap((ballot) => ballot.selections)
      .filter((selection) => !selection.isHidden);
    const invitedVoterCount = poll.members.filter((member) => member.role !== "CREATOR").length;
    const tally = tallyPoll({
      type: poll.type,
      options: poll.options,
      selections,
      scaleMax: poll.scaleMax,
      quorum: poll.quorum,
      totalVotes: poll.ballots.length,
      invitedVoterCount,
    });
    announcement = tally.announcement;
  }

  const deliveries = await Promise.allSettled(
    Array.from(emails).map((email) =>
      sendResultsPublishedEmail({
        email,
        question: poll.question,
        slug: poll.slug,
        announcement,
      }),
    ),
  );

  const sent = deliveries.filter(
    (item) => item.status === "fulfilled" && item.value?.delivered,
  ).length;

  return { sent };
}
