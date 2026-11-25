declare module "plotly.js-basic-dist-min" {
  export interface PlotlyTrace {
    type?: string;
    mode?: string;
    name?: string;
    legendgroup?: string;
    showlegend?: boolean;
    x?: (string | number)[];
    y?: (number | null)[];
    text?: string[];
    customdata?: unknown[];
    hovertemplate?: string;
    hoverinfo?: string;
    fill?: string;
    fillcolor?: string;
    line?: Record<string, unknown>;
    marker?: Record<string, unknown>;
    yaxis?: string;
    opacity?: number;
  }

  export interface PlotlyLayout {
    [key: string]: unknown;
  }

  export interface PlotlyConfig {
    [key: string]: unknown;
  }

  interface PlotlyAPI {
    react(
      root: HTMLElement,
      data: PlotlyTrace[],
      layout?: PlotlyLayout,
      config?: PlotlyConfig
    ): Promise<void>;
    purge(root: HTMLElement): void;
  }

  const Plotly: PlotlyAPI;
  export default Plotly;
}
