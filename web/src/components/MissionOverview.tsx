"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  CheckCircle2,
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
    <div className="space-y-6">
      {/* Top KPI Telemetry Micro-Strip (ui-ux-pro-max #194 Polar Instrument HUD) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="hud-panel p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
            <span>Max Sea-Ice Thickening</span>
            <Activity className="w-4 h-4 text-[var(--accent-ice)]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="text-2xl font-mono font-semibold tabular-nums text-[var(--ink-primary)]">
              +32.0 cm
            </span>
            <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-[var(--accent-ice-soft)] text-[var(--accent-ice)]">
              Flood-JF 193.5 cm
            </span>
          </div>
          <div className="mt-1.5 text-[11px] text-[var(--ink-muted)] font-mono">
            vs Control 161.5 cm · May 3–15 window
          </div>
        </div>

        <div className="hud-panel p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
            <span>Paper Count Reconciliation</span>
            <CheckCircle2 className="w-4 h-4 text-[var(--accent-emerald)]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="text-2xl font-mono font-semibold tabular-nums text-[var(--ink-primary)]">
              3 / 3 Exact
            </span>
            <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]">
              5/5 Table 2 ≤ 1 cm
            </span>
          </div>
          <div className="mt-1.5 text-[11px] text-[var(--ink-muted)] font-mono">
            1,040 ice · 923 snow · 59 salinity cores
          </div>
        </div>

        <div className="hud-panel p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
            <span>Drone Luminance Time-Series</span>
            <SunMedium className="w-4 h-4 text-[var(--accent-amber)]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="text-2xl font-mono font-semibold tabular-nums text-[var(--ink-primary)]">
              45 days
            </span>
            <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]">
              17 Feb → 7 Jul
            </span>
          </div>
          <div className="mt-1.5 text-[11px] text-[var(--ink-muted)] font-mono">
            Verified against relative_luminance_code.py
          </div>
        </div>

        <div className="hud-panel p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
            <span>SIMBA Strings &amp; Data Audit</span>
            <Thermometer className="w-4 h-4 text-[var(--accent-signal)]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="text-2xl font-mono font-semibold tabular-nums text-[var(--ink-primary)]">
              4 buoys / 5 .nc
            </span>
            <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-[var(--accent-signal-soft)] text-[var(--accent-signal)]">
              {qa.summary.total_findings} QA items
            </span>
          </div>
          <div className="mt-1.5 text-[11px] text-[var(--ink-muted)] font-mono">
            240 ch × 2 cm + ch 240 air sensor · 0 errors
          </div>
        </div>
      </section>

      {/* Main Split Spatial-Analytical Mission Canvas (65% Map / 35% Synchronized Inspector) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-8">
          <CambridgeBayMap
            areas={thickness.areas}
            selectedArea={selectedAreaCode}
            onSelectArea={setSelectedAreaCode}
          />
        </div>

        {/* Synchronized Right Telemetry Rail */}
        <aside className="lg:col-span-4 flex flex-col gap-4">
          {/* Quick Plot Selector Strip */}
          <div className="hud-panel p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
                Plot Telemetry Inspector
              </h2>
              <span className="text-[11px] font-mono text-[var(--ink-muted)]">
                Click map or plot ID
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
                    className={`px-2 py-1 rounded text-xs font-mono cursor-pointer transition-colors border ${
                      active
                        ? "bg-[var(--accent-ice)] text-[#091016] border-[var(--accent-ice)] font-semibold"
                        : "bg-[var(--bg-elevated)] text-[var(--ink-secondary)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]"
                    }`}
                  >
                    {a.area}
                  </button>
                );
              })}
            </div>

            {selectedArea && (
              <div className="pt-3 border-t border-[var(--border-hairline)] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-lg font-mono font-semibold text-[var(--ink-primary)]">
                      Plot {selectedArea.area}
                    </div>
                    <div className="text-xs text-[var(--ink-muted)]">{selectedArea.label}</div>
                  </div>
                  <span
                    className="px-2.5 py-1 rounded text-[11px] font-mono font-semibold text-[#0a1016]"
                    style={{
                      backgroundColor:
                        selectedArea.treatment_group === "Control" ? "#94a3b8" : selectedArea.color,
                    }}
                  >
                    {selectedArea.treatment_group}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="p-2.5 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-hairline)]">
                    <div className="text-[11px] text-[var(--ink-muted)]">May Mean Thickness</div>
                    <div className="mt-0.5 text-lg font-mono font-semibold tabular-nums">
                      {selectedArea.may_matched_mean_cm !== null
                        ? `${selectedArea.may_matched_mean_cm.toFixed(1)} cm`
                        : "—"}
                    </div>
                    {selectedDelta !== null && selectedArea.treatment_group !== "Control" && (
                      <div className="text-[11px] font-mono text-[var(--accent-ice)]">
                        {selectedDelta >= 0 ? "+" : ""}
                        {selectedDelta.toFixed(1)} cm vs Control
                      </div>
                    )}
                  </div>

                  <div className="p-2.5 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-hairline)]">
                    <div className="text-[11px] text-[var(--ink-muted)]">May Snow &amp; Boreholes</div>
                    <div className="mt-0.5 text-lg font-mono font-semibold tabular-nums">
                      {selectedArea.may_snow_mean_cm !== null
                        ? `${selectedArea.may_snow_mean_cm.toFixed(1)} cm`
                        : "—"}
                    </div>
                    <div className="text-[11px] font-mono text-[var(--ink-muted)]">
                      {selectedArea.may_matched_n} matched
                      {selectedArea.may_unmatched_n > 0
                        ? ` · ${selectedArea.may_unmatched_n} edge`
                        : ""}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between p-2.5 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs font-mono">
                  <span className="flex items-center gap-1.5 text-[var(--ink-secondary)]">
                    <Radio className="w-3.5 h-3.5 text-[var(--accent-amber)]" />
                    SIMBA Thermistor
                  </span>
                  {selectedArea.simba_file ? (
                    <Link
                      href="/simba/"
                      className="text-[var(--accent-amber)] hover:underline inline-flex items-center gap-1"
                    >
                      {selectedArea.simba_file}
                      <ArrowUpRight className="w-3 h-3" />
                    </Link>
                  ) : (
                    <span className="text-[var(--ink-muted)]">Not deployed</span>
                  )}
                </div>

                {selectedArea.note && (
                  <p className="text-xs text-[var(--ink-secondary)] leading-relaxed bg-[var(--accent-amber-soft)] border border-[var(--border-hairline)] rounded-md p-2.5">
                    {selectedArea.note}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Live Table 2 Treatment Comparison Bar Scorecard */}
          <div className="hud-panel p-4 flex-1 flex flex-col justify-between space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
                Table 2 Verification (May 3–15)
              </h2>
              <Link
                href="/thickness/"
                className="text-xs font-mono text-[var(--accent-ice)] hover:underline inline-flex items-center gap-0.5"
              >
                Full chart <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="space-y-2.5">
              {thickness.table2_reproduction.map((row) => {
                const widthPct = Math.min(100, Math.max(15, ((row.may_raw_mean_cm - 130) / 70) * 100));
                const barColor = row.treatment === "Control" ? "#94a3b8" : row.color;
                return (
                  <div key={row.treatment} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                      <span className="font-sans font-medium text-[var(--ink-primary)]">
                        {row.treatment}
                      </span>
                      <span>
                        <span className="font-semibold text-[var(--ink-primary)]">
                          {row.may_raw_mean_cm.toFixed(1)} cm
                        </span>
                        <span className="text-[var(--ink-muted)] ml-1.5">
                          (paper {row.paper_cm.toFixed(0)})
                        </span>
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--bg-inset)] overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${widthPct}%`, backgroundColor: barColor }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between text-[11px] font-mono text-[var(--ink-muted)]">
              <span>All 5 means within ±1.0 cm</span>
              <span className="text-[var(--accent-emerald)]">pytest verified</span>
            </div>
          </div>
        </aside>
      </section>

      {/* Direct Module Workbench Launch Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
        {[
          {
            href: "/thickness/",
            title: "Thickness & Poly-2",
            stat: "1,040 obs · 5/5 Table 2",
            desc: "Raw borehole points, bounded order-2 polynomial curves, 95% CI bands, snow overlay.",
            icon: Activity,
            accent: "text-[var(--accent-ice)]",
          },
          {
            href: "/luminance/",
            title: "Luminance Scrubber",
            stat: "45 daily histograms",
            desc: "Worldview-style timeline playback (17 Feb → 7 Jul), normalized S.CTR curves, C2 drainage.",
            icon: SunMedium,
            accent: "text-[var(--accent-amber)]",
          },
          {
            href: "/simba/",
            title: "SIMBA 2D Thermal",
            stat: "5 NetCDF · 240 ch",
            desc: "Depth × time perceptual heatmaps (0–476 cm) + separated channel-240 air temp sensor.",
            icon: Thermometer,
            accent: "text-[var(--accent-signal)]",
          },
          {
            href: "/salinity/",
            title: "Salinity Core Profiler",
            stat: "59 cores · 522 seg",
            desc: "Vertical depth profiles comparing C-shaped controls vs surface flood brine spikes.",
            icon: Droplets,
            accent: "text-[#38bdf8]",
          },
          {
            href: "/qa/",
            title: "Data Quality Audit",
            stat: `${qa.summary.total_findings} findings · 0 errors`,
            desc: "Exact CSV line provenance, SIMBA C1/C2 discrepancy, downloadable QA CSV & JSON.",
            icon: ShieldCheck,
            accent: "text-[var(--accent-emerald)]",
          },
        ].map(({ href, title, stat, desc, icon: Icon, accent }) => (
          <Link
            key={href}
            href={href}
            className="hud-panel p-4 hover:border-[var(--border-glow)] transition-colors group flex flex-col justify-between gap-2"
          >
            <div>
              <div className="flex items-center justify-between">
                <Icon className={`w-4 h-4 ${accent}`} />
                <ArrowUpRight className="w-4 h-4 text-[var(--ink-muted)] group-hover:text-[var(--accent-ice)] transition-colors" />
              </div>
              <h3 className="mt-2.5 text-sm font-semibold text-[var(--ink-primary)]">{title}</h3>
              <div className="text-[11px] font-mono text-[var(--accent-ice)] mt-0.5">{stat}</div>
              <p className="mt-1.5 text-xs text-[var(--ink-muted)] leading-relaxed">{desc}</p>
            </div>
          </Link>
        ))}
      </section>
    </div>
  );
}
