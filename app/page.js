import Link from "next/link";
import { createCollection } from "@/app/actions/collections";
import { createPollFromTemplate } from "@/app/actions/polls";
import Header from "@/components/Header";
import PollCard from "@/components/PollCard";
import SubmitButton from "@/components/SubmitButton";
import { getCurrentUser } from "@/lib/auth";
import { getHomeDTO, getTemplatesDTO } from "@/lib/data";

export const instant = false;

function Section({ title, polls, empty, allowDuplicate = false }) {
  return (
    <section className="space-y-4">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">{title}</h2>
      {polls.length === 0 ? (
        <p className="text-sm text-slate-400">{empty}</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {polls.map((poll) => (
            <PollCard key={poll.id} poll={poll} allowDuplicate={allowDuplicate} />
          ))}
        </div>
      )}
    </section>
  );
}

export default async function Home({ searchParams }) {
  const sessionUser = await getCurrentUser();
  const user = sessionUser ? { name: sessionUser.name, email: sessionUser.email } : null;
  const data = await getHomeDTO(sessionUser?.id ?? null);
  const templates = await getTemplatesDTO(sessionUser?.id ?? null);
  const { error, collectionCreated, collectionDeleted } = await searchParams;

  return (
    <div className="min-h-screen bg-slate-50">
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

        {!user ? (
          <div className="mx-auto max-w-xl text-center">
            <h1 className="text-4xl font-semibold tracking-tight text-slate-900">
              Create. Share. Vote. Decide.
            </h1>
            <p className="mt-4 text-base text-slate-600">
              A decision starts with one link. No dashboard to learn, no clutter to skip.
            </p>
            <div className="mt-8">
              <Link
                href="/signin"
                className="inline-flex rounded-xl bg-slate-900 px-6 py-3 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Get started
              </Link>
            </div>
          </div>
        ) : (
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

            <section className="space-y-4">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                Collections
              </h2>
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
                      className="rounded-xl border border-slate-200 bg-white p-4"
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
            </section>

            <section className="space-y-4">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                Start from a template
              </h2>
              <div className="grid gap-3 md:grid-cols-3">
                {templates.map((template) => (
                  <form
                    key={template.id}
                    action={createPollFromTemplate}
                    className="rounded-xl border border-slate-200 bg-white p-4"
                  >
                    <input type="hidden" name="templateId" value={template.id} />
                    <p className="text-sm font-semibold text-slate-900">{template.name}</p>
                    <p className="mt-1 text-xs text-slate-500">{template.type}</p>
                    <SubmitButton
                      pendingText="Loading template…"
                      spinnerSize="xs"
                      className="mt-3 text-sm font-medium text-indigo-600 hover:text-indigo-800"
                    >
                      Use template →
                    </SubmitButton>
                  </form>
                ))}
              </div>
            </section>

            <Section
              title="Active polls"
              polls={data.active}
              empty="No active polls. Create one in ten seconds."
              allowDuplicate
            />
            <Section
              title="Recently closed"
              polls={data.closed}
              empty="Closed polls will appear here."
              allowDuplicate
            />
            <Section
              title="Polls you voted in"
              polls={data.participated}
              empty="Polls you participate in will appear here."
            />
          </div>
        )}
      </main>
    </div>
  );
}
