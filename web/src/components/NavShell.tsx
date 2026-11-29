"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Menu, Moon, Sun, X } from "lucide-react";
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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const normalized = pathname.endsWith("/") ? pathname : `${pathname}/`;

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [normalized]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  return (
    <div className="min-h-screen flex flex-col overflow-x-clip bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {/* Revolut-inspired Crisp Header: Pill Nav on desktop (lg+), clean drawer menu on mobile/tablet */}
      <header className="sticky top-0 z-40 pt-[env(safe-area-inset-top,0px)] border-b border-[var(--border-hairline)] bg-[var(--bg-hud)] backdrop-blur-xl">
        <div className="max-w-[1320px] mx-auto h-16 lg:h-[72px] px-4 sm:px-8 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5 shrink-0 min-h-[44px]">
            <span
              className="w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0 shadow-sm"
              style={{ background: "linear-gradient(145deg, #002664 0%, #0075eb 100%)" }}
              aria-hidden="true"
            >
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <path
                  d="M3 10.5L10 6.5L17 10.5L10 13.5L3 10.5Z"
                  fill="#a5e6ff"
                  fillOpacity="0.95"
                />
                <path
                  d="M3 10.5V12.6L10 15.8L17 12.6V10.5L10 13.5L3 10.5Z"
                  fill="#ffffff"
                  fillOpacity="0.45"
                />
                <path
                  d="M5.5 7.4L10 4.5L14.5 7.4"
                  stroke="#ffffff"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <span className="flex flex-col leading-tight">
              <span className="font-display text-[15px] sm:text-[16px] font-bold tracking-[-0.03em] text-[var(--ink-primary)]">
                Real Ice Explorer
              </span>
              <span className="text-[10px] font-medium text-[var(--ink-muted)] tracking-[-0.01em]">
                Open Data · Cambridge Bay
              </span>
            </span>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-1 bg-[var(--bg-elevated)] p-1 rounded-full border border-[var(--border-hairline)]"
          >
            {NAV_ITEMS.map(({ href, label }) => {
              const isActive = href === "/" ? normalized === "/" : normalized.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={isActive ? "page" : undefined}
                  className={`px-3.5 py-1.5 min-h-[34px] inline-flex items-center rounded-full text-[13px] font-medium whitespace-nowrap transition-[background-color,color,transform] duration-150 ease-[var(--ease-out)] active:scale-[0.96] ${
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
              className="hidden xl:inline-flex items-center gap-1.5 h-10 pl-4 pr-3.5 rounded-full text-[13px] font-semibold bg-[var(--accent-blue)] text-white hover:bg-[var(--accent-blue-hover)] transition-[background-color,transform] duration-150 ease-[var(--ease-out)] active:scale-[0.96]"
            >
              <span>Zenodo Data</span>
              <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={2} />
            </a>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
              title={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
              className="relative w-10 h-10 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:border-[var(--border-strong)] transition-[border-color,color,transform] duration-150 ease-[var(--ease-out)] active:scale-[0.96] cursor-pointer"
            >
              <span
                className={`theme-icon ${theme === "light" ? "theme-icon-active" : "theme-icon-hidden"}`}
                aria-hidden={theme !== "light"}
              >
                <Moon className="w-4 h-4" strokeWidth={1.75} />
              </span>
              <span
                className={`theme-icon ${theme === "dark" ? "theme-icon-active" : "theme-icon-hidden"}`}
                aria-hidden={theme !== "dark"}
              >
                <Sun className="w-4 h-4" strokeWidth={1.75} />
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((open) => !open)}
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
              className="lg:hidden w-10 h-10 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] flex items-center justify-center transition-[border-color,background-color,transform] duration-150 ease-[var(--ease-out)] active:scale-[0.96] cursor-pointer"
            >
              {mobileMenuOpen ? (
                <X className="w-4 h-4" strokeWidth={2} />
              ) : (
                <Menu className="w-4 h-4" strokeWidth={2} />
              )}
            </button>
          </div>
        </div>

        {/* Clean Revolut Mobile / Tablet Navigation Drawer */}
        {mobileMenuOpen && (
          <div
            id="mobile-nav-drawer"
            className="lg:hidden border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 pt-3 pb-5 shadow-[var(--shadow-float)]"
          >
            <nav aria-label="Mobile navigation" className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {NAV_ITEMS.map(({ href, label }) => {
                const isActive = href === "/" ? normalized === "/" : normalized.startsWith(href);
                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setMobileMenuOpen(false)}
                    aria-current={isActive ? "page" : undefined}
                    className={`min-h-[46px] px-4 rounded-2xl flex items-center justify-between text-sm font-semibold transition-[background-color,color,transform] duration-150 ease-[var(--ease-out)] active:scale-[0.97] ${
                      isActive
                        ? "bg-[var(--ink-primary)] text-[var(--bg-surface)]"
                        : "bg-[var(--bg-elevated)] text-[var(--ink-primary)]"
                    }`}
                  >
                    <span>{label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="mt-3 pt-3 border-t border-[var(--border-hairline)]">
              <a
                href="https://doi.org/10.5281/zenodo.19120738"
                target="_blank"
                rel="noreferrer"
                className="btn-pill-blue w-full"
              >
                <span>Open Zenodo Dataset (CC BY 4.0)</span>
                <ArrowUpRight className="w-4 h-4" strokeWidth={2} />
              </a>
            </div>
          </div>
        )}
      </header>

      <main
        id="main-content"
        className="flex-1 max-w-[1320px] w-full mx-auto px-4 sm:px-8 py-6 sm:py-10"
      >
        {children}
      </main>

      {/* Clean Disclaimer Footer */}
      <footer className="border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] mt-12 pb-[env(safe-area-inset-bottom,0px)]">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-8 py-8 flex flex-col md:flex-row justify-between gap-6 text-xs text-[var(--ink-muted)]">
          <div className="space-y-1.5 max-w-2xl">
            <p className="text-sm font-semibold text-[var(--ink-primary)]">
              Real Ice Explorer (Independent Open-Data Project)
            </p>
            <p>
              Independent open-source scientific project. Not affiliated with or endorsed by Real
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
          <div className="flex flex-col md:items-end justify-between gap-1.5 text-xs font-mono tabular-nums">
            <span className="text-[var(--ink-secondary)]">Cambridge Bay, Nunavut · CC BY 4.0</span>
            <span>69.1°N, 105.0°W · 2024/25 Campaign</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
