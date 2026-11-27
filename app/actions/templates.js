"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { parseBoolean } from "@/lib/validation";

export async function saveTemplate(formData) {
  const user = await requireUser();
  const slug = String(formData.get("slug") ?? "");

  const poll = await prisma.poll.findUnique({
    where: { slug },
    include: { options: { orderBy: { position: "asc" } } },
  });

  if (!poll || poll.creatorId !== user.id) {
    redirect(`/p/${slug}?error=unauthorized`);
  }

  const name = String(formData.get("name") ?? "").trim() || poll.question;

  if (name.length > 120) {
    redirect(`/p/${slug}?error=template-name-too-long`);
  }

  await prisma.template.create({
    data: {
      ownerId: user.id,
      name,
      type: poll.type,
      isPublic: parseBoolean(formData.get("isPublic")),
      payload: {
        question: poll.question,
        options: poll.options.map((option) => option.label),
        slots: poll.options.map((option) => option.value).filter(Boolean),
        scaleMax: poll.scaleMax,
      },
    },
  });

  revalidatePath("/");
  redirect(`/p/${slug}?templateSaved=1`);
}
