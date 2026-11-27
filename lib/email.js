export async function sendReminderEmail({ email, question, slug, nudge }) {
  const webhook = process.env.REMINDER_WEBHOOK_URL;

  if (!webhook || !email) {
    return { delivered: false };
  }

  const response = await fetch(webhook, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      to: email,
      subject: `Reminder ${nudge}: ${question}`,
      text: `You still have time to vote: /p/${slug}`,
    }),
  });

  if (!response.ok) {
    throw new Error(`reminder delivery failed: ${response.status}`);
  }

  return { delivered: true };
}
