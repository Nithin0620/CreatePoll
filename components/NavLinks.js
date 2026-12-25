"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

function NavItem({ href, label, active }) {
  return (
    <Link
      href={href}
      className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
        active
          ? "bg-slate-100 text-slate-950"
          : "text-slate-600 hover:bg-slate-50 hover:text-slate-950"
      }`}
    >
      {label}
    </Link>
  );
}

export default function NavLinks({ signedIn }) {
  const pathname = usePathname();

  if (!signedIn) {
    return (
      <div className="flex items-center gap-1">
        <NavItem href="/guide" label="Guide" active={pathname === "/guide"} />
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1">
      <NavItem href="/" label="Dashboard" active={pathname === "/"} />
      <NavItem
        href="/history"
        label="History"
        active={pathname.startsWith("/history")}
      />
      <NavItem href="/guide" label="Guide" active={pathname === "/guide"} />
    </div>
  );
}
