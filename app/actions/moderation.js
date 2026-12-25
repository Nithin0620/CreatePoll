"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { parseBoolean } from "@/lib/validation";

export async function moderateComment(formData) {
  const user = await requireUser();
  const slug = String(formData.get("slug") ?? "");
  const commentId = String(formData.get("commentId") ?? "");
  const hidden = parseBoolean(formData.get("hidden"));

  const poll = await prisma.poll.findUnique({
    where: { slug },
    select: { id: true, creatorId: true },
  });

  if (!poll || poll.creatorId !== user.id) {
    redirect(`/p/${slug}?error=unauthorized`);
  }

  const comment = await prisma.pollComment.findFirst({
    where: { id: commentId, pollId: poll.id },
    select: { id: true },
  });

  if (!comment) redirect(`/p/${slug}?error=comment-not-found`);

  await prisma.pollComment.update({
    where: { id: comment.id },
    data: { isHidden: hidden },
  });
  after(() =>
    writeAuditLog({
      pollId: poll.id,
      actorId: user.id,
      action: hidden ? "comment.hidden" : "comment.restored",
      metadata: { commentId: comment.id },
    }),
  );

  revalidatePath(`/p/${slug}`);
}

export async function moderateAnswer(formData) {
  const user = await requireUser();
  const slug = String(formData.get("slug") ?? "");
  const selectionId = String(formData.get("selectionId") ?? "");
  const hidden = parseBoolean(formData.get("hidden"));

  const poll = await prisma.poll.findUnique({
    where: { slug },
    select: { id: true, creatorId: true },
  });

  if (!poll || poll.creatorId !== user.id) {
    redirect(`/p/${slug}?error=unauthorized`);
  }

  const selection = await prisma.ballotSelection.findFirst({
    where: { id: selectionId, ballot: { pollId: poll.id } },
    select: { id: true },
  });

  if (!selection) redirect(`/p/${slug}?error=answer-not-found`);

  await prisma.ballotSelection.update({
    where: { id: selection.id },
    data: { isHidden: hidden },
  });
  after(() =>
    writeAuditLog({
      pollId: poll.id,
      actorId: user.id,
      action: hidden ? "answer.hidden" : "answer.restored",
      metadata: { selectionId: selection.id },
    }),
  );

  revalidatePath(`/p/${slug}`);
}
