"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/ThemeContext";

const NAV_ITEMS = [
  { href: "/", label: "Overview" },
  { href: "/thickness/", label: "Thickness" },
  { href: "/luminance/", label: "Luminance" },
  { href: "/simba/", label: "SIMBA" },
  { href: "/salinity/", label: "Salinity" },
  { href: "/qa/", label: "Data QA" },
  { href: "/methodology/", label: "Methods" },
];

export default function NavShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const normalized = pathname.endsWith("/") ? pathname : `${pathname}/`;

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      {/* Revolut-inspired 72px Crisp Header with Pill Navigation */}
      <header className="sticky top-0 z-40 h-[72px] border-b border-[var(--border-hairline)] bg-[var(--bg-hud)] backdrop-blur-xl">
        <div className="max-w-[1320px] mx-auto h-full px-5 sm:px-8 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <span
              className="w-8 h-8 rounded-full flex items-center justify-center text-white font-display font-bold text-sm"
              style={{ background: "linear-gradient(135deg, #003087 0%, #0075eb 100%)" }}
            >
              A
            </span>
            <span className="font-display text-[17px] font-bold tracking-[-0.03em] text-[var(--ink-primary)]">
              Arctic Ice
            </span>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-1 overflow-x-auto no-scrollbar bg-[var(--bg-elevated)] p-1 rounded-full border border-[var(--border-hairline)]"
          >
            {NAV_ITEMS.map(({ href, label }) => {
              const isActive = href === "/" ? normalized === "/" : normalized.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  className={`px-3.5 py-1.5 rounded-full text-[13px] font-medium whitespace-nowrap transition-all ${
                    isActive
                      ? "bg-[var(--ink-primary)] text-[var(--bg-surface)] shadow-sm"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  {label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href="https://doi.org/10.5281/zenodo.19120738"
              target="_blank"
              rel="noreferrer"
              className="hidden lg:inline-flex items-center gap-1.5 h-10 px-4 rounded-full text-[13px] font-semibold bg-[var(--accent-blue)] text-white hover:bg-[var(--accent-blue-hover)] transition-colors"
            >
              <span>Zenodo Data</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
              title={`Switch to ${theme === "light" ? "Revolut Dark" : "Clean Light"} mode`}
              className="w-10 h-10 rounded-full flex items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
            >
              {theme === "light" ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1320px] w-full mx-auto px-5 sm:px-8 py-8 sm:py-10">
        {children}
      </main>

      {/* Clean Revolut/PayPal Disclaimer Footer */}
      <footer className="border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] mt-12">
        <div className="max-w-[1320px] mx-auto px-5 sm:px-8 py-8 flex flex-col md:flex-row justify-between gap-6 text-xs text-[var(--ink-muted)]">
          <div className="space-y-1.5 max-w-2xl">
            <p className="text-sm font-semibold text-[var(--ink-primary)]">
              Arctic Ice Data Explorer
            </p>
            <p>
              Independent open-source scientific platform. Not affiliated with or endorsed by Real
              Ice. Dataset:{" "}
              <a
                href="https://doi.org/10.5281/zenodo.19120738"
                target="_blank"
                rel="noreferrer"
                className="underline text-[var(--accent-blue)] font-mono"
              >
                10.5281/zenodo.19120738
              </a>{" "}
              (CC BY 4.0). Paper: Blanchard-Wrigglesworth et al. (2026),{" "}
              <em>Earth&apos;s Future</em>,{" "}
              <a
                href="https://doi.org/10.1029/2025EF007894"
                target="_blank"
                rel="noreferrer"
                className="underline text-[var(--accent-blue)] font-mono"
              >
                10.1029/2025EF007894
              </a>
              . Co-researched with the Ekaluktutiak Hunters &amp; Trappers Organization (EHTO),
              Cambridge Bay, Nunavut.
            </p>
          </div>
          <div className="flex flex-col md:items-end justify-between gap-2 text-xs">
            <span className="inline-flex items-center px-3 py-1 rounded-full font-mono text-[11px] bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)] font-medium">
              30 / 30 pytest verified · static build
            </span>
            <span className="font-mono text-[11px]">Cambridge Bay · 69.1°N, 105.0°W</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
