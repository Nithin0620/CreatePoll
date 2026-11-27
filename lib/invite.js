import { createHash, randomBytes } from "node:crypto";

export function createInviteToken() {
  return randomBytes(24).toString("base64url");
}

export function hashInviteToken(token) {
  return createHash("sha256").update(String(token)).digest("hex");
}
