"""Automated Data Quality Assurance (QA) engine for the Cambridge Bay 2024/25 dataset.

Every anomaly is recorded with exact provenance:
``(file, row, column, value, rule, severity, message)``.

Usage:
    .venv/Scripts/python.exe pipeline/src/qa.py
"""

from __future__ import annotations

import csv
import json
from dataclasses import asdict, dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Literal

import docx
import numpy as np
import pandas as pd
import xarray as xr

from constants import (
    AREA_EXPECTED_REICED,
    LUMINANCE_ACTIVE_GROUPS,
    LUMINANCE_NEXP_GROUPS,
    PAPER_BENCHMARK_COUNTS,
    PROCESSED_DATA_DIR,
    RAW_DATA_DIR,
    SIMBA_AIR_SENSOR_INDEX,
    SIMBA_SPECS,
    STANDARD_AREAS,
)
from load import (
    TransformationRecord,
    load_ice_snow,
    load_luminance_histograms,
    load_salinity,
    load_simba,
)

Severity = Literal["error", "warning", "info"]


@dataclass(frozen=True)
class QAFinding:
    """Single traceable QA issue detected in raw or reconciled data."""

    file: str
    row: int | None
    column: str | None
    value: str | None
    rule: str
    severity: Severity
    message: str

    def to_dict(self) -> dict[str, object]:
        return asdict(self)


@dataclass
class QAReport:
    generated_at: str
    raw_dir: str
    summary: dict[str, object]
    count_reconciliation: list[dict[str, object]]
    transformations: list[dict[str, object]]
    findings: list[QAFinding]

    def to_dict(self) -> dict[str, object]:
        return {
            "generated_at": self.generated_at,
            "raw_dir": self.raw_dir,
            "summary": self.summary,
            "count_reconciliation": self.count_reconciliation,
            "transformations": self.transformations,
            "findings": [f.to_dict() for f in self.findings],
        }

    def write_json(self, path: Path) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(self.to_dict(), indent=2, ensure_ascii=False), encoding="utf-8")

    def write_csv(self, path: Path) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        fieldnames = ["file", "row", "column", "value", "rule", "severity", "message"]
        with path.open("w", encoding="utf-8", newline="") as handle:
            writer = csv.DictWriter(handle, fieldnames=fieldnames)
            writer.writeheader()
            for finding in self.findings:
                writer.writerow(finding.to_dict())


def _iqr_outlier_mask(values: pd.Series, factor: float = 3.0) -> pd.Series:
    """Conservative extreme-outlier detector (3.0 x IQR) for small field groups."""
    valid = values.dropna()
    if len(valid) < 6:
        return pd.Series(False, index=values.index)
    q1 = valid.quantile(0.25)
    q3 = valid.quantile(0.75)
    iqr = q3 - q1
    if iqr == 0:
        return pd.Series(False, index=values.index)
    low, high = q1 - factor * iqr, q3 + factor * iqr
    return values.notna() & ((values < low) | (values > high))


def check_ice_snow(raw_dir: Path = RAW_DATA_DIR) -> tuple[list[QAFinding], list[TransformationRecord], dict[str, int]]:
    """Run all QA checks on ``ice_snow_data_final.csv``."""
    fname = "ice_snow_data_final.csv"
    raw_df = pd.read_csv(raw_dir / fname)
    findings: list[QAFinding] = []

    # 1. Completely blank rows
    empty_idx = raw_df.index[raw_df.isna().all(axis=1)].tolist()
    if empty_idx:
        rows_1b = [i + 2 for i in empty_idx]
        findings.append(
            QAFinding(
                file=fname,
                row=rows_1b[0],
                column=None,
                value=f"{len(rows_1b)} rows (lines {rows_1b[0]}..{rows_1b[-1]})",
                rule="empty_rows",
                severity="warning",
                message=f"Found {len(rows_1b)} completely blank rows in raw CSV.",
            )
        )

    # 2. All-null Time column
    if "Time" in raw_df.columns and raw_df["Time"].isna().all():
        findings.append(
            QAFinding(
                file=fname,
                row=None,
                column="Time",
                value="100% NaN",
                rule="unused_empty_column",
                severity="info",
                message="Column 'Time' contains only missing values across all rows.",
            )
        )

    loaded = load_ice_snow(raw_dir)
    df = loaded.data

    # 3. Unparseable dates
    for raw_col, parsed_col in (
        ("Date", "date"),
        ("DateReiced", "date_reiced"),
        ("DateReiced2", "date_reiced2"),
    ):
        raw_non_empty = raw_df.loc[~raw_df.isna().all(axis=1), raw_col].reset_index(drop=True)
        bad_mask = raw_non_empty.notna() & df[parsed_col].isna()
        for idx in df.index[bad_mask]:
            findings.append(
                QAFinding(
                    file=fname,
                    row=int(df.at[idx, "source_row"]),
                    column=raw_col,
                    value=str(raw_non_empty.at[idx]),
                    rule="unparseable_date",
                    severity="error",
                    message=f"Could not parse {raw_col} using expected '%d-%b-%y' format.",
                )
            )

    # 4. Trailing/leading whitespace in Area
    ws_mask = df["area_raw"].notna() & (df["area_raw"].astype("string") != df["area"])
    for idx in df.index[ws_mask]:
        findings.append(
            QAFinding(
                file=fname,
                row=int(df.at[idx, "source_row"]),
                column="Area",
                value=repr(str(df.at[idx, "area_raw"])),
                rule="area_whitespace",
                severity="warning",
                message="Area label contains trailing/leading whitespace.",
            )
        )

    # 5. Non-standard / combined Area labels
    for idx in df.index[~df["is_standard_area"]]:
        findings.append(
            QAFinding(
                file=fname,
                row=int(df.at[idx, "source_row"]),
                column="Area",
                value=str(df.at[idx, "area_raw"]),
                rule="non_standard_area",
                severity="warning",
                message="Combined/non-standard area label cannot be assigned to a single experimental plot.",
            )
        )

    # 6. Snow-only rows (Thickness=NaN, Snow present)
    snow_only = df[df["is_snow_only"]]
    if not snow_only.empty:
        dates = sorted(snow_only["date_iso"].dropna().unique().tolist())
        rows = snow_only["source_row"].tolist()
        findings.append(
            QAFinding(
                file=fname,
                row=int(rows[0]),
                column="Thickness",
                value=f"{len(rows)} rows on {', '.join(dates)}",
                rule="snow_only_rows",
                severity="info",
                message=(
                    f"{len(rows)} rows have Snow depth without Thickness (lines {rows[0]}..{rows[-1]}). "
                    "Excluding them reconciles 934 raw snow rows to the 923 snow observations cited in the paper."
                ),
            )
        )

    # 7. Point label fragmentation & missing points
    missing_points = int(df["point_raw"].isna().sum())
    if missing_points:
        findings.append(
            QAFinding(
                file=fname,
                row=None,
                column="Point",
                value=f"{missing_points} / {len(df)} non-empty rows",
                rule="missing_point_label",
                severity="info",
                message=f"{missing_points} non-empty records have no local Point label.",
            )
        )
    raw_point_variants = int(df["point_raw"].dropna().nunique())
    norm_point_variants = int(df["point_norm"].dropna().nunique())
    if raw_point_variants > 15:
        findings.append(
            QAFinding(
                file=fname,
                row=None,
                column="Point",
                value=f"{raw_point_variants} raw -> {norm_point_variants} normalized",
                rule="point_label_fragmentation",
                severity="info",
                message="High cardinality and mixed naming conventions in 'Point' (e.g., Center/Centre, Marker/marker, East/E, grid P11-P46).",
            )
        )

    # 8. Chronology checks: measurement date < declared flooding date
    for dcol, label in (("date_reiced", "DateReiced"), ("date_reiced2", "DateReiced2")):
        bad_chrono = df["date"].notna() & df[dcol].notna() & (df["date"] < df[dcol])
        for idx in df.index[bad_chrono]:
            findings.append(
                QAFinding(
                    file=fname,
                    row=int(df.at[idx, "source_row"]),
                    column=label,
                    value=f"Date={df.at[idx, 'date_iso']} < {label}={df.at[idx, dcol + '_iso']}",
                    rule="date_before_reiced",
                    severity="error",
                    message=f"Measurement date precedes declared {label}.",
                )
            )

    # 9. Reiced == 2 but DateReiced2 is missing (excluding snow-only summary rows on 20-May-25)
    missing_r2 = (df["reiced"] == 2) & df["date_reiced2"].isna() & (~df["is_snow_only"])
    for idx in df.index[missing_r2]:
        dr1_val = df.at[idx, "date_reiced_iso"]
        dr1_str = str(dr1_val) if pd.notna(dr1_val) else "missing"
        findings.append(
            QAFinding(
                file=fname,
                row=int(df.at[idx, "source_row"]),
                column="DateReiced2",
                value=f"Area={df.at[idx, 'area']}, Reiced=2, DateReiced={dr1_str}",
                rule="reiced2_missing_second_date",
                severity="warning",
                message="Row reports Reiced=2 (double-flooded) but DateReiced2 is blank.",
            )
        )

    # 10. Cross-schedule first-flood dates (Dec DateReiced inside Jan-first areas R5/R6/R7/R8)
    jan_first_areas = {"R5", "R6", "R7", "R8"}
    cross_sched = (
        df["area"].isin(jan_first_areas)
        & df["date_reiced"].notna()
        & (df["date_reiced"] < pd.Timestamp("2025-01-01"))
    )
    for idx in df.index[cross_sched]:
        findings.append(
            QAFinding(
                file=fname,
                row=int(df.at[idx, "source_row"]),
                column="DateReiced",
                value=f"Area={df.at[idx, 'area']}, DateReiced={df.at[idx, 'date_reiced_iso']}",
                rule="cross_schedule_reiced_date",
                severity="warning",
                message="January-first plot carries a December DateReiced value (possible boundary overlap or typo).",
            )
        )

    # 11. May unflooded/partially-flooded perimeter points inside treated areas
    may_mask = (df["date"] >= pd.Timestamp("2025-05-03")) & (df["date"] <= pd.Timestamp("2025-05-15"))
    treated_may = df[may_mask & df["is_standard_area"] & (df["expected_reiced"] > 0) & df["thickness_cm"].notna()]
    mismatched_may = treated_may[~treated_may["matches_expected_reiced"]]
    if not mismatched_may.empty:
        findings.append(
            QAFinding(
                file=fname,
                row=None,
                column="Reiced",
                value=f"{len(mismatched_may)} / {len(treated_may)} treated May boreholes",
                rule="may_treated_area_reiced_mismatch",
                severity="info",
                message=(
                    f"{len(mismatched_may)} of {len(treated_may)} May 3-15 boreholes inside R1-R8 did not receive "
                    "the full intended flood count (e.g., unflooded perimeter grid points). Filtering by "
                    "matches_expected_reiced is essential to reproduce Table 2."
                ),
            )
        )

    # 12. Extreme outliers per (area, date) for thickness and globally/per-area for snow
    for (area, date_iso), group in df.groupby(["area", "date_iso"], dropna=True):
        out_thick = _iqr_outlier_mask(group["thickness_cm"], factor=3.0)
        for idx in group.index[out_thick]:
            findings.append(
                QAFinding(
                    file=fname,
                    row=int(df.at[idx, "source_row"]),
                    column="Thickness",
                    value=f"{df.at[idx, 'thickness_cm']:.1f} cm ({area} on {date_iso})",
                    rule="thickness_statistical_outlier",
                    severity="warning",
                    message=f"Thickness exceeds 3x IQR within area {area} on {date_iso}.",
                )
            )
    extreme_snow = df[df["snow_cm"] > 50.0]
    for idx in extreme_snow.index:
        findings.append(
            QAFinding(
                file=fname,
                row=int(df.at[idx, "source_row"]),
                column="Snow",
                value=f"{df.at[idx, 'snow_cm']:.1f} cm ({df.at[idx, 'area']} {df.at[idx, 'point_raw']})",
                rule="snow_extreme_value",
                severity="warning",
                message="Snow depth exceeds 50 cm (likely localized snowdrift at unflooded edge point).",
            )
        )

    counts = {
        "raw_rows": len(raw_df),
        "non_empty_rows": len(df),
        "ice_thickness_observations": int(df["thickness_cm"].notna().sum()),
        "snow_depth_raw_observations": int(df["snow_cm"].notna().sum()),
        "snow_depth_paired_observations": int((df["snow_cm"].notna() & ~df["is_snow_only"]).sum()),
        "snow_only_rows": int(df["is_snow_only"].sum()),
    }
    return findings, loaded.transformations, counts


def check_salinity(raw_dir: Path = RAW_DATA_DIR) -> tuple[list[QAFinding], list[TransformationRecord], dict[str, int]]:
    """Run all QA checks on ``salinity.csv``."""
    fname = "salinity.csv"
    raw_df = pd.read_csv(raw_dir / fname)
    loaded = load_salinity(raw_dir)
    df = loaded.data
    findings: list[QAFinding] = []

    # 1. Mixed date format compared to ice_snow_data_final.csv
    findings.append(
        QAFinding(
            file=fname,
            row=None,
            column="date",
            value="M/D/YY (e.g., 11/29/24)",
            rule="inconsistent_date_format_across_files",
            severity="info",
            message="Uses 'M/D/YY' date format instead of '%d-%b-%y' used in ice_snow_data_final.csv.",
        )
    )

    # 2. Unparseable dates
    for raw_col, parsed_col in (
        ("date", "date"),
        ("date_reiced", "date_reiced"),
        ("date_reiced2", "date_reiced2"),
    ):
        bad_mask = raw_df[raw_col].notna() & df[parsed_col].isna()
        for idx in df.index[bad_mask]:
            findings.append(
                QAFinding(
                    file=fname,
                    row=int(df.at[idx, "source_row"]),
                    column=raw_col,
                    value=str(raw_df.at[idx, raw_col]),
                    rule="unparseable_date",
                    severity="error",
                    message=f"Could not parse {raw_col} using expected '%m/%d/%y' format.",
                )
            )

    # 3. core_length missingness & repetition
    n_cores = int(df["core_id"].nunique())
    cores_with_len = int(df.loc[df["core_length_cm"].notna(), "core_id"].nunique())
    len_cells = int(df["core_length_cm"].notna().sum())
    if cores_with_len < n_cores:
        findings.append(
            QAFinding(
                file=fname,
                row=None,
                column="core_length",
                value=f"present on {cores_with_len}/{n_cores} cores ({len_cells} rows)",
                rule="core_length_sparse_and_repeated",
                severity="info",
                message=(
                    f"core_length is populated across {len_cells} segment rows covering only {cores_with_len} "
                    f"of {n_cores} cores (missing on {n_cores - cores_with_len} later cores)."
                ),
            )
        )

    # 4. Literal 'nan - nan' notes
    nan_notes = int((df["notes_raw"] == "nan - nan").sum())
    if nan_notes:
        findings.append(
            QAFinding(
                file=fname,
                row=None,
                column="notes",
                value=f"{nan_notes}/{len(df)} rows",
                rule="concatenated_nan_notes",
                severity="info",
                message="Free-text 'notes' concatenates two columns with ' - ', producing literal 'nan - nan' strings.",
            )
        )

    # 5. Explicit field quality flags inside notes
    flag_patterns: tuple[tuple[str, Severity, str], ...] = (
        ("to be verified", "warning", "Row explicitly flagged 'to be verified' in field notes."),
        ("suspicious", "warning", "Row flagged as suspicious in field notes."),
        ("not measured", "warning", "Salinity value estimated/averaged rather than directly measured."),
        ("probably not snow", "warning", "Field note questions whether top sample was snow."),
        ("now assigned", "info", "Field note indicates core area reassignment."),
        ("stored outdoors", "info", "Core stored outdoors and measured on a later date."),
    )
    for idx in df.index:
        p = df.at[idx, "note_primary"]
        s = df.at[idx, "note_secondary"]
        parts = [str(x) for x in (p, s) if pd.notna(x) and str(x).strip()]
        combined = " | ".join(parts)
        lower = combined.lower()
        for keyword, sev, msg in flag_patterns:
            if keyword in lower:
                findings.append(
                    QAFinding(
                        file=fname,
                        row=int(df.at[idx, "source_row"]),
                        column="notes",
                        value=combined,
                        rule=f"field_note_{keyword.replace(' ', '_')}",
                        severity=sev,
                        message=msg,
                    )
                )

    # 6. Consistency checks: num_reices vs expected_num_reices, area vs zone, date < date_reiced
    bad_reice = df["num_reices"] != df["expected_num_reices"]
    for idx in df.index[bad_reice]:
        findings.append(
            QAFinding(
                file=fname,
                row=int(df.at[idx, "source_row"]),
                column="num_reices",
                value=f"{df.at[idx, 'num_reices']} != {df.at[idx, 'expected_num_reices']}",
                rule="reices_expected_mismatch",
                severity="warning",
                message="num_reices differs from expected_num_reices.",
            )
        )

    bad_zone = df["area"] != df["zone"].astype("string").str.strip()
    for idx in df.index[bad_zone]:
        findings.append(
            QAFinding(
                file=fname,
                row=int(df.at[idx, "source_row"]),
                column="zone",
                value=f"area={df.at[idx, 'area']} != zone={df.at[idx, 'zone']}",
                rule="area_zone_mismatch",
                severity="warning",
                message="area differs from zone.",
            )
        )

    for dcol in ("date_reiced", "date_reiced2"):
        bad_chrono = df["date"].notna() & df[dcol].notna() & (df["date"] < df[dcol])
        for idx in df.index[bad_chrono]:
            findings.append(
                QAFinding(
                    file=fname,
                    row=int(df.at[idx, "source_row"]),
                    column=dcol,
                    value=f"{df.at[idx, 'date_iso']} < {df.at[idx, dcol + '_iso']}",
                    rule="date_before_reiced",
                    severity="error",
                    message=f"Core sampling date precedes {dcol}.",
                )
            )

    counts = {
        "rows": len(df),
        "salinity_cores": n_cores,
        "segment_1_rows": int((df["segment"] == 1).sum()),
        "core_length_non_null_rows": len_cells,
    }
    return findings, loaded.transformations, counts


def check_luminance(raw_dir: Path = RAW_DATA_DIR) -> tuple[list[QAFinding], list[TransformationRecord], dict[str, int]]:
    """Run QA checks across all ``*_histogram.csv`` files."""
    files = sorted(raw_dir.glob("*_histogram.csv"))
    findings: list[QAFinding] = []
    layouts: dict[tuple[str, ...], list[str]] = {}

    for path in files:
        raw_df = pd.read_csv(path)
        layouts.setdefault(tuple(raw_df.columns), []).append(path.name)

        if len(raw_df) != 100:
            findings.append(
                QAFinding(
                    file=path.name,
                    row=None,
                    column=None,
                    value=str(len(raw_df)),
                    rule="unexpected_bin_count",
                    severity="error",
                    message=f"Expected 100 luminance bins, found {len(raw_df)}.",
                )
            )

        for group in LUMINANCE_ACTIVE_GROUPS:
            col = f"{group}_perc"
            if col not in raw_df.columns:
                findings.append(
                    QAFinding(
                        file=path.name,
                        row=None,
                        column=col,
                        value="missing",
                        rule="missing_luminance_column",
                        severity="error",
                        message=f"Required column '{col}' missing.",
                    )
                )
                continue
            series = pd.to_numeric(raw_df[col], errors="coerce")
            if series.isna().all():
                is_confirmed_jul4_gap = (
                    path.name == "20250704_histogram.csv" and col == "Jan+Feb_perc"
                )
                findings.append(
                    QAFinding(
                        file=path.name,
                        row=None,
                        column=col,
                        value="100% NaN",
                        rule="histogram_group_missing_for_date",
                        severity="info" if is_confirmed_jul4_gap else "warning",
                        message=(
                            "Active luminance group 'Jan+Feb_perc' is completely empty (NaN) in 20250704_histogram.csv. "
                            "Confirmed expected by dataset author: partial drone flight coverage on 2025-07-04 left the Jan+Feb sector uncovered."
                            if is_confirmed_jul4_gap
                            else f"Active luminance group '{col}' is completely empty (NaN) in {path.name}."
                        ),
                    )
                )
                continue
            total = float(series.sum())
            if abs(total - 100.0) > 0.1:
                findings.append(
                    QAFinding(
                        file=path.name,
                        row=None,
                        column=col,
                        value=f"{total:.4f}",
                        rule="luminance_perc_sum_drift",
                        severity="warning",
                        message=f"Sum of '{col}' deviates from 100% ({total:.4f}%).",
                    )
                )

    if len(layouts) > 1:
        findings.append(
            QAFinding(
                file="*_histogram.csv",
                row=None,
                column=None,
                value=f"{len(layouts)} distinct column orders across {len(files)} files",
                rule="histogram_column_order_varies",
                severity="warning",
                message="Column ordering varies across daily histogram CSVs; parsers must access columns by name.",
            )
        )

    findings.append(
        QAFinding(
            file="*_histogram.csv",
            row=None,
            column=", ".join(LUMINANCE_NEXP_GROUPS),
            value=f"100% NaN across all {len(files)} files",
            rule="empty_nexp_columns",
            severity="info",
            message="Experimental '(NEXP)' histogram columns are empty across all daily files.",
        )
    )

    loaded = load_luminance_histograms(raw_dir)
    counts = {
        "histogram_files": len(files),
        "distinct_column_layouts": len(layouts),
        "rows_standardized": len(loaded.data),
    }
    return findings, loaded.transformations, counts


def check_simba(raw_dir: Path = RAW_DATA_DIR) -> tuple[list[QAFinding], list[TransformationRecord], dict[str, int]]:
    """Run QA checks on the 5 SIMBA NetCDF thermistor files."""
    findings: list[QAFinding] = []
    present = 0

    for spec in SIMBA_SPECS:
        path = raw_dir / spec.filename
        if not path.exists():
            continue
        present += 1
        with xr.open_dataset(path) as ds:
            var = ds["temperature"]
            if not var.attrs:
                findings.append(
                    QAFinding(
                        file=spec.filename,
                        row=None,
                        column="temperature",
                        value="attrs={}",
                        rule="netcdf_missing_metadata",
                        severity="info",
                        message="NetCDF variable 'temperature' has no units or vertical depth attributes.",
                    )
                )
            vals = var.values
            nan_count = int(np.isnan(vals).sum())
            if nan_count:
                findings.append(
                    QAFinding(
                        file=spec.filename,
                        row=None,
                        column="temperature",
                        value=f"{nan_count} / {vals.size} cells",
                        rule="simba_nan_values",
                        severity="warning",
                        message=f"Contains {nan_count} NaN temperature readings.",
                    )
                )

            # Verify channel 240 behaves as external ambient air sensor in winter
            if vals.shape[1] > SIMBA_AIR_SENSOR_INDEX:
                ocean_med = float(np.nanmedian(vals[:20, SIMBA_AIR_SENSOR_INDEX - 5 : SIMBA_AIR_SENSOR_INDEX]))
                ch240_med = float(np.nanmedian(vals[:20, SIMBA_AIR_SENSOR_INDEX]))
                if abs(ch240_med - ocean_med) > 5.0:
                    findings.append(
                        QAFinding(
                            file=spec.filename,
                            row=None,
                            column=f"nsensors[{SIMBA_AIR_SENSOR_INDEX}]",
                            value=f"ch240={ch240_med:.1f}C vs ch235..239={ocean_med:.1f}C",
                            rule="simba_channel_240_air_sensor",
                            severity="info",
                            message="Channel index 240 tracks ambient air temperature rather than ocean bottom; separated by loader.",
                        )
                    )

            if spec.readme_start and spec.readme_end:
                times = ds["time"].values
                in_win = ds.sel(time=slice(spec.readme_start, spec.readme_end)).sizes["time"]
                outside = len(times) - in_win
                if outside > 0:
                    findings.append(
                        QAFinding(
                            file=spec.filename,
                            row=None,
                            column="time",
                            value=f"{outside} / {len(times)} steps outside [{spec.readme_start}, {spec.readme_end}]",
                            rule="simba_pre_post_deployment_data",
                            severity="warning",
                            message=f"Contains {outside} pre/post-deployment timesteps outside the README analysis window.",
                        )
                    )

    if present:
        findings.append(
            QAFinding(
                file="SIMBA4_C1.nc / SIMBA2_C2.nc",
                row=None,
                column="filename",
                value="C1 (Jan-Feb) vs C2 (May-Jul) swapped vs manuscript text",
                rule="simba_c1_c2_paper_discrepancy",
                severity="warning",
                message=(
                    "Manuscript Data & Methods text states the Jan-Feb wildlife-damaged SIMBA was in C2 and R3 moved to C1 in May, "
                    "whereas Zenodo filenames, README_data.docx, and the paper's Figure 12 caption label them SIMBA4_C1.nc (Jan-Feb) and SIMBA2_C2.nc (May-Jul). "
                    "Author correspondence indicates a likely typo in Data & Methods (pending team confirmation)."
                ),
            )
        )

    loaded = load_simba(raw_dir, apply_readme_windows=False)
    counts = {"simba_files": present, "physical_buoys": len({s.buoy_id for s in SIMBA_SPECS})}
    return findings, loaded.transformations, counts


def check_readme(raw_dir: Path = RAW_DATA_DIR) -> list[QAFinding]:
    """Inspect ``README_data.docx`` for documentation gaps or filename mismatches."""
    path = raw_dir / "README_data.docx"
    if not path.exists():
        return []

    document = docx.Document(path)
    text = "\n".join(p.text.strip() for p in document.paragraphs if p.text.strip())
    findings: list[QAFinding] = []

    if "Note in the paper we don’t include" in text or "Note in the paper we don't include" in text:
        findings.append(
            QAFinding(
                file="README_data.docx",
                row=None,
                column=None,
                value="Note in the paper we don't include",
                rule="readme_truncated_sentence",
                severity="info",
                message="Official README contains a truncated sentence under Ice_snow_data.csv (likely referring to the 11 snow-only rows on 20-May-25); noted by dataset author for future revision.",
            )
        )
    if "histrogram" in text.lower():
        findings.append(
            QAFinding(
                file="README_data.docx",
                row=None,
                column=None,
                value="[date]_histrogram.csv",
                rule="readme_filename_typo",
                severity="info",
                message="Official README misspells '[date]_histogram.csv' as '[date]_histrogram.csv' and references 'Ice_snow_data.csv' instead of 'ice_snow_data_final.csv'.",
            )
        )
    return findings


def run_qa(
    raw_dir: Path = RAW_DATA_DIR,
    processed_dir: Path = PROCESSED_DATA_DIR,
    write_outputs: bool = True,
) -> QAReport:
    """Execute the full M1 QA suite across all dataset modalities."""
    all_findings: list[QAFinding] = []
    all_transforms: list[TransformationRecord] = []

    ice_f, ice_t, ice_counts = check_ice_snow(raw_dir)
    sal_f, sal_t, sal_counts = check_salinity(raw_dir)
    lum_f, lum_t, lum_counts = check_luminance(raw_dir)
    simba_f, simba_t, simba_counts = check_simba(raw_dir)
    readme_f = check_readme(raw_dir)

    all_findings.extend(ice_f + sal_f + lum_f + simba_f + readme_f)
    all_transforms.extend(ice_t + sal_t + lum_t + simba_t)

    severity_counts = {
        sev: sum(1 for f in all_findings if f.severity == sev)
        for sev in ("error", "warning", "info")
    }

    reconciliation = [
        {
            "metric": "Ice thickness observations",
            "dataset_raw": ice_counts["ice_thickness_observations"],
            "dataset_reconciled": ice_counts["ice_thickness_observations"],
            "paper_reported": PAPER_BENCHMARK_COUNTS["ice_thickness_observations"],
            "matches_paper": ice_counts["ice_thickness_observations"]
            == PAPER_BENCHMARK_COUNTS["ice_thickness_observations"],
            "note": "Exact match after dropping 25 blank CSV rows and 11 snow-only rows on 20-May-25.",
        },
        {
            "metric": "Snow depth observations",
            "dataset_raw": ice_counts["snow_depth_raw_observations"],
            "dataset_reconciled": ice_counts["snow_depth_paired_observations"],
            "paper_reported": PAPER_BENCHMARK_COUNTS["snow_depth_observations"],
            "matches_paper": ice_counts["snow_depth_paired_observations"]
            == PAPER_BENCHMARK_COUNTS["snow_depth_observations"],
            "note": "934 raw minus 11 snow-only Marker rows on 20-May-25 (Thickness=NaN) = 923 exact match.",
        },
        {
            "metric": "Salinity ice cores",
            "dataset_raw": sal_counts["salinity_cores"],
            "dataset_reconciled": sal_counts["salinity_cores"],
            "paper_reported": PAPER_BENCHMARK_COUNTS["salinity_cores"],
            "matches_paper": sal_counts["salinity_cores"]
            == PAPER_BENCHMARK_COUNTS["salinity_cores"],
            "note": "59 unique cores (matching segment==1 count); 63 non-null core_length cells reflect repetition across segments of the first 10 cores.",
        },
    ]

    report = QAReport(
        generated_at=datetime.now(timezone.utc).isoformat(timespec="seconds"),
        raw_dir=str(raw_dir),
        summary={
            "total_findings": len(all_findings),
            "by_severity": severity_counts,
            "total_transformations": len(all_transforms),
            "counts": {
                "ice_snow": ice_counts,
                "salinity": sal_counts,
                "luminance": lum_counts,
                "simba": simba_counts,
            },
        },
        count_reconciliation=reconciliation,
        transformations=[t.to_dict() for t in all_transforms],
        findings=all_findings,
    )

    if write_outputs:
        report.write_json(processed_dir / "qa_report.json")
        report.write_csv(processed_dir / "qa_findings.csv")

    return report


if __name__ == "__main__":
    qa_report = run_qa()
    sev = qa_report.summary["by_severity"]
    print(
        f"QA completed: {qa_report.summary['total_findings']} findings "
        f"(errors={sev['error']}, warnings={sev['warning']}, info={sev['info']})"
    )
    print(f"Transformations logged: {qa_report.summary['total_transformations']}")
    for row in qa_report.count_reconciliation:
        status = "MATCH" if row["matches_paper"] else "DIFF"
        print(
            f"  [{status}] {row['metric']}: reconciled={row['dataset_reconciled']} "
            f"(raw={row['dataset_raw']}) vs paper={row['paper_reported']}"
        )
    print(f"Wrote: {PROCESSED_DATA_DIR / 'qa_report.json'}")
    print(f"Wrote: {PROCESSED_DATA_DIR / 'qa_findings.csv'}")
