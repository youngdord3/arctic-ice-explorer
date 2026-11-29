"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Radio, RefreshCw } from "lucide-react";
import type { PlotlyLayout, PlotlyTrace } from "plotly.js-cartesian-dist-min";
import PlotlyChart from "@/components/PlotlyChart";
import type { SimbaAnalysis } from "@/lib/types";

type ColorRangeMode = "winter" | "melt" | "full";

export default function SimbaExplorer() {
  const [data, setData] = useState<SimbaAnalysis | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string>("SIMBA3_R4");
  const [useReadmeWindow, setUseReadmeWindow] = useState<boolean>(true);
  const [rangeMode, setRangeMode] = useState<ColorRangeMode>("winter");

  const loadData = useCallback(() => {
    setError(null);
    let active = true;
    fetch("/data/simba_analysis.json")
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((json: SimbaAnalysis) => {
        if (active) setData(json);
      })
      .catch(() => {
        if (active) {
          setError("Could not load simba_analysis.json. Check that static data files are available and try again.");
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => loadData(), [loadData]);

  const buoy = useMemo(
    () => data?.buoys.find((b) => b.id === selectedId) ?? data?.buoys[0] ?? null,
    [data, selectedId]
  );

  const sliced = useMemo(() => {
    if (!buoy) return null;
    const indices = buoy.times
      .map((_, i) => i)
      .filter((i) => (!useReadmeWindow || !buoy.readme_start ? true : buoy.in_readme_window[i]));

    const times = indices.map((i) => buoy.times[i]);
    const air = indices.map((i) => buoy.ambient_air_c[i]);
    const z = buoy.z_temp_c.map((row) => indices.map((i) => row[i]));
    return { times, air, z };
  }, [buoy, useReadmeWindow]);

  const heatmapTraces = useMemo<PlotlyTrace[]>(() => {
    if (!buoy || !sliced) return [];
    const bounds: Record<ColorRangeMode, [number, number]> = {
      winter: [-34, 2],
      melt: [-4, 10],
      full: [buoy.temp_min_c, buoy.temp_max_c],
    };
    const [zmin, zmax] = bounds[rangeMode];

    const polarScale: [number, string][] = [
      [0.0, "#081d58"],
      [0.2, "#1d4e89"],
      [0.4, "#0075eb"],
      [0.65, "#7dd3fc"],
      [0.82, "#f1f5f9"],
      [0.92, "#f7c948"],
      [1.0, "#e5482b"],
    ];

    return [
      {
        type: "heatmap",
        x: sliced.times,
        y: buoy.depths_cm,
        z: sliced.z,
        zmin,
        zmax,
        colorscale: polarScale,
        colorbar: {
          title: { text: "°C", side: "top" },
          thickness: 14,
          len: 0.9,
        },
        hovertemplate:
          "Time: %{x}<br>Sensor depth: %{y:.0f} cm<br>Temperature: %{z:.2f} °C<extra></extra>",
      },
    ];
  }, [buoy, sliced, rangeMode]);

  const heatmapLayout = useMemo<PlotlyLayout>(
    () => ({
      margin: { t: 20, r: 72, b: 48, l: 64 },
      xaxis: { title: { text: "Timestamp (6-hourly SIMBA profile)" } },
      yaxis: {
        title: { text: "String distance from top thermistor (cm)" },
        autorange: "reversed",
      },
    }),
    []
  );

  const airTraces = useMemo<PlotlyTrace[]>(() => {
    if (!sliced) return [];
    return [
      {
        type: "scatter",
        mode: "lines",
        name: "Channel 240: ambient air (°C)",
        x: sliced.times,
        y: sliced.air,
        line: { color: "#0075eb", width: 2 },
        hovertemplate: "Time: %{x}<br>Air temp (ch 240): %{y:.2f} °C<extra></extra>",
      },
    ];
  }, [sliced]);

  if (error) {
    return (
      <div className="hud-panel p-8 space-y-4 max-w-xl">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-[var(--accent-signal)] shrink-0 mt-0.5" strokeWidth={1.75} />
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
              SIMBA data failed to load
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

  if (!data || !buoy || !sliced) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading SIMBA thermistor strings">
        <div className="h-24 rounded-3xl bg-[var(--bg-elevated)] animate-pulse max-w-2xl" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-24 rounded-[20px] bg-[var(--bg-elevated)] animate-pulse" />
          ))}
        </div>
        <div className="hud-panel p-6 h-[460px] animate-pulse" />
      </div>
    );
  }

  const hasReadmeWindow = Boolean(buoy.readme_start && buoy.readme_end);

  return (
    <div className="space-y-6">
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2.5 max-w-3xl">
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-[var(--ink-primary)]">
            SIMBA thermistor heatmaps
          </h1>
          <p className="text-sm sm:text-base text-[var(--ink-secondary)]">
            Vertical temperature profiles across all 5 NetCDF files from 4 physical buoys. Channels
            0 to 239 run top-down (air, snow, ice, ocean), while channel 240 sits below as the
            external ambient air sensor.
          </p>
        </div>

        <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 bg-[var(--bg-elevated)] p-1 rounded-full border border-[var(--border-hairline)] w-full sm:w-auto">
          {(["winter", "melt", "full"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setRangeMode(m)}
              className={`min-h-[36px] px-3 sm:px-3.5 rounded-full text-xs font-medium cursor-pointer transition-[background-color,color,transform] duration-150 ease-[var(--ease-out)] active:scale-[0.96] ${
                rangeMode === m
                  ? "bg-[var(--ink-primary)] text-[var(--bg-surface)] shadow-sm"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              {m === "winter" ? "-34..+2°C" : m === "melt" ? "-4..+10°C" : "Full range"}
            </button>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {data.buoys.map((b) => {
          const active = b.id === buoy.id;
          return (
            <button
              key={b.id}
              type="button"
              onClick={() => setSelectedId(b.id)}
              className={`text-left p-4 rounded-[20px] cursor-pointer transition-[box-shadow,transform,background-color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] ${
                active
                  ? "showcase-dark !rounded-[20px]"
                  : "bg-[var(--bg-surface)] shadow-[var(--shadow-card)] hover:shadow-[var(--shadow-card-hover)]"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className={`font-display text-sm font-bold ${active ? "text-white" : "text-[var(--ink-primary)]"}`}>
                  {b.id}
                </span>
                <Radio
                  className={`w-4 h-4 ${active ? "text-[#3b9eff]" : "text-[var(--ink-muted)]"}`}
                  strokeWidth={1.75}
                />
              </div>
              <div className={`mt-1.5 text-[11px] font-mono tabular-nums ${active ? "text-white/75" : "text-[var(--ink-muted)]"}`}>
                {b.total_steps} steps · {b.temp_min_c}°..{b.temp_max_c}°C
              </div>
              <div className={`mt-1 text-[10px] font-mono tabular-nums ${active ? "text-[#f7c948]" : "text-[var(--accent-blue)]"}`}>
                {b.readme_start ? `README: ${b.readme_start} to ${b.readme_end}` : "Full record active"}
              </div>
            </button>
          );
        })}
      </div>

      <div className="hud-panel p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums">
            <span className="font-semibold text-[var(--ink-primary)]">{buoy.filename}</span>
            <span className="px-2.5 py-0.5 rounded-full bg-[var(--bg-elevated)] text-[var(--ink-secondary)]">
              Unit: {buoy.buoy_id}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-[var(--bg-elevated)] text-[var(--ink-secondary)]">
              Steps: {sliced.times.length} / {buoy.total_steps}
            </span>
            {buoy.nan_count > 0 && (
              <span className="px-2.5 py-0.5 rounded-full bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]">
                {buoy.nan_count} NaNs
              </span>
            )}
          </div>
          <p className="text-xs text-[var(--ink-secondary)]">{buoy.note}</p>
        </div>

        {hasReadmeWindow && (
          <label
            title="Trim to the official README active deployment window, excluding pre-installation and post-removal readings"
            className="flex items-center gap-2 text-xs font-medium cursor-pointer shrink-0 min-h-[38px] px-4 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-hairline)]"
          >
            <input
              type="checkbox"
              checked={useReadmeWindow}
              onChange={(e) => setUseReadmeWindow(e.target.checked)}
              className="accent-[var(--accent-blue)]"
            />
            <span>Trim to deployment window (README)</span>
          </label>
        )}
      </div>

      <section className="hud-panel p-4 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-[var(--border-hairline)]">
          <h2 className="font-display text-base font-bold text-[var(--ink-primary)]">
            Vertical temperature field ({buoy.id}, channels 0–239)
          </h2>
          <span className="text-xs font-mono text-[var(--ink-muted)]">
            4 cm display stride (from 2 cm raw NetCDF)
          </span>
        </div>
        <PlotlyChart
          data={heatmapTraces}
          layout={heatmapLayout}
          filename={`simba-heatmap-${buoy.id}`}
          className="w-full h-[340px] sm:h-[460px]"
        />
      </section>

      <section className="hud-panel p-4 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-[var(--border-hairline)]">
          <h2 className="font-display text-base font-bold text-[var(--ink-primary)]">
            Channel 240: external ambient air temperature
          </h2>
          <span className="text-xs font-mono text-[var(--accent-blue)]">
            Separated from 480 cm ocean bottom
          </span>
        </div>
        <PlotlyChart
          data={airTraces}
          layout={{
            margin: { t: 16, r: 24, b: 42, l: 64 },
            xaxis: { title: { text: "Timestamp" } },
            yaxis: { title: { text: "Air temp (°C)" } },
            shapes: [
              {
                type: "line",
                xref: "paper",
                yref: "y",
                x0: 0,
                x1: 1,
                y0: 0,
                y1: 0,
                line: { color: "#e5482b", width: 1, dash: "dot" },
              },
            ],
          }}
          filename={`simba-air-ch240-${buoy.id}`}
          className="w-full h-[200px] sm:h-[210px]"
        />
      </section>

      <div className="hud-panel px-5 py-4 flex items-start gap-3 text-xs text-[var(--ink-secondary)]">
        <AlertTriangle className="w-4 h-4 text-[var(--accent-amber)] shrink-0 mt-0.5" strokeWidth={1.75} />
        <div className="space-y-1.5">
          <p>{data.metadata.discrepancy_note}</p>
          <p>
            Interface thickness and melt-rate estimates are not included yet (planned reference
            isotherm <span className="font-mono">-0.5 °C</span>, sensitivity{" "}
            <span className="font-mono">-0.2 °C to -1.5 °C</span>).
          </p>
        </div>
      </div>
    </div>
  );
}
