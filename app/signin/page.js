import GoogleButton from "@/components/GoogleButton";
import Header from "@/components/Header";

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
    <div className="min-h-screen bg-[#f7f5f0]">
      <Header user={null} />
      <main className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <h1 className="text-2xl font-semibold text-slate-900">Welcome</h1>
          <p className="mt-2 text-sm text-slate-500">Sign in with Google to create and vote.</p>
          <div className="mt-7 flex justify-center">
            <GoogleButton next={safeNext(next)} />
          </div>
        </div>
      </main>
    </div>
  );
}
