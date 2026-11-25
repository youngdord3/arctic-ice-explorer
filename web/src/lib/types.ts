export interface Table2Row {
  treatment: string;
  label: string;
  areas: string[];
  expected_reiced: number;
  color: string;
  paper_cm: number;
  paper_delta_cm: number;
  may_raw_mean_cm: number;
  may_raw_ci95_cm: number;
  may_raw_median_cm: number;
  may_raw_n: number;
  may_raw_delta_cm: number;
  poly2_may09_cm: number;
  poly2_may09_ci95_cm: number;
  poly2_may09_delta_cm: number;
  poly2_r2: number;
  poly2_rmse_cm: number;
  poly2_n: number;
  poly2_window_start: string;
  poly2_window_end: string;
  diff_raw_vs_paper_cm: number;
  diff_poly2_vs_paper_cm: number;
  within_1cm_raw: boolean;
  within_1cm_poly2: boolean;
  paper_inside_poly2_ci95: boolean;
}

export interface RawThicknessPoint {
  source_row: number;
  date_iso: string;
  area: string;
  point: string | null;
  point_category: string;
  thickness_cm: number;
  snow_cm: number | null;
  reiced: number;
  matches_expected_reiced: boolean;
}

export interface DailyStat {
  date_iso: string;
  n_thickness: number;
  thickness_mean_cm: number | null;
  thickness_median_cm: number | null;
  thickness_std_cm: number | null;
  thickness_min_cm: number | null;
  thickness_max_cm: number | null;
  n_snow: number;
  snow_mean_cm: number | null;
}

export interface PolyCurvePoint {
  date_iso: string;
  predicted_cm: number;
  ci95_low_cm: number;
  ci95_high_cm: number;
}

export interface TreatmentSeries {
  id: string;
  label: string;
  areas: string[];
  expected_reiced: number;
  schedule: string;
  color: string;
  fit_summary: {
    window_start: string;
    window_end: string;
    n: number;
    r2: number;
    rmse_cm: number;
    coefficients: number[];
  };
  daily_stats: DailyStat[];
  poly2_curve: PolyCurvePoint[];
  raw_points: RawThicknessPoint[];
}

export interface AreaSummary {
  area: string;
  treatment_group: string;
  label: string;
  expected_reiced: number;
  color: string;
  total_thickness_obs: number;
  may_matched_n: number;
  may_matched_mean_cm: number | null;
  may_matched_median_cm: number | null;
  may_unmatched_n: number;
  may_snow_mean_cm: number | null;
  simba_file: string | null;
  note: string | null;
}

export interface ExclusionRecord {
  category: string;
  count: number;
  rows?: number[];
  reason: string;
}

export interface ThicknessAnalysis {
  generated_at: string;
  metadata: {
    zenodo_doi: string;
    paper_doi: string;
    license: string;
    site_location: string;
    season: string;
    date_origin: string;
    may_window: [string, string];
    poly2_evaluation_midpoint: string;
    counts: {
      ice_thickness_obs: number;
      ice_thickness_standard_areas: number;
      snow_depth_paired_obs: number;
      snow_depth_raw_obs: number;
      paper_ice_obs: number;
      paper_snow_obs: number;
    };
    method_note: string;
  };
  exclusions: ExclusionRecord[];
  table2_reproduction: Table2Row[];
  areas: AreaSummary[];
  series: Record<string, TreatmentSeries>;
}

export type Severity = "error" | "warning" | "info";

export interface QAFinding {
  file: string;
  row: number | null;
  column: string | null;
  value: string | null;
  rule: string;
  severity: Severity;
  message: string;
}

export interface TransformationRecord {
  dataset: string;
  rule: string;
  count: number;
  description: string;
  example_rows: number[];
}

export interface CountReconciliation {
  metric: string;
  dataset_raw: number;
  dataset_reconciled: number;
  paper_reported: number;
  matches_paper: boolean;
  note: string;
}

export interface QAReport {
  generated_at: string;
  raw_dir: string;
  summary: {
    total_findings: number;
    by_severity: Record<Severity, number>;
    total_transformations: number;
    counts: {
      ice_snow: Record<string, number>;
      salinity: Record<string, number>;
      luminance: Record<string, number>;
      simba: Record<string, number>;
    };
  };
  count_reconciliation: CountReconciliation[];
  transformations: TransformationRecord[];
  findings: QAFinding[];
}
