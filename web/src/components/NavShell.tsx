"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BookOpen,
  Droplets,
  Globe2,
  Moon,
  ShieldCheck,
  Sun,
  SunMedium,
  Thermometer,
} from "lucide-react";
import { useTheme } from "@/components/ThemeContext";

const NAV_ITEMS = [
  { href: "/", label: "Mission Map", icon: Globe2 },
  { href: "/thickness/", label: "Thickness", icon: Activity },
  { href: "/luminance/", label: "Luminance", icon: SunMedium },
  { href: "/simba/", label: "SIMBA Thermal", icon: Thermometer },
  { href: "/salinity/", label: "Salinity", icon: Droplets },
  { href: "/qa/", label: "Data QA", icon: ShieldCheck },
  { href: "/methodology/", label: "Methods", icon: BookOpen },
];

export default function NavShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const normalized = pathname.endsWith("/") ? pathname : `${pathname}/`;

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      {/* Polar Instrument Top Command Bar */}
      <header className="sticky top-0 z-40 h-14 border-b border-[var(--border-hairline)] bg-[var(--bg-hud)] backdrop-blur-md">
        <div className="max-w-[1440px] mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
            <span className="relative flex h-2.5 w-2.5">
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[var(--accent-ice)]" />
            </span>
            <div className="leading-tight">
              <div className="text-sm font-semibold tracking-tight text-[var(--ink-primary)]">
                Arctic Ice Explorer
              </div>
              <div className="hidden sm:block text-[10px] font-mono text-[var(--ink-muted)] tracking-wider">
                69.1°N 105.0°W · CAMBRIDGE BAY 24/25
              </div>
            </div>
          </Link>

          <nav
            aria-label="Primary modules"
            className="flex items-center gap-1 overflow-x-auto py-1 no-scrollbar"
          >
            {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
              const isActive = href === "/" ? normalized === "/" : normalized.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                    isActive
                      ? "bg-[var(--accent-ice-soft)] text-[var(--accent-ice)] border border-[var(--border-glow)]"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-elevated)] border border-transparent"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden xl:inline-flex items-center px-2 py-0.5 rounded text-[10px] font-mono bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)] border border-[var(--border-hairline)]">
              CC BY 4.0 · 30/30 TESTS
            </span>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
              title={`Switch to ${theme === "dark" ? "Arctic Light" : "Polar Dark"} mode`}
              className="p-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6">{children}</main>

      <footer className="border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] mt-8">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 flex flex-col md:flex-row justify-between gap-4 text-xs text-[var(--ink-muted)]">
          <div className="space-y-1 max-w-3xl">
            <p className="font-medium text-[var(--ink-secondary)]">
              Independent open-source scientific platform — not affiliated with or endorsed by Real
              Ice.
            </p>
            <p>
              Data: Real Ice (2026), Zenodo{" "}
              <a
                href="https://doi.org/10.5281/zenodo.19120738"
                target="_blank"
                rel="noreferrer"
                className="underline hover:text-[var(--accent-ice)] font-mono"
              >
                10.5281/zenodo.19120738
              </a>{" "}
              (CC BY 4.0). Paper: Blanchard-Wrigglesworth et al. (2026),{" "}
              <em>Earth&apos;s Future</em>,{" "}
              <a
                href="https://doi.org/10.1029/2025EF007894"
                target="_blank"
                rel="noreferrer"
                className="underline hover:text-[var(--accent-ice)] font-mono"
              >
                10.1029/2025EF007894
              </a>
              . Co-researched with Inuit partners of the Ekaluktutiak Hunters &amp; Trappers
              Organization (EHTO), Cambridge Bay, Nunavut.
            </p>
          </div>
          <div className="font-mono text-[11px] md:text-right shrink-0 space-y-0.5">
            <div className="text-[var(--ink-secondary)]">Polar Instrument HUD · Static Export</div>
            <div>Zero backend · Zero cold start</div>
          </div>
        </div>
      </footer>
    </div>
  );
}
