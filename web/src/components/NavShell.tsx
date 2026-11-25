"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/", label: "Thickness & Table 2" },
  { href: "/qa/", label: "Data Quality" },
  { href: "/methodology/", label: "Methodology & Attribution" },
];

export default function NavShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-white border-b border-[var(--border-hairline)] sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3 min-w-0">
            <span
              className="w-2.5 h-8 bg-[var(--accent-ice)] shrink-0"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <div className="text-[15px] font-semibold tracking-tight text-[var(--ink-primary)] truncate">
                Arctic Ice Data Explorer
              </div>
              <div className="text-[12px] font-mono text-[var(--ink-muted)] truncate">
                Cambridge Bay 2024/25 · Zenodo 10.5281/zenodo.19120738
              </div>
            </div>
          </Link>

          <nav aria-label="Primary" className="flex items-center gap-1 sm:gap-2">
            {NAV_ITEMS.map((item) => {
              const normalized = pathname.endsWith("/") ? pathname : `${pathname}/`;
              const isActive =
                item.href === "/" ? normalized === "/" : normalized.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-3 py-1.5 text-sm font-medium transition-colors border-b-2 ${
                    isActive
                      ? "border-[var(--accent-ice)] text-[var(--ink-primary)]"
                      : "border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {children}
      </main>

      <footer className="border-t border-[var(--border-hairline)] bg-white mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col md:flex-row justify-between gap-4 text-xs text-[var(--ink-muted)]">
          <div className="space-y-1 max-w-2xl">
            <p className="font-medium text-[var(--ink-secondary)]">
              Independent open-source research tool. Not affiliated with or endorsed by Real Ice.
            </p>
            <p>
              Data: Real Ice (2026), Zenodo{" "}
              <a
                href="https://doi.org/10.5281/zenodo.19120738"
                target="_blank"
                rel="noreferrer"
                className="underline hover:text-[var(--ink-primary)] font-mono"
              >
                10.5281/zenodo.19120738
              </a>{" "}
              (CC BY 4.0). Paper: Blanchard-Wrigglesworth et al. (2026),{" "}
              <em>Earth&apos;s Future</em>,{" "}
              <a
                href="https://doi.org/10.1029/2025EF007894"
                target="_blank"
                rel="noreferrer"
                className="underline hover:text-[var(--ink-primary)] font-mono"
              >
                10.1029/2025EF007894
              </a>
              . Field work co-led with Inuit co-researchers of the Ekaluktutiak Hunters &amp;
              Trappers Organization (EHTO), Cambridge Bay, Nunavut.
            </p>
          </div>
          <div className="font-mono text-[11px] text-[var(--ink-muted)] md:text-right shrink-0">
            <div>Static build · zero backend</div>
            <div>M1 + M2 verified with pytest</div>
          </div>
        </div>
      </footer>
    </div>
  );
}
