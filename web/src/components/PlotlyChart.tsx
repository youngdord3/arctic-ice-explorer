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

    const isMobile = typeof window !== "undefined" && window.innerWidth < 640;
    const isDark = theme === "dark";
    const textColor = isDark ? "#c7cfd9" : "#434e59";
    const gridColor = isDark ? "rgba(255,255,255,0.08)" : "rgba(22, 27, 32, 0.08)";
    const axisLineColor = isDark ? "rgba(255,255,255,0.16)" : "rgba(22, 27, 32, 0.18)";
    const hoverBg = isDark ? "#191c1f" : "#f4f7fa";
    const hoverBorder = isDark ? "rgba(59,158,255,0.5)" : "#0075eb";

    const mergeAxis = (axis: unknown) => {
      const base = (axis && typeof axis === "object" ? axis : {}) as Record<string, unknown>;
      return {
        gridcolor: gridColor,
        linecolor: axisLineColor,
        zerolinecolor: gridColor,
        tickfont: { family: "JetBrains Mono, monospace", size: isMobile ? 10 : 11, color: textColor },
        titlefont: { family: "Inter, system-ui, sans-serif", size: isMobile ? 11 : 12, color: textColor },
        ...base,
      };
    };

    const rawMargin = (layout.margin ?? {}) as Record<string, number | undefined>;
    const adaptedMargin = isMobile
      ? {
          t: Math.min(rawMargin.t ?? 24, 24),
          r: layout.yaxis2 ? 44 : Math.min(rawMargin.r ?? 16, 48),
          b: Math.max(rawMargin.b ?? 52, 56),
          l: Math.min(rawMargin.l ?? 52, 48),
        }
      : layout.margin;

    const themedLayout: PlotlyLayout = {
      paper_bgcolor: "rgba(0,0,0,0)",
      plot_bgcolor: "rgba(0,0,0,0)",
      font: {
        family: "Inter, system-ui, sans-serif",
        size: isMobile ? 11 : 12,
        color: textColor,
      },
      hoverlabel: {
        bgcolor: hoverBg,
        bordercolor: hoverBorder,
        font: {
          family: "Inter, system-ui, sans-serif",
          size: 12,
          color: isDark ? "#ffffff" : "#191c1f",
        },
      },
      ...layout,
      ...(adaptedMargin ? { margin: adaptedMargin } : {}),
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
        displayModeBar: isMobile ? false : "hover",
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

  return <div ref={containerRef} className={className ?? "w-full h-[380px] sm:h-[460px]"} />;
}
