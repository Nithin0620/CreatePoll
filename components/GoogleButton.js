import { signInWithGoogle } from "@/app/actions/auth";
import SubmitButton from "@/components/SubmitButton";

export default function GoogleButton({ next = "/", label = "Continue with Google" }) {
  return (
    <form action={signInWithGoogle}>
      <input type="hidden" name="next" value={next} />
      <SubmitButton
        pendingText="Signing in…"
        icon={
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
            G
          </span>
        }
        className="h-11 rounded-lg border border-slate-300 bg-white px-5 text-sm font-medium text-slate-800 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400"
      >
        {label}
      </SubmitButton>
    </form>
  );
}
