import { getCurrentUser } from "@/lib/auth";
import { getPollResultsDTO } from "@/lib/data";

export async function GET(_request, context) {
  const { slug } = await context.params;
  const user = await getCurrentUser();
  const results = await getPollResultsDTO(slug, user?.id ?? null);

  if (!results) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  if (results.gate) {
    return Response.json({ error: "Access denied" }, { status: 403 });
  }

  return Response.json(results, {
    headers: { "Cache-Control": "no-store" },
  });
}
