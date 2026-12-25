import Link from "next/link";
import { notFound } from "next/navigation";
import Header from "@/components/Header";
import GoogleButton from "@/components/GoogleButton";
import { getCurrentUser } from "@/lib/auth";
import { getAuditLogDTO, getPollDTO } from "@/lib/data";

export const instant = false;

export default async function AuditPage({ params }) {
  const { slug } = await params;
  const sessionUser = await getCurrentUser();

  if (!sessionUser) {
    return (
      <div className="min-h-screen bg-[#f7f5f0]">
        <Header user={null} />
        <main className="mx-auto w-full max-w-xl px-5 py-12">
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
            <h1 className="text-2xl font-semibold text-slate-900">Sign in to view the audit log</h1>
            <div className="mt-6 flex justify-center">
              <GoogleButton next={`/p/${slug}/audit`} />
            </div>
          </div>
        </main>
      </div>
    );
  }

  const poll = await getPollDTO(slug, sessionUser.id);
  if (!poll || poll.gate || !poll.isCreator) notFound();

  const logs = await getAuditLogDTO(slug, sessionUser.id);
  const user = { name: sessionUser.name, email: sessionUser.email };

  return (
    <div className="min-h-screen bg-[#f7f5f0]">
      <Header user={user} />
      <main className="mx-auto w-full max-w-3xl space-y-8 px-5 py-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-slate-900">Audit log</h1>
            <p className="mt-2 text-sm text-slate-500">{poll.question}</p>
          </div>
          <Link href={`/p/${poll.slug}`} className="text-sm font-semibold text-slate-900">
            ← Back to poll
          </Link>
        </div>

        {logs.length === 0 ? (
          <p className="text-sm text-slate-400">No creator actions recorded yet.</p>
        ) : (
          <div className="space-y-3">
            {logs.map((log) => (
              <section key={log.id} className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-sm font-semibold text-slate-900">{log.action}</span>
                  <span className="text-xs text-slate-400">
                    {new Date(log.createdAt).toLocaleString("en-US")}
                  </span>
                </div>
                {log.metadata ? (
                  <pre className="mt-3 overflow-x-auto rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
                    {JSON.stringify(log.metadata, null, 2)}
                  </pre>
                ) : null}
              </section>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
