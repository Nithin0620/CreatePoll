import Link from "next/link";
import Header from "@/components/Header";
import GuidePreview from "@/components/GuidePreview";
import { getCurrentUser } from "@/lib/auth";

export const metadata = {
  title: "Guide — CreatePoll",
  description: "Learn every CreatePoll poll type, setting, and sharing option with a live preview.",
};
export const instant = false;

const SECTIONS = [
  ["start", "Start here"],
  ["preview", "Live preview"],
  ["types", "Poll types"],
  ["settings", "Settings"],
  ["recipes", "Recipes"],
  ["faq", "FAQ"],
];

const STEPS = [
  ["Create", "Write one question, choose a type, then decide who can vote and what they can see."],
  ["Share", "Copy the poll link, use the QR code, or send the messaging preview."],
  ["Vote", "Voters sign in with Google, answer once, and optionally change their answer."],
  ["Decide", "Read live results, reveal hidden results when ready, and keep the recorded winner."],
];

const TYPES = [
  ["Single choice", "One option wins", "Best for venues, owners, dates, and simple yes-or-no directions."],
  ["Multiple choice", "Several options can win", "Use a fixed choice limit for skills, topics, or shortlists."],
  ["Date / time", "Best slot wins", "Add UTC time slots and let the group find a shared window."],
  ["Ranked choice", "Preferences are ordered", "Borda points surface broad consensus instead of loud first picks."],
  ["Rating", "Highest average leads", "Score each item on a 1–5 or 1–10 scale with quorum checks."],
  ["Yes / No / Maybe", "Fast signal check", "Ideal for attendance, approvals, and quick readiness checks."],
  ["Open answer", "No automatic winner", "Collect short written ideas and hide inappropriate answers."],
];

const SETTINGS = [
  {
    title: "Access",
    body: "Control who gets in.",
    items: [
      ["Public link", "Anyone with the link can vote."],
      ["Restricted", "Only accepted invite members can vote."],
      ["Password", "Adds a hashed password gate with a signed cookie."],
    ],
  },
  {
    title: "Identity",
    body: "Decide what is visible.",
    items: [
      ["Google sign-in", "One account gets one ballot per poll."],
      ["Anonymous", "Voter names are hidden from results and comments."],
      ["Audit log", "Creators can still review access and moderation events."],
    ],
  },
  {
    title: "Ballot",
    body: "Shape the voting experience.",
    items: [
      ["Choice limit", "Multiple and date/time polls can require up to N selections."],
      ["Vote changes", "Let voters edit a submitted answer while the poll is open."],
      ["Comments", "Allow context after voting, with moderation controls."],
    ],
  },
  {
    title: "Results",
    body: "Choose when answers become visible.",
    items: [
      ["Immediate", "Results update as votes arrive."],
      ["Gated", "Use all-voted, closed, or manual reveal rules."],
      ["Decision", "Record the winner, quorum status, and tie outcome."],
    ],
  },
];

const RECIPES = [
  {
    name: "Plan a weekend trip",
    type: "Date / time or single choice",
    settings: "Public link, live results, group decision on",
    body: "Collect destination ideas first, then run a date/time poll for the final slot.",
  },
  {
    name: "Run a team offsite",
    type: "Ranked choice",
    settings: "Restricted access, anonymous votes, quorum on",
    body: "Rank sessions by preference so the final agenda reflects the whole group.",
  },
  {
    name: "Collect product feedback",
    type: "Rating or open answer",
    settings: "Hidden results until close, moderation on",
    body: "Score ideas first, then use an open poll for detailed suggestions.",
  },
];

const FAQS = [
  [
    "Do voters need a separate account?",
    "No. Voters use Google sign-in, which keeps one ballot per person without a separate signup form.",
  ],
  [
    "Can results stay private?",
    "Yes. Hide results until all invited voters answer, until the poll closes, or until you manually reveal them.",
  ],
  [
    "What happens when votes tie?",
    "CreatePoll reports a tie instead of inventing a winner. Quorum rules can also produce no clear decision.",
  ],
  [
    "Can I reuse a poll?",
    "Save it as a template, duplicate it from the dashboard, or schedule it as a recurring poll.",
  ],
];

function ArrowIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className="h-4 w-4 fill-none stroke-current stroke-2">
      <path d="M4 10h11m-4-4 4 4-4 4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default async function GuidePage() {
  const user = await getCurrentUser();

  return (
    <div className="min-h-screen overflow-x-hidden bg-white">
      <Header user={user ? { name: user.name, email: user.email } : null} />

      <main>
        <section className="border-b border-slate-200 bg-[#f7f5f0]">
          <div className="mx-auto w-full max-w-6xl px-5 py-14 sm:py-16">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">Field guide</p>
            <div className="mt-5 grid gap-8 lg:grid-cols-[1.2fr_.8fr] lg:items-end">
              <div>
                <h1 className="max-w-3xl text-4xl font-semibold leading-tight tracking-[-0.03em] text-slate-950 sm:text-5xl">
                  See the poll before you send it.
                </h1>
                <p className="mt-5 max-w-2xl text-lg leading-8 text-slate-600">
                  Every setting below changes the preview in real time. Pick a poll type, flip a
                  switch, and check the voter view before you share anything with your group.
                </p>
                <div className="mt-8 flex flex-wrap gap-3">
                  <Link
                    href="/new"
                    className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-slate-800"
                  >
                    Create a poll
                    <ArrowIcon />
                  </Link>
                  <a
                    href="#preview"
                    className="rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-slate-700 transition hover:border-slate-400"
                  >
                    Open live preview
                  </a>
                </div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="font-serif text-lg text-slate-800">“We just need one clear answer.”</p>
                <p className="mt-2 text-xs text-slate-500">Start with the question. The rest is a setting.</p>
              </div>
            </div>
          </div>
        </section>

        <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-16 lg:grid-cols-[180px_1fr]">
          <aside className="hidden lg:block">
            <nav className="sticky top-8 space-y-2">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">On this page</p>
              {SECTIONS.map(([id, label]) => (
                <a
                  key={id}
                  href={`#${id}`}
                  className="block rounded-lg px-3 py-2 text-sm text-slate-600 transition hover:bg-slate-100 hover:text-slate-950"
                >
                  {label}
                </a>
              ))}
            </nav>
          </aside>

          <div className="min-w-0 space-y-20">
            <section id="start" className="scroll-mt-8">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-600">Start here</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
                Four moves, every time.
              </h2>
              <div className="mt-8 grid gap-4 sm:grid-cols-2">
                {STEPS.map(([title, body], index) => (
                  <div key={title} className="rounded-2xl border border-slate-200 bg-slate-50 p-6">
                    <span className="text-sm font-bold text-indigo-600">{String(index + 1).padStart(2, "0")}</span>
                    <h3 className="mt-4 text-lg font-semibold text-slate-950">{title}</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-600">{body}</p>
                  </div>
                ))}
              </div>
            </section>

            <section id="preview" className="scroll-mt-8">
              <div className="max-w-2xl">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-600">Live preview</p>
                <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
                  Try a type. Flip a setting. See the voter view.
                </h2>
                <p className="mt-4 text-base leading-7 text-slate-600">
                  Nothing here is saved and nobody is notified. It is a safe place to explore the
                  interface before creating a real poll.
                </p>
              </div>
              <div className="mt-8">
                <GuidePreview />
              </div>
            </section>

            <section id="types" className="scroll-mt-8">
              <div className="max-w-2xl">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-600">Poll types</p>
                <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
                  Pick the answer shape first.
                </h2>
              </div>
              <div className="mt-8 grid gap-4 md:grid-cols-2">
                {TYPES.map(([name, outcome, body]) => (
                  <div key={name} className="rounded-2xl border border-slate-200 bg-white p-6">
                    <h3 className="text-lg font-semibold text-slate-950">{name}</h3>
                    <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-indigo-600">{outcome}</p>
                    <p className="mt-3 text-sm leading-6 text-slate-600">{body}</p>
                  </div>
                ))}
              </div>
            </section>

            <section id="settings" className="scroll-mt-8">
              <div className="max-w-2xl">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-600">Settings</p>
                <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
                  Know what each control does.
                </h2>
              </div>
              <div className="mt-8 grid gap-4 sm:grid-cols-2">
                {SETTINGS.map((group) => (
                  <div key={group.title} className="rounded-2xl border border-slate-200 bg-slate-50 p-6">
                    <h3 className="text-lg font-semibold text-slate-950">{group.title}</h3>
                    <p className="mt-1 text-sm text-slate-500">{group.body}</p>
                    <div className="mt-5 space-y-3">
                      {group.items.map(([name, body]) => (
                        <div key={name}>
                          <p className="text-sm font-semibold text-slate-900">{name}</p>
                          <p className="mt-0.5 text-sm leading-6 text-slate-600">{body}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section id="recipes" className="scroll-mt-8">
              <div className="max-w-2xl">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-600">Recipes</p>
                <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
                  Common decisions, preconfigured.
                </h2>
              </div>
              <div className="mt-8 space-y-4">
                {RECIPES.map((recipe) => (
                  <div key={recipe.name} className="rounded-2xl border border-slate-200 bg-white p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h3 className="text-lg font-semibold text-slate-950">{recipe.name}</h3>
                      <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
                        {recipe.type}
                      </span>
                    </div>
                    <p className="mt-3 text-sm leading-6 text-slate-600">{recipe.body}</p>
                    <p className="mt-4 text-xs font-semibold text-slate-500">{recipe.settings}</p>
                  </div>
                ))}
              </div>
            </section>

            <section id="faq" className="scroll-mt-8">
              <div className="max-w-2xl">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-600">FAQ</p>
                <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
                  Quick answers.
                </h2>
              </div>
              <div className="mt-8 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
                {FAQS.map(([question, answer]) => (
                  <details key={question} className="group p-5">
                    <summary className="cursor-pointer list-none text-sm font-semibold text-slate-950">
                      <span className="flex items-center justify-between gap-4">
                        {question}
                        <span className="text-indigo-600 transition group-open:rotate-45">+</span>
                      </span>
                    </summary>
                    <p className="mt-3 text-sm leading-6 text-slate-600">{answer}</p>
                  </details>
                ))}
              </div>
            </section>
          </div>
        </div>

        <section className="bg-lime-300 py-16 text-slate-950">
          <div className="mx-auto w-full max-w-4xl px-5 text-center">
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              Ready to try a real poll?
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-base leading-7 text-slate-700">
              Start simple. Add privacy, templates, decisions, and reminders when you need them.
            </p>
            <Link
              href="/new"
              className="mt-8 inline-flex items-center gap-2 rounded-xl bg-slate-950 px-6 py-3.5 text-sm font-bold text-white transition hover:bg-slate-800"
            >
              Create a poll
              <ArrowIcon />
            </Link>
          </div>
        </section>

        <footer className="bg-slate-950 py-8 text-xs text-slate-500">
          <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-4 px-5 sm:flex-row">
            <p>© {new Date().getFullYear()} CreatePoll. Create. Share. Vote. Decide.</p>
            <div className="flex gap-6">
              <Link href="/" className="hover:text-white">Home</Link>
              <Link href="/new" className="hover:text-white">New poll</Link>
            </div>
          </div>
        </footer>
      </main>
    </div>
  );
}
