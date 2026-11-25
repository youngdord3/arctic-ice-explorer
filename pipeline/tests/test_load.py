"""Tests for explicit, lossless dataset loading and normalization."""

from __future__ import annotations

import pandas as pd
import pytest

from constants import (
    LUMINANCE_ACTIVE_GROUPS,
    PAPER_BENCHMARK_COUNTS,
    RAW_DATA_DIR,
    SIMBA_STRING_CHANNELS,
)
from load import (
    load_ice_snow,
    load_luminance_histograms,
    load_salinity,
    load_simba,
    normalize_point,
)


@pytest.mark.parametrize(
    ("raw", "expected_norm", "expected_cat"),
    [
        (None, None, "missing"),
        (float("nan"), None, "missing"),
        ("marker", "Marker", "marker"),
        ("Marker", "Marker", "marker"),
        ("Center", "Centre", "centre"),
        ("Centre", "Centre", "centre"),
        ("East", "E", "cardinal"),
        ("SW", "SW", "cardinal"),
        ("P12", "P12", "grid_point"),
        ("N20", "N20", "transect"),
        ("C+10m", "C+10m", "transect"),
        ("Pump1", "Pump1", "pump"),
        ("infill (SE)", "infill (SE)", "infill"),
        ("Dark Blue (15th) Centre", "Dark Blue (15th) Centre", "flood_centre"),
        ("Extra", "Extra", "extra"),
    ],
)
def test_normalize_point(raw: object, expected_norm: str | None, expected_cat: str) -> None:
    norm, cat = normalize_point(raw)
    assert norm == expected_norm
    assert cat == expected_cat


def test_load_ice_snow_counts_and_transformations() -> None:
    result = load_ice_snow(RAW_DATA_DIR)
    df = result.data

    assert len(df) == 1051  # 1076 raw minus 25 blank rows
    assert int(df["thickness_cm"].notna().sum()) == PAPER_BENCHMARK_COUNTS["ice_thickness_observations"]
    assert int(df["snow_cm"].notna().sum()) == 934
    assert int(df["is_snow_only"].sum()) == 11
    assert (
        int((df["snow_cm"].notna() & ~df["is_snow_only"]).sum())
        == PAPER_BENCHMARK_COUNTS["snow_depth_observations"]
    )

    # Dates fully parsed to ISO 8601
    assert df["date"].notna().all()
    assert df["date_iso"].str.match(r"^\d{4}-\d{2}-\d{2}$").all()
    assert df["date_iso"].min() == "2024-11-26"
    assert df["date_iso"].max() == "2025-05-20"

    # Area whitespace cleaned while preserving area_raw; R2-R4 kept and tagged
    assert (df["area"] == df["area"].str.strip()).all()
    assert (df["area_raw"] == "R1 ").sum() == 1
    assert (df["area"] == "R2-R4").sum() == 3
    assert (~df["is_standard_area"]).sum() == 3

    # Every cleanup step is logged explicitly (zero silent fixes)
    rules = {t.rule for t in result.transformations}
    assert {
        "drop_empty_rows",
        "drop_all_null_column",
        "strip_area_whitespace",
        "normalize_dates_iso8601",
        "normalize_point_labels",
        "tag_non_standard_area",
        "tag_snow_only_rows",
    }.issubset(rules)


def test_load_salinity_cores_and_notes() -> None:
    result = load_salinity(RAW_DATA_DIR)
    df = result.data

    assert len(df) == 522
    assert df["core_id"].nunique() == PAPER_BENCHMARK_COUNTS["salinity_cores"]
    assert int((df["segment"] == 1).sum()) == PAPER_BENCHMARK_COUNTS["salinity_cores"]
    assert df["date"].notna().all()
    assert df["date_iso"].str.match(r"^\d{4}-\d{2}-\d{2}$").all()

    # Literal 'nan - nan' converted cleanly to None while keeping notes_raw
    nan_rows = df[df["notes_raw"] == "nan - nan"]
    assert len(nan_rows) == 479
    assert nan_rows["note_primary"].isna().all()
    assert nan_rows["note_secondary"].isna().all()

    # Known QA notes detected
    assert int(df["has_qa_note"].sum()) >= 9


def test_load_luminance_histograms_by_name() -> None:
    result = load_luminance_histograms(RAW_DATA_DIR)
    df = result.data

    assert df["source_file"].nunique() == 45
    assert len(df) == 45 * 100
    assert df["date"].notna().all()
    assert df["date_iso"].min() == "2025-02-17"
    assert df["date_iso"].max() == "2025-07-07"

    for group in LUMINANCE_ACTIVE_GROUPS:
        col = f"{group}_perc"
        assert col in df.columns
        assert f"{group}_cumul" in df.columns
        daily_sums = df.groupby("date_iso")[col].sum(min_count=1)
        if group == "Jan+Feb":
            # Known real-data gap: 20250704_histogram.csv has all-NaN Jan+Feb columns
            assert pd.isna(daily_sums.loc["2025-07-04"])
            valid_sums = daily_sums.drop(index=["2025-07-04"])
        else:
            valid_sums = daily_sums
        assert valid_sums.notna().all()
        assert ((valid_sums - 100.0).abs() < 0.05).all()

    rules = {t.rule for t in result.transformations}
    assert "align_column_layouts_by_name" in rules
    assert "exclude_empty_nexp_columns" in rules


def test_load_simba_separates_channel_240_and_windows() -> None:
    raw_res = load_simba(RAW_DATA_DIR, apply_readme_windows=False)
    win_res = load_simba(RAW_DATA_DIR, apply_readme_windows=True)

    assert len(raw_res.data) == 5
    assert set(raw_res.data.keys()) == {
        "SIMBA4_C1.nc",
        "SIMBA2_R3.nc",
        "SIMBA3_R4.nc",
        "SIMBA5_R7.nc",
        "SIMBA2_C2.nc",
    }

    for fname, ds in raw_res.data.items():
        assert "string_temperature" in ds.data_vars
        assert "ambient_air_temperature" in ds.data_vars
        assert ds["string_temperature"].shape[1] == SIMBA_STRING_CHANNELS
        assert float(ds["depth_cm"].values[0]) == 0.0
        assert float(ds["depth_cm"].values[-1]) == (SIMBA_STRING_CHANNELS - 1) * 2.0
        assert ds["string_temperature"].attrs["units"] == "degC"
        assert ds.attrs["window_applied"] is False

    # Windowed C1 and C2 should have strictly fewer timesteps than raw
    assert win_res.data["SIMBA4_C1.nc"].sizes["time"] < raw_res.data["SIMBA4_C1.nc"].sizes["time"]
    assert win_res.data["SIMBA2_C2.nc"].sizes["time"] < raw_res.data["SIMBA2_C2.nc"].sizes["time"]
    assert win_res.data["SIMBA4_C1.nc"].attrs["window_applied"] is True
    assert any(t.rule == "slice_readme_active_window" for t in win_res.transformations)
