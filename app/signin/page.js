import Link from "next/link";
import GoogleButton from "@/components/GoogleButton";

export const metadata = { title: "Sign in" };
export const instant = false;

function safeNext(value) {
  return typeof value === "string" && value.startsWith("/") && !value.startsWith("//")
    ? value
    : "/";
}

export default async function SignIn({ searchParams }) {
  const { next } = await searchParams;

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-5">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <Link href="/" className="text-lg font-semibold tracking-tight text-slate-900">
          CreatePoll
        </Link>
        <h1 className="mt-8 text-2xl font-semibold text-slate-900">Welcome</h1>
        <p className="mt-2 text-sm text-slate-500">Sign in with Google to create and vote.</p>
        <div className="mt-7 flex justify-center">
          <GoogleButton next={safeNext(next)} />
        </div>
      </div>
    </main>
  );
}
