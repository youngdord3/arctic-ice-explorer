"""Reproducibility tests verifying Table 2 of Blanchard-Wrigglesworth et al. (2026)."""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import pytest

from constants import PAPER_TABLE2_MAY, RAW_DATA_DIR
from export import export_all
from thickness import analyze_thickness, fit_poly2_with_ci


def test_table2_reproduced_within_1cm() -> None:
    analysis = analyze_thickness(RAW_DATA_DIR)
    rows = {r["treatment"]: r for r in analysis["table2_reproduction"]}

    assert set(rows.keys()) == set(PAPER_TABLE2_MAY.keys())

    # Control median matches manuscript's reported 162 cm exactly
    assert rows["Control"]["may_raw_median_cm"] == 162.0

    for treatment, expected in PAPER_TABLE2_MAY.items():
        row = rows[treatment]
        # May 3-15 observed mean reproduces all 5 Table 2 treatments within <= 1.0 cm
        assert abs(row["may_raw_mean_cm"] - expected["thickness_cm"]) <= 1.0, (
            f"{treatment} May raw mean {row['may_raw_mean_cm']} deviates > 1.0 cm from {expected['thickness_cm']}"
        )
        assert row["within_1cm_raw"] is True

        # Order-2 polynomial evaluated at May 9 midpoint encloses every Table 2 value inside its 95% CI
        # (4/5 groups <= 0.25 cm; Flood-Dec is +1.01 cm vs +0.24 cm on May 3-15 raw mean)
        assert row["paper_inside_poly2_ci95"] is True
        assert abs(row["poly2_may09_cm"] - expected["thickness_cm"]) <= 1.1

        # Delta vs Control reproduces Table 2 (+13 / +21 / +29 / +32 cm) within <= 1.0 cm
        assert abs(row["may_raw_delta_cm"] - expected["delta_cm"]) <= 1.0
        assert abs(row["poly2_may09_delta_cm"] - expected["delta_cm"]) <= 1.0


def test_poly2_forbids_extrapolation() -> None:
    days = np.array([10.0, 20.0, 30.0, 40.0, 50.0])
    values = np.array([50.0, 70.0, 92.0, 115.0, 140.0])

    # Inside bounds succeeds and produces valid CI ordering
    res = fit_poly2_with_ci(days, values, np.array([10.0, 30.0, 50.0]))
    assert np.all(res["ci_low"] <= res["predicted"])
    assert np.all(res["predicted"] <= res["ci_high"])
    assert res["r2"] > 0.99

    # Beyond upper or lower bound must raise ValueError
    with pytest.raises(ValueError, match="Extrapolation forbidden"):
        fit_poly2_with_ci(days, values, np.array([55.0]))
    with pytest.raises(ValueError, match="Extrapolation forbidden"):
        fit_poly2_with_ci(days, values, np.array([5.0]))


def test_raw_points_exclusions_and_ci_invariants() -> None:
    analysis = analyze_thickness(RAW_DATA_DIR)

    # Every exclusion category is transparently documented
    excl = {item["category"]: item["count"] for item in analysis["exclusions"]}
    assert excl["blank_csv_rows"] == 25
    assert excl["non_standard_combined_area"] == 3
    assert excl["snow_only_rows"] == 11
    assert excl["may_perimeter_reiced_mismatch"] == 36

    # All 11 standard plots present
    assert len(analysis["areas"]) == 11

    # Every fitted curve stays strictly inside observed dates and maintains CI ordering
    total_raw_exported = 0
    for gid, payload in analysis["series"].items():
        pts = payload["raw_points"]
        curve = payload["poly2_curve"]
        total_raw_exported += len(pts)

        matched_dates = sorted(p["date_iso"] for p in pts if p["matches_expected_reiced"])
        assert curve[0]["date_iso"] == matched_dates[0], f"{gid} curve starts before observed range"
        assert curve[-1]["date_iso"] == matched_dates[-1], f"{gid} curve extrapolates past observed range"
        for c in curve:
            assert c["ci95_low_cm"] <= c["predicted_cm"] <= c["ci95_high_cm"]

    # 1040 total thickness obs minus 3 R2-R4 rows = 1037 standard-area observations
    assert total_raw_exported == 1037


def test_export_all_writes_valid_json_to_processed_and_web(tmp_path: Path) -> None:
    proc = tmp_path / "processed"
    web = tmp_path / "web_data"
    outputs = export_all(raw_dir=RAW_DATA_DIR, processed_dir=proc, web_data_dir=web)

    for key, path in outputs.items():
        assert path.exists(), f"Missing {key}"
        mirrored = web / path.name
        assert mirrored.exists(), f"Missing web mirror for {key}"

    data = json.loads((web / "thickness_analysis.json").read_text(encoding="utf-8"))
    assert len(data["table2_reproduction"]) == 5
    assert data["metadata"]["counts"]["ice_thickness_obs"] == 1040
    assert data["metadata"]["counts"]["snow_depth_paired_obs"] == 923
