"use client";

import { useEffect, useRef } from "react";
import type { PlotlyConfig, PlotlyLayout, PlotlyTrace } from "plotly.js-cartesian-dist-min";
import { useTheme } from "@/components/ThemeContext";

interface PlotlyChartProps {
  data: PlotlyTrace[];
  layout: PlotlyLayout;
  config?: PlotlyConfig;
  filename?: string;
  className?: string;
}

export default function PlotlyChart({
  data,
  layout,
  config,
  filename = "arctic-ice-explorer-chart",
  className,
}: PlotlyChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { theme } = useTheme();

  useEffect(() => {
    let cancelled = false;
    let plotlyModule: typeof import("plotly.js-cartesian-dist-min").default | null = null;

    const isDark = theme === "dark";
    const textColor = isDark ? "#cbd5e1" : "#334155";
    const gridColor = isDark ? "rgba(255,255,255,0.08)" : "#e2e8ec";
    const axisLineColor = isDark ? "rgba(255,255,255,0.22)" : "#b0c2cc";
    const hoverBg = isDark ? "#1c222e" : "#ffffff";
    const hoverBorder = isDark ? "rgba(0,196,209,0.5)" : "#008b99";

    const mergeAxis = (axis: unknown) => {
      const base = (axis && typeof axis === "object" ? axis : {}) as Record<string, unknown>;
      return {
        gridcolor: gridColor,
        linecolor: axisLineColor,
        zerolinecolor: gridColor,
        tickfont: { family: "JetBrains Mono, monospace", size: 11, color: textColor },
        titlefont: { family: "IBM Plex Sans, system-ui, sans-serif", size: 12, color: textColor },
        ...base,
      };
    };

    const themedLayout: PlotlyLayout = {
      paper_bgcolor: "rgba(0,0,0,0)",
      plot_bgcolor: "rgba(0,0,0,0)",
      font: {
        family: "IBM Plex Sans, system-ui, sans-serif",
        size: 12,
        color: textColor,
      },
      hoverlabel: {
        bgcolor: hoverBg,
        bordercolor: hoverBorder,
        font: { family: "JetBrains Mono, monospace", size: 11, color: isDark ? "#eef2f6" : "#101d20" },
      },
      ...layout,
      xaxis: mergeAxis(layout.xaxis),
      yaxis: mergeAxis(layout.yaxis),
      ...(layout.yaxis2 ? { yaxis2: mergeAxis(layout.yaxis2) } : {}),
    };

    async function render() {
      const mod = await import("plotly.js-cartesian-dist-min");
      if (cancelled || !containerRef.current) return;
      plotlyModule = mod.default;
      await plotlyModule.react(containerRef.current, data, themedLayout, {
        responsive: true,
        displaylogo: false,
        modeBarButtonsToRemove: ["lasso2d", "select2d", "autoScale2d"],
        toImageButtonOptions: {
          format: "png",
          filename,
          scale: 2,
        },
        ...config,
      });
    }

    void render();

    return () => {
      cancelled = true;
      if (plotlyModule && containerRef.current) {
        plotlyModule.purge(containerRef.current);
      }
    };
  }, [data, layout, config, filename, theme]);

  return <div ref={containerRef} className={className ?? "w-full h-[460px]"} />;
}
