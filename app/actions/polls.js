"use server";

import { randomUUID } from "node:crypto";
import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, requireUser } from "@/lib/auth";
import { canAccessPoll } from "@/lib/access";
import { writeAuditLog } from "@/lib/audit";
import { verifyCaptcha } from "@/lib/captcha";
import { allowVoteAttempt, clientIp } from "@/lib/rate-limit";
import { getTemplateDTO } from "@/lib/data";
import { finalizePollDecisions } from "@/lib/decision-service";
import { formatSlot } from "@/lib/datetime";
import { hashInviteToken } from "@/lib/invite";
import { hashPassword } from "@/lib/password";
import { notifyPollResultsPublished } from "@/lib/results-notify";
import { createSignedValue, readSignedValue } from "@/lib/signed-cookie";
import { slugify, withSuffix } from "@/lib/slug";
import { templateOptions, templateSlots } from "@/lib/templates";
import {
  parseBoolean,
  parseClosingDate,
  parseMaxSelections,
  parsePassword,
  parseQuorum,
  parseRevealCondition,
  parseScaleMax,
  parseTimezoneOffset,
  parseVisibility,
  validateOptions,
  validateQuestion,
  validateRanks,
  validateScores,
  validateSlotValues,
  validateTextAnswers,
  validateType,
} from "@/lib/validation";

const COUNT_TYPES = new Set(["SINGLE", "MULTIPLE", "DATE_TIME", "YES_NO_MAYBE"]);

async function createUniquePoll(data, baseValue = data.question) {
  const base = slugify(baseValue);

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const slug = attempt === 0 ? base : withSuffix(base, randomUUID().replace(/-/g, ""));

    try {
      return await prisma.poll.create({
        data: { ...data, slug },
        select: { id: true, slug: true },
      });
    } catch (error) {
      if (error.code !== "P2002") throw error;
    }
  }

  throw new Error("Could not create a unique poll link.");
}

function optionRecords(type, options, slots) {
  if (type === "DATE_TIME") {
    return slots.map((slot, position) => ({
      label: formatSlot(slot, "UTC"),
      position,
      value: slot,
    }));
  }

  return options.map((label, position) => ({ label, position }));
}

async function resolveCollectionId(value, userId) {
  const id = String(value ?? "");
  if (!id) return null;

  const collection = await prisma.collection.findFirst({
    where: { id, ownerId: userId },
    select: { id: true },
  });

  if (!collection) throw new Error("invalid collection");
  return collection.id;
}

async function buildPollValues({ question, type, options, slots, scaleMax, formData, userId }) {
  const visibility = parseVisibility(formData.get("visibility"));
  const hideResults = parseBoolean(formData.get("hideResults"));
  const password = parsePassword(formData.get("password"));
  const count = type === "DATE_TIME" ? slots.length : options.length;
  const collectionId = await resolveCollectionId(formData.get("collectionId"), userId);
  const offsetMinutes = parseTimezoneOffset(formData.get("timezoneOffsetMinutes"));

  return {
    question,
    type,
    visibility,
    scaleMax,
    anonymous: parseBoolean(formData.get("anonymous")),
    hideResults,
    revealCondition: parseRevealCondition(formData.get("revealCondition"), {
      visibility,
      hideResults,
    }),
    passwordHash: password ? hashPassword(password) : null,
    allowChange: parseBoolean(formData.get("allowChange")),
    allowAddOptions: parseBoolean(formData.get("allowAddOptions")),
    allowComments: parseBoolean(formData.get("allowComments")),
    requireSignIn: visibility === "RESTRICTED" ? true : parseBoolean(formData.get("requireSignIn")),
    quorum: parseQuorum(formData.get("quorum")),
    groupDecision: parseBoolean(formData.get("groupDecision")),
    collectionId,
    maxSelections: parseMaxSelections(formData.get("maxSelections"), type, count),
    closesAt: parseClosingDate(formData.get("closesAt"), offsetMinutes),
    creatorId: userId,
    options: {
      create: optionRecords(type, options, slots),
    },
    members: {
      create: [{ userId, role: "CREATOR" }],
    },
  };
}

export async function createPoll(formData) {
  const user = await requireUser();
  const offsetMinutes = parseTimezoneOffset(formData.get("timezoneOffsetMinutes"));

  let values;
  try {
    const type = validateType(formData.get("type"));
    const question = validateQuestion(formData.get("question"));
    const options = validateOptions(formData.getAll("options"), type);
    const slots = validateSlotValues(formData.getAll("slots"), type, offsetMinutes);
    const scaleMax = parseScaleMax(formData.get("scaleMax"), type);

    values = await buildPollValues({
      question,
      type,
      options,
      slots,
      scaleMax,
      formData,
      userId: user.id,
    });
  } catch (error) {
    redirect(`/new?error=${encodeURIComponent(error.message)}`);
  }

  let poll;
  try {
    poll = await createUniquePoll(values);
  } catch (error) {
    redirect(`/new?error=${encodeURIComponent(error.message)}`);
  }

  after(() => writeAuditLog({ pollId: poll.id, actorId: user.id, action: "poll.created" }));

  revalidatePath("/");
  redirect(`/p/${poll.slug}?created=1`);
}

export async function createPollFromTemplate(formData) {
  const user = await requireUser();
  const templateId = String(formData.get("templateId") ?? "");
  const template = await getTemplateDTO(templateId, user.id);

  if (!template) redirect(`/new?error=template-not-found`);

  let values;
  try {
    const type = validateType(template.type);
    const question = validateQuestion(template.payload?.question ?? template.name);
    const options = validateOptions(templateOptions(template.payload), type);
    const slots = validateSlotValues(templateSlots(template.payload), type);
    const scaleMax = parseScaleMax(template.payload?.scaleMax, type);

    values = await buildPollValues({
      question,
      type,
      options,
      slots,
      scaleMax,
      formData,
      userId: user.id,
    });
  } catch (error) {
    redirect(`/new?error=${encodeURIComponent(error.message)}`);
  }

  const poll = await createUniquePoll(values, values.question);

  revalidatePath("/");
  redirect(`/p/${poll.slug}?created=1`);
}

const VOTE_ERROR_MESSAGES = {
  "poll-not-found": "That poll no longer exists.",
  "access-denied": "You do not have access to this poll.",
  "rate-limited": "Too many attempts. Please wait a moment and try again.",
  "captcha-failed": "Please complete the verification and try again.",
  closed: "This poll is closed.",
  duplicate: "You have already voted in this poll.",
  "nothing-to-change": "There is no vote to change yet.",
  "invalid-selection": "Please check your selection and try again.",
};

function voteError(codeOrMessage) {
  return {
    ok: false,
    error: VOTE_ERROR_MESSAGES[codeOrMessage] ?? codeOrMessage,
  };
}

async function submitBallot(formData, changing) {
  const user = await getCurrentUser();

  const slug = String(formData.get("slug") ?? "");
  const optionIds = formData.getAll("optionIds").map(String);

  const poll = await prisma.poll.findUnique({
    where: { slug },
    select: {
      id: true,
      type: true,
      status: true,
      closesAt: true,
      maxSelections: true,
      scaleMax: true,
      allowChange: true,
      requireSignIn: true,
      creatorId: true,
      visibility: true,
      passwordHash: true,
      options: { select: { id: true } },
    },
  });

  if (!poll) return voteError("poll-not-found");

  const needsSignIn = poll.requireSignIn || poll.visibility === "RESTRICTED";
  if (needsSignIn && !user?.id) {
    return voteError("Sign in to vote in this poll.");
  }

  const cookieStore = await cookies();
  let guestId = null;
  let voterTokenHash = null;
  if (!user?.id) {
    const existingGuest = readSignedValue(cookieStore.get("guest_voter_id")?.value);
    guestId = existingGuest?.guestId ?? randomUUID();
    voterTokenHash = hashInviteToken(guestId);
  }

  const requestHeaders = await headers();
  const [hasAccess, allowed, captchaValid, existing] = await Promise.all([
    canAccessPoll(poll, user?.id ?? null),
    allowVoteAttempt({ pollId: poll.id, ip: clientIp(requestHeaders) }),
    verifyCaptcha(formData.get("cf-turnstile-response")),
    user?.id
      ? prisma.ballot.findUnique({
          where: { pollId_userId: { pollId: poll.id, userId: user.id } },
          select: { id: true },
        })
      : prisma.ballot.findUnique({
          where: { pollId_voterTokenHash: { pollId: poll.id, voterTokenHash } },
          select: { id: true },
        }),
  ]);

  if (!hasAccess) return voteError("access-denied");
  if (!allowed) return voteError("rate-limited");
  if (!captchaValid) return voteError("captcha-failed");

  const validOptionIds = new Set(poll.options.map((option) => option.id));
  const uniqueIds = new Set(optionIds);
  const isClosed =
    poll.status === "CLOSED" || (poll.closesAt !== null && poll.closesAt <= new Date());

  if (isClosed) return voteError("closed");

  if (existing && !poll.allowChange) {
    return voteError("duplicate");
  }

  if (changing && !existing) {
    return voteError("nothing-to-change");
  }

  const belongsToPoll = optionIds.every((id) => validOptionIds.has(id));
  let selections;

  try {
    if (COUNT_TYPES.has(poll.type)) {
      const validSelection =
        optionIds.length > 0 &&
        uniqueIds.size === optionIds.length &&
        belongsToPoll &&
        optionIds.length <= poll.maxSelections &&
        (poll.type !== "SINGLE" || optionIds.length === 1) &&
        (poll.type !== "YES_NO_MAYBE" || optionIds.length === 1);

      if (!validSelection) throw new Error("invalid-selection");
      selections = optionIds.map((optionId) => ({ optionId }));
    } else {
      const validAllOptions =
        optionIds.length === poll.options.length && uniqueIds.size === optionIds.length && belongsToPoll;

      if (!validAllOptions) throw new Error("invalid-selection");

      if (poll.type === "RANKED") {
        selections = validateRanks(formData.getAll("ranks"), optionIds);
      } else if (poll.type === "RATING") {
        selections = validateScores(formData.getAll("scores"), optionIds, poll.scaleMax);
      } else {
        selections = validateTextAnswers(formData.getAll("textValues"), optionIds);
      }
    }
  } catch (error) {
    return voteError(error.message);
  }

  try {
    if (existing) {
      await prisma.$transaction(async (tx) => {
        await tx.ballotSelection.deleteMany({ where: { ballotId: existing.id } });
        await tx.ballotSelection.createMany({
          data: selections.map((selection) => ({ ...selection, ballotId: existing.id })),
        });
        await tx.ballot.update({
          where: { id: existing.id },
          data: { submittedAt: new Date() },
        });
      });
    } else {
      await prisma.ballot.create({
        data: {
          pollId: poll.id,
          userId: user?.id ?? null,
          voterTokenHash: user?.id ? null : voterTokenHash,
          selections: {
            create: selections,
          },
        },
      });
    }
  } catch (error) {
    if (error.code === "P2002") {
      return voteError("duplicate");
    }

    throw error;
  }

  if (!user?.id && guestId) {
    cookieStore.set("guest_voter_id", createSignedValue({ guestId }, 60 * 60 * 24 * 365), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 365,
      path: "/",
    });
  }

  after(() =>
    writeAuditLog({
      pollId: poll.id,
      actorId: user?.id ?? null,
      action: existing ? "ballot.changed" : "ballot.cast",
      metadata: user?.id ? null : { guest: true },
    }),
  );

  revalidatePath(`/p/${slug}`);
  revalidatePath("/");
  return { ok: true, message: changing ? "Your vote was updated." : "Your vote is recorded." };
}

export async function castVote(_prevState, formData) {
  return submitBallot(formData, false);
}

export async function changeVote(_prevState, formData) {
  return submitBallot(formData, true);
}

export async function duplicatePoll(formData) {
  const user = await requireUser();
  const slug = String(formData.get("slug") ?? "");

  const poll = await prisma.poll.findUnique({
    where: { slug },
    include: { options: { orderBy: { position: "asc" } } },
  });

  if (!poll || poll.creatorId !== user.id) {
    redirect(`/p/${slug}?error=unauthorized`);
  }

  const duplicate = await createUniquePoll(
    {
      question: poll.question,
      type: poll.type,
      visibility: poll.visibility,
      anonymous: poll.anonymous,
      hideResults: poll.hideResults,
      revealCondition: poll.revealCondition,
      passwordHash: poll.passwordHash,
      allowChange: poll.allowChange,
      allowAddOptions: poll.allowAddOptions,
      allowComments: poll.allowComments,
      quorum: poll.quorum,
      scaleMax: poll.scaleMax,
      groupDecision: poll.groupDecision,
      collectionId: poll.collectionId,
      maxSelections: poll.maxSelections,
      closesAt: null,
      creatorId: user.id,
      options: {
        create: poll.options.map((option) => ({
          label: option.label,
          position: option.position,
          value: option.value ?? undefined,
        })),
      },
      members: {
        create: [{ userId: user.id, role: "CREATOR" }],
      },
    },
    `${poll.question} copy`,
  );

  revalidatePath("/");
  redirect(`/p/${duplicate.slug}?created=1`);
}

export async function closePoll(formData) {
  const user = await requireUser();
  const slug = String(formData.get("slug") ?? "");

  const poll = await prisma.poll.findUnique({
    where: { slug },
    select: { id: true, creatorId: true, groupDecision: true },
  });

  if (!poll || poll.creatorId !== user.id) {
    redirect(`/p/${slug}?error=unauthorized`);
  }

  await prisma.poll.update({
    where: { id: poll.id },
    data: { status: "CLOSED", closedAt: new Date() },
  });

  if (poll.groupDecision) {
    await finalizePollDecisions();
  }

  after(async () => {
    await writeAuditLog({ pollId: poll.id, actorId: user.id, action: "poll.closed" });
    await notifyPollResultsPublished(poll.id).catch((err) =>
      console.warn("[results-email]", err?.message),
    );
  });

  revalidatePath(`/p/${slug}`);
  revalidatePath("/");
}

export async function reopenPoll(formData) {
  const user = await requireUser();
  const slug = String(formData.get("slug") ?? "");

  const poll = await prisma.poll.findUnique({
    where: { slug },
    select: { id: true, creatorId: true, closesAt: true },
  });

  if (!poll || poll.creatorId !== user.id) {
    redirect(`/p/${slug}?error=unauthorized`);
  }

  const pastClose = poll.closesAt && poll.closesAt <= new Date();
  await prisma.poll.update({
    where: { id: poll.id },
    data: {
      status: "OPEN",
      closedAt: null,
      closesAt: pastClose ? null : poll.closesAt,
    },
  });

  after(() => writeAuditLog({ pollId: poll.id, actorId: user.id, action: "poll.reopened" }));

  revalidatePath(`/p/${slug}`);
  revalidatePath("/");
}

export async function editPoll(formData) {
  const user = await requireUser();
  const slug = String(formData.get("slug") ?? "");

  const poll = await prisma.poll.findUnique({
    where: { slug },
    select: {
      id: true,
      creatorId: true,
      type: true,
      _count: { select: { ballots: true } },
    },
  });

  if (!poll || poll.creatorId !== user.id) {
    redirect(`/p/${slug}?error=unauthorized`);
  }

  let question;
  let closesAt;
  let quorum;
  let nextOptions = null;
  const rawOptions = formData.getAll("options");

  try {
    question = validateQuestion(formData.get("question"));
    const offsetMinutes = parseTimezoneOffset(formData.get("timezoneOffsetMinutes"));
    closesAt = parseClosingDate(formData.get("closesAt"), offsetMinutes);
    quorum = parseQuorum(formData.get("quorum"));

    if (
      rawOptions.length > 0 &&
      ["SINGLE", "MULTIPLE", "RANKED", "RATING"].includes(poll.type) &&
      poll._count.ballots === 0
    ) {
      nextOptions = validateOptions(rawOptions, poll.type);
    }
  } catch (error) {
    redirect(`/p/${slug}?error=${encodeURIComponent(error.message)}`);
  }

  if (nextOptions) {
    await prisma.$transaction([
      prisma.poll.update({
        where: { id: poll.id },
        data: { question, closesAt, quorum },
      }),
      prisma.pollOption.deleteMany({ where: { pollId: poll.id } }),
      prisma.pollOption.createMany({
        data: nextOptions.map((label, position) => ({
          pollId: poll.id,
          label,
          position,
        })),
      }),
    ]);
  } else {
    await prisma.poll.update({
      where: { id: poll.id },
      data: { question, closesAt, quorum },
    });
  }

  after(() =>
    writeAuditLog({
      pollId: poll.id,
      actorId: user.id,
      action: "poll.edited",
      metadata: { question, quorum, optionsUpdated: Boolean(nextOptions) },
    }),
  );

  revalidatePath(`/p/${slug}`);
  revalidatePath("/");
}

export async function deletePoll(formData) {
  const user = await requireUser();
  const slug = String(formData.get("slug") ?? "");

  const poll = await prisma.poll.findUnique({
    where: { slug },
    select: { id: true, creatorId: true },
  });

  if (!poll || poll.creatorId !== user.id) {
    redirect(`/p/${slug}?error=unauthorized`);
  }

  await prisma.poll.delete({ where: { id: poll.id } });

  revalidatePath("/");
  redirect("/?pollDeleted=1");
}
