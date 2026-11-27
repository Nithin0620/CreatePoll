import { createPollFromTemplate } from "@/app/actions/polls";
import Header from "@/components/Header";
import CreatePollForm from "@/components/CreatePollForm";
import GoogleButton from "@/components/GoogleButton";
import SubmitButton from "@/components/SubmitButton";
import { getCurrentUser } from "@/lib/auth";
import { getCollectionsDTO, getTemplatesDTO } from "@/lib/data";

export const instant = false;

export default async function NewPoll({ searchParams }) {
  const sessionUser = await getCurrentUser();
  const user = sessionUser ? { name: sessionUser.name, email: sessionUser.email } : null;
  const { error } = await searchParams;
  const templates = await getTemplatesDTO(sessionUser?.id ?? null);
  const collections = await getCollectionsDTO(sessionUser?.id ?? null);

  return (
    <div className="min-h-screen bg-slate-50">
      <Header user={user} />

      <main className="mx-auto w-full max-w-xl px-5 py-12">
        {!user ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
            <h1 className="text-2xl font-semibold text-slate-900">Sign in to create a poll</h1>
            <p className="mt-2 text-sm text-slate-500">One Google account is all you need.</p>
            <div className="mt-6 flex justify-center">
              <GoogleButton next="/new" />
            </div>
          </div>
        ) : (
          <>
            <h1 className="mb-8 text-3xl font-semibold tracking-tight text-slate-900">
              Create a poll
            </h1>
            <CreatePollForm error={error} collections={collections} />

            {templates.length ? (
              <section className="mt-10 space-y-3">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                  Or start from a template
                </h2>
                <div className="grid gap-3 sm:grid-cols-2">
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
            ) : null}
          </>
        )}
      </main>
    </div>
  );
}
