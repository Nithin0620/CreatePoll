import Link from "next/link";
import { notFound } from "next/navigation";
import Header from "@/components/Header";
import LiveResults from "@/components/LiveResults";
import { getCurrentUser } from "@/lib/auth";
import { getPollDTO } from "@/lib/data";

export const metadata = { title: "Poll results" };
export const instant = false;

export default async function ResultsPage({ params }) {
  const { slug } = await params;
  const user = await getCurrentUser();
  const poll = await getPollDTO(slug, user?.id ?? null);

  if (!poll) notFound();

  const headerUser = user ? { name: user.name, email: user.email } : null;

  if (poll.gate) {
    return (
      <div className="min-h-screen bg-[#f7f5f0]">
        <Header user={headerUser} />
        <main className="px-5 py-10">
          <div className="mx-auto w-full max-w-xl space-y-6">
            <Link href={`/p/${poll.slug}`} className="text-sm font-semibold text-slate-900">
              ← Back to poll
            </Link>
            <section className="rounded-2xl border border-slate-200 bg-white p-6">
              <h1 className="text-xl font-semibold text-slate-900">This poll is private</h1>
              <p className="mt-2 text-sm text-slate-500">
                Open the poll link to unlock results.
              </p>
            </section>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f5f0]">
      <Header user={headerUser} />
      <main className="px-5 py-10">
        <div className="mx-auto w-full max-w-xl space-y-6">
          <Link href={`/p/${poll.slug}`} className="text-sm font-semibold text-slate-900">
            ← Back to poll
          </Link>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{poll.question}</h1>
            <div className="mt-8">
              <LiveResults
                slug={poll.slug}
                initialResults={poll.results}
                initialVotes={poll.totalVotes}
                initialRevealMessage={poll.revealMessage}
                initialAnswers={poll.answers}
                initialAnnouncement={poll.announcement}
                initialWinnerIds={poll.winnerIds}
                type={poll.type}
                scaleMax={poll.scaleMax}
              />
            </div>
            {poll.decision ? (
              <div className="mt-8 rounded-xl bg-indigo-50 px-4 py-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700">Decision</p>
                <p className="mt-1 text-sm font-medium text-indigo-950">{poll.decision.announcement}</p>
                <p className="mt-1 text-xs text-indigo-700">
                  {poll.decision.method} · {new Date(poll.decision.decidedAt).toLocaleString("en-US")}
                </p>
              </div>
            ) : null}
          </section>
        </div>
      </main>
    </div>
  );
}
