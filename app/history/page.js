import Link from "next/link";
import Header from "@/components/Header";
import GoogleButton from "@/components/GoogleButton";
import SubmitButton from "@/components/SubmitButton";
import { getCurrentUser } from "@/lib/auth";
import { getCollectionsDTO, getHistoryDTO } from "@/lib/data";

export const instant = false;

export default async function HistoryPage({ searchParams }) {
  const { collectionId = "", mode = "all" } = await searchParams;
  const sessionUser = await getCurrentUser();

  if (!sessionUser) {
    return (
      <div className="min-h-screen bg-[#f7f5f0]">
        <Header user={null} />
        <main className="mx-auto w-full max-w-xl px-5 py-12">
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
            <h1 className="text-2xl font-semibold text-slate-900">Sign in to view history</h1>
            <div className="mt-6 flex justify-center">
              <GoogleButton next="/history" />
            </div>
          </div>
        </main>
      </div>
    );
  }

  const user = { name: sessionUser.name, email: sessionUser.email };
  const [collections, decisions] = await Promise.all([
    getCollectionsDTO(sessionUser.id),
    getHistoryDTO(sessionUser.id, collectionId, mode),
  ]);

  return (
    <div className="min-h-screen bg-[#f7f5f0]">
      <Header user={user} />
      <main className="mx-auto w-full max-w-5xl space-y-8 px-5 py-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-slate-900">Decision history</h1>
            <p className="mt-2 text-sm text-slate-500">Final announcements from closed polls.</p>
          </div>
          <Link href="/" className="text-sm font-semibold text-slate-900">
            ← Back to dashboard
          </Link>
        </div>

        <form className="flex flex-wrap items-center gap-2">
          <label htmlFor="collectionId" className="text-sm font-medium text-slate-700">
            Collection
          </label>
          <select
            id="collectionId"
            name="collectionId"
            defaultValue={collectionId}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All collections</option>
            {collections.map((collection) => (
              <option key={collection.id} value={collection.id}>
                {collection.name}
              </option>
            ))}
          </select>
          <select
            id="mode"
            name="mode"
            defaultValue={mode}
            aria-label="Poll filter"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="all">All closed polls</option>
            <option value="decisions">Recorded decisions only</option>
          </select>
          <SubmitButton
            pendingText="Filtering…"
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
          >
            Filter
          </SubmitButton>
        </form>

        {decisions.length === 0 ? (
          <p className="text-sm text-slate-400">No decisions recorded yet.</p>
        ) : (
          <div className="space-y-3">
            {decisions.map((decision) => (
              <section
                key={decision.id}
                className="rounded-xl border border-slate-200 bg-white p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Link
                      href={`/p/${decision.slug}`}
                      className="text-base font-semibold text-slate-900 hover:text-indigo-600"
                    >
                      {decision.question}
                    </Link>
                    <p className="mt-1 text-xs text-slate-500">
                      {decision.collectionName ?? "No collection"} · {decision.creatorName} · closed{" "}
                      {new Date(decision.closedAt).toLocaleDateString("en-US")}
                    </p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                    {decision.method}
                  </span>
                </div>
                <p className="mt-4 text-sm font-medium text-indigo-800">{decision.announcement}</p>
                {decision.winnerLabel ? (
                  <p className="mt-1 text-xs text-slate-500">Winner: {decision.winnerLabel}</p>
                ) : null}
              </section>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
