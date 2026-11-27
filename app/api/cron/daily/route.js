import { closeExpiredPolls } from "@/lib/data";
import { runReminderJob, runRecurringJob } from "@/lib/jobs";

async function handle(request) {
  const secret = process.env.CRON_SECRET;
  const authorization = request.headers.get("authorization");

  if (!secret || authorization !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [closed, reminders, recurring] = await Promise.allSettled([
    closeExpiredPolls(),
    runReminderJob(),
    runRecurringJob(),
  ]);

  return Response.json({
    ok: true,
    closed: closed.status === "fulfilled" ? closed.value : { error: closed.reason?.message },
    reminders: reminders.status === "fulfilled" ? reminders.value : { error: reminders.reason?.message },
    recurring: recurring.status === "fulfilled" ? recurring.value : { error: recurring.reason?.message },
  });
}

export async function GET(request) {
  return handle(request);
}

export async function POST(request) {
  return handle(request);
}
