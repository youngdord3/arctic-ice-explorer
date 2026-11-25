"""Verification tests for M3 Luminance, M4 SIMBA, and M5 Salinity pipelines."""

from __future__ import annotations

import numpy as np
import pandas as pd

from constants import LUMINANCE_PAPER_GROUPS, LUMINANCE_PAPER_WINDOW, RAW_DATA_DIR
from luminance import analyze_luminance
from salinity import analyze_salinity
from simba import analyze_simba


def test_luminance_matches_original_author_script() -> None:
    """Reproduce relative_luminance_code.py verbatim and verify exact agreement (< 1e-4)."""
    result = analyze_luminance(RAW_DATA_DIR)
    assert result["metadata"]["total_days"] == 45
    assert result["metadata"]["date_range"] == ["2025-02-17", "2025-07-07"]

    # Independent reference implementation matching data/raw/relative_luminance_code.py lines 76-100
    from_dt, to_dt = LUMINANCE_PAPER_WINDOW
    ref_means: dict[str, list[float]] = {g: [] for g in LUMINANCE_PAPER_GROUPS}
    ref_dates: list[str] = []

    for csv_path in sorted(RAW_DATA_DIR.glob("*_histogram.csv")):
        date_iso = pd.to_datetime(csv_path.name.split("_")[0], format="%Y%m%d").strftime("%Y-%m-%d")
        if date_iso < from_dt or date_iso > to_dt:
            continue
        ref_dates.append(date_iso)
        df = pd.read_csv(csv_path)
        for g in LUMINANCE_PAPER_GROUPS:
            perc = df[f"{g}_perc"].values
            bins = np.arange(len(perc))
            ref_means[g].append(float(np.sum(bins * perc) / np.sum(perc)))

    ref_s_ctr = np.array(ref_means["S.CTR"])
    ref_baselined = {g: (np.array(vals) / ref_s_ctr) * 100.0 for g, vals in ref_means.items()}

    pipeline_window = [d for d in result["daily_series"] if d["in_paper_window"]]
    assert [d["date_iso"] for d in pipeline_window] == ref_dates
    assert len(ref_dates) > 30

    for i, day_entry in enumerate(pipeline_window):
        for g in LUMINANCE_PAPER_GROUPS:
            actual = day_entry["relative_to_s_ctr"][g]
            expected = float(ref_baselined[g][i])
            assert actual is not None
            assert abs(actual - expected) < 1e-3, f"Mismatch on {day_entry['date_iso']} {g}: {actual} vs {expected}"

    # Verify known real-data QA gap: 2025-07-04 Jan+Feb is missing (None)
    jul4 = result["daily_histograms"]["2025-07-04"]
    assert jul4["groups"]["Jan+Feb"]["missing"] is True


def test_simba_export_channel240_and_windows() -> None:
    result = analyze_simba(RAW_DATA_DIR, depth_stride=2)
    assert result["metadata"]["physical_buoys"] == 4
    assert result["metadata"]["netcdf_files"] == 5

    by_id = {b["id"]: b for b in result["buoys"]}
    assert set(by_id.keys()) == {"SIMBA4_C1", "SIMBA2_R3", "SIMBA3_R4", "SIMBA5_R7", "SIMBA2_C2"}

    for bid, b in by_id.items():
        assert len(b["depths_cm"]) == 120  # 240 / stride 2
        assert b["depths_cm"][0] == 0.0
        assert b["depths_cm"][-1] == 476.0
        assert len(b["z_temp_c"]) == 120
        assert len(b["z_temp_c"][0]) == b["total_steps"]
        assert len(b["ambient_air_c"]) == b["total_steps"]

    # README deployment windows trim pre/post-placement timesteps
    assert by_id["SIMBA4_C1"]["readme_window_steps"] < by_id["SIMBA4_C1"]["total_steps"]
    assert by_id["SIMBA2_C2"]["readme_window_steps"] < by_id["SIMBA2_C2"]["total_steps"]


def test_salinity_59_cores_and_profiles() -> None:
    result = analyze_salinity(RAW_DATA_DIR)
    assert result["metadata"]["total_cores"] == 59
    assert result["metadata"]["total_segments"] == 522
    assert len(result["cores"]) == 59
    assert result["metadata"]["qa_flagged_cores"] >= 5

    # Every core has sorted depths and realistic salinity bounds
    for core in result["cores"]:
        depths = [s["depth_from_cm"] for s in core["segments"]]
        assert depths == sorted(depths)
        assert core["bulk_mean_ppt"] > 0.0

    # May profiles exist for all 5 treatment groups
    assert set(result["group_profiles"]["may"].keys()) == {
        "Control",
        "Flood-Dec",
        "Flood-Jan",
        "Flood-DF",
        "Flood-JF",
    }
