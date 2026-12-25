import Link from "next/link";

const TYPES = [
  ["Single choice", "One answer, one winner", "Lunch spot · venue · owner"],
  ["Multiple choice", "Select up to a limit", "Skills · interests · shortlist"],
  ["Date / time", "Find the slot that works", "Meetings · trips · calls"],
  ["Ranked choice", "Order options by preference", "Priorities · shortlists · votes"],
  ["Rating", "Score options on 1–5 or 1–10", "Feedback · reviews · retros"],
  ["Yes / No / Maybe", "Fast agreement check", "Attendance · approvals · polls"],
  ["Open answer", "Collect short written ideas", "Suggestions · questions · notes"],
];

const FLOW = [
  {
    step: "01",
    title: "Frame the question",
    body: "Pick a poll type, add options, and choose how private the decision should be.",
    detail: "Takes about ten seconds.",
  },
  {
    step: "02",
    title: "Send the link",
    body: "Share one link anywhere. Copy it, scan the QR code, or let guests vote on public polls.",
    detail: "Optional guest voting.",
  },
  {
    step: "03",
    title: "Read the decision",
    body: "Watch results arrive live, reveal them later, and save the final outcome.",
    detail: "Recorded with context.",
  },
];

const CONTROLS = [
  ["Access", "Public link, invite-only membership, or password gate."],
  ["Identity", "Google sign-in with one ballot per person, or anonymous votes."],
  ["Results", "Live, hidden, all-voted, closed, or manually revealed."],
  ["Ballot", "Vote changes, choice limits, comments, and added options."],
  ["Decisions", "Quorum, tie handling, recorded winner, and audit history."],
  ["Automation", "Templates, collections, reminders, and recurring polls."],
];

function ArrowIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className="h-4 w-4 fill-none stroke-current stroke-2">
      <path d="M4 10h11m-4-4 4 4-4 4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className="h-4 w-4 fill-none stroke-current stroke-2">
      <path d="m4 10 4 4 8-8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function LandingPage() {
  return (
    <main className="overflow-x-hidden bg-white text-slate-900">
      <section className="relative overflow-hidden border-b border-slate-200 bg-[#f7f5f0]">
        <div
          aria-hidden="true"
          className="animate-gradient-drift pointer-events-none absolute -top-28 -left-24 h-96 w-96 rounded-full bg-gradient-to-br from-indigo-300/35 via-violet-200/25 to-transparent blur-3xl"
        />
        <div
          aria-hidden="true"
          className="animate-gradient-drift-delayed pointer-events-none absolute -bottom-24 right-0 h-[28rem] w-[28rem] rounded-full bg-gradient-to-tr from-lime-300/45 via-emerald-200/25 to-transparent blur-3xl"
        />

        <div className="relative mx-auto w-full max-w-6xl px-5 pb-16 pt-14 sm:pb-20 sm:pt-16">
          <div className="grid items-end gap-12 lg:grid-cols-[1.08fr_.92fr]">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-slate-300/70 bg-white/70 px-3 py-1 text-xs font-bold uppercase tracking-[0.16em] text-slate-600 backdrop-blur-xs">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                A quieter way to decide
              </p>

              <h1 className="mt-5 max-w-3xl text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-slate-950 sm:text-6xl lg:text-7xl">
                Stop the 27-message thread about where to go.
              </h1>

              <p className="mt-6 max-w-xl text-lg leading-8 text-slate-600">
                Make one poll, send one link, and get an answer you can point to later. Voters see
                the question, not a dashboard. You get a decision, not another round of “what do
                you all think?”
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href="/new"
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-slate-800"
                >
                  Create a poll
                  <ArrowIcon />
                </Link>
                <Link
                  href="/guide"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-slate-700 transition hover:border-slate-400"
                >
                  See how it works
                </Link>
              </div>

              <div className="mt-9 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-500">
                <span>One vote per person</span>
                <span aria-hidden="true">·</span>
                <span>Private if you need it</span>
                <span aria-hidden="true">·</span>
                <span>Results you can save</span>
              </div>
            </div>

            <div className="relative">
              <div className="rounded-2xl border border-slate-200/90 bg-white/95 p-5 shadow-[0_24px_60px_-35px_rgba(15,23,42,0.45)] backdrop-blur-xs transition duration-300 hover:-translate-y-0.5">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">
                    Poll · single choice
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                    12 votes · live
                  </span>
                </div>

                <h2 className="mt-5 text-xl font-semibold leading-snug text-slate-950">
                  Friday team lunch — where should we book?
                </h2>
                <p className="mt-1 text-xs text-slate-400">Closes today at 6 PM</p>

                <div className="mt-5 space-y-2.5">
                  {[
                    ["Ravi's Kitchen", 7, 58, true],
                    ["Kiran Cafe", 3, 25, false],
                    ["The Corner Spot", 2, 17, false],
                  ].map(([label, votes, pct, winner]) => (
                    <div
                      key={label}
                      className={`relative overflow-hidden rounded-xl border px-3.5 py-3 transition ${
                        winner ? "border-slate-900 bg-slate-50" : "border-slate-200 bg-white"
                      }`}
                    >
                      <div
                        aria-hidden="true"
                        className={`absolute inset-y-0 left-0 transition-all duration-700 ${
                          winner ? "bg-indigo-500/10" : "bg-slate-200/40"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                      <div className="relative flex items-center justify-between">
                        <span className="flex items-center gap-2.5 text-sm font-medium text-slate-800">
                          <span
                            className={`flex h-5 w-5 items-center justify-center rounded-full ${
                              winner ? "bg-slate-900 text-white" : "border border-slate-300"
                            }`}
                          >
                            {winner ? <CheckIcon /> : null}
                          </span>
                          {label}
                        </span>
                        <span className="text-xs font-semibold text-slate-600">
                          {votes} ({pct}%)
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                  <span className="text-xs text-slate-500">Quorum met</span>
                  <span className="text-sm font-semibold text-slate-950">Ravi&apos;s Kitchen · 7 votes</span>
                </div>
              </div>

              <div className="animate-float-slow absolute -bottom-6 -left-4 hidden rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-lg sm:block">
                <p className="font-serif text-sm text-slate-700">“Finally, an answer.”</p>
                <p className="mt-1 text-xs text-slate-400">— the group chat</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto grid w-full max-w-6xl gap-8 px-5 py-16 sm:grid-cols-3">
          {[
            ["Create", "Question, options, privacy"],
            ["Share", "One link, QR, preview"],
            ["Decide", "Results, winner, history"],
          ].map(([title, body], index) => (
            <div key={title} className="flex gap-4">
              <span className="text-sm font-bold text-indigo-600">{String(index + 1).padStart(2, "0")}</span>
              <div>
                <h2 className="text-base font-semibold text-slate-900">{title}</h2>
                <p className="mt-1 text-sm text-slate-500">{body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-5 py-24">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-indigo-600">The flow</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
            From a question to a decision in three moves.
          </h2>
          <p className="mt-4 text-base leading-7 text-slate-600">
            No dashboard inside the voting flow. Voters land on the question, answer, and see the
            outcome you choose to show.
          </p>
        </div>

        <div className="mt-12 grid gap-5 lg:grid-cols-3">
          {FLOW.map((item) => (
            <div
              key={item.step}
              className="rounded-3xl border border-slate-200 bg-slate-50 p-7 transition duration-300 hover:-translate-y-1 hover:border-slate-300 hover:shadow-md"
            >
              <span className="text-sm font-bold text-indigo-600">{item.step}</span>
              <h3 className="mt-5 text-xl font-semibold text-slate-950">{item.title}</h3>
              <p className="mt-3 text-sm leading-6 text-slate-600">{item.body}</p>
              <p className="mt-6 border-t border-slate-200 pt-4 text-xs font-semibold text-slate-500">
                {item.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-slate-50 py-24">
        <div className="mx-auto w-full max-w-6xl px-5">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-indigo-600">Poll types</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
                Match the format to the decision.
              </h2>
            </div>
            <Link href="/guide" className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-600 hover:text-indigo-800">
              Compare every type
              <ArrowIcon />
            </Link>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {TYPES.map(([name, hint, example], index) => (
              <div
                key={name}
                className="rounded-2xl border border-slate-200 bg-white p-5 transition duration-300 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-indigo-600">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="text-xs text-slate-400">{hint}</span>
                </div>
                <h3 className="mt-4 text-base font-semibold text-slate-950">{name}</h3>
                <p className="mt-2 text-xs text-slate-500">{example}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden bg-slate-950 py-24 text-white">
        <div
          aria-hidden="true"
          className="animate-gradient-drift pointer-events-none absolute -top-24 right-10 h-80 w-80 rounded-full bg-indigo-500/20 blur-3xl"
        />
        <div className="relative mx-auto grid w-full max-w-6xl gap-12 px-5 lg:grid-cols-[.9fr_1.1fr]">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-lime-300">Control panel</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
              Simple to share. Serious enough for real decisions.
            </h2>
            <p className="mt-4 text-base leading-7 text-slate-400">
              Privacy, participation, and result rules stay in your hands. Voters only see what you
              want them to see.
            </p>
            <Link
              href="/guide"
              className="mt-7 inline-flex items-center gap-2 rounded-xl border border-white/15 px-5 py-3 text-sm font-semibold transition hover:bg-white/10"
            >
              Open the settings guide
              <ArrowIcon />
            </Link>
          </div>

          <div className="divide-y divide-white/10 rounded-2xl border border-white/10 bg-white/[.03]">
            {CONTROLS.map(([title, body]) => (
              <div key={title} className="grid gap-2 p-5 sm:grid-cols-[120px_1fr] sm:items-center">
                <span className="text-sm font-semibold text-lime-200">{title}</span>
                <span className="text-sm leading-6 text-slate-400">{body}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-lime-300 py-20 text-slate-950">
        <div className="mx-auto w-full max-w-4xl px-5 text-center">
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Your next decision starts with one link.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base leading-7 text-slate-700">
            Create a poll, share it, and let CreatePoll turn responses into a clear outcome.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              href="/new"
              className="rounded-xl bg-slate-950 px-6 py-3.5 text-sm font-bold text-white transition hover:bg-slate-800"
            >
              Create a poll
            </Link>
            <Link
              href="/guide"
              className="rounded-xl border border-slate-900/20 px-6 py-3.5 text-sm font-bold transition hover:bg-white/40"
            >
              Read the guide
            </Link>
          </div>
        </div>
      </section>

      <footer className="bg-slate-950 py-8 text-xs text-slate-500">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-4 px-5 sm:flex-row">
          <p>© {new Date().getFullYear()} CreatePoll. Create. Share. Vote. Decide.</p>
          <div className="flex gap-6">
            <Link href="/" className="hover:text-white">Home</Link>
            <Link href="/guide" className="hover:text-white">Guide</Link>
            <Link href="/new" className="hover:text-white">New poll</Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
