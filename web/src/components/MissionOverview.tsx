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
      {/* Revolut-style Sculptural Hero Section (no AI kicker pill above headline) */}
      <section className="pt-2">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
          <div className="lg:col-span-8 space-y-4">
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[56px] font-bold tracking-[-0.035em] leading-[1.06] text-[var(--ink-primary)]">
              Arctic sea-ice data, verified from raw field records.
            </h1>
            <p className="text-base sm:text-lg text-[var(--ink-secondary)] max-w-2xl leading-relaxed">
              Thickness trajectories, 45 days of drone luminance, 5 SIMBA thermistor strings, and
              59 salinity cores from the 2024/25 Cambridge Bay campaign (Blanchard-Wrigglesworth et
              al., 2026).
            </p>
          </div>

          <div className="lg:col-span-4 flex flex-col sm:flex-row sm:flex-wrap lg:justify-end gap-2.5 sm:gap-3">
            <Link href="/thickness/" className="btn-pill-dark btn-has-trailing-icon w-full sm:w-auto">
              <span>Explore Thickness</span>
              <ArrowRight className="w-4 h-4" strokeWidth={2} />
            </Link>
            <Link href="/qa/" className="btn-pill-soft w-full sm:w-auto">
              <span>Inspect Data QA</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Revolut Business 3-Card Contrast Strip */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
        <div className="showcase-dark p-5 sm:p-7 flex flex-col justify-between min-h-[156px] sm:min-h-[172px]">
          <div className="text-xs font-medium text-white/70">Max sea-ice thickening (May 3–15)</div>
          <div className="mt-4">
            <div className="font-display text-4xl sm:text-5xl font-bold tabular-nums tracking-[-0.03em]">
              +32.0 cm
            </div>
            <p className="mt-2 text-xs text-white/75 leading-relaxed">
              Flood-JF reached 193.5 cm against Control at 161.5 cm. All five Table 2 treatments
              agree within 1.0 cm.
            </p>
          </div>
        </div>

        <div className="showcase-dark p-5 sm:p-7 flex flex-col justify-between min-h-[156px] sm:min-h-[172px]">
          <div className="text-xs font-medium text-white/70">Published field observations</div>
          <div className="mt-4">
            <div className="font-display text-4xl sm:text-5xl font-bold tabular-nums tracking-[-0.03em]">
              1,040
            </div>
            <p className="mt-2 text-xs text-white/75 leading-relaxed">
              Ice thickness boreholes reconciled with 923 paired snow depths and 59 ice salinity
              cores from the published record.
            </p>
          </div>
        </div>

        <div className="showcase-blue p-5 sm:p-7 flex flex-col justify-between min-h-[156px] sm:min-h-[172px]">
          <div className="text-xs font-medium text-white/80">Reproducibility checks</div>
          <div className="mt-4">
            <div className="font-display text-4xl sm:text-5xl font-bold tabular-nums tracking-[-0.03em]">
              30 / 30
            </div>
            <p className="mt-2 text-xs text-white/85 leading-relaxed">
              Automated tests checking Table 2 fits, drone luminance reproduction, SIMBA channel
              240 separation, and {qa.summary.total_findings} file audit rules.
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
                Select on map or below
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
                    className={`min-h-[32px] px-3 rounded-full text-xs font-mono font-medium cursor-pointer transition-[background-color,color,transform] duration-150 ease-[var(--ease-out)] active:scale-[0.96] ${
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
                      May mean thickness
                    </div>
                    <div className="mt-1 font-display text-xl font-bold tabular-nums text-[var(--ink-primary)]">
                      {selectedArea.may_matched_mean_cm !== null
                        ? `${selectedArea.may_matched_mean_cm.toFixed(1)} cm`
                        : "—"}
                    </div>
                    {selectedDelta !== null && selectedArea.treatment_group !== "Control" && (
                      <div className="text-[11px] font-mono tabular-nums text-[var(--accent-blue)] mt-0.5">
                        {selectedDelta >= 0 ? "+" : ""}
                        {selectedDelta.toFixed(1)} cm vs Control
                      </div>
                    )}
                  </div>

                  <div className="p-3.5 rounded-2xl bg-[var(--bg-elevated)]">
                    <div className="text-[11px] font-medium text-[var(--ink-muted)]">
                      Snow &amp; boreholes
                    </div>
                    <div className="mt-1 font-display text-xl font-bold tabular-nums text-[var(--ink-primary)]">
                      {selectedArea.may_snow_mean_cm !== null
                        ? `${selectedArea.may_snow_mean_cm.toFixed(1)} cm`
                        : "—"}
                    </div>
                    <div
                      className="text-[11px] font-mono tabular-nums text-[var(--ink-muted)] mt-0.5"
                      title={
                        selectedArea.may_unmatched_n > 0
                          ? "Perimeter boreholes had a Reiced count different from the plot's target and are excluded from Table 2 means."
                          : undefined
                      }
                    >
                      {selectedArea.may_matched_n} matched
                      {selectedArea.may_unmatched_n > 0
                        ? ` · ${selectedArea.may_unmatched_n} perimeter`
                        : ""}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-[var(--bg-elevated)] text-xs">
                  <span className="flex items-center gap-2 text-[var(--ink-secondary)] font-medium">
                    <Radio className="w-3.5 h-3.5 text-[var(--accent-amber)]" strokeWidth={1.75} />
                    SIMBA string
                  </span>
                  {selectedArea.simba_file ? (
                    <Link
                      href="/simba/"
                      className="font-mono font-semibold text-[var(--accent-blue)] hover:underline inline-flex items-center gap-1"
                    >
                      {selectedArea.simba_file}
                      <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.75} />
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
              <div>
                <h2 className="font-display text-base font-bold text-[var(--ink-primary)]">
                  Table 2 May benchmarks
                </h2>
                <p className="text-[11px] font-mono text-[var(--ink-muted)]">
                  Bar scale: 130–200 cm (May 3–15 raw mean)
                </p>
              </div>
              <Link
                href="/thickness/"
                className="text-xs font-semibold text-[var(--accent-blue)] hover:underline inline-flex items-center gap-0.5 shrink-0"
              >
                Full chart <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.75} />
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
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--ink-primary)]">
              Analysis modules
            </h2>
            <p className="text-sm text-[var(--ink-secondary)] mt-1">
              Borehole thickness, drone brightness, thermistor profiles, ice-core salinity, and raw
              file checks.
            </p>
          </div>
          <Link href="/methodology/" className="btn-pill-soft text-xs h-10 px-4">
            Methodology &amp; caveats
          </Link>
        </div>

        {/* Top Row: 3 Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              href: "/thickness/",
              title: "Thickness & Poly-2",
              stat: "1,040 obs",
              desc: "Raw boreholes, order-2 polynomial curves, 95% Student-t intervals, snow overlay, and excluded edge points.",
              icon: Activity,
              iconColor: "text-[var(--accent-blue)]",
            },
            {
              href: "/luminance/",
              title: "Luminance Scrubber",
              stat: "45 days",
              desc: "Step or auto-play daily drone orthomosaic brightness from Feb 17 to Jul 7 relative to Supercontrol (S.CTR = 100).",
              icon: SunMedium,
              iconColor: "text-[var(--accent-amber)]",
            },
            {
              href: "/simba/",
              title: "SIMBA 2D Thermal",
              stat: "5 NetCDF",
              desc: "Depth-by-time temperature heatmaps (0 to 476 cm) paired with separated channel-240 ambient air readings.",
              icon: Thermometer,
              iconColor: "text-[var(--accent-signal)]",
            },
          ].map(({ href, title, stat, desc, icon: Icon, iconColor }) => (
            <Link
              key={href}
              href={href}
              className="hud-panel hud-panel-interactive p-6 sm:p-7 flex flex-col justify-between gap-6 group"
            >
              <div className="space-y-3.5">
                <div className="flex items-center justify-between text-xs">
                  <Icon className={`w-5 h-5 ${iconColor}`} strokeWidth={1.75} />
                  <span className="font-mono tabular-nums text-[var(--ink-muted)]">{stat}</span>
                </div>
                <div>
                  <h3 className="font-display text-xl font-bold text-[var(--ink-primary)]">
                    {title}
                  </h3>
                  <p className="mt-2 text-sm text-[var(--ink-secondary)] leading-relaxed">{desc}</p>
                </div>
              </div>

              <div className="flex justify-end">
                <span className="w-9 h-9 rounded-full bg-[var(--bg-elevated)] text-[var(--ink-primary)] flex items-center justify-center group-hover:bg-[var(--ink-primary)] group-hover:text-[var(--bg-surface)] transition-[background-color,color] duration-150">
                  <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
                </span>
              </div>
            </Link>
          ))}
        </div>

        {/* Bottom Row: 2 Wider Bento Cards (including 1 Revolut Dark Showcase Card) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Link
            href="/salinity/"
            className="hud-panel hud-panel-interactive p-6 sm:p-7 flex flex-col justify-between gap-6 group"
          >
            <div className="space-y-3.5">
              <div className="flex items-center justify-between text-xs">
                <Droplets className="w-5 h-5 text-[var(--accent-blue)]" strokeWidth={1.75} />
                <span className="font-mono tabular-nums text-[var(--ink-muted)]">
                  59 cores · 522 segments
                </span>
              </div>
              <div>
                <h3 className="font-display text-2xl font-bold text-[var(--ink-primary)]">
                  Salinity Core Profiler
                </h3>
                <p className="mt-2 text-sm text-[var(--ink-secondary)] leading-relaxed max-w-lg">
                  Contrast C-shaped unflooded controls against 10–20 ppt surface brine spikes and
                  inspect each 10 cm segment with field QA notes.
                </p>
              </div>
            </div>
            <div className="flex justify-end">
              <span className="w-9 h-9 rounded-full bg-[var(--bg-elevated)] text-[var(--ink-primary)] flex items-center justify-center group-hover:bg-[var(--ink-primary)] group-hover:text-[var(--bg-surface)] transition-[background-color,color] duration-150">
                <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
              </span>
            </div>
          </Link>

          <Link
            href="/qa/"
            className="showcase-dark showcase-dark-interactive p-6 sm:p-7 flex flex-col justify-between gap-6 group"
          >
            <div className="space-y-3.5">
              <div className="flex items-center justify-between text-xs">
                <ShieldCheck className="w-5 h-5 text-[#22c58b]" strokeWidth={1.75} />
                <span className="font-mono tabular-nums text-white/70">
                  {qa.summary.total_findings} findings · 0 parse errors
                </span>
              </div>
              <div>
                <h3 className="font-display text-2xl font-bold text-white">
                  Data Quality Audit &amp; Exports
                </h3>
                <p className="mt-2 text-sm text-white/75 leading-relaxed max-w-lg">
                  Line-by-line anomaly trace across all 54 Zenodo files, C1/C2 SIMBA labeling
                  audit, 12 logged transformations, and downloadable CSV/JSON reports.
                </p>
              </div>
            </div>
            <div className="flex justify-end">
              <span className="w-9 h-9 rounded-full bg-white text-[#191c1f] flex items-center justify-center transition-transform duration-150 ease-[var(--ease-out)] group-hover:scale-105">
                <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
              </span>
            </div>
          </Link>
        </div>
      </section>
    </div>
  );
}
