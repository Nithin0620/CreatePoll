import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

export function hashPassword(value) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(String(value), salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(value, stored) {
  if (!stored || typeof stored !== "string") return false;

  const [salt, expectedHex] = stored.split(":");
  if (!salt || !expectedHex) return false;

  try {
    const expected = Buffer.from(expectedHex, "hex");
    const actual = scryptSync(String(value), salt, expected.length);
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}
