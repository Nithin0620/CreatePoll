import "server-only";
import { cookies } from "next/headers";
import { io } from "next/cache";
import { prisma } from "@/lib/prisma";
import { hasPasswordAccess } from "@/lib/access";
import { hashInviteToken } from "@/lib/invite";
import { readSignedValue } from "@/lib/signed-cookie";
import { revealText, shouldRevealResults } from "@/lib/reveal";
import { finalizePollDecisions } from "@/lib/decision-service";
import { notifyPollResultsPublished } from "@/lib/results-notify";
import { BUILT_IN_TEMPLATES } from "@/lib/templates";
import { tallyPoll } from "@/lib/tally";

function displayName(user) {
  return user?.name?.trim() || user?.email?.split("@")[0] || "Someone";
}

export async function closeExpiredPolls() {
  await io();

  const now = new Date();
  const expiring = await prisma.poll.findMany({
    where: { status: "OPEN", closesAt: { lte: now } },
    select: { id: true },
  });

  if (expiring.length === 0) {
    await finalizePollDecisions();
    return 0;
  }

  const ids = expiring.map((poll) => poll.id);
  const result = await prisma.poll.updateMany({
    where: { id: { in: ids }, status: "OPEN" },
    data: { status: "CLOSED", closedAt: now },
  });

  await finalizePollDecisions();
  await Promise.allSettled(ids.map((id) => notifyPollResultsPublished(id)));
  return result.count;
}

function toListItem(poll) {
  return {
    id: poll.id,
    slug: poll.slug,
    question: poll.question,
    type: poll.type,
    status: poll.status,
    visibility: poll.visibility,
    anonymous: poll.anonymous,
    hideResults: poll.hideResults,
    groupDecision: poll.groupDecision,
    collectionId: poll.collectionId ?? null,
    collectionName: poll.collection?.name ?? null,
    collectionColor: poll.collection?.color ?? null,
    closesAt: poll.closesAt?.toISOString() ?? null,
    closedAt: poll.closedAt?.toISOString() ?? null,
    optionCount: poll.options.length,
    voteCount: poll.ballots.length,
    creatorName: poll.creator ? displayName(poll.creator) : null,
  };
}

export async function getHomeDTO(userId) {
  await io();

  const where = userId ? { creatorId: userId } : { id: "__no_user__" };

  const [owned, participated, collections] = await Promise.all([
    prisma.poll.findMany({
      where,
      include: {
        collection: { select: { name: true, color: true } },
        options: { select: { id: true } },
        ballots: { select: { id: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    userId
      ? prisma.poll.findMany({
          where: { ballots: { some: { userId } } },
          include: {
            creator: { select: { name: true, email: true } },
            collection: { select: { name: true, color: true } },
            options: { select: { id: true } },
            ballots: { select: { id: true } },
          },
          orderBy: { createdAt: "desc" },
        })
      : Promise.resolve([]),
    getCollectionsDTO(userId),
  ]);

  return {
    active: owned.filter((poll) => poll.status === "OPEN").map(toListItem),
    closed: owned.filter((poll) => poll.status === "CLOSED").map(toListItem),
    participated: participated.map(toListItem),
    collections,
  };
}

export async function getPollDTO(slug, viewerId = null) {
  await io();

  const poll = await prisma.poll.findUnique({
    where: { slug },
    include: {
      creator: { select: { name: true, email: true } },
      decision: true,
      collection: { select: { id: true, name: true, color: true } },
      options: {
        orderBy: { position: "asc" },
        include: { createdBy: { select: { name: true, email: true } } },
      },
      ballots: {
        select: {
          id: true,
          userId: true,
          voterTokenHash: true,
          updatedAt: true,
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
      members: {
        select: {
          id: true,
          userId: true,
          role: true,
          reminderOptIn: true,
          user: { select: { name: true, email: true } },
        },
      },
      comments: {
        orderBy: { createdAt: "asc" },
        include: { author: { select: { name: true, email: true } } },
      },
      invites: {
        orderBy: { createdAt: "desc" },
        take: 25,
        select: {
          id: true,
          email: true,
          createdAt: true,
          expiresAt: true,
          usedAt: true,
        },
      },
    },
  });

  if (!poll) return null;

  if (poll.status === "OPEN" && poll.closesAt && poll.closesAt <= new Date()) {
    const now = new Date();
    await prisma.poll.updateMany({
      where: { id: poll.id, status: "OPEN" },
      data: { status: "CLOSED", closedAt: now },
    });
    poll.status = "CLOSED";
    poll.closedAt = now;
    if (poll.groupDecision && !poll.decision) {
      await finalizePollDecisions();
    }
  }

  const isCreator = Boolean(viewerId && poll.creatorId === viewerId);
  const isMember = Boolean(viewerId && poll.members.some((member) => member.userId === viewerId));
  const passwordSatisfied = await hasPasswordAccess(poll);

  if (poll.visibility === "RESTRICTED" && !isCreator && !isMember) {
    return {
      gate: "invite",
      slug: poll.slug,
      requiresPassword: Boolean(poll.passwordHash),
    };
  }

  if (poll.passwordHash && !isCreator && !passwordSatisfied) {
    return {
      gate: "password",
      slug: poll.slug,
      requiresPassword: true,
    };
  }

  const allSelections = poll.ballots
    .flatMap((ballot) => ballot.selections)
    .filter((selection) => !selection.isHidden);
  const hiddenAnswers = isCreator
    ? poll.ballots
        .flatMap((ballot) => ballot.selections)
        .filter((selection) => selection.isHidden && selection.textValue)
        .map((selection) => ({ id: selection.id, textValue: selection.textValue }))
    : [];
  let ownBallot = viewerId
    ? poll.ballots.find((ballot) => ballot.userId === viewerId)
    : null;

  if (!ownBallot && !viewerId && !poll.requireSignIn) {
    const cookieStore = await cookies();
    const guestPayload = readSignedValue(cookieStore.get("guest_voter_id")?.value);
    if (guestPayload?.guestId) {
      const guestHash = hashInviteToken(guestPayload.guestId);
      ownBallot = poll.ballots.find((ballot) => ballot.voterTokenHash === guestHash) ?? null;
    }
  }

  const invitedVoterCount = poll.members.filter((member) => member.role !== "CREATOR").length;
  const revealed = shouldRevealResults(poll, invitedVoterCount, poll.ballots.length);
  const tally = tallyPoll({
    type: poll.type,
    options: poll.options,
    selections: allSelections,
    scaleMax: poll.scaleMax,
    quorum: poll.quorum,
    totalVotes: poll.ballots.length,
    invitedVoterCount,
  });
  const userAddedOptions = poll.options.filter(
    (option) => option.createdById && option.createdById === viewerId,
  ).length;
  const isOpen = poll.status === "OPEN";

  return {
    id: poll.id,
    slug: poll.slug,
    question: poll.question,
    type: poll.type,
    status: poll.status,
    visibility: poll.visibility,
    anonymous: poll.anonymous,
    hideResults: poll.hideResults,
    revealCondition: poll.revealCondition,
    revealMessage: revealText(poll),
    revealed,
    resultsRevealedAt: poll.resultsRevealedAt?.toISOString() ?? null,
    groupDecision: poll.groupDecision,
    collection: poll.collection
      ? { id: poll.collection.id, name: poll.collection.name, color: poll.collection.color }
      : null,
    decision: poll.decision
      ? {
          announcement: poll.decision.announcement,
          method: poll.decision.method,
          winnerOptionId: poll.decision.winnerOptionId,
          decidedAt: poll.decision.decidedAt.toISOString(),
        }
      : null,
    isCreator,
    closesAt: poll.closesAt?.toISOString() ?? null,
    closedAt: poll.closedAt?.toISOString() ?? null,
    maxSelections: poll.maxSelections,
    scaleMax: poll.scaleMax,
    requireSignIn: poll.requireSignIn,
    quorum: poll.quorum,
    creatorName: displayName(poll.creator),
    memberCount: poll.members.length,
    members: poll.members.map((member) => ({
      id: member.id,
      userId: member.userId,
      role: member.role,
      reminderOptIn: member.reminderOptIn,
      label: poll.anonymous ? "Anonymous" : displayName(member.user),
    })),
    myMemberId: poll.members.find((member) => member.userId === viewerId)?.id ?? null,
    myReminderOptIn: poll.members.find((member) => member.userId === viewerId)?.reminderOptIn ?? false,
    options: poll.options.map((option) => ({
      id: option.id,
      label: option.label,
      value: option.value ?? null,
      addedBy:
        option.createdById === null
          ? null
          : poll.anonymous
            ? "Added by a participant"
            : displayName(option.createdBy),
    })),
    results: revealed ? tally.rows : [],
    answers: revealed ? tally.answers : [],
    announcement: revealed ? tally.announcement : poll.revealMessage,
    winnerIds: revealed ? tally.winnerIds : [],
    quorumMet: tally.quorumMet,
    totalVotes: poll.ballots.length,
    myOptionIds: ownBallot?.selections.map((selection) => selection.optionId) ?? null,
    myRanks: ownBallot
      ? Object.fromEntries(
          ownBallot.selections
            .filter((selection) => selection.rank !== null)
            .map((selection) => [selection.optionId, selection.rank]),
        )
      : null,
    myScores: ownBallot
      ? Object.fromEntries(
          ownBallot.selections
            .filter((selection) => selection.score !== null)
            .map((selection) => [selection.optionId, selection.score]),
        )
      : null,
    myTextValues: ownBallot
      ? ownBallot.selections
          .map((selection) => selection.textValue)
          .filter(Boolean)
      : null,
    myVoteUpdatedAt: ownBallot?.updatedAt.toISOString() ?? null,
    canChangeVote: Boolean(ownBallot && poll.allowChange && isOpen),
    canAddOption: Boolean(
      viewerId &&
        poll.allowAddOptions &&
        ["SINGLE", "MULTIPLE"].includes(poll.type) &&
        isOpen &&
        poll.options.length < 30 &&
        userAddedOptions < 3,
    ),
    canComment: Boolean(viewerId && poll.allowComments),
    invites: isCreator
      ? poll.invites.map((invite) => ({
          id: invite.id,
          email: invite.email,
          createdAt: invite.createdAt.toISOString(),
          expiresAt: invite.expiresAt.toISOString(),
          usedAt: invite.usedAt?.toISOString() ?? null,
          status: invite.usedAt
            ? "Used"
            : invite.expiresAt <= new Date()
              ? "Expired"
              : "Pending",
        }))
      : [],
    hiddenAnswers,
    hiddenComments: isCreator
      ? poll.comments
          .filter((comment) => comment.isHidden)
          .map((comment) => ({
            id: comment.id,
            body: comment.body,
            authorLabel: poll.anonymous ? "Anonymous" : displayName(comment.author),
          }))
      : [],
    comments: poll.comments
      .filter((comment) => !comment.isHidden)
      .map((comment) => ({
        id: comment.id,
        body: comment.body,
        createdAt: comment.createdAt.toISOString(),
        authorLabel:
          poll.anonymous || comment.authorId !== viewerId
            ? poll.anonymous
              ? "Anonymous"
              : displayName(comment.author)
            : "You",
        own: comment.authorId === viewerId,
      })),
  };
}

export async function getPollResultsDTO(slug, viewerId = null) {
  await io();

  const poll = await prisma.poll.findUnique({
    where: { slug },
    select: {
      id: true,
      type: true,
      status: true,
      closesAt: true,
      visibility: true,
      creatorId: true,
      passwordHash: true,
      hideResults: true,
      revealCondition: true,
      resultsRevealedAt: true,
      quorum: true,
      scaleMax: true,
      groupDecision: true,
      decision: {
        select: {
          announcement: true,
          method: true,
          winnerOptionId: true,
          decidedAt: true,
        },
      },
      options: {
        orderBy: { position: "asc" },
        select: { id: true, label: true },
      },
      members: {
        select: { userId: true, role: true },
      },
      ballots: {
        select: {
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

  if (!poll) return null;

  if (poll.status === "OPEN" && poll.closesAt && poll.closesAt <= new Date()) {
    poll.status = "CLOSED";
  }

  const isCreator = Boolean(viewerId && poll.creatorId === viewerId);
  const isMember = Boolean(viewerId && poll.members.some((member) => member.userId === viewerId));

  if (poll.visibility === "RESTRICTED" && !isCreator && !isMember) {
    return { gate: "invite" };
  }

  if (poll.passwordHash && !isCreator && !(await hasPasswordAccess(poll))) {
    return { gate: "password" };
  }

  const invitedVoterCount = poll.members.filter((member) => member.role !== "CREATOR").length;
  const revealed = shouldRevealResults(poll, invitedVoterCount, poll.ballots.length);
  const revealMessage = revealText(poll);
  const allSelections = poll.ballots
    .flatMap((ballot) => ballot.selections)
    .filter((selection) => !selection.isHidden);
  const tally = tallyPoll({
    type: poll.type,
    options: poll.options,
    selections: allSelections,
    scaleMax: poll.scaleMax,
    quorum: poll.quorum,
    totalVotes: poll.ballots.length,
    invitedVoterCount,
  });

  return {
    type: poll.type,
    results: revealed ? tally.rows : [],
    answers: revealed ? tally.answers : [],
    announcement: revealed ? tally.announcement : revealMessage,
    winnerIds: revealed ? tally.winnerIds : [],
    quorumMet: tally.quorumMet,
    totalVotes: poll.ballots.length,
    status: poll.status,
    groupDecision: poll.groupDecision,
    decision: poll.decision
      ? {
          announcement: poll.decision.announcement,
          method: poll.decision.method,
          winnerOptionId: poll.decision.winnerOptionId,
          decidedAt: poll.decision.decidedAt.toISOString(),
        }
      : null,
    revealed,
    revealMessage,
  };
}

function jsonPayload(value) {
  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return {};
    }
  }

  return value ?? {};
}

export async function getCollectionsDTO(userId = null) {
  if (!userId) return [];

  const collections = await prisma.collection.findMany({
    where: { ownerId: userId },
    include: { _count: { select: { polls: true } } },
    orderBy: { createdAt: "desc" },
  });

  return collections.map((collection) => ({
    id: collection.id,
    name: collection.name,
    color: collection.color,
    pollCount: collection._count.polls,
  }));
}

export async function getCollectionDTO(id, userId = null) {
  if (!userId) return null;

  const collection = await prisma.collection.findFirst({
    where: { id, ownerId: userId },
    include: {
      polls: {
        include: {
          creator: { select: { name: true, email: true } },
          options: { select: { id: true } },
          ballots: { select: { id: true } },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!collection) return null;

  return {
    id: collection.id,
    name: collection.name,
    color: collection.color,
    polls: collection.polls.map(toListItem),
  };
}

export async function getHistoryDTO(userId = null, collectionId = null, mode = "all") {
  if (!userId) return [];

  const polls = await prisma.poll.findMany({
    where: {
      creatorId: userId,
      status: "CLOSED",
      collectionId: collectionId || undefined,
      decision: mode === "decisions" ? { isNot: null } : undefined,
    },
    include: {
      creator: { select: { name: true, email: true } },
      collection: { select: { id: true, name: true } },
      options: { orderBy: { position: "asc" }, select: { id: true, label: true } },
      members: { select: { role: true } },
      ballots: {
        select: {
          selections: {
            select: { id: true, optionId: true, rank: true, score: true, textValue: true, isHidden: true },
          },
        },
      },
      decision: true,
    },
    orderBy: [{ closedAt: "desc" }, { createdAt: "desc" }],
  });

  return polls.map((poll) => {
    if (poll.decision) {
      return {
        id: poll.id,
        slug: poll.slug,
        question: poll.question,
        announcement: poll.decision.announcement,
        method: poll.decision.method,
        winnerLabel:
          poll.options.find((option) => option.id === poll.decision.winnerOptionId)?.label ?? null,
        creatorName: displayName(poll.creator),
        collectionName: poll.collection?.name ?? null,
        collectionId: poll.collection?.id ?? null,
        closedAt: poll.closedAt?.toISOString() ?? poll.decision.decidedAt.toISOString(),
        hasDecision: true,
      };
    }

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
    const winnerId = tally.winnerIds[0] ?? null;

    return {
      id: poll.id,
      slug: poll.slug,
      question: poll.question,
      announcement: tally.announcement,
      method: poll.type,
      winnerLabel: poll.options.find((option) => option.id === winnerId)?.label ?? null,
      creatorName: displayName(poll.creator),
      collectionName: poll.collection?.name ?? null,
      collectionId: poll.collection?.id ?? null,
      closedAt: poll.closedAt?.toISOString() ?? poll.createdAt.toISOString(),
      hasDecision: false,
    };
  });
}

export async function getRecurringDTO(slug, userId = null) {
  if (!userId) return [];

  const poll = await prisma.poll.findUnique({
    where: { slug },
    select: { id: true, creatorId: true },
  });

  if (!poll || poll.creatorId !== userId) return [];

  const rules = await prisma.recurringPoll.findMany({
    where: { sourcePollId: poll.id },
    orderBy: { createdAt: "desc" },
  });

  return rules.map((rule) => ({
    id: rule.id,
    rrule: rule.rrule,
    nextRunAt: rule.nextRunAt.toISOString(),
    active: rule.active,
    lastPollId: rule.lastPollId,
  }));
}

export async function getAuditLogDTO(slug, userId = null) {
  if (!userId) return [];

  const poll = await prisma.poll.findUnique({
    where: { slug },
    select: { id: true, creatorId: true },
  });

  if (!poll || poll.creatorId !== userId) return [];

  const logs = await prisma.auditLog.findMany({
    where: { pollId: poll.id },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return logs.map((log) => ({
    id: log.id,
    action: log.action,
    createdAt: log.createdAt.toISOString(),
    metadata: log.metadata ?? null,
  }));
}

export async function getTemplatesDTO(userId = null) {
  const saved = await prisma.template.findMany({
    where: {
      OR: [{ isPublic: true }, { ownerId: userId ?? "__no_user__" }],
    },
    orderBy: { createdAt: "desc" },
  });

  return [
    ...BUILT_IN_TEMPLATES,
    ...saved.map((template) => ({
      id: template.id,
      name: template.name,
      type: template.type,
      payload: jsonPayload(template.payload),
    })),
  ];
}

export async function getTemplateDTO(id, userId = null) {
  const builtIn = BUILT_IN_TEMPLATES.find((template) => template.id === id);
  if (builtIn) return builtIn;

  const template = await prisma.template.findUnique({ where: { id } });
  if (!template || (!template.isPublic && template.ownerId !== userId)) return null;

  return {
    id: template.id,
    name: template.name,
    type: template.type,
    payload: jsonPayload(template.payload),
  };
}

export async function getInviteDTO(tokenHash) {
  await io();

  const invite = await prisma.pollInvite.findUnique({
    where: { tokenHash },
    include: {
      poll: {
        select: {
          slug: true,
          question: true,
          visibility: true,
          status: true,
          creator: { select: { name: true, email: true } },
        },
      },
    },
  });

  if (!invite || invite.usedAt || invite.expiresAt <= new Date()) return null;

  return {
    tokenHash: invite.tokenHash,
    slug: invite.poll.slug,
    question: invite.poll.question,
    visibility: invite.poll.visibility,
    status: invite.poll.status,
    creatorName: displayName(invite.poll.creator),
  };
}
