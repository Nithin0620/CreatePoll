"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, requireUser } from "@/lib/auth";
import { canAccessPoll, isRestrictedMember, passwordCookieName } from "@/lib/access";
import { writeAuditLog } from "@/lib/audit";
import { sendInviteEmail } from "@/lib/email";
import { createInviteToken, hashInviteToken } from "@/lib/invite";
import { verifyPassword } from "@/lib/password";
import { notifyPollResultsPublished } from "@/lib/results-notify";
import { createSignedValue } from "@/lib/signed-cookie";
import { validateSingleOption } from "@/lib/validation";

export async function verifyPollPassword(formData) {
  const slug = String(formData.get("slug") ?? "");
  const password = String(formData.get("password") ?? "");

  const poll = await prisma.poll.findUnique({
    where: { slug },
    select: { id: true, creatorId: true, visibility: true, passwordHash: true },
  });

  if (!poll || !poll.passwordHash) redirect(`/p/${slug}?error=invalid-poll`);

  const user = await getCurrentUser();
  const userId = user?.id ?? null;

  if (
    poll.visibility === "RESTRICTED" &&
    poll.creatorId !== userId &&
    !(await isRestrictedMember(poll.id, userId))
  ) {
    redirect(`/p/${slug}?error=access-denied`);
  }

  if (!verifyPassword(password, poll.passwordHash)) {
    redirect(`/p/${slug}?error=wrong-password`);
  }

  const cookieStore = await cookies();
  cookieStore.set(passwordCookieName(poll.id), createSignedValue({ pollId: poll.id }), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60,
    path: "/",
  });

  after(() => writeAuditLog({ pollId: poll.id, actorId: userId, action: "password.verified" }));

  revalidatePath(`/p/${slug}`);
  redirect(`/p/${slug}`);
}

export async function createInvite(formData) {
  const user = await requireUser();
  const slug = String(formData.get("slug") ?? "");
  const rawEmail = String(formData.get("email") ?? "").trim().toLowerCase();
  const email = rawEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail) ? rawEmail : null;

  if (rawEmail && !email) {
    redirect(`/p/${slug}?error=${encodeURIComponent("Enter a valid email address.")}`);
  }

  const poll = await prisma.poll.findUnique({
    where: { slug },
    select: { id: true, creatorId: true, question: true },
  });

  if (!poll || poll.creatorId !== user.id) {
    redirect(`/p/${slug}?error=unauthorized`);
  }

  const token = createInviteToken();
  await prisma.pollInvite.create({
    data: {
      pollId: poll.id,
      tokenHash: hashInviteToken(token),
      email,
      createdById: user.id,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  });

  let emailStatus = "";
  if (email) {
    try {
      const result = await sendInviteEmail({
        email,
        question: poll.question,
        token,
        creatorName: user.name || user.email,
      });
      emailStatus = result.delivered ? "&emailSent=1" : "&emailSkipped=1";
    } catch (err) {
      const reason = String(err?.message ?? "Unknown error").slice(0, 180);
      console.warn("[invite-email]", reason);
      emailStatus = `&emailFailed=${encodeURIComponent(reason)}`;
    }
  }

  after(() =>
    writeAuditLog({
      pollId: poll.id,
      actorId: user.id,
      action: "invite.created",
      metadata: email ? { email } : null,
    }),
  );

  revalidatePath(`/p/${slug}`);
  redirect(`/p/${slug}?invite=${encodeURIComponent(token)}${emailStatus}`);
}

export async function revokeInvite(formData) {
  const user = await requireUser();
  const slug = String(formData.get("slug") ?? "");
  const inviteId = String(formData.get("inviteId") ?? "");

  const poll = await prisma.poll.findUnique({
    where: { slug },
    select: { id: true, creatorId: true },
  });

  if (!poll || poll.creatorId !== user.id) {
    redirect(`/p/${slug}?error=unauthorized`);
  }

  await prisma.pollInvite.deleteMany({
    where: { id: inviteId, pollId: poll.id, usedAt: null },
  });

  after(() =>
    writeAuditLog({
      pollId: poll.id,
      actorId: user.id,
      action: "invite.revoked",
      metadata: { inviteId },
    }),
  );

  revalidatePath(`/p/${slug}`);
}

export async function joinWithInvite(formData) {
  const user = await requireUser();
  const token = String(formData.get("token") ?? "");

  const invite = await prisma.pollInvite.findUnique({
    where: { tokenHash: hashInviteToken(token) },
    select: { id: true, pollId: true, expiresAt: true, usedAt: true, poll: { select: { slug: true } } },
  });

  if (!invite || invite.usedAt || invite.expiresAt <= new Date()) {
    redirect("/?error=invite-expired");
  }

  await prisma.$transaction([
    prisma.pollMember.upsert({
      where: { pollId_userId: { pollId: invite.pollId, userId: user.id } },
      update: {},
      create: { pollId: invite.pollId, userId: user.id },
    }),
    prisma.pollInvite.update({
      where: { id: invite.id },
      data: { usedAt: new Date() },
    }),
  ]);

  after(() => writeAuditLog({ pollId: invite.pollId, actorId: user.id, action: "invite.accepted" }));

  revalidatePath(`/p/${invite.poll.slug}`);
  redirect(`/p/${invite.poll.slug}?joined=1`);
}

export async function addOption(formData) {
  const user = await requireUser();
  const slug = String(formData.get("slug") ?? "");

  const poll = await prisma.poll.findUnique({
    where: { slug },
    include: {
      options: { select: { id: true, label: true, createdById: true } },
    },
  });

  if (!poll) redirect(`/p/${slug}?error=invalid-poll`);
  if (!(await canAccessPoll(poll, user.id))) redirect(`/p/${slug}?error=access-denied`);

  let label;
  try {
    label = validateSingleOption(formData.get("label"));
  } catch (error) {
    redirect(`/p/${slug}?error=${encodeURIComponent(error.message)}`);
  }

  const normalized = label.toLowerCase();
  const duplicate = poll.options.some((option) => option.label.trim().toLowerCase() === normalized);
  const ownCount = poll.options.filter((option) => option.createdById === user.id).length;

  if (!poll.allowAddOptions || poll.status !== "OPEN") {
    redirect(`/p/${slug}?error=option-adding-closed`);
  }

  if (poll.options.length >= 30) {
    redirect(`/p/${slug}?error=option-limit`);
  }

  if (ownCount >= 3) {
    redirect(`/p/${slug}?error=option-limit`);
  }

  if (duplicate) {
    redirect(`/p/${slug}?error=duplicate-option`);
  }

  await prisma.pollOption.create({
    data: {
      pollId: poll.id,
      label,
      position: poll.options.length,
      createdById: user.id,
      status: "APPROVED",
    },
  });

  revalidatePath(`/p/${slug}`);
}

export async function addComment(formData) {
  const user = await requireUser();
  const slug = String(formData.get("slug") ?? "");
  const body = String(formData.get("body") ?? "").trim().replace(/\s+/g, " ");

  const poll = await prisma.poll.findUnique({
    where: { slug },
    select: {
      id: true,
      status: true,
      allowComments: true,
      creatorId: true,
      visibility: true,
      passwordHash: true,
    },
  });

  if (!poll) redirect(`/p/${slug}?error=invalid-poll`);
  if (!(await canAccessPoll(poll, user.id))) redirect(`/p/${slug}?error=access-denied`);

  if (!poll.allowComments || poll.status !== "OPEN") {
    redirect(`/p/${slug}?error=comments-closed`);
  }

  if (!body || body.length > 500) {
    redirect(`/p/${slug}?error=invalid-comment`);
  }

  const existing = await prisma.pollComment.count({
    where: { pollId: poll.id, authorId: user.id },
  });

  if (existing >= 20) {
    redirect(`/p/${slug}?error=comment-limit`);
  }

  await prisma.pollComment.create({
    data: { pollId: poll.id, authorId: user.id, body },
  });

  revalidatePath(`/p/${slug}`);
}

export async function revealPoll(formData) {
  const user = await requireUser();
  const slug = String(formData.get("slug") ?? "");

  const poll = await prisma.poll.findUnique({
    where: { slug },
    select: { id: true, creatorId: true },
  });

  if (!poll || poll.creatorId !== user.id) {
    redirect(`/p/${slug}?error=unauthorized`);
  }

  await prisma.poll.update({
    where: { id: poll.id },
    data: { resultsRevealedAt: new Date() },
  });

  after(async () => {
    await writeAuditLog({ pollId: poll.id, actorId: user.id, action: "results.revealed" });
    await notifyPollResultsPublished(poll.id).catch((err) =>
      console.warn("[results-email]", err?.message),
    );
  });

  revalidatePath(`/p/${slug}`);
}
