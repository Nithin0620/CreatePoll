import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteCollection, renameCollection } from "@/app/actions/collections";
import Header from "@/components/Header";
import GoogleButton from "@/components/GoogleButton";
import PollCard from "@/components/PollCard";
import SubmitButton from "@/components/SubmitButton";
import { getCurrentUser } from "@/lib/auth";
import { getCollectionDTO } from "@/lib/data";

export const instant = false;

export default async function CollectionPage({ params, searchParams }) {
  const { id } = await params;
  const { error, renamed } = await searchParams;
  const sessionUser = await getCurrentUser();

  if (!sessionUser) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Header user={null} />
        <main className="mx-auto w-full max-w-xl px-5 py-12">
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
            <h1 className="text-2xl font-semibold text-slate-900">Sign in to view collections</h1>
            <div className="mt-6 flex justify-center">
              <GoogleButton next={`/collections/${id}`} />
            </div>
          </div>
        </main>
      </div>
    );
  }

  const collection = await getCollectionDTO(id, sessionUser.id);
  if (!collection) notFound();

  const user = { name: sessionUser.name, email: sessionUser.email };

  return (
    <div className="min-h-screen bg-slate-50">
      <Header user={user} />
      <main className="mx-auto w-full max-w-5xl space-y-8 px-5 py-12">
        <Link href="/" className="text-sm font-semibold text-slate-900">
          ← Back to dashboard
        </Link>

        {error ? (
          <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
        ) : null}
        {renamed ? (
          <p className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700">Renamed.</p>
        ) : null}

        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="flex items-center gap-2 text-2xl font-semibold text-slate-900">
              <span
                className="inline-block h-4 w-4 rounded-full"
                style={{ backgroundColor: collection.color }}
              />
              {collection.name}
            </h1>
            <form action={deleteCollection}>
              <input type="hidden" name="id" value={collection.id} />
              <SubmitButton
                pendingText="Deleting…"
                spinnerSize="xs"
                className="text-sm font-medium text-red-600 hover:text-red-800"
              >
                Delete collection
              </SubmitButton>
            </form>
          </div>
          <form action={renameCollection} className="mt-5 flex flex-wrap gap-2">
            <input type="hidden" name="id" value={collection.id} />
            <input
              name="name"
              defaultValue={collection.name}
              minLength={2}
              maxLength={120}
              className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <SubmitButton
              pendingText="Renaming…"
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
            >
              Rename
            </SubmitButton>
          </form>
        </section>

        {collection.polls.length === 0 ? (
          <p className="text-sm text-slate-400">No polls in this collection yet.</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {collection.polls.map((poll) => (
              <PollCard key={poll.id} poll={poll} allowDuplicate />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
