export default function BrandLogo({ size = "md" }) {
  const iconBox = size === "sm" ? "h-7 w-7 rounded-lg" : "h-8 w-8 rounded-xl";
  const svgSize = size === "sm" ? "h-4 w-4" : "h-4.5 w-4.5";

  return (
    <span className="inline-flex items-center gap-2.5">
      <span
        className={`flex ${iconBox} items-center justify-center bg-slate-950 shadow-xs ring-1 ring-slate-900/10`}
      >
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className={svgSize}
          fill="none"
        >
          <rect x="3.5" y="5" width="7" height="3.2" rx="1.6" fill="#bef264" />
          <rect x="3.5" y="10.4" width="13" height="3.2" rx="1.6" fill="#ffffff" />
          <rect x="3.5" y="15.8" width="9.5" height="3.2" rx="1.6" fill="#818cf8" />
          <circle cx="18.5" cy="6.6" r="2.2" fill="#bef264" />
        </svg>
      </span>
      <span className="text-lg font-bold tracking-tight text-slate-950">
        Create<span className="text-indigo-600">Poll</span>
      </span>
    </span>
  );
}
