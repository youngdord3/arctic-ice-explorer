"use client";

import { useEffect, useRef } from "react";
import type { PlotlyConfig, PlotlyLayout, PlotlyTrace } from "plotly.js-basic-dist-min";

interface PlotlyChartProps {
  data: PlotlyTrace[];
  layout: PlotlyLayout;
  config?: PlotlyConfig;
  className?: string;
}

export default function PlotlyChart({ data, layout, config, className }: PlotlyChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    let plotlyModule: typeof import("plotly.js-basic-dist-min").default | null = null;

    async function render() {
      const mod = await import("plotly.js-basic-dist-min");
      if (cancelled || !containerRef.current) return;
      plotlyModule = mod.default;
      await plotlyModule.react(
        containerRef.current,
        data,
        layout,
        {
          responsive: true,
          displaylogo: false,
          modeBarButtonsToRemove: ["lasso2d", "select2d", "autoScale2d"],
          toImageButtonOptions: {
            format: "png",
            filename: "cambridge-bay-2024-25-thickness",
            scale: 2,
          },
          ...config,
        }
      );
    }

    void render();

    return () => {
      cancelled = true;
      if (plotlyModule && containerRef.current) {
        plotlyModule.purge(containerRef.current);
      }
    };
  }, [data, layout, config]);

  return <div ref={containerRef} className={className ?? "w-full h-[460px]"} />;
}
