import Link from "next/link";
import { signOutAction } from "@/app/actions/auth";
import BrandLogo from "@/components/BrandLogo";
import GoogleButton from "@/components/GoogleButton";
import NavLinks from "@/components/NavLinks";
import SubmitButton from "@/components/SubmitButton";

function userInitial(user) {
  const source = user?.name?.trim() || user?.email?.trim() || "U";
  return source[0].toUpperCase();
}

export default function Header({ user }) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex items-center gap-5">
          <Link href="/" aria-label="CreatePoll home" className="shrink-0">
            <BrandLogo />
          </Link>
          <div className="hidden md:block">
            <NavLinks signedIn={Boolean(user)} />
          </div>
        </div>

        <nav className="flex items-center gap-2 sm:gap-3">
          <div className="md:hidden">
            <NavLinks signedIn={Boolean(user)} />
          </div>

          {user ? (
            <>
              <Link
                href="/new"
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-950 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 sm:text-sm"
              >
                <span aria-hidden="true">+</span>
                <span>New poll</span>
              </Link>

              <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-50 py-1 pl-1.5 pr-3 sm:inline-flex">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                  {userInitial(user)}
                </span>
                <span className="max-w-[140px] truncate text-xs font-medium text-slate-700">
                  {user.name || user.email}
                </span>
              </div>

              <form action={signOutAction}>
                <SubmitButton
                  pendingText="Signing out…"
                  spinnerSize="xs"
                  className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900 sm:text-sm"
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
