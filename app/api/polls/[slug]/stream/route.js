import { getCurrentUser } from "@/lib/auth";
import { getPollResultsDTO } from "@/lib/data";

export async function GET(request, context) {
  const { slug } = await context.params;
  const user = await getCurrentUser();
  const viewerId = user?.id ?? null;
  const initial = await getPollResultsDTO(slug, viewerId);

  if (!initial) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  if (initial.gate) {
    return Response.json({ error: "Access denied" }, { status: 403 });
  }

  const encoder = new TextEncoder();
  let intervalId = null;

  const stream = new ReadableStream({
    start(controller) {
      let lastSerialized = JSON.stringify(initial);
      let closed = false;

      function send(payload) {
        if (closed) return;
        controller.enqueue(encoder.encode(`data: ${payload}\n\n`));
      }

      function finish() {
        if (closed) return;
        closed = true;
        if (intervalId) clearInterval(intervalId);
        try {
          controller.close();
        } catch {
          return;
        }
      }

      send(lastSerialized);

      if (initial.status === "CLOSED") {
        finish();
        return;
      }

      const startedAt = Date.now();
      intervalId = setInterval(async () => {
        if (closed || request.signal.aborted || Date.now() - startedAt > 50_000) {
          finish();
          return;
        }

        try {
          const next = await getPollResultsDTO(slug, viewerId);
          if (!next || next.gate) {
            finish();
            return;
          }

          const serialized = JSON.stringify(next);
          if (serialized !== lastSerialized) {
            lastSerialized = serialized;
            send(serialized);
          }

          if (next.status === "CLOSED") {
            finish();
          }
        } catch {
          finish();
        }
      }, 3000);

      request.signal.addEventListener("abort", finish);
    },
    cancel() {
      if (intervalId) clearInterval(intervalId);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
