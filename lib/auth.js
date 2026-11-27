import "server-only";
import { io } from "next/cache";
import { auth } from "@/auth";

export async function getCurrentUser() {
  await io();
  const session = await auth();
  return session?.user ?? null;
}

export async function requireUser() {
  const user = await getCurrentUser();

  if (!user?.id) {
    throw new Error("UNAUTHORIZED");
  }

  return user;
}
