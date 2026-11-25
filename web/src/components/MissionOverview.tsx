"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Droplets,
  Radio,
  ShieldCheck,
  SunMedium,
  Thermometer,
} from "lucide-react";
import CambridgeBayMap from "@/components/CambridgeBayMap";
import type { QAReport, ThicknessAnalysis } from "@/lib/types";

interface MissionOverviewProps {
  thickness: ThicknessAnalysis;
  qa: QAReport;
}

export default function MissionOverview({ thickness, qa }: MissionOverviewProps) {
  const [selectedAreaCode, setSelectedAreaCode] = useState<string | null>("R7");

  const selectedArea =
    thickness.areas.find((a) => a.area === selectedAreaCode) ?? thickness.areas[0];
  const controlMean =
    thickness.table2_reproduction.find((r) => r.treatment === "Control")?.may_raw_mean_cm ?? 161.46;

  const selectedDelta =
    selectedArea?.may_matched_mean_cm !== null && selectedArea?.may_matched_mean_cm !== undefined
      ? selectedArea.may_matched_mean_cm - controlMean
      : null;

  return (
    <div className="space-y-10 sm:space-y-12">
      {/* Revolut-style Sculptural Hero Section */}
      <section className="pt-2 space-y-6">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] text-xs font-semibold">
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-blue)]" />
          <span>Cambridge Bay 2024/25 · Real Ice Open Data · CC BY 4.0</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
          <div className="lg:col-span-8 space-y-4">
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[56px] font-bold tracking-[-0.035em] leading-[1.06] text-[var(--ink-primary)]">
              Arctic sea-ice data, verified from raw field records.
            </h1>
            <p className="text-base sm:text-lg text-[var(--ink-secondary)] max-w-2xl leading-relaxed">
              Explore thickness trajectories, 45 days of drone luminance, 5 SIMBA thermistor
              strings, and 59 salinity cores from Blanchard-Wrigglesworth et al. (2026) with zero
              extrapolation.
            </p>
          </div>

          <div className="lg:col-span-4 flex flex-wrap lg:justify-end gap-3">
            <Link href="/thickness/" className="btn-pill-dark">
              <span>Explore Thickness</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link href="/qa/" className="btn-pill-soft">
              <span>Inspect Data QA</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Revolut Business "Let's run the numbers" 3-Card Contrast Strip */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="showcase-dark p-6 sm:p-7 flex flex-col justify-between min-h-[172px]">
          <div className="text-xs font-medium text-white/65">Max Sea-Ice Thickening (May 3–15)</div>
          <div className="mt-4">
            <div className="font-display text-4xl sm:text-5xl font-bold tabular-nums tracking-[-0.03em]">
              +32.0 cm
            </div>
            <p className="mt-2 text-xs text-white/75 leading-relaxed">
              Flood-JF reached 193.5 cm vs Control 161.5 cm. All 5 Table 2 benchmarks match within
              ±1.0 cm.
            </p>
          </div>
        </div>

        <div className="showcase-dark p-6 sm:p-7 flex flex-col justify-between min-h-[172px]">
          <div className="text-xs font-medium text-white/65">Published Field Observations</div>
          <div className="mt-4">
            <div className="font-display text-4xl sm:text-5xl font-bold tabular-nums tracking-[-0.03em]">
              1,040
            </div>
            <p className="mt-2 text-xs text-white/75 leading-relaxed">
              Exact thickness boreholes reconciled alongside 923 paired snow depths and 59 ice
              salinity cores (3/3 paper match).
            </p>
          </div>
        </div>

        <div className="showcase-blue p-6 sm:p-7 flex flex-col justify-between min-h-[172px]">
          <div className="text-xs font-medium text-white/80">Automated Reproducibility</div>
          <div className="mt-4">
            <div className="font-display text-4xl sm:text-5xl font-bold tabular-nums tracking-[-0.03em]">
              30 / 30
            </div>
            <p className="mt-2 text-xs text-white/85 leading-relaxed">
              Pytest checks verifying Table 2 fits, relative_luminance_code.py, SIMBA channel 240
              separation, and {qa.summary.total_findings} QA rules.
            </p>
          </div>
        </div>
      </section>

      {/* Main Spatial-Analytical Bento: Map + Synchronized Plot Inspector */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8">
          <CambridgeBayMap
            areas={thickness.areas}
            selectedArea={selectedAreaCode}
            onSelectArea={setSelectedAreaCode}
          />
        </div>

        <aside className="lg:col-span-4 flex flex-col gap-5">
          <div className="hud-panel p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
                Plot inspector
              </h2>
              <span className="text-xs font-medium text-[var(--ink-muted)]">
                Click map or pill
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {thickness.areas.map((a) => {
                const active = a.area === selectedArea?.area;
                return (
                  <button
                    key={a.area}
                    type="button"
                    onClick={() => setSelectedAreaCode(a.area)}
                    className={`px-3 py-1 rounded-full text-xs font-mono font-medium cursor-pointer transition-all ${
                      active
                        ? "bg-[var(--ink-primary)] text-[var(--bg-surface)] shadow-sm"
                        : "bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                    }`}
                  >
                    {a.area}
                  </button>
                );
              })}
            </div>

            {selectedArea && (
              <div className="pt-4 border-t border-[var(--border-hairline)] space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-display text-xl font-bold text-[var(--ink-primary)]">
                      Plot {selectedArea.area}
                    </div>
                    <div className="text-xs text-[var(--ink-muted)]">{selectedArea.label}</div>
                  </div>
                  <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]">
                    {selectedArea.treatment_group}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-2xl bg-[var(--bg-elevated)]">
                    <div className="text-[11px] font-medium text-[var(--ink-muted)]">
                      May Mean Thickness
                    </div>
                    <div className="mt-1 font-display text-xl font-bold tabular-nums text-[var(--ink-primary)]">
                      {selectedArea.may_matched_mean_cm !== null
                        ? `${selectedArea.may_matched_mean_cm.toFixed(1)} cm`
                        : "—"}
                    </div>
                    {selectedDelta !== null && selectedArea.treatment_group !== "Control" && (
                      <div className="text-[11px] font-mono text-[var(--accent-blue)] mt-0.5">
                        {selectedDelta >= 0 ? "+" : ""}
                        {selectedDelta.toFixed(1)} cm vs Control
                      </div>
                    )}
                  </div>

                  <div className="p-3.5 rounded-2xl bg-[var(--bg-elevated)]">
                    <div className="text-[11px] font-medium text-[var(--ink-muted)]">
                      Snow &amp; Boreholes
                    </div>
                    <div className="mt-1 font-display text-xl font-bold tabular-nums text-[var(--ink-primary)]">
                      {selectedArea.may_snow_mean_cm !== null
                        ? `${selectedArea.may_snow_mean_cm.toFixed(1)} cm`
                        : "—"}
                    </div>
                    <div className="text-[11px] font-mono text-[var(--ink-muted)] mt-0.5">
                      {selectedArea.may_matched_n} matched
                      {selectedArea.may_unmatched_n > 0
                        ? ` · ${selectedArea.may_unmatched_n} edge`
                        : ""}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-[var(--bg-elevated)] text-xs">
                  <span className="flex items-center gap-2 text-[var(--ink-secondary)] font-medium">
                    <Radio className="w-3.5 h-3.5 text-[var(--accent-amber)]" />
                    SIMBA string
                  </span>
                  {selectedArea.simba_file ? (
                    <Link
                      href="/simba/"
                      className="font-mono font-semibold text-[var(--accent-blue)] hover:underline inline-flex items-center gap-1"
                    >
                      {selectedArea.simba_file}
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  ) : (
                    <span className="font-mono text-[var(--ink-muted)]">None</span>
                  )}
                </div>

                {selectedArea.note && (
                  <p className="text-xs text-[var(--ink-secondary)] leading-relaxed rounded-2xl bg-[var(--accent-amber-soft)] px-3.5 py-2.5">
                    {selectedArea.note}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="hud-panel p-6 flex-1 flex flex-col justify-between space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[var(--ink-primary)]">
                Table 2 May benchmarks
              </h2>
              <Link
                href="/thickness/"
                className="text-xs font-semibold text-[var(--accent-blue)] hover:underline inline-flex items-center gap-0.5"
              >
                Full chart <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="space-y-3">
              {thickness.table2_reproduction.map((row) => {
                const widthPct = Math.min(
                  100,
                  Math.max(16, ((row.may_raw_mean_cm - 130) / 70) * 100)
                );
                const barColor = row.treatment === "Control" ? "#64748b" : row.color;
                return (
                  <div key={row.treatment} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span className="font-semibold text-[var(--ink-primary)]">
                        {row.treatment}
                      </span>
                      <span className="font-mono">
                        <span className="font-semibold text-[var(--ink-primary)]">
                          {row.may_raw_mean_cm.toFixed(1)} cm
                        </span>
                        <span className="text-[var(--ink-muted)] ml-1.5">
                          (paper {row.paper_cm.toFixed(0)})
                        </span>
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${widthPct}%`, backgroundColor: barColor }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </aside>
      </section>

      {/* Revolut-inspired Asymmetric 3 + 2 Bento Module Grid */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--ink-primary)]">
              Scientific workbenches
            </h2>
            <p className="text-sm text-[var(--ink-secondary)] mt-1">
              Every module is powered by static JSON exports verified by pytest.
            </p>
          </div>
          <Link href="/methodology/" className="btn-pill-soft text-xs h-9 px-4">
            Read methodology &amp; caveats
          </Link>
        </div>

        {/* Top Row: 3 Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              href: "/thickness/",
              title: "Thickness & Poly-2",
              badge: "1,040 obs · 5/5 Table 2",
              desc: "Compare raw boreholes, order-2 polynomial curves, 95% Student-t CI bands, snow overlay, and excluded perimeter points.",
              icon: Activity,
              accentBg: "bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]",
            },
            {
              href: "/luminance/",
              title: "Luminance Scrubber",
              badge: "45 daily histograms",
              desc: "Step or auto-play daily drone orthomosaic brightness from Feb 17 to Jul 7 normalized to Supercontrol (S.CTR = 100).",
              icon: SunMedium,
              accentBg: "bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]",
            },
            {
              href: "/simba/",
              title: "SIMBA 2D Thermal",
              badge: "5 NetCDF · 240 channels",
              desc: "Inspect 2D depth × time temperature heatmaps (0–476 cm) alongside separated channel-240 ambient air curves.",
              icon: Thermometer,
              accentBg: "bg-[var(--accent-signal-soft)] text-[var(--accent-signal)]",
            },
          ].map(({ href, title, badge, desc, icon: Icon, accentBg }) => (
            <Link
              key={href}
              href={href}
              className="hud-panel p-6 sm:p-7 flex flex-col justify-between gap-6 group hover:border-[var(--border-strong)] transition-all"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className={`w-10 h-10 rounded-full flex items-center justify-center ${accentBg}`}>
                    <Icon className="w-5 h-5" />
                  </span>
                  <span className="px-3 py-1 rounded-full text-[11px] font-mono font-medium bg-[var(--bg-elevated)] text-[var(--ink-secondary)]">
                    {badge}
                  </span>
                </div>
                <div>
                  <h3 className="font-display text-xl font-bold text-[var(--ink-primary)]">
                    {title}
                  </h3>
                  <p className="mt-2 text-sm text-[var(--ink-secondary)] leading-relaxed">{desc}</p>
                </div>
              </div>

              <div className="flex justify-end">
                <span className="w-9 h-9 rounded-full bg-[var(--bg-elevated)] text-[var(--ink-primary)] flex items-center justify-center group-hover:bg-[var(--ink-primary)] group-hover:text-[var(--bg-surface)] transition-colors">
                  <ArrowRight className="w-4 h-4" />
                </span>
              </div>
            </Link>
          ))}
        </div>

        {/* Bottom Row: 2 Wider Bento Cards (including 1 Revolut Dark Showcase Card) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Link
            href="/salinity/"
            className="hud-panel p-6 sm:p-7 flex flex-col justify-between gap-6 group hover:border-[var(--border-strong)] transition-all"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="w-10 h-10 rounded-full flex items-center justify-center bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]">
                  <Droplets className="w-5 h-5" />
                </span>
                <span className="px-3 py-1 rounded-full text-[11px] font-mono font-medium bg-[var(--bg-elevated)] text-[var(--ink-secondary)]">
                  59 cores · 522 segments
                </span>
              </div>
              <div>
                <h3 className="font-display text-2xl font-bold text-[var(--ink-primary)]">
                  Salinity Core Profiler
                </h3>
                <p className="mt-2 text-sm text-[var(--ink-secondary)] leading-relaxed max-w-lg">
                  Contrast C-shaped unflooded controls against 10–20 ppt surface brine spikes and
                  inspect each 10 cm core segment with field QA annotations.
                </p>
              </div>
            </div>
            <div className="flex justify-end">
              <span className="w-9 h-9 rounded-full bg-[var(--bg-elevated)] text-[var(--ink-primary)] flex items-center justify-center group-hover:bg-[var(--ink-primary)] group-hover:text-[var(--bg-surface)] transition-colors">
                <ArrowRight className="w-4 h-4" />
              </span>
            </div>
          </Link>

          <Link
            href="/qa/"
            className="showcase-dark p-6 sm:p-7 flex flex-col justify-between gap-6 group hover:opacity-95 transition-opacity"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="w-10 h-10 rounded-full flex items-center justify-center bg-white/10 text-[#22c58b]">
                  <ShieldCheck className="w-5 h-5" />
                </span>
                <span className="px-3 py-1 rounded-full text-[11px] font-mono font-medium bg-white/10 text-white/90">
                  {qa.summary.total_findings} findings · 0 parse errors
                </span>
              </div>
              <div>
                <h3 className="font-display text-2xl font-bold text-white">
                  Data Quality Audit &amp; Exports
                </h3>
                <p className="mt-2 text-sm text-white/75 leading-relaxed max-w-lg">
                  Full line-by-line anomaly trace across all 54 Zenodo files, C1/C2 SIMBA labeling
                  audit, 12 explicit transformations, and downloadable QA CSV/JSON.
                </p>
              </div>
            </div>
            <div className="flex justify-end">
              <span className="w-9 h-9 rounded-full bg-white text-[#191c1f] flex items-center justify-center group-hover:scale-105 transition-transform">
                <ArrowRight className="w-4 h-4" />
              </span>
            </div>
          </Link>
        </div>
      </section>
    </div>
  );
}
