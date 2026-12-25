import Link from "next/link";
import { createCollection } from "@/app/actions/collections";
import DashboardPolls from "@/components/DashboardPolls";
import Header from "@/components/Header";
import LandingPage from "@/components/LandingPage";
import SubmitButton from "@/components/SubmitButton";
import { getCurrentUser } from "@/lib/auth";
import { getHomeDTO, getTemplatesDTO } from "@/lib/data";

export const metadata = {
  title: "CreatePoll — Create. Share. Vote. Decide.",
  description: "Ask once, share one link, and turn real answers into a clear decision.",
};
export const instant = false;

export default async function Home({ searchParams }) {
  const sessionUser = await getCurrentUser();

  if (!sessionUser) {
    return (
      <div className="min-h-screen bg-white">
        <Header user={null} />
        <LandingPage />
      </div>
    );
  }

  const user = { name: sessionUser.name, email: sessionUser.email };
  const [data, templates, resolvedSearchParams] = await Promise.all([
    getHomeDTO(sessionUser.id),
    getTemplatesDTO(sessionUser.id),
    searchParams,
  ]);
  const { error, collectionCreated, collectionDeleted, pollDeleted } = resolvedSearchParams;

  return (
    <div className="min-h-screen bg-[#f7f5f0]">
      <Header user={user} />

      <main className="mx-auto w-full max-w-5xl px-5 py-12">
        {error ? (
          <p className="mb-8 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
        ) : null}
        {collectionCreated ? (
          <p className="mb-8 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            Collection created.
          </p>
        ) : null}
        {collectionDeleted ? (
          <p className="mb-8 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            Collection deleted.
          </p>
        ) : null}
        {pollDeleted ? (
          <p className="mb-8 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            Poll deleted.
          </p>
        ) : null}

        <div className="space-y-12">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h1 className="text-3xl font-semibold tracking-tight text-slate-900">Your polls</h1>
                <p className="mt-2 text-sm text-slate-500">Everything you created or voted in.</p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/history"
                  className="inline-flex rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-white"
                >
                  Decision history
                </Link>
                <Link
                  href="/new"
                  className="inline-flex rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800"
                >
                  Create a poll
                </Link>
              </div>
            </div>

            <DashboardPolls
              active={data.active}
              closed={data.closed}
              participated={data.participated}
              collections={data.collections}
            />

            <details className="rounded-2xl border border-slate-200 bg-white p-5">
              <summary className="cursor-pointer text-sm font-semibold text-slate-900">
                Collections ({data.collections.length})
              </summary>
              <div className="mt-4 space-y-4">
                <form action={createCollection} className="flex flex-wrap gap-2">
                  <input
                    name="name"
                    required
                    minLength={2}
                    maxLength={120}
                    placeholder="New collection name"
                    className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    name="color"
                    type="color"
                    defaultValue="#6366f1"
                    className="h-10 w-12 cursor-pointer rounded-lg border border-slate-300"
                  />
                  <SubmitButton
                    pendingText="Adding…"
                    className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
                  >
                    Add collection
                  </SubmitButton>
                </form>
                {data.collections.length === 0 ? (
                  <p className="text-sm text-slate-400">
                    Collections group related polls on your dashboard.
                  </p>
                ) : (
                  <div className="grid gap-3 md:grid-cols-3">
                    {data.collections.map((collection) => (
                      <Link
                        key={collection.id}
                        href={`/collections/${collection.id}`}
                        className="rounded-xl border border-slate-200 bg-slate-50 p-4 hover:border-slate-300"
                      >
                        <span
                          className="mr-2 inline-block h-3 w-3 rounded-full"
                          style={{ backgroundColor: collection.color }}
                        />
                        <span className="text-sm font-semibold text-slate-900">{collection.name}</span>
                        <p className="mt-1 text-xs text-slate-500">{collection.pollCount} polls</p>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </details>

            <details className="rounded-2xl border border-slate-200 bg-white p-5">
              <summary className="cursor-pointer text-sm font-semibold text-slate-900">
                Start from a template ({templates.length})
              </summary>
              <div className="mt-4 grid gap-3 md:grid-cols-3">
                {templates.map((template) => (
                  <div
                    key={template.id}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-4"
                  >
                    <p className="text-sm font-semibold text-slate-900">{template.name}</p>
                    <p className="mt-1 text-xs text-slate-500">{template.type}</p>
                    <Link
                      href={`/new?template=${encodeURIComponent(template.id)}`}
                      className="mt-3 inline-block text-sm font-medium text-indigo-600 hover:text-indigo-800"
                    >
                      Use template →
                    </Link>
                  </div>
                ))}
              </div>
            </details>
        </div>
      </main>
    </div>
  );
}
