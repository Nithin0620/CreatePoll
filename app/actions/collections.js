"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";

function parseName(value) {
  const name = String(value ?? "").trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 120) {
    throw new Error("Collection names must be between 2 and 120 characters.");
  }
  return name;
}

function parseColor(value) {
  const color = String(value ?? "#6366f1");
  return /^#[0-9a-f]{6}$/i.test(color) ? color : "#6366f1";
}

export async function createCollection(formData) {
  const user = await requireUser();

  let name;
  try {
    name = parseName(formData.get("name"));
  } catch (error) {
    redirect(`/?error=${encodeURIComponent(error.message)}`);
  }

  await prisma.collection.create({
    data: { ownerId: user.id, name, color: parseColor(formData.get("color")) },
  });

  revalidatePath("/");
}

export async function renameCollection(formData) {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");

  const collection = await prisma.collection.findFirst({
    where: { id, ownerId: user.id },
    select: { id: true },
  });

  if (!collection) redirect("/?error=collection-not-found");

  let name;
  try {
    name = parseName(formData.get("name"));
  } catch (error) {
    redirect(`/collections/${id}?error=${encodeURIComponent(error.message)}`);
  }

  const colorInput = formData.get("color");
  const data = colorInput ? { name, color: parseColor(colorInput) } : { name };

  await prisma.collection.update({ where: { id }, data });
  after(() => writeAuditLog({ actorId: user.id, action: "collection.renamed", metadata: { collectionId: id } }));

  revalidatePath("/");
  revalidatePath(`/collections/${id}`);
  redirect(`/collections/${id}?renamed=1`);
}

export async function deleteCollection(formData) {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");

  const collection = await prisma.collection.findFirst({
    where: { id, ownerId: user.id },
    select: { id: true },
  });

  if (!collection) redirect("/?error=collection-not-found");

  await prisma.collection.delete({ where: { id } });
  after(() => writeAuditLog({ actorId: user.id, action: "collection.deleted", metadata: { collectionId: id } }));

  revalidatePath("/");
  redirect("/?collectionDeleted=1");
}

export async function setPollCollection(formData) {
  const user = await requireUser();
  const slug = String(formData.get("slug") ?? "");
  const collectionId = String(formData.get("collectionId") ?? "") || null;

  const poll = await prisma.poll.findUnique({
    where: { slug },
    select: { id: true, creatorId: true },
  });

  if (!poll || poll.creatorId !== user.id) {
    redirect(`/p/${slug}?error=unauthorized`);
  }

  if (collectionId) {
    const collection = await prisma.collection.findFirst({
      where: { id: collectionId, ownerId: user.id },
      select: { id: true },
    });

    if (!collection) redirect(`/p/${slug}?error=invalid-collection`);
  }

  await prisma.poll.update({
    where: { id: poll.id },
    data: { collectionId },
  });
  after(() =>
    writeAuditLog({
      pollId: poll.id,
      actorId: user.id,
      action: "poll.collection-set",
      metadata: { collectionId },
    }),
  );

  revalidatePath("/");
  revalidatePath(`/p/${slug}`);
}
