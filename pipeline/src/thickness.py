"""Ice & snow thickness analysis and Table 2 reproducibility engine.

Reproduces the treatment-group thickness comparisons reported in:
Blanchard-Wrigglesworth et al. (2026), Earth's Future, DOI 10.1029/2025EF007894.

Scientific guardrails enforced in code:
- Order-2 polynomial best-fit curves are evaluated ONLY inside each treatment's
  observed post-flood date bounds (extrapolation raises ValueError).
- Raw field observations are always exported alongside fitted curves and 95%
  Student-t confidence bands.
- Every excluded subset (blank rows, R2-R4 combined rows, 20-May-25 snow-only
  rows, and unflooded/partially-flooded perimeter points) is listed explicitly.
"""

from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd
from scipy import stats

from constants import (
    PAPER_BENCHMARK_COUNTS,
    PAPER_DOI,
    PAPER_TABLE2_MAY,
    RAW_DATA_DIR,
    SIMBA_SPECS,
    TREATMENT_GROUPS,
    ZENODO_DOI,
    ZENODO_LICENSE,
)
from load import load_ice_snow

MAY_WINDOW_START = "2025-05-03"
MAY_WINDOW_END = "2025-05-15"
MAY_MIDPOINT = "2025-05-09"


def fit_poly2_with_ci(
    days: np.ndarray,
    values: np.ndarray,
    eval_days: np.ndarray,
    alpha: float = 0.05,
) -> dict[str, object]:
    """Fit an OLS order-2 polynomial and compute mean 95% Student-t CI bands.

    Raises ``ValueError`` if any value in ``eval_days`` lies outside the observed
    ``[min(days), max(days)]`` span so the curve can never silently extrapolate.
    """
    x = np.asarray(days, dtype=float)
    y = np.asarray(values, dtype=float)
    grid = np.asarray(eval_days, dtype=float)

    if len(x) < 4:
        raise ValueError(f"Need at least 4 observations for degree-2 polynomial CI; got {len(x)}.")
    if grid.min() < x.min() - 1e-9 or grid.max() > x.max() + 1e-9:
        raise ValueError(
            f"Extrapolation forbidden: eval_days [{grid.min()}, {grid.max()}] "
            f"exceeds observed range [{x.min()}, {x.max()}]."
        )

    X = np.column_stack([np.ones_like(x), x, x**2])
    beta, _, _, _ = np.linalg.lstsq(X, y, rcond=None)
    resid = y - X @ beta
    dof = len(x) - 3
    s2 = float((resid @ resid) / dof)
    cov = s2 * np.linalg.inv(X.T @ X)
    t_crit = float(stats.t.ppf(1.0 - alpha / 2.0, dof))

    ss_tot = float(np.sum((y - y.mean()) ** 2))
    r2 = 1.0 - float((resid @ resid) / ss_tot) if ss_tot > 0 else 1.0
    rmse = float(np.sqrt(np.mean(resid**2)))

    G = np.column_stack([np.ones_like(grid), grid, grid**2])
    yhat = G @ beta
    se = np.sqrt(np.einsum("ij,jk,ik->i", G, cov, G))
    half_width = t_crit * se

    return {
        "n": int(len(x)),
        "dof": int(dof),
        "coefficients": [float(c) for c in beta],
        "r2": round(r2, 4),
        "rmse_cm": round(rmse, 2),
        "predicted": yhat,
        "ci_low": yhat - half_width,
        "ci_high": yhat + half_width,
        "ci_half_width": half_width,
    }


def _round_or_none(val: float | None, digits: int = 2) -> float | None:
    if val is None or (isinstance(val, float) and np.isnan(val)):
        return None
    return round(float(val), digits)


def analyze_thickness(raw_dir: Path = RAW_DATA_DIR) -> dict[str, object]:
    """Compute the full thickness analysis and Table 2 reproducibility report."""
    loaded = load_ice_snow(raw_dir)
    df_all = loaded.data

    # Split out tracked subsets without hiding anything
    non_std = df_all[~df_all["is_standard_area"]]
    snow_only = df_all[df_all["is_snow_only"]]
    df_thick = df_all[df_all["is_standard_area"] & df_all["thickness_cm"].notna()].copy()

    t0 = df_thick["date"].min()
    df_thick["day"] = (df_thick["date"] - t0).dt.days.astype(float)
    day_midpoint = float((pd.Timestamp(MAY_MIDPOINT) - t0).days)

    may_mask = (df_thick["date"] >= pd.Timestamp(MAY_WINDOW_START)) & (
        df_thick["date"] <= pd.Timestamp(MAY_WINDOW_END)
    )
    may_treated_unmatched = df_thick[may_mask & (df_thick["expected_reiced"] > 0) & (~df_thick["matches_expected_reiced"])]

    empty_dropped = next((t.count for t in loaded.transformations if t.rule == "drop_empty_rows"), 0)

    exclusions = [
        {
            "category": "blank_csv_rows",
            "count": int(empty_dropped),
            "reason": "Completely empty trailing rows (all-null) in raw ice_snow_data_final.csv.",
        },
        {
            "category": "non_standard_combined_area",
            "count": int(len(non_std)),
            "rows": [int(r) for r in non_std["source_row"].tolist()],
            "reason": "Combined area label 'R2-R4' (12-Dec-24, Pump1-3) cannot be assigned to a single experimental plot.",
        },
        {
            "category": "snow_only_rows",
            "count": int(len(snow_only)),
            "rows": [int(r) for r in snow_only["source_row"].tolist()],
            "reason": "11 snow-only Marker rows on 20-May-25 (Thickness=NaN); separated to reconcile 934 raw vs 923 paired snow observations.",
        },
        {
            "category": "may_perimeter_reiced_mismatch",
            "count": int(len(may_treated_unmatched)),
            "rows": [int(r) for r in may_treated_unmatched["source_row"].tolist()],
            "reason": (
                "May 3-15 grid boreholes inside R1-R8 whose recorded Reiced count is below the plot's intended flood count "
                "(e.g., unflooded perimeter points). Kept visible in raw scatter exports but excluded from treated-group curves."
            ),
        },
    ]

    # Pre-compute per-group statistics and polynomial order-2 fits
    group_results: dict[str, dict[str, object]] = {}
    series_payload: dict[str, dict[str, object]] = {}

    for spec in TREATMENT_GROUPS:
        g_all = df_thick[df_thick["treatment_group"] == spec.id].sort_values(["date", "source_row"])
        g_matched = g_all[g_all["matches_expected_reiced"]].copy()
        g_may = g_matched[
            (g_matched["date"] >= pd.Timestamp(MAY_WINDOW_START))
            & (g_matched["date"] <= pd.Timestamp(MAY_WINDOW_END))
        ]

        may_vals = g_may["thickness_cm"].to_numpy(dtype=float)
        may_mean = float(np.mean(may_vals))
        may_median = float(np.median(may_vals))
        may_std = float(np.std(may_vals, ddof=1))
        may_ci95 = float(stats.t.ppf(0.975, len(may_vals) - 1) * (may_std / np.sqrt(len(may_vals))))

        min_day = float(g_matched["day"].min())
        max_day = float(g_matched["day"].max())
        dense_days = np.arange(min_day, max_day + 1.0, 1.0)
        fit = fit_poly2_with_ci(
            g_matched["day"].to_numpy(),
            g_matched["thickness_cm"].to_numpy(),
            dense_days,
        )

        mid_fit = fit_poly2_with_ci(
            g_matched["day"].to_numpy(),
            g_matched["thickness_cm"].to_numpy(),
            np.array([day_midpoint]),
        )
        poly_mid_val = float(mid_fit["predicted"][0])
        poly_mid_ci = float(mid_fit["ci_half_width"][0])

        group_results[spec.id] = {
            "may_raw_mean_cm": may_mean,
            "may_raw_ci95_cm": may_ci95,
            "may_raw_median_cm": may_median,
            "may_raw_std_cm": may_std,
            "may_raw_n": int(len(may_vals)),
            "poly2_may09_cm": poly_mid_val,
            "poly2_may09_ci95_cm": poly_mid_ci,
            "poly2_r2": float(fit["r2"]),
            "poly2_rmse_cm": float(fit["rmse_cm"]),
            "poly2_n": int(fit["n"]),
            "poly2_window_start": g_matched["date_iso"].min(),
            "poly2_window_end": g_matched["date_iso"].max(),
        }

        daily_rows = []
        for date_iso, dgrp in g_matched.groupby("date_iso", sort=True):
            t_vals = dgrp["thickness_cm"].dropna()
            s_vals = dgrp["snow_cm"].dropna()
            daily_rows.append(
                {
                    "date_iso": str(date_iso),
                    "n_thickness": int(len(t_vals)),
                    "thickness_mean_cm": _round_or_none(t_vals.mean()),
                    "thickness_median_cm": _round_or_none(t_vals.median()),
                    "thickness_std_cm": _round_or_none(t_vals.std(ddof=1)) if len(t_vals) > 1 else 0.0,
                    "thickness_min_cm": _round_or_none(t_vals.min()),
                    "thickness_max_cm": _round_or_none(t_vals.max()),
                    "n_snow": int(len(s_vals)),
                    "snow_mean_cm": _round_or_none(s_vals.mean()) if len(s_vals) else None,
                }
            )

        poly_curve = [
            {
                "date_iso": (t0 + pd.Timedelta(days=int(d))).strftime("%Y-%m-%d"),
                "predicted_cm": round(float(pred), 2),
                "ci95_low_cm": round(float(lo), 2),
                "ci95_high_cm": round(float(hi), 2),
            }
            for d, pred, lo, hi in zip(
                dense_days,
                fit["predicted"],
                fit["ci_low"],
                fit["ci_high"],
                strict=True,
            )
        ]

        raw_points = [
            {
                "source_row": int(row.source_row),
                "date_iso": str(row.date_iso),
                "area": str(row.area),
                "point": None if pd.isna(row.point_norm) else str(row.point_norm),
                "point_category": str(row.point_category),
                "thickness_cm": round(float(row.thickness_cm), 2),
                "snow_cm": _round_or_none(row.snow_cm),
                "reiced": int(row.reiced),
                "matches_expected_reiced": bool(row.matches_expected_reiced),
            }
            for row in g_all.itertuples(index=False)
        ]

        series_payload[spec.id] = {
            "id": spec.id,
            "label": spec.label,
            "areas": list(spec.areas),
            "expected_reiced": spec.expected_reiced,
            "schedule": spec.schedule,
            "color": spec.color,
            "fit_summary": {
                "window_start": g_matched["date_iso"].min(),
                "window_end": g_matched["date_iso"].max(),
                "n": int(fit["n"]),
                "r2": float(fit["r2"]),
                "rmse_cm": float(fit["rmse_cm"]),
                "coefficients": fit["coefficients"],
            },
            "daily_stats": daily_rows,
            "poly2_curve": poly_curve,
            "raw_points": raw_points,
        }

    # Build Table 2 reproducibility comparison against Control baseline
    ctrl_raw = group_results["Control"]["may_raw_mean_cm"]
    ctrl_poly = group_results["Control"]["poly2_may09_cm"]
    table2_rows = []
    for spec in TREATMENT_GROUPS:
        g = group_results[spec.id]
        paper = PAPER_TABLE2_MAY[spec.id]
        raw_delta = g["may_raw_mean_cm"] - ctrl_raw
        poly_delta = g["poly2_may09_cm"] - ctrl_poly
        diff_raw = g["may_raw_mean_cm"] - paper["thickness_cm"]
        diff_poly = g["poly2_may09_cm"] - paper["thickness_cm"]

        table2_rows.append(
            {
                "treatment": spec.id,
                "label": spec.label,
                "areas": list(spec.areas),
                "expected_reiced": spec.expected_reiced,
                "color": spec.color,
                "paper_cm": paper["thickness_cm"],
                "paper_delta_cm": paper["delta_cm"],
                "may_raw_mean_cm": round(g["may_raw_mean_cm"], 2),
                "may_raw_ci95_cm": round(g["may_raw_ci95_cm"], 2),
                "may_raw_median_cm": round(g["may_raw_median_cm"], 2),
                "may_raw_n": g["may_raw_n"],
                "may_raw_delta_cm": round(raw_delta, 2),
                "poly2_may09_cm": round(g["poly2_may09_cm"], 2),
                "poly2_may09_ci95_cm": round(g["poly2_may09_ci95_cm"], 2),
                "poly2_may09_delta_cm": round(poly_delta, 2),
                "poly2_r2": g["poly2_r2"],
                "poly2_rmse_cm": g["poly2_rmse_cm"],
                "poly2_n": g["poly2_n"],
                "poly2_window_start": g["poly2_window_start"],
                "poly2_window_end": g["poly2_window_end"],
                "diff_raw_vs_paper_cm": round(diff_raw, 2),
                "diff_poly2_vs_paper_cm": round(diff_poly, 2),
                "within_1cm_raw": abs(diff_raw) <= 1.0,
                "within_1cm_poly2": abs(diff_poly) <= 1.0,
                "paper_inside_poly2_ci95": abs(diff_poly) <= g["poly2_may09_ci95_cm"],
            }
        )

    # Per-area breakdown for schematic 11-plot inspector (explicitly no GPS coordinates)
    simba_by_area = {s.area_in_filename: s for s in SIMBA_SPECS}
    areas_payload = []
    for spec in TREATMENT_GROUPS:
        for area in spec.areas:
            a_df = df_thick[df_thick["area"] == area]
            a_may = a_df[(a_df["date"] >= pd.Timestamp(MAY_WINDOW_START)) & (a_df["date"] <= pd.Timestamp(MAY_WINDOW_END))]
            a_may_m = a_may[a_may["matches_expected_reiced"]]
            a_may_u = a_may[~a_may["matches_expected_reiced"]]
            snow_may = a_may_m["snow_cm"].dropna()
            simba = simba_by_area.get(area)

            note = None
            if area == "C2":
                note = "Melt-pond drained on 2025-05-29 (12 x 5 cm boreholes). SIMBA2_C2.nc filename matches README_data.docx and Figure 12 caption (Data & Methods C1/C2 swap flagged in QA)."
            elif area == "C1":
                note = "Unflooded control plot. SIMBA4_C1.nc filename matches README_data.docx and Figure 12 caption (Data & Methods C1/C2 swap flagged in QA)."

            areas_payload.append(
                {
                    "area": area,
                    "treatment_group": spec.id,
                    "label": spec.label,
                    "expected_reiced": spec.expected_reiced,
                    "color": spec.color,
                    "total_thickness_obs": int(len(a_df)),
                    "may_matched_n": int(len(a_may_m)),
                    "may_matched_mean_cm": _round_or_none(a_may_m["thickness_cm"].mean()) if len(a_may_m) else None,
                    "may_matched_median_cm": _round_or_none(a_may_m["thickness_cm"].median()) if len(a_may_m) else None,
                    "may_unmatched_n": int(len(a_may_u)),
                    "may_snow_mean_cm": _round_or_none(snow_may.mean()) if len(snow_may) else None,
                    "simba_file": simba.filename if simba else None,
                    "note": note,
                }
            )

    return {
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "metadata": {
            "zenodo_doi": ZENODO_DOI,
            "paper_doi": PAPER_DOI,
            "license": ZENODO_LICENSE,
            "site_location": "Cambridge Bay, Nunavut, Canada (69.1°N, 105°W — schematic plot layout; public CSVs contain no GPS coordinates)",
            "season": "2024/25",
            "date_origin": t0.strftime("%Y-%m-%d"),
            "may_window": [MAY_WINDOW_START, MAY_WINDOW_END],
            "poly2_evaluation_midpoint": MAY_MIDPOINT,
            "counts": {
                "ice_thickness_obs": int(df_all["thickness_cm"].notna().sum()),
                "ice_thickness_standard_areas": int(len(df_thick)),
                "snow_depth_paired_obs": int((df_all["snow_cm"].notna() & ~df_all["is_snow_only"]).sum()),
                "snow_depth_raw_obs": int(df_all["snow_cm"].notna().sum()),
                "paper_ice_obs": PAPER_BENCHMARK_COUNTS["ice_thickness_observations"],
                "paper_snow_obs": PAPER_BENCHMARK_COUNTS["snow_depth_observations"],
            },
            "method_note": (
                "Order-2 OLS polynomial curves are fitted strictly inside each treatment group's observed post-flood "
                "date range using boreholes matching the plot's expected flood count (Reiced == expected_reiced). "
                "Confidence bands show 95% Student-t intervals for the fitted mean curve. No extrapolation is performed."
            ),
        },
        "exclusions": exclusions,
        "table2_reproduction": table2_rows,
        "areas": areas_payload,
        "series": series_payload,
    }
