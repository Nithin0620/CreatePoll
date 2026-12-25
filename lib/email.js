let warnedMissingEmailProvider = false;

function appBaseUrl() {
  return (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
}

function fromAddress() {
  const raw = process.env.RESEND_FROM_EMAIL || "CreatePoll <onboarding@resend.dev>";
  const cleaned = raw
    .replace(/\\r|\\n/g, "")
    .trim()
    .replace(/^["']+|["']+$/g, "")
    .trim();
  return cleaned || "CreatePoll <onboarding@resend.dev>";
}

async function sendWithResend({ to, subject, text, html }) {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return { configured: false, delivered: false };

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      authorization: `Bearer ${apiKey}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      from: fromAddress(),
      to: [to],
      subject,
      text,
      html,
    }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Resend delivery failed (${response.status}): ${detail}`);
  }

  return { configured: true, delivered: true };
}

export async function sendReminderEmail({ email, question, slug, nudge }) {
  if (!email) return { delivered: false };

  const pollUrl = `${appBaseUrl()}/p/${slug}`;
  const subject = `Reminder ${nudge}: ${question}`;
  const text = `You still have time to vote on "${question}": ${pollUrl}`;
  const html = `<p>You still have time to vote on <strong>${question}</strong>.</p><p><a href="${pollUrl}">Open poll</a></p>`;

  const resendResult = await sendWithResend({ to: email, subject, text, html });
  if (resendResult.configured) {
    return { delivered: resendResult.delivered };
  }

  const webhook = process.env.REMINDER_WEBHOOK_URL;
  if (!webhook) {
    if (!warnedMissingEmailProvider) {
      warnedMissingEmailProvider = true;
      console.warn(
        "[email] Neither RESEND_API_KEY nor REMINDER_WEBHOOK_URL is configured; emails will be skipped.",
      );
    }
    return { delivered: false };
  }

  const response = await fetch(webhook, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      to: email,
      subject,
      text: `You still have time to vote: /p/${slug}`,
    }),
  });

  if (!response.ok) {
    throw new Error(`reminder delivery failed: ${response.status}`);
  }

  return { delivered: true };
}

export async function sendInviteEmail({ email, question, token, creatorName }) {
  if (!email) return { delivered: false };

  const inviteUrl = `${appBaseUrl()}/invite/${encodeURIComponent(token)}`;
  const subject = `${creatorName || "Someone"} invited you to vote: ${question}`;
  const text = `${creatorName || "Someone"} invited you to vote on "${question}". Accept invite: ${inviteUrl}`;
  const html = `<p><strong>${creatorName || "Someone"}</strong> invited you to vote on <strong>${question}</strong>.</p><p><a href="${inviteUrl}">Accept invitation and vote</a></p>`;

  const result = await sendWithResend({ to: email, subject, text, html });
  return { delivered: result.delivered };
}

export async function sendResultsPublishedEmail({ email, question, slug, announcement }) {
  if (!email) return { delivered: false };

  const resultsUrl = `${appBaseUrl()}/p/${slug}/results`;
  const subject = `Results are in: ${question}`;
  const summary = announcement ? `${announcement} — ` : "";
  const text = `Results for "${question}" are now available. ${summary}View results: ${resultsUrl}`;
  const html = `<p>Results for <strong>${question}</strong> are now available.</p>${
    announcement ? `<p><strong>${announcement}</strong></p>` : ""
  }<p><a href="${resultsUrl}">View results</a></p>`;

  const resendResult = await sendWithResend({ to: email, subject, text, html });
  if (resendResult.configured) {
    return { delivered: resendResult.delivered };
  }

  const webhook = process.env.REMINDER_WEBHOOK_URL;
  if (!webhook) {
    return { delivered: false };
  }

  const response = await fetch(webhook, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ to: email, subject, text }),
  });

  if (!response.ok) {
    throw new Error(`results email delivery failed: ${response.status}`);
  }

  return { delivered: true };
}
