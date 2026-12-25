import Link from "next/link";
import { signOutAction } from "@/app/actions/auth";
import GoogleButton from "@/components/GoogleButton";
import SubmitButton from "@/components/SubmitButton";

export default function Header({ user }) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-5">
        <Link
          href="/"
          aria-label="CreatePoll home"
          className="flex items-center gap-2.5 text-lg font-semibold tracking-tight text-slate-950"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-950 text-xs font-bold text-lime-300">
            C
          </span>
          <span className="hidden sm:inline">CreatePoll</span>
        </Link>

        <nav className="flex items-center gap-3 sm:gap-4">
          {user ? (
            <>
              <Link href="/guide" className="text-sm font-medium text-slate-600 hover:text-slate-950">
                Guide
              </Link>
              <Link
                href="/new"
                className="rounded-lg bg-slate-950 px-3.5 py-1.5 text-sm font-semibold text-white transition hover:bg-slate-800"
              >
                New poll
              </Link>
              <span className="hidden text-sm text-slate-500 sm:inline">
                {user.name || user.email}
              </span>
              <form action={signOutAction}>
                <SubmitButton
                  pendingText="Signing out…"
                  spinnerSize="xs"
                  className="text-sm font-medium text-slate-500 hover:text-slate-900"
                >
                  Sign out
                </SubmitButton>
              </form>
            </>
          ) : (
            <>
              <Link href="/guide" className="text-sm font-medium text-slate-600 hover:text-slate-950">
                Guide
              </Link>
              <GoogleButton next="/" label="Sign in" />
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
