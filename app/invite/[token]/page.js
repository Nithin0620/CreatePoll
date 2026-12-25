import { notFound } from "next/navigation";
import { joinWithInvite } from "@/app/actions/privacy";
import GoogleButton from "@/components/GoogleButton";
import Header from "@/components/Header";
import SubmitButton from "@/components/SubmitButton";
import { getCurrentUser } from "@/lib/auth";
import { getInviteDTO } from "@/lib/data";
import { hashInviteToken } from "@/lib/invite";

export const instant = false;

export default async function InvitePage({ params }) {
  const { token } = await params;
  const invite = await getInviteDTO(hashInviteToken(token));

  if (!invite) notFound();

  const user = await getCurrentUser();
  const headerUser = user ? { name: user.name, email: user.email } : null;

  return (
    <div className="min-h-screen bg-[#f7f5f0]">
      <Header user={headerUser} />
      <main className="px-5 py-10">
        <div className="mx-auto w-full max-w-xl space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <span className="text-xs font-medium text-indigo-700">Invitation</span>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
            {invite.question}
          </h1>
          <p className="mt-3 text-sm text-slate-500">
            {invite.creatorName} invited you to vote in this poll.
          </p>

          {user ? (
            <form action={joinWithInvite} className="mt-6">
              <input type="hidden" name="token" value={token} />
              <SubmitButton
                pendingText="Joining poll…"
                className="w-full rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white"
              >
                Join and view poll
              </SubmitButton>
            </form>
          ) : (
            <div className="mt-6">
              <GoogleButton next={`/invite/${token}`} label="Sign in to accept" />
            </div>
          )}
        </section>
        </div>
      </main>
    </div>
  );
}
