"use server";

import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { canAccessPoll } from "@/lib/access";
import { verifyCaptcha } from "@/lib/captcha";
import { allowVoteAttempt, clientIp } from "@/lib/rate-limit";
import { closeExpiredPolls, getTemplateDTO } from "@/lib/data";
import { formatSlot } from "@/lib/datetime";
import { hashPassword } from "@/lib/password";
import { slugify, withSuffix } from "@/lib/slug";
import { templateOptions, templateSlots } from "@/lib/templates";
import {
  parseBoolean,
  parseClosingDate,
  parseMaxSelections,
  parsePassword,
  parseRevealCondition,
  parseScaleMax,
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
        select: { slug: true },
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
    groupDecision: parseBoolean(formData.get("groupDecision")),
    collectionId,
    maxSelections: parseMaxSelections(formData.get("maxSelections"), type, count),
    closesAt: parseClosingDate(formData.get("closesAt")),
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

  let values;
  try {
    const type = validateType(formData.get("type"));
    const question = validateQuestion(formData.get("question"));
    const options = validateOptions(formData.getAll("options"), type);
    const slots = validateSlotValues(formData.getAll("slots"), type);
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

async function submitBallot(formData, changing) {
  const user = await requireUser();
  await closeExpiredPolls();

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
      creatorId: true,
      visibility: true,
      passwordHash: true,
      options: { select: { id: true } },
    },
  });

  if (!poll) redirect("/?error=poll-not-found");
  if (!(await canAccessPoll(poll, user.id))) redirect(`/p/${slug}?error=access-denied`);

  const requestHeaders = await headers();
  const allowed = await allowVoteAttempt({
    pollId: poll.id,
    ip: clientIp(requestHeaders),
  });

  if (!allowed) redirect(`/p/${slug}?error=rate-limited`);
  if (!(await verifyCaptcha(formData.get("cf-turnstile-response")))) {
    redirect(`/p/${slug}?error=captcha-failed`);
  }

  const validOptionIds = new Set(poll.options.map((option) => option.id));
  const uniqueIds = new Set(optionIds);
  const isClosed =
    poll.status === "CLOSED" || (poll.closesAt !== null && poll.closesAt <= new Date());

  if (isClosed) redirect(`/p/${slug}?error=closed`);

  const existing = await prisma.ballot.findUnique({
    where: { pollId_userId: { pollId: poll.id, userId: user.id } },
    select: { id: true },
  });

  if (existing && !poll.allowChange) {
    redirect(`/p/${slug}?error=duplicate`);
  }

  if (changing && !existing) {
    redirect(`/p/${slug}?error=nothing-to-change`);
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
    redirect(`/p/${slug}?error=${encodeURIComponent(error.message)}`);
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
          userId: user.id,
          selections: {
            create: selections,
          },
        },
      });
    }
  } catch (error) {
    if (error.code === "P2002") {
      redirect(`/p/${slug}?error=duplicate`);
    }

    throw error;
  }

  revalidatePath(`/p/${slug}`);
  revalidatePath("/");
  redirect(`/p/${slug}?voted=1`);
}

export async function castVote(formData) {
  await submitBallot(formData, false);
}

export async function changeVote(formData) {
  await submitBallot(formData, true);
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
