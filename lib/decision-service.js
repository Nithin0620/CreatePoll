import "server-only";
import { prisma } from "@/lib/prisma";
import { decisionFromTally } from "@/lib/decision";
import { tallyPoll } from "@/lib/tally";

export async function finalizePollDecisions() {
  const polls = await prisma.poll.findMany({
    where: { status: "CLOSED", groupDecision: true, decision: { is: null } },
    include: {
      options: { select: { id: true, label: true } },
      members: { select: { role: true } },
      ballots: {
        select: {
          selections: { select: { id: true, optionId: true, rank: true, score: true, textValue: true } },
        },
      },
    },
  });

  const data = polls.map((poll) => {
    const selections = poll.ballots.flatMap((ballot) => ballot.selections);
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
    const decision = decisionFromTally(tally);

    return {
      pollId: poll.id,
      winnerOptionId: decision.winnerOptionId,
      method: decision.method,
      announcement: decision.announcement,
    };
  });

  if (data.length === 0) return 0;

  const result = await prisma.pollDecision.createMany({ data, skipDuplicates: true });
  return result.count;
}
