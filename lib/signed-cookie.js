import { createHmac, timingSafeEqual } from "node:crypto";

function sign(body) {
  return createHmac("sha256", process.env.AUTH_SECRET || "development-secret")
    .update(body)
    .digest("base64url");
}

export function createSignedValue(payload, maxAgeSeconds = 3600) {
  const body = Buffer.from(
    JSON.stringify({ ...payload, exp: Date.now() + maxAgeSeconds * 1000 }),
  ).toString("base64url");

  return `${body}.${sign(body)}`;
}

export function readSignedValue(token) {
  if (typeof token !== "string") return null;

  const [body, signature] = token.split(".");
  if (!body || !signature) return null;

  const expected = sign(body);
  if (
    signature.length !== expected.length ||
    !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
  ) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (!payload.exp || payload.exp <= Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}
