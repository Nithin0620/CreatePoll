export async function verifyCaptcha(token) {
  const secret = process.env.TURNSTILE_SECRET_KEY;

  if (!secret) return true;
  if (!token) return false;

  const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ secret, response: String(token) }),
  });

  if (!response.ok) return false;

  const result = await response.json();
  return Boolean(result.success);
}
