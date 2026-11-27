import { runRecurringJob } from "@/lib/jobs";

async function handle(request) {
  const secret = process.env.CRON_SECRET;
  const authorization = request.headers.get("authorization");

  if (!secret || authorization !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await runRecurringJob();
  return Response.json(result);
}

export async function GET(request) {
  return handle(request);
}

export async function POST(request) {
  return handle(request);
}
