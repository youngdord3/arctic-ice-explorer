"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ChevronLeft, ChevronRight, Pause, Play, SunMedium } from "lucide-react";
import type { PlotlyLayout, PlotlyTrace } from "plotly.js-cartesian-dist-min";
import PlotlyChart from "@/components/PlotlyChart";
import type { LuminanceAnalysis } from "@/lib/types";

export default function LuminanceExplorer() {
  const [data, setData] = useState<LuminanceAnalysis | null>(null);
  const [dayIndex, setDayIndex] = useState<number>(18); // Starts near late May melt onset
  const [playing, setPlaying] = useState<boolean>(false);
  const [paperWindowOnly, setPaperWindowOnly] = useState<boolean>(true);
  const [showFeb, setShowFeb] = useState<boolean>(false);
  const [visibleGroups, setVisibleGroups] = useState<Record<string, boolean>>({
    "S.CTR": true,
    CTR: true,
    Dec: true,
    Jan: true,
    "Dec+Feb": true,
    "Jan+Feb": true,
  });

  useEffect(() => {
    let active = true;
    fetch("/data/luminance_analysis.json")
      .then((res) => res.json())
      .then((json: LuminanceAnalysis) => {
        if (!active) return;
        setData(json);
        const may29 = json.dates.indexOf("2025-05-29");
        setDayIndex(may29 >= 0 ? may29 : 0);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!playing || !data) return;
    const id = window.setInterval(() => {
      setDayIndex((prev) => (prev + 1) % data.dates.length);
    }, 450);
    return () => window.clearInterval(id);
  }, [playing, data]);

  const activeGroups = useMemo(() => {
    if (!data) return [];
    const base = showFeb ? data.metadata.active_groups : data.metadata.paper_groups;
    return base.filter((g) => visibleGroups[g] ?? true);
  }, [data, showFeb, visibleGroups]);

  const currentDate = data?.dates[dayIndex] ?? "";
  const currentHist = data ? data.daily_histograms[currentDate] : null;
  const currentSeries = data?.daily_series[dayIndex] ?? null;

  const trendTraces = useMemo<PlotlyTrace[]>(() => {
    if (!data) return [];
    const rows = paperWindowOnly
      ? data.daily_series.filter((d) => d.in_paper_window)
      : data.daily_series;

    return activeGroups.map((g) => ({
      type: "scatter",
      mode: "lines+markers",
      name: data.groups[g]?.label ?? g,
      x: rows.map((r) => r.date_iso),
      y: rows.map((r) => r.relative_to_s_ctr[g]),
      line: {
        color: data.groups[g]?.color ?? "#00c4d1",
        width: g === "S.CTR" ? 1.5 : 2.3,
        dash: g === "S.CTR" ? "dash" : "solid",
      },
      marker: { size: 4 },
      hovertemplate: `<b>${data.groups[g]?.label ?? g}</b><br>Date: %{x}<br>Relative to S.CTR: %{y:.1f}<extra></extra>`,
    }));
  }, [data, paperWindowOnly, activeGroups]);

  const trendLayout = useMemo<PlotlyLayout>(
    () => ({
      margin: { t: 28, r: 20, b: 48, l: 58 },
      hovermode: "x unified",
      xaxis: { title: { text: "Drone survey date (2025)" }, tickformat: "%d %b" },
      yaxis: { title: { text: "Relative luminance (S.CTR = 100)" } },
      legend: { orientation: "h", y: -0.22, x: 0, font: { size: 11 } },
      shapes: [
        {
          type: "line",
          xref: "x",
          yref: "paper",
          x0: "2025-05-29",
          x1: "2025-05-29",
          y0: 0,
          y1: 1,
          line: { color: "#10b981", width: 1.4, dash: "dot" },
        },
        ...(currentDate
          ? [
              {
                type: "line",
                xref: "x",
                yref: "paper",
                x0: currentDate,
                x1: currentDate,
                y0: 0,
                y1: 1,
                line: { color: "#f7d354", width: 2 },
              },
            ]
          : []),
      ],
      annotations: [
        {
          x: "2025-05-29",
          y: 1,
          xref: "x",
          yref: "paper",
          text: "C2 pond drainage (29 May)",
          showarrow: false,
          yanchor: "bottom",
          font: { size: 10, color: "#10b981" },
        },
      ],
    }),
    [currentDate]
  );

  const percTraces = useMemo<PlotlyTrace[]>(() => {
    if (!data || !currentHist) return [];
    return activeGroups
      .filter((g) => currentHist.groups[g] && !currentHist.groups[g].missing)
      .map((g) => ({
        type: "scatter",
        mode: "lines",
        name: g,
        x: currentHist.bins,
        y: currentHist.groups[g].perc,
        line: { color: data.groups[g]?.color ?? "#00c4d1", width: 2 },
        hovertemplate: `<b>${g}</b> · Bin %{x}: %{y:.2f}%<extra></extra>`,
      }));
  }, [data, currentHist, activeGroups]);

  const cumulTraces = useMemo<PlotlyTrace[]>(() => {
    if (!data || !currentHist) return [];
    return activeGroups
      .filter((g) => currentHist.groups[g] && !currentHist.groups[g].missing)
      .map((g) => ({
        type: "scatter",
        mode: "lines",
        name: g,
        x: currentHist.bins,
        y: currentHist.groups[g].cumul,
        line: { color: data.groups[g]?.color ?? "#00c4d1", width: 2 },
        hovertemplate: `<b>${g}</b> · Bin %{x}: %{y:.1f}% cumulative<extra></extra>`,
      }));
  }, [data, currentHist, activeGroups]);

  if (!data) {
    return (
      <div className="hud-panel p-8 text-center font-mono text-sm text-[var(--ink-muted)]">
        Loading 45 daily drone luminance histograms...
      </div>
    );
  }

  const missingOnDay = activeGroups.filter((g) => currentHist?.groups[g]?.missing);

  return (
    <div className="space-y-5 pb-24">
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-3xl">
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink-primary)] flex items-center gap-2">
            <SunMedium className="w-6 h-6 text-[var(--accent-amber)]" />
            Drone relative luminance explorer (45 days)
          </h1>
          <p className="text-sm text-[var(--ink-secondary)]">
            Reproduces <code className="font-mono">relative_luminance_code.py</code> from Zenodo
            (weighted mean luminance bin normalized to Supercontrol{" "}
            <code className="font-mono">S.CTR = 100</code>) and lets you scrub every daily 100-bin
            distribution across winter and melt season.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPaperWindowOnly((v) => !v)}
            className={`px-3 py-1.5 rounded-md text-xs font-mono cursor-pointer border ${
              paperWindowOnly
                ? "bg-[var(--accent-ice-soft)] text-[var(--accent-ice)] border-[var(--border-glow)]"
                : "bg-[var(--bg-surface)] text-[var(--ink-secondary)] border-[var(--border-hairline)]"
            }`}
          >
            {paperWindowOnly ? "Window: 23 May – 3 Jul (Paper)" : "Window: All 45 Days (Feb – Jul)"}
          </button>
          <button
            type="button"
            onClick={() => setShowFeb((v) => !v)}
            className="px-3 py-1.5 rounded-md text-xs font-mono cursor-pointer bg-[var(--bg-surface)] text-[var(--ink-secondary)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)]"
          >
            {showFeb ? "Hide Feb column" : "Include Feb column"}
          </button>
        </div>
      </section>

      {/* Scientific Caveat Strip */}
      <div className="hud-panel px-4 py-3 border-l-4 border-l-[var(--accent-amber)] flex items-start gap-2.5 text-xs text-[var(--ink-secondary)]">
        <AlertTriangle className="w-4 h-4 text-[var(--accent-amber)] shrink-0 mt-0.5" />
        <div>
          <strong className="text-[var(--ink-primary)]">Scientific caveat:</strong>{" "}
          {data.metadata.caveat}
        </div>
      </div>

      {/* Group Toggles */}
      <div className="flex flex-wrap gap-2">
        {(showFeb ? data.metadata.active_groups : data.metadata.paper_groups).map((g) => {
          const active = visibleGroups[g] ?? true;
          const meta = data.groups[g];
          const val = currentSeries?.relative_to_s_ctr[g];
          return (
            <button
              key={g}
              type="button"
              onClick={() => setVisibleGroups((prev) => ({ ...prev, [g]: !active }))}
              className={`px-3 py-1.5 rounded-md text-xs font-mono flex items-center gap-2 border cursor-pointer transition-opacity ${
                active
                  ? "bg-[var(--bg-surface)] border-[var(--border-strong)] opacity-100"
                  : "bg-[var(--bg-inset)] border-[var(--border-hairline)] opacity-45"
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: meta?.color }} />
              <span className="text-[var(--ink-primary)]">{g}</span>
              <span className="text-[var(--ink-muted)] tabular-nums">
                {val !== null && val !== undefined ? val.toFixed(1) : "NaN"}
              </span>
            </button>
          );
        })}
      </div>

      {/* Normalized Daily Time-Series */}
      <section className="hud-panel p-4">
        <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-[var(--border-hairline)]">
          <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
            Relative luminance normalized to Supercontrol (S.CTR = 100)
          </h2>
          <span className="text-xs font-mono text-[var(--accent-amber)]">
            Active scrubber cursor: {currentDate}
          </span>
        </div>
        <PlotlyChart
          data={trendTraces}
          layout={trendLayout}
          filename="cambridge-bay-relative-luminance-trend"
          className="w-full h-[360px]"
        />
      </section>

      {/* Active Day Histogram + CDF Pair */}
      {missingOnDay.length > 0 && (
        <div className="hud-panel px-4 py-2.5 border-l-4 border-l-[var(--accent-signal)] text-xs font-mono text-[var(--accent-signal)]">
          QA notice on {currentDate} ({currentHist?.source_file}): {missingOnDay.join(", ")} column
          is 100% NaN in the source Zenodo CSV.
        </div>
      )}

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="hud-panel p-4">
          <div className="flex items-center justify-between pb-2 border-b border-[var(--border-hairline)]">
            <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
              Luminance distribution ({currentDate})
            </h3>
            <span className="text-[11px] font-mono text-[var(--ink-muted)]">
              {currentHist?.source_file}
            </span>
          </div>
          <PlotlyChart
            data={percTraces}
            layout={{
              margin: { t: 20, r: 16, b: 48, l: 52 },
              xaxis: { title: { text: "Luminance bin (0 = dark pond → 99 = bright snow/ice)" } },
              yaxis: { title: { text: "Pixels (%)" } },
              legend: { orientation: "h", y: -0.25, x: 0, font: { size: 10 } },
            }}
            filename={`luminance-hist-${currentDate}`}
            className="w-full h-[320px]"
          />
        </div>

        <div className="hud-panel p-4">
          <div className="flex items-center justify-between pb-2 border-b border-[var(--border-hairline)]">
            <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
              Cumulative distribution CDF ({currentDate})
            </h3>
            <span className="text-[11px] font-mono text-[var(--ink-muted)]">
              Right-shifted curve = brighter surface
            </span>
          </div>
          <PlotlyChart
            data={cumulTraces}
            layout={{
              margin: { t: 20, r: 16, b: 48, l: 52 },
              xaxis: { title: { text: "Luminance bin (0–99)" } },
              yaxis: { title: { text: "Cumulative (%)" }, range: [0, 102] },
              legend: { orientation: "h", y: -0.25, x: 0, font: { size: 10 } },
            }}
            filename={`luminance-cdf-${currentDate}`}
            className="w-full h-[320px]"
          />
        </div>
      </section>

      {/* Docked NASA Worldview-style Bottom Timeline Scrubber */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-2rem)] max-w-4xl hud-glass px-4 py-3 shadow-2xl">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? "Pause playback" : "Play timeline"}
            className="p-2 rounded-md bg-[var(--accent-ice)] text-[#091016] hover:opacity-90 cursor-pointer shrink-0"
          >
            {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setDayIndex((i) => Math.max(0, i - 1));
            }}
            aria-label="Previous day"
            className="p-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] cursor-pointer shrink-0"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="flex-1 min-w-0 space-y-1">
            <div className="flex items-center justify-between text-xs font-mono tabular-nums">
              <span className="font-semibold text-[var(--accent-ice)]">{currentDate}</span>
              <span className="text-[var(--ink-muted)]">
                Day {dayIndex + 1} / {data.dates.length}
              </span>
            </div>
            <input
              type="range"
              aria-label="Scrub drone survey date"
              min={0}
              max={data.dates.length - 1}
              value={dayIndex}
              onChange={(e) => {
                setPlaying(false);
                setDayIndex(Number(e.target.value));
              }}
              className="w-full accent-[var(--accent-ice)] cursor-pointer"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setDayIndex((i) => Math.min(data.dates.length - 1, i + 1));
            }}
            aria-label="Next day"
            className="p-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] cursor-pointer shrink-0"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
