"""Drone relative luminance analysis matching ``relative_luminance_code.py``.

Reproduces the authors' exact formulation from Zenodo 10.5281/zenodo.19120738:
- Weighted mean luminance bin per group: sum(bin * perc) / sum(perc)
- Normalized to Supercontrol (S.CTR): (mean_group / mean_S.CTR) * 100
- Default manuscript plot window: 2025-05-23 to 2025-07-03 (full dataset spans
  45 daily files from 2025-02-17 to 2025-07-07).

Scientific caveat: Relative luminance comes from gamma-linearized RGB drone
orthomosaics (DJI FC9113) and is NOT calibrated physical surface albedo.
"""

from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd

from constants import (
    LUMINANCE_ACTIVE_GROUPS,
    LUMINANCE_PAPER_GROUPS,
    LUMINANCE_PAPER_WINDOW,
    PAPER_DOI,
    RAW_DATA_DIR,
    ZENODO_DOI,
)
from load import load_luminance_histograms

LUMINANCE_GROUP_META: dict[str, dict[str, str]] = {
    "S.CTR": {"label": "Supercontrol (Unperturbed)", "color": "#94a3b8"},
    "CTR": {"label": "Control (C2 — drained 29 May)", "color": "#10b981"},
    "Dec": {"label": "Flood-Dec (1x)", "color": "#f5592b"},
    "Jan": {"label": "Flood-Jan (1x)", "color": "#38bdf8"},
    "Feb": {"label": "Feb (excluded in paper fig)", "color": "#f7d354"},
    "Dec+Feb": {"label": "Flood-DF (2x Dec+Feb)", "color": "#a78bfa"},
    "Jan+Feb": {"label": "Flood-JF (2x Jan+Feb)", "color": "#00c4d1"},
}

KEY_EVENTS = [
    {
        "date_iso": "2025-05-23",
        "label": "Melt-season analysis window starts",
        "kind": "window",
    },
    {
        "date_iso": "2025-05-29",
        "label": "C2 melt-pond drainage (12 × 5 cm boreholes)",
        "kind": "event",
    },
    {
        "date_iso": "2025-06-18",
        "label": "Control natural pond drainage begins (Jun 18–25 reversal)",
        "kind": "event",
    },
    {
        "date_iso": "2025-07-03",
        "label": "Original script window end",
        "kind": "window",
    },
    {
        "date_iso": "2025-07-04",
        "label": "Expected coverage gap: Jan+Feb 100% NaN (partial drone coverage, confirmed by author)",
        "kind": "qa",
    },
]


def _weighted_mean_bin(percentages: np.ndarray) -> float | None:
    if np.all(np.isnan(percentages)):
        return None
    valid = np.nan_to_num(percentages, nan=0.0)
    total = float(valid.sum())
    if total <= 0.0:
        return None
    bins = np.arange(len(valid), dtype=float)
    return float(np.sum(bins * valid) / total)


def analyze_luminance(raw_dir: Path = RAW_DATA_DIR) -> dict[str, object]:
    """Compute daily relative luminance series and 45-day histogram frames."""
    loaded = load_luminance_histograms(raw_dir)
    df = loaded.data

    dates_sorted = sorted(df["date_iso"].dropna().unique().tolist())
    daily_series: list[dict[str, object]] = []
    daily_histograms: dict[str, dict[str, object]] = {}

    for date_iso in dates_sorted:
        day_df = df[df["date_iso"] == date_iso].sort_values("bin")
        raw_means: dict[str, float | None] = {}
        hist_entry: dict[str, object] = {
            "date_iso": date_iso,
            "source_file": str(day_df["source_file"].iloc[0]),
            "bins": day_df["bin"].astype(int).tolist(),
            "groups": {},
        }

        for g in LUMINANCE_ACTIVE_GROUPS:
            perc = day_df[f"{g}_perc"].to_numpy(dtype=float)
            cumul = day_df[f"{g}_cumul"].to_numpy(dtype=float)
            mean_val = _weighted_mean_bin(perc)
            raw_means[g] = mean_val

            if mean_val is None:
                hist_entry["groups"][g] = {
                    "missing": True,
                    "mean_bin": None,
                    "perc": [],
                    "cumul": [],
                }
            else:
                hist_entry["groups"][g] = {
                    "missing": False,
                    "mean_bin": round(mean_val, 4),
                    "perc": [round(float(v), 4) for v in np.nan_to_num(perc, nan=0.0)],
                    "cumul": [round(float(v), 4) for v in np.nan_to_num(cumul, nan=0.0)],
                }

        s_ctr = raw_means.get("S.CTR")
        baselined: dict[str, float | None] = {}
        for g in LUMINANCE_ACTIVE_GROUPS:
            val = raw_means[g]
            if val is None or s_ctr is None or s_ctr == 0.0:
                baselined[g] = None
            else:
                baselined[g] = round((val / s_ctr) * 100.0, 4)

        daily_series.append(
            {
                "date_iso": date_iso,
                "in_paper_window": LUMINANCE_PAPER_WINDOW[0] <= date_iso <= LUMINANCE_PAPER_WINDOW[1],
                "raw_mean_bin": {g: (round(v, 4) if v is not None else None) for g, v in raw_means.items()},
                "relative_to_s_ctr": baselined,
            }
        )
        daily_histograms[date_iso] = hist_entry

    # Compute melt-window peak advantages vs S.CTR (23 May – 17 Jun)
    melt_peak_rows = [d for d in daily_series if "2025-05-23" <= d["date_iso"] <= "2025-06-17"]
    melt_summary: dict[str, dict[str, float | None]] = {}
    for g in LUMINANCE_PAPER_GROUPS:
        vals = [
            float(d["relative_to_s_ctr"][g])
            for d in melt_peak_rows
            if d["relative_to_s_ctr"][g] is not None
        ]
        melt_summary[g] = {
            "mean_rel": round(float(np.mean(vals)), 2) if vals else None,
            "max_rel": round(float(np.max(vals)), 2) if vals else None,
            "min_rel": round(float(np.min(vals)), 2) if vals else None,
        }

    return {
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "metadata": {
            "zenodo_doi": ZENODO_DOI,
            "paper_doi": PAPER_DOI,
            "total_days": len(dates_sorted),
            "date_range": [dates_sorted[0], dates_sorted[-1]],
            "paper_window": list(LUMINANCE_PAPER_WINDOW),
            "paper_groups": list(LUMINANCE_PAPER_GROUPS),
            "active_groups": list(LUMINANCE_ACTIVE_GROUPS),
            "caveat": (
                "Relative luminance is computed from gamma-linearized DJI FC9113 RGB orthomosaics "
                "baselined to unperturbed Supercontrol (S.CTR = 100). It is a relative surface "
                "brightness proxy, NOT calibrated physical broadband albedo."
            ),
            "formula": "L_rel(group, t) = (sum(bin * perc_group) / sum(perc_group)) / mean_bin(S.CTR, t) * 100",
        },
        "groups": LUMINANCE_GROUP_META,
        "events": KEY_EVENTS,
        "melt_window_summary": melt_summary,
        "dates": dates_sorted,
        "daily_series": daily_series,
        "daily_histograms": daily_histograms,
    }
