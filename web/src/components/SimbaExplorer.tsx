"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Radio, Thermometer } from "lucide-react";
import type { PlotlyLayout, PlotlyTrace } from "plotly.js-cartesian-dist-min";
import PlotlyChart from "@/components/PlotlyChart";
import type { SimbaAnalysis } from "@/lib/types";

type ColorRangeMode = "winter" | "melt" | "full";

export default function SimbaExplorer() {
  const [data, setData] = useState<SimbaAnalysis | null>(null);
  const [selectedId, setSelectedId] = useState<string>("SIMBA3_R4");
  const [useReadmeWindow, setUseReadmeWindow] = useState<boolean>(true);
  const [rangeMode, setRangeMode] = useState<ColorRangeMode>("winter");

  useEffect(() => {
    let active = true;
    fetch("/data/simba_analysis.json")
      .then((res) => res.json())
      .then((json: SimbaAnalysis) => {
        if (active) setData(json);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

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

    // Perceptual diverging polar colorscale (ui-ux-pro-max #124: no rainbow/jet)
    const polarScale: [number, string][] = [
      [0.0, "#081d58"],
      [0.2, "#1d4e89"],
      [0.4, "#0098a6"],
      [0.65, "#7dd3fc"],
      [0.82, "#f1f5f9"],
      [0.92, "#f7d354"],
      [1.0, "#f5592b"],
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
        name: "Channel 240 — Ambient air (°C)",
        x: sliced.times,
        y: sliced.air,
        line: { color: "#00c4d1", width: 1.8 },
        hovertemplate: "Time: %{x}<br>Air temp (ch 240): %{y:.2f} °C<extra></extra>",
      },
    ];
  }, [sliced]);

  if (!data || !buoy || !sliced) {
    return (
      <div className="hud-panel p-8 text-center font-mono text-sm text-[var(--ink-muted)]">
        Loading 5 SIMBA NetCDF thermistor matrices...
      </div>
    );
  }

  const hasReadmeWindow = Boolean(buoy.readme_start && buoy.readme_end);

  return (
    <div className="space-y-5">
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-3xl">
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink-primary)] flex items-center gap-2">
            <Thermometer className="w-6 h-6 text-[var(--accent-signal)]" />
            SIMBA thermistor string heatmaps (Phase A)
          </h1>
          <p className="text-sm text-[var(--ink-secondary)]">
            2D vertical temperature profiles across all <strong>5 NetCDF files</strong> from the{" "}
            <strong>4 physical SIMBA buoys</strong>. Channels 0–239 run top-down (air → snow → ice →
            ocean); channel 240 is separated below as the external ambient air reference sensor.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(["winter", "melt", "full"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setRangeMode(m)}
              className={`px-3 py-1.5 rounded-md text-xs font-mono cursor-pointer border ${
                rangeMode === m
                  ? "bg-[var(--accent-ice-soft)] text-[var(--accent-ice)] border-[var(--border-glow)]"
                  : "bg-[var(--bg-surface)] text-[var(--ink-secondary)] border-[var(--border-hairline)]"
              }`}
            >
              {m === "winter" ? "Scale: -34..+2°C" : m === "melt" ? "Scale: -4..+10°C" : "Scale: Full"}
            </button>
          ))}
        </div>
      </section>

      {/* Buoy Selector Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
        {data.buoys.map((b) => {
          const active = b.id === buoy.id;
          return (
            <button
              key={b.id}
              type="button"
              onClick={() => setSelectedId(b.id)}
              className={`text-left p-3 rounded-lg border cursor-pointer transition-colors ${
                active
                  ? "bg-[var(--accent-ice-soft)] border-[var(--accent-ice)]"
                  : "bg-[var(--bg-surface)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-semibold text-[var(--ink-primary)]">
                  {b.id}
                </span>
                <Radio
                  className={`w-3.5 h-3.5 ${
                    active ? "text-[var(--accent-ice)]" : "text-[var(--ink-muted)]"
                  }`}
                />
              </div>
              <div className="mt-1 text-[11px] font-mono text-[var(--ink-muted)] tabular-nums">
                {b.total_steps} steps · {b.temp_min_c}°..{b.temp_max_c}°C
              </div>
              <div className="mt-1 text-[10px] font-mono text-[var(--accent-amber)]">
                {b.readme_start ? `README: ${b.readme_start}→${b.readme_end}` : "Full record active"}
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Buoy Context + README Window Toggle */}
      <div className="hud-panel p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
            <span className="font-semibold text-[var(--ink-primary)]">{buoy.filename}</span>
            <span className="px-2 py-0.5 rounded bg-[var(--bg-elevated)] text-[var(--ink-secondary)]">
              Physical unit: {buoy.buoy_id}
            </span>
            <span className="px-2 py-0.5 rounded bg-[var(--bg-elevated)] text-[var(--ink-secondary)]">
              Displayed steps: {sliced.times.length} / {buoy.total_steps}
            </span>
            {buoy.nan_count > 0 && (
              <span className="px-2 py-0.5 rounded bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]">
                {buoy.nan_count} NaNs
              </span>
            )}
          </div>
          <p className="text-xs text-[var(--ink-secondary)]">{buoy.note}</p>
        </div>

        {hasReadmeWindow && (
          <label className="flex items-center gap-2 text-xs font-mono cursor-pointer shrink-0 px-3 py-2 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-hairline)]">
            <input
              type="checkbox"
              checked={useReadmeWindow}
              onChange={(e) => setUseReadmeWindow(e.target.checked)}
              className="accent-[var(--accent-ice)]"
            />
            <span>Apply README active window</span>
          </label>
        )}
      </div>

      {/* Main 2D Heatmap */}
      <section className="hud-panel p-4">
        <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-[var(--border-hairline)]">
          <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
            Vertical temperature field — {buoy.id} (channels 0–239, 4 cm display stride)
          </h2>
          <span className="text-[11px] font-mono text-[var(--ink-muted)]">
            Perceptual polar colorscale (no rainbow/jet)
          </span>
        </div>
        <PlotlyChart
          data={heatmapTraces}
          layout={heatmapLayout}
          filename={`simba-heatmap-${buoy.id}`}
          className="w-full h-[460px]"
        />
      </section>

      {/* Separated Channel 240 Ambient Air Temperature Strip */}
      <section className="hud-panel p-4">
        <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-[var(--border-hairline)]">
          <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
            Separated channel 240 — External ambient air temperature
          </h2>
          <span className="text-[11px] font-mono text-[var(--accent-ice)]">
            Prevented from plotting at 480 cm ocean bottom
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
                line: { color: "#f5592b", width: 1, dash: "dot" },
              },
            ],
          }}
          filename={`simba-air-ch240-${buoy.id}`}
          className="w-full h-[210px]"
        />
      </section>

      {/* C1/C2 Labeling Discrepancy & Phase B Note */}
      <div className="hud-panel px-4 py-3 border-l-4 border-l-[var(--accent-amber)] flex items-start gap-2.5 text-xs text-[var(--ink-secondary)]">
        <AlertTriangle className="w-4 h-4 text-[var(--accent-amber)] shrink-0 mt-0.5" />
        <div className="space-y-1">
          <div>
            <strong className="text-[var(--ink-primary)]">C1/C2 labeling audit:</strong>{" "}
            {data.metadata.discrepancy_note}
          </div>
          <div>
            <strong className="text-[var(--ink-primary)]">Phase B roadmap:</strong> Melt-rate and
            interface thickness estimation (reference isotherm{" "}
            <span className="font-mono">-0.5 °C</span>, sensitivity{" "}
            <span className="font-mono">-0.2 °C ↔ -1.5 °C</span>) will be added only after full
            verification against the manuscript&apos;s interface-detection algorithm.
          </div>
        </div>
      </div>
    </div>
  );
}
