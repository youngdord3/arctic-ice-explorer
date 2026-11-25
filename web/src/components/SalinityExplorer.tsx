"use client";

import { useMemo, useState } from "react";
import { AlertCircle, Droplets } from "lucide-react";
import type { PlotlyLayout, PlotlyTrace } from "plotly.js-cartesian-dist-min";
import PlotlyChart from "@/components/PlotlyChart";
import { useTheme } from "@/components/ThemeContext";
import type { SalinityAnalysis } from "@/lib/types";

const GROUP_COLORS_DARK: Record<string, string> = {
  Control: "#94a3b8",
  "Flood-Dec": "#f5592b",
  "Flood-Jan": "#38bdf8",
  "Flood-DF": "#a78bfa",
  "Flood-JF": "#00c4d1",
};

export default function SalinityExplorer({ data }: { data: SalinityAnalysis }) {
  const { theme } = useTheme();
  const [scope, setScope] = useState<"may" | "all">("may");
  const [groupFilter, setGroupFilter] = useState<string>("all");
  const [onlyFlagged, setOnlyFlagged] = useState<boolean>(false);
  const [selectedCoreId, setSelectedCoreId] = useState<string>(data.cores[0]?.core_id ?? "");

  const colorFor = (group: string) =>
    group === "Control"
      ? theme === "dark"
        ? "#94a3b8"
        : "#1e293b"
      : GROUP_COLORS_DARK[group] ?? "#00c4d1";

  const filteredCores = useMemo(
    () =>
      data.cores.filter((c) => {
        if (groupFilter !== "all" && c.treatment_group !== groupFilter) return false;
        if (onlyFlagged && !c.has_qa_note) return false;
        return true;
      }),
    [data.cores, groupFilter, onlyFlagged]
  );

  const selectedCore =
    data.cores.find((c) => c.core_id === selectedCoreId) ?? filteredCores[0] ?? data.cores[0];

  const groupTraces = useMemo<PlotlyTrace[]>(() => {
    const profiles = data.group_profiles[scope];
    return Object.entries(profiles).map(([gid, bins]) => ({
      type: "scatter",
      mode: "lines+markers",
      name: gid,
      x: bins.map((b) => b.mean_ppt),
      y: bins.map((b) => b.depth_mid_cm),
      error_x: {
        type: "data",
        array: bins.map((b) => b.std_ppt),
        visible: true,
        thickness: 1.1,
        width: 3,
      },
      line: { color: colorFor(gid), width: 2.3 },
      marker: { size: 6 },
      hovertemplate: `<b>${gid}</b><br>Depth: %{y} cm<br>Mean salinity: %{x:.2f} ppt<extra></extra>`,
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, scope, theme]);

  const coreTraces = useMemo<PlotlyTrace[]>(() => {
    if (!selectedCore) return [];
    return [
      {
        type: "scatter",
        mode: "lines+markers",
        name: `${selectedCore.area} · ${selectedCore.date_iso}`,
        x: selectedCore.segments.map((s) => s.salinity_ppt),
        y: selectedCore.segments.map((s) => s.depth_mid_cm),
        line: { color: colorFor(selectedCore.treatment_group), width: 2.5 },
        marker: {
          size: 8,
          color: selectedCore.segments.map((s) =>
            s.has_qa_note ? "#f7d354" : colorFor(selectedCore.treatment_group)
          ),
        },
        text: selectedCore.segments.map(
          (s) => `Seg ${s.segment} (${s.depth_from_cm}–${s.depth_from_cm + 10} cm) · CSV line ${s.source_row}`
        ),
        hovertemplate:
          "Salinity: %{x:.2f} ppt<br>Depth: %{y} cm<br>%{text}<extra></extra>",
      },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCore, theme]);

  const profileLayout = (titleX: string): PlotlyLayout => ({
    margin: { t: 20, r: 20, b: 52, l: 64 },
    xaxis: { title: { text: titleX }, rangemode: "tozero" },
    yaxis: { title: { text: "Core depth from surface (cm)" }, autorange: "reversed" },
    legend: { orientation: "h", y: -0.22, x: 0, font: { size: 11 } },
  });

  return (
    <div className="space-y-6">
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-3xl">
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink-primary)] flex items-center gap-2">
            <Droplets className="w-6 h-6 text-[#38bdf8]" />
            Ice-core vertical salinity profiler (59 cores)
          </h1>
          <p className="text-sm text-[var(--ink-secondary)]">
            {data.metadata.scientific_note}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {(["may", "all"] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setScope(s)}
              className={`px-3 py-1.5 rounded-md text-xs font-mono cursor-pointer border ${
                scope === s
                  ? "bg-[var(--accent-ice-soft)] text-[var(--accent-ice)] border-[var(--border-glow)]"
                  : "bg-[var(--bg-surface)] text-[var(--ink-secondary)] border-[var(--border-hairline)]"
              }`}
            >
              {s === "may" ? "Group Means: May Final" : "Group Means: All 59 Cores"}
            </button>
          ))}
        </div>
      </section>

      {/* Dual Vertical Profile Charts */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="hud-panel p-4">
          <div className="flex items-baseline justify-between pb-2 border-b border-[var(--border-hairline)]">
            <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
              Mean vertical profiles by treatment (±1 SD)
            </h2>
            <span className="text-[11px] font-mono text-[var(--ink-muted)]">
              0 cm = top surface
            </span>
          </div>
          <PlotlyChart
            data={groupTraces}
            layout={profileLayout("Bulk salinity (ppt)")}
            filename={`salinity-group-profiles-${scope}`}
            className="w-full h-[420px]"
          />
        </div>

        <div className="hud-panel p-4 flex flex-col">
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b border-[var(--border-hairline)]">
            <div>
              <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
                Selected core: {selectedCore?.area} ({selectedCore?.point}) ·{" "}
                {selectedCore?.date_iso}
              </h2>
              <p className="text-[11px] font-mono text-[var(--ink-muted)]">
                {selectedCore?.treatment_group} · bulk mean {selectedCore?.bulk_mean_ppt} ppt ·
                top 30 cm mean {selectedCore?.top30_mean_ppt ?? "—"} ppt ·{" "}
                {selectedCore?.n_segments} segments
              </p>
            </div>
            {selectedCore?.has_qa_note && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]">
                <AlertCircle className="w-3 h-3" /> QA field note
              </span>
            )}
          </div>

          <PlotlyChart
            data={coreTraces}
            layout={profileLayout("Measured segment salinity (ppt)")}
            filename={`salinity-core-${selectedCore?.area}-${selectedCore?.date_iso}`}
            className="w-full h-[360px]"
          />

          {selectedCore && selectedCore.notes.length > 0 && (
            <div className="mt-2 p-2.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs font-mono text-[var(--ink-secondary)]">
              Field notes: {selectedCore.notes.join(" · ")}
            </div>
          )}
        </div>
      </section>

      {/* Filterable 59-Core Selector Table */}
      <section className="hud-panel p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
              All 59 ice cores (click any row to inspect vertical profile)
            </h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Showing {filteredCores.length} of {data.cores.length} cores ·{" "}
              {data.metadata.qa_flagged_cores} carry field QA notes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter cores by treatment"
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded text-xs font-mono bg-[var(--bg-elevated)] border border-[var(--border-strong)] text-[var(--ink-primary)]"
            >
              <option value="all">All treatments (59)</option>
              <option value="Control">Control</option>
              <option value="Flood-Dec">Flood-Dec</option>
              <option value="Flood-Jan">Flood-Jan</option>
              <option value="Flood-DF">Flood-DF</option>
              <option value="Flood-JF">Flood-JF</option>
            </select>

            <label className="flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-mono bg-[var(--bg-elevated)] border border-[var(--border-hairline)] cursor-pointer">
              <input
                type="checkbox"
                checked={onlyFlagged}
                onChange={(e) => setOnlyFlagged(e.target.checked)}
                className="accent-[var(--accent-amber)]"
              />
              <span>QA-flagged only</span>
            </label>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[380px] overflow-y-auto">
          <table className="w-full text-left border-collapse hairline-table text-xs font-mono tabular-nums">
            <thead className="sticky top-0 bg-[var(--bg-elevated)] text-[var(--ink-muted)]">
              <tr>
                <th className="py-2 px-3 font-medium">Date</th>
                <th className="py-2 px-3 font-medium">Area</th>
                <th className="py-2 px-3 font-medium">Point</th>
                <th className="py-2 px-3 font-medium">Treatment</th>
                <th className="py-2 px-3 font-medium text-right">Segments</th>
                <th className="py-2 px-3 font-medium text-right">Top 30 cm</th>
                <th className="py-2 px-3 font-medium text-right">Bulk Mean</th>
                <th className="py-2 px-3 font-medium">QA / Notes</th>
              </tr>
            </thead>
            <tbody>
              {filteredCores.map((c) => {
                const isSelected = c.core_id === selectedCore?.core_id;
                return (
                  <tr
                    key={c.core_id}
                    onClick={() => setSelectedCoreId(c.core_id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? "bg-[var(--accent-ice-soft)]"
                        : "hover:bg-[var(--bg-elevated)]"
                    }`}
                  >
                    <td className="py-2 px-3">{c.date_iso}</td>
                    <td className="py-2 px-3 font-semibold text-[var(--ink-primary)]">{c.area}</td>
                    <td className="py-2 px-3 text-[var(--ink-secondary)]">{c.point}</td>
                    <td className="py-2 px-3 font-sans">
                      <span
                        className="inline-block w-2 h-2 rounded-full mr-1.5"
                        style={{ backgroundColor: colorFor(c.treatment_group) }}
                      />
                      {c.treatment_group}
                    </td>
                    <td className="py-2 px-3 text-right">{c.n_segments}</td>
                    <td className="py-2 px-3 text-right">
                      {c.top30_mean_ppt !== null ? `${c.top30_mean_ppt.toFixed(1)} ppt` : "—"}
                    </td>
                    <td className="py-2 px-3 text-right font-semibold">
                      {c.bulk_mean_ppt.toFixed(2)} ppt
                    </td>
                    <td className="py-2 px-3 font-sans">
                      {c.has_qa_note ? (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]">
                          {c.notes[0]?.slice(0, 36)}
                        </span>
                      ) : (
                        <span className="text-[var(--ink-muted)]">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
