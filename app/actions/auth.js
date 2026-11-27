"use server";

import { signIn, signOut } from "@/auth";

function safeNext(value) {
  return typeof value === "string" && value.startsWith("/") && !value.startsWith("//")
    ? value
    : "/";
}

export async function signInWithGoogle(formData) {
  await signIn("google", { redirectTo: safeNext(formData?.get?.("next")) });
}

export async function signOutAction() {
  await signOut({ redirectTo: "/" });
}
