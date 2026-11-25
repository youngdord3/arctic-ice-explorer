"""Ice-core vertical salinity profile analysis (59 cores, 522 segments)."""

from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd

from constants import PAPER_DOI, RAW_DATA_DIR, TREATMENT_BY_ID, TREATMENT_GROUPS, ZENODO_DOI
from load import load_salinity


def analyze_salinity(raw_dir: Path = RAW_DATA_DIR) -> dict[str, object]:
    """Build per-core vertical salinity profiles and group depth-bin averages."""
    loaded = load_salinity(raw_dir)
    df = loaded.data.sort_values(["date", "area", "point_raw", "depth_from_cm"])

    cores: list[dict[str, object]] = []
    for core_id, grp in df.groupby("core_id", sort=False):
        first = grp.iloc[0]
        group_id = str(first["treatment_group"])
        spec = TREATMENT_BY_ID.get(group_id)
        notes_list = sorted(
            {
                " | ".join(
                    str(x)
                    for x in (r.note_primary, r.note_secondary)
                    if pd.notna(x) and str(x).strip()
                )
                for r in grp.itertuples(index=False)
                if pd.notna(r.note_primary) or pd.notna(r.note_secondary)
            }
        )
        segments = [
            {
                "source_row": int(r.source_row),
                "segment": int(r.segment),
                "depth_from_cm": int(r.depth_from_cm),
                "depth_mid_cm": int(r.depth_from_cm) + 5,
                "salinity_ppt": round(float(r.salinity_ppt), 3),
                "has_qa_note": bool(r.has_qa_note),
            }
            for r in grp.itertuples(index=False)
        ]

        top_30 = grp[grp["depth_from_cm"] < 30]["salinity_ppt"]
        cores.append(
            {
                "core_id": str(core_id),
                "date_iso": str(first["date_iso"]),
                "area": str(first["area"]),
                "point": str(first["point_raw"]),
                "treatment_group": group_id,
                "color": spec.color if spec else "#94a3b8",
                "num_reices": int(first["num_reices"]),
                "iteration": int(first["iteration"]),
                "core_length_cm": (
                    float(first["core_length_inferred_cm"])
                    if pd.notna(first["core_length_inferred_cm"])
                    else None
                ),
                "max_depth_cm": int(grp["depth_from_cm"].max()) + 10,
                "n_segments": len(segments),
                "bulk_mean_ppt": round(float(grp["salinity_ppt"].mean()), 2),
                "top30_mean_ppt": round(float(top_30.mean()), 2) if len(top_30) else None,
                "has_qa_note": bool(grp["has_qa_note"].any()),
                "notes": notes_list,
                "segments": segments,
            }
        )

    # Group mean vertical profiles (depth_from_cm -> mean, std, n) for all cores & May final campaign
    group_profiles: dict[str, dict[str, list[dict[str, object]]]] = {"all": {}, "may": {}}
    for scope_key, subset in (
        ("all", df),
        ("may", df[df["date_iso"] >= "2025-05-01"]),
    ):
        for spec in TREATMENT_GROUPS:
            g_df = subset[subset["treatment_group"] == spec.id]
            bins = []
            for depth, dgrp in g_df.groupby("depth_from_cm", sort=True):
                vals = dgrp["salinity_ppt"].dropna()
                if len(vals) == 0:
                    continue
                bins.append(
                    {
                        "depth_from_cm": int(depth),
                        "depth_mid_cm": int(depth) + 5,
                        "mean_ppt": round(float(vals.mean()), 3),
                        "std_ppt": round(float(vals.std(ddof=1)), 3) if len(vals) > 1 else 0.0,
                        "n": int(len(vals)),
                    }
                )
            group_profiles[scope_key][spec.id] = bins

    return {
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "metadata": {
            "zenodo_doi": ZENODO_DOI,
            "paper_doi": PAPER_DOI,
            "total_cores": len(cores),
            "total_segments": len(df),
            "qa_flagged_cores": sum(1 for c in cores if c["has_qa_note"]),
            "date_range": [str(df["date_iso"].min()), str(df["date_iso"].max())],
            "salinity_range_ppt": [
                round(float(df["salinity_ppt"].min()), 2),
                round(float(df["salinity_ppt"].max()), 2),
            ],
            "scientific_note": (
                "Unflooded first-year Arctic sea ice typically shows a C-shaped salinity profile "
                "(5–7 ppt at top/bottom, 1–4 ppt mid-ice). Artificial flooding introduces brine at "
                "the surface (10–20 ppt in the top 20–30 cm); single December floods partially "
                "desalinate within ~2 months whereas double-flooded plots retain elevated top salinity."
            ),
        },
        "group_profiles": group_profiles,
        "cores": cores,
    }
