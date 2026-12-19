"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export interface NavItem {
  href: string;
  label: string;
  icon: "home" | "stock" | "scan" | "leads" | "settings";
  main?: boolean;
}

/** Écrans plein format sans barre : sites publics, connexion, inscription, scanner ouvert. */
const HIDDEN = [/^\/site\//, /^\/connexion/, /^\/bienvenue/, /^\/parrain\//];

const PATHS: Record<NavItem["icon"], string> = {
  home: "M3 11.5 12 4l9 7.5M5.5 10v9.5h5v-6h3v6h5V10",
  stock: "M3 16.5h18M5 16.5l1.6-5.2A2 2 0 0 1 8.5 10h7a2 2 0 0 1 1.9 1.3l1.6 5.2M6 16.5V19M18 16.5V19M7.5 13.5h.01M16.5 13.5h.01",
  scan: "M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16M7 12h10",
  leads: "M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H10l-4 4v-4h0A2 2 0 0 1 4 14z",
  settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3.9a7 7 0 0 0-2.1-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2.1 1.2l-2.3-.9-2 3.4 2 1.5a7 7 0 0 0 0 2.4l-2 1.5 2 3.4 2.3-.9a7 7 0 0 0 2.1 1.2L10 21h4l.5-2.6a7 7 0 0 0 2.1-1.2l2.3.9 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z",
};

function active(path: string, href: string) {
  if (href === "/") return path === "/";
  if (href === "/stock") return path === "/stock" || (path.startsWith("/vo/") && !path.startsWith("/vo/nouveau"));
  return path.startsWith(href);
}

export function BottomNav({ items }: { items: NavItem[] }) {
  const path = usePathname() ?? "/";
  if (HIDDEN.some((r) => r.test(path)) || items.length < 2) return null;
  return (
    <nav
      id="app-nav"
      aria-label="Navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      <ul className="mx-auto flex max-w-xl items-center justify-around px-2">
        {items.map((it) => {
          const on = active(path, it.href);
          return (
            <li key={it.href} className="flex-1">
              <Link
                href={it.href}
                aria-current={on ? "page" : undefined}
                className={`flex min-h-16 flex-col items-center justify-center gap-0.5 text-xs font-semibold ${on ? "text-ink" : "text-ink/55"}`}
              >
                <span
                  className={
                    it.main
                      ? "flex h-9 w-14 items-center justify-center rounded-2xl bg-lime text-ink shadow"
                      : `flex h-8 w-12 items-center justify-center rounded-full ${on ? "bg-mist" : ""}`
                  }
                >
                  <svg viewBox="0 0 24 24" width={it.main ? 26 : 22} height={it.main ? 26 : 22} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d={PATHS[it.icon]} />
                  </svg>
                </span>
                <span>{it.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
