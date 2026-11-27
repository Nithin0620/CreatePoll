import Link from "next/link";
import { signOutAction } from "@/app/actions/auth";
import GoogleButton from "@/components/GoogleButton";
import SubmitButton from "@/components/SubmitButton";

export default function Header({ user }) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-5">
        <Link href="/" className="text-lg font-semibold tracking-tight text-slate-900">
          CreatePoll
        </Link>

        <nav className="flex items-center gap-4">
          {user ? (
            <>
              <Link href="/new" className="text-sm font-medium text-slate-600 hover:text-slate-900">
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
            <GoogleButton next="/" label="Sign in" />
          )}
        </nav>
      </div>
    </header>
  );
}
