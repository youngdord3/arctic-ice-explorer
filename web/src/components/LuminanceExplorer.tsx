"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, ChevronLeft, ChevronRight, Pause, Play, RefreshCw } from "lucide-react";
import type { PlotlyLayout, PlotlyTrace } from "plotly.js-cartesian-dist-min";
import PlotlyChart from "@/components/PlotlyChart";
import type { LuminanceAnalysis } from "@/lib/types";

export default function LuminanceExplorer() {
  const [data, setData] = useState<LuminanceAnalysis | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dayIndex, setDayIndex] = useState<number>(18);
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

  const loadData = useCallback(() => {
    setError(null);
    let active = true;
    fetch("/data/luminance_analysis.json")
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((json: LuminanceAnalysis) => {
        if (!active) return;
        setData(json);
        const may29 = json.dates.indexOf("2025-05-29");
        setDayIndex(may29 >= 0 ? may29 : 0);
      })
      .catch(() => {
        if (!active) return;
        setError("Could not load luminance_analysis.json. Check that static data files are available and try again.");
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => loadData(), [loadData]);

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
        color: data.groups[g]?.color ?? "#0075eb",
        width: g === "S.CTR" ? 1.5 : 2.4,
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
          line: { color: "#0b875b", width: 1.4, dash: "dot" },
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
                line: { color: "#0075eb", width: 2 },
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
          font: { size: 10, color: "#0b875b" },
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
        line: { color: data.groups[g]?.color ?? "#0075eb", width: 2.2 },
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
        line: { color: data.groups[g]?.color ?? "#0075eb", width: 2.2 },
        hovertemplate: `<b>${g}</b> · Bin %{x}: %{y:.1f}% cumulative<extra></extra>`,
      }));
  }, [data, currentHist, activeGroups]);

  if (error) {
    return (
      <div className="hud-panel p-8 space-y-4 max-w-xl">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-[var(--accent-signal)] shrink-0 mt-0.5" strokeWidth={1.75} />
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
              Luminance data failed to load
            </h2>
            <p className="text-sm text-[var(--ink-secondary)]">{error}</p>
          </div>
        </div>
        <button type="button" onClick={() => loadData()} className="btn-pill-dark">
          <RefreshCw className="w-4 h-4" strokeWidth={1.75} />
          <span>Retry</span>
        </button>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading luminance data">
        <div className="h-24 rounded-3xl bg-[var(--bg-elevated)] animate-pulse max-w-2xl" />
        <div className="hud-panel p-6 h-[380px] animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="hud-panel p-6 h-[340px] animate-pulse" />
          <div className="hud-panel p-6 h-[340px] animate-pulse" />
        </div>
      </div>
    );
  }

  const missingOnDay = activeGroups.filter((g) => currentHist?.groups[g]?.missing);

  return (
    <div className="space-y-6 pb-28">
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2.5 max-w-3xl">
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-[var(--ink-primary)]">
            Relative luminance explorer
          </h1>
          <p className="text-sm sm:text-base text-[var(--ink-secondary)]">
            Reproduces <code className="font-mono">relative_luminance_code.py</code> from Zenodo
            (weighted mean bin normalized to Supercontrol{" "}
            <code className="font-mono">S.CTR = 100</code>) across 45 daily 100-bin drone surveys.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPaperWindowOnly((v) => !v)}
            className={`px-4 h-10 rounded-full text-xs font-semibold cursor-pointer transition-[background-color,color,transform] duration-150 ease-[var(--ease-out)] active:scale-[0.96] ${
              paperWindowOnly
                ? "bg-[var(--ink-primary)] text-[var(--bg-surface)]"
                : "bg-[var(--bg-surface)] text-[var(--ink-secondary)] border border-[var(--border-hairline)]"
            }`}
          >
            {paperWindowOnly ? "Window: May 23 – Jul 3 (Paper)" : "Window: All 45 Days (Feb – Jul)"}
          </button>
          <button
            type="button"
            onClick={() => setShowFeb((v) => !v)}
            className="btn-pill-soft h-10 px-4 text-xs"
            title="Feb group was excluded from the manuscript figure"
          >
            {showFeb ? "Hide Feb group" : "Include Feb group"}
          </button>
        </div>
      </section>

      <div className="hud-panel px-5 py-3.5 flex items-start gap-3 text-xs text-[var(--ink-secondary)]">
        <AlertTriangle className="w-4 h-4 text-[var(--accent-amber)] shrink-0 mt-0.5" strokeWidth={1.75} />
        <p>{data.metadata.caveat}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {(showFeb ? data.metadata.active_groups : data.metadata.paper_groups).map((g) => {
          const active = visibleGroups[g] ?? true;
          const meta = data.groups[g];
          const val = currentSeries?.relative_to_s_ctr[g];
          return (
            <button
              key={g}
              type="button"
              title={meta?.label ?? g}
              onClick={() => setVisibleGroups((prev) => ({ ...prev, [g]: !active }))}
              className={`min-h-[36px] px-3.5 rounded-full text-xs font-mono flex items-center gap-2 border cursor-pointer transition-[background-color,opacity,border-color,transform] duration-150 ease-[var(--ease-out)] active:scale-[0.96] ${
                active
                  ? "bg-[var(--bg-surface)] border-[var(--border-strong)] shadow-sm opacity-100"
                  : "bg-[var(--bg-elevated)] border-transparent opacity-45"
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: meta?.color }} />
              <span className="text-[var(--ink-primary)] font-semibold">{g}</span>
              <span className="text-[var(--ink-muted)] tabular-nums">
                {val !== null && val !== undefined ? val.toFixed(1) : "NaN"}
              </span>
            </button>
          );
        })}
      </div>

      <section className="hud-panel p-4 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-[var(--border-hairline)]">
          <h2 className="font-display text-base font-bold text-[var(--ink-primary)]">
            Relative luminance normalized to Supercontrol (S.CTR = 100)
          </h2>
          <span className="text-xs font-mono tabular-nums font-semibold text-[var(--accent-blue)]">
            Cursor: {currentDate}
          </span>
        </div>
        <PlotlyChart
          data={trendTraces}
          layout={trendLayout}
          filename="cambridge-bay-relative-luminance-trend"
          className="w-full h-[300px] sm:h-[360px]"
        />
      </section>

      {missingOnDay.length > 0 &&
        (currentDate === "2025-07-04" &&
        missingOnDay.length === 1 &&
        missingOnDay[0] === "Jan+Feb" ? (
          <div className="hud-panel px-5 py-3 text-xs text-[var(--ink-secondary)] bg-[var(--bg-elevated)]">
            On <span className="font-mono">{currentDate}</span> (
            <span className="font-mono">{currentHist?.source_file}</span>),{" "}
            <span className="font-mono">Jan+Feb</span> is 100% NaN in the source Zenodo CSV —
            confirmed expected by a dataset author (partial drone coverage on that flight left the
            Jan+Feb sector uncovered).
          </div>
        ) : (
          <div className="hud-panel px-5 py-3 text-xs font-mono text-[var(--accent-signal)] bg-[var(--accent-signal-soft)]">
            On {currentDate} ({currentHist?.source_file}), {missingOnDay.join(", ")} is 100% NaN in
            the source Zenodo CSV.
          </div>
        ))}

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="hud-panel p-4 sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-1.5 pb-3 border-b border-[var(--border-hairline)]">
            <h3 className="font-display text-base font-bold text-[var(--ink-primary)]">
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
              xaxis: { title: { text: "Luminance bin (0 = dark pond, 99 = bright snow/ice)" } },
              yaxis: { title: { text: "Pixels (%)" } },
              legend: { orientation: "h", y: -0.25, x: 0, font: { size: 10 } },
            }}
            filename={`luminance-hist-${currentDate}`}
            className="w-full h-[270px] sm:h-[320px]"
          />
        </div>

        <div className="hud-panel p-4 sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-1.5 pb-3 border-b border-[var(--border-hairline)]">
            <h3 className="font-display text-base font-bold text-[var(--ink-primary)]">
              Cumulative distribution CDF ({currentDate})
            </h3>
            <span className="text-[11px] font-mono text-[var(--ink-muted)]">
              Right-shifted = brighter surface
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
            className="w-full h-[270px] sm:h-[320px]"
          />
        </div>
      </section>

      {/* Docked Pill Timeline Scrubber (safe-area aware, 40px touch targets, optical play icon) */}
      <div className="fixed bottom-[calc(0.75rem+env(safe-area-inset-bottom,0px))] left-1/2 -translate-x-1/2 z-30 w-[calc(100%-1.5rem)] sm:w-[calc(100%-2rem)] max-w-3xl hud-glass !rounded-3xl sm:!rounded-full px-3.5 sm:px-5 py-2.5">
        <div className="flex items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? "Pause playback" : "Play timeline"}
            className="w-10 h-10 rounded-full bg-[var(--accent-blue)] text-white flex items-center justify-center hover:bg-[var(--accent-blue-hover)] transition-[background-color,transform] duration-150 ease-[var(--ease-out)] active:scale-[0.96] cursor-pointer shrink-0"
          >
            {playing ? (
              <Pause className="w-4 h-4" strokeWidth={1.75} />
            ) : (
              <Play className="w-4 h-4 translate-x-[1px]" strokeWidth={1.75} />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setDayIndex((i) => Math.max(0, i - 1));
            }}
            aria-label="Previous day"
            className="w-10 h-10 rounded-full bg-[var(--bg-elevated)] flex items-center justify-center hover:bg-[var(--bg-inset)] transition-[background-color,transform] duration-150 ease-[var(--ease-out)] active:scale-[0.96] cursor-pointer shrink-0"
          >
            <ChevronLeft className="w-4 h-4" strokeWidth={1.75} />
          </button>

          <div className="flex-1 min-w-0 space-y-0.5">
            <div className="flex items-center justify-between text-xs font-mono tabular-nums">
              <span className="font-semibold text-[var(--accent-blue)]">{currentDate}</span>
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
              className="w-full accent-[var(--accent-blue)] cursor-pointer"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setDayIndex((i) => Math.min(data.dates.length - 1, i + 1));
            }}
            aria-label="Next day"
            className="w-10 h-10 rounded-full bg-[var(--bg-elevated)] flex items-center justify-center hover:bg-[var(--bg-inset)] transition-[background-color,transform] duration-150 ease-[var(--ease-out)] active:scale-[0.96] cursor-pointer shrink-0"
          >
            <ChevronRight className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>
      </div>
    </div>
  );
}
