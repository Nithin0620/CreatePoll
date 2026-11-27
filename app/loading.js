import LoadingSpinner from "@/components/LoadingSpinner";

export default function Loading() {
  return (
    <main className="flex min-h-[70vh] flex-col items-center justify-center px-4 py-20">
      <div className="flex flex-col items-center gap-3.5 rounded-2xl border border-slate-200/80 bg-white/80 p-8 shadow-sm backdrop-blur-sm">
        <LoadingSpinner size="lg" className="text-indigo-600" />
        <p className="animate-pulse text-sm font-medium text-slate-600">Loading…</p>
      </div>
    </main>
  );
}
