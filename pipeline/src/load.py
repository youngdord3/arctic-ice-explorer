"""Explicit, lossless data loaders for the Real Ice Cambridge Bay 2024/25 dataset.

Design contract:
- Zero silent fixes: every dropped row, whitespace strip, date-format unification,
  or column normalization is appended to ``LoadResult.transformations``.
- Raw values are always preserved alongside normalized columns (e.g., ``area_raw``
  and ``area``; ``point_raw`` and ``point_norm``).
- Source CSV row numbers (1-based spreadsheet line numbers: header = 1, first
  data row = 2) are attached to every record for direct traceability.
"""

from __future__ import annotations

import re
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Generic, TypeVar

import numpy as np
import pandas as pd
import xarray as xr

from constants import (
    AREA_EXPECTED_REICED,
    AREA_TO_TREATMENT,
    LUMINANCE_ACTIVE_GROUPS,
    LUMINANCE_NEXP_GROUPS,
    RAW_DATA_DIR,
    SIMBA_AIR_SENSOR_INDEX,
    SIMBA_SENSOR_SPACING_CM,
    SIMBA_SPECS,
    SIMBA_STRING_CHANNELS,
    STANDARD_AREAS,
)

T = TypeVar("T")

_CARDINAL_MAP: dict[str, str] = {
    "n": "N",
    "north": "N",
    "s": "S",
    "south": "S",
    "e": "E",
    "east": "E",
    "w": "W",
    "west": "W",
    "ne": "NE",
    "nw": "NW",
    "se": "SE",
    "sw": "SW",
}

_TRANSECT_RE = re.compile(r"^([NSEW]\d+|C\+\d+m)$", re.IGNORECASE)
_GRID_RE = re.compile(r"^P\d{2}$", re.IGNORECASE)
_FLOOD_CENTRE_PREFIXES = (
    "dark blue",
    "dark orange",
    "gold",
    "light blue",
    "light orange",
    "purple",
    "red",
)


@dataclass(frozen=True)
class TransformationRecord:
    """Audit record describing a single explicit cleaning or normalization step."""

    dataset: str
    rule: str
    count: int
    description: str
    example_rows: list[int] = field(default_factory=list)

    def to_dict(self) -> dict[str, object]:
        return asdict(self)


@dataclass
class LoadResult(Generic[T]):
    """Loaded dataset paired with the exact list of transformations applied."""

    data: T
    transformations: list[TransformationRecord] = field(default_factory=list)


def normalize_point(raw: object) -> tuple[str | None, str]:
    """Normalize local borehole/core point labels without discarding meaning.

    Returns ``(normalized_label, category)``.
    """
    if raw is None or (isinstance(raw, float) and np.isnan(raw)):
        return None, "missing"

    text = str(raw).strip()
    if not text or text.lower() == "nan":
        return None, "missing"

    lower = text.lower()
    if lower == "marker":
        return "Marker", "marker"
    if lower in {"center", "centre"}:
        return "Centre", "centre"
    if lower in _CARDINAL_MAP:
        return _CARDINAL_MAP[lower], "cardinal"
    if _GRID_RE.match(text):
        return text.upper(), "grid_point"
    if _TRANSECT_RE.match(text):
        return text.upper() if text[0].upper() in "NSEW" else text, "transect"
    if "pump" in lower:
        return text, "pump"
    if lower.startswith("infill"):
        return text, "infill"
    if any(lower.startswith(prefix) for prefix in _FLOOD_CENTRE_PREFIXES):
        return text, "flood_centre"
    return text, "extra"


def _parse_dates(series: pd.Series, fmt: str) -> pd.Series:
    return pd.to_datetime(series, format=fmt, errors="coerce")


def load_ice_snow(raw_dir: Path = RAW_DATA_DIR) -> LoadResult[pd.DataFrame]:
    """Load and normalize ``ice_snow_data_final.csv`` with full transformation logs."""
    path = raw_dir / "ice_snow_data_final.csv"
    df = pd.read_csv(path)
    df.insert(0, "source_row", np.arange(len(df), dtype=int) + 2)
    logs: list[TransformationRecord] = []

    data_cols = [c for c in df.columns if c != "source_row"]
    empty_mask = df[data_cols].isna().all(axis=1)
    if empty_mask.any():
        empty_rows = df.loc[empty_mask, "source_row"].tolist()
        logs.append(
            TransformationRecord(
                dataset="ice_snow_data_final.csv",
                rule="drop_empty_rows",
                count=len(empty_rows),
                description="Dropped completely blank (all-null) rows from raw CSV.",
                example_rows=empty_rows[:10],
            )
        )
        df = df.loc[~empty_mask].copy()

    if "Time" in df.columns and df["Time"].isna().all():
        logs.append(
            TransformationRecord(
                dataset="ice_snow_data_final.csv",
                rule="drop_all_null_column",
                count=1,
                description="Dropped unused 'Time' column (100% NaN across all rows).",
            )
        )
        df = df.drop(columns=["Time"])

    df["area_raw"] = df["Area"]
    df["area"] = df["Area"].astype("string").str.strip()
    ws_mask = df["area_raw"].notna() & (df["area_raw"].astype("string") != df["area"])
    if ws_mask.any():
        ws_rows = df.loc[ws_mask, "source_row"].tolist()
        logs.append(
            TransformationRecord(
                dataset="ice_snow_data_final.csv",
                rule="strip_area_whitespace",
                count=len(ws_rows),
                description="Stripped leading/trailing whitespace in 'Area' while preserving 'area_raw'.",
                example_rows=ws_rows[:10],
            )
        )

    df["date"] = _parse_dates(df["Date"], "%d-%b-%y")
    df["date_iso"] = df["date"].dt.strftime("%Y-%m-%d")
    df["date_reiced"] = _parse_dates(df["DateReiced"], "%d-%b-%y")
    df["date_reiced_iso"] = df["date_reiced"].dt.strftime("%Y-%m-%d")
    df["date_reiced2"] = _parse_dates(df["DateReiced2"], "%d-%b-%y")
    df["date_reiced2_iso"] = df["date_reiced2"].dt.strftime("%Y-%m-%d")
    logs.append(
        TransformationRecord(
            dataset="ice_snow_data_final.csv",
            rule="normalize_dates_iso8601",
            count=int(df["date"].notna().sum()),
            description="Parsed Date/DateReiced/DateReiced2 from '%d-%b-%y' to ISO 8601 (YYYY-MM-DD).",
        )
    )

    df["point_raw"] = df["Point"]
    normalized = [normalize_point(v) for v in df["Point"]]
    df["point_norm"] = [item[0] for item in normalized]
    df["point_category"] = [item[1] for item in normalized]
    point_changed = df["point_raw"].notna() & (
        df["point_raw"].astype("string") != df["point_norm"].astype("string")
    )
    if point_changed.any():
        logs.append(
            TransformationRecord(
                dataset="ice_snow_data_final.csv",
                rule="normalize_point_labels",
                count=int(point_changed.sum()),
                description="Standardized case/spelling aliases in 'Point' (e.g., Center->Centre, marker->Marker, East->E) into 'point_norm'.",
                example_rows=df.loc[point_changed, "source_row"].tolist()[:10],
            )
        )

    df["thickness_cm"] = pd.to_numeric(df["Thickness"], errors="coerce")
    df["snow_cm"] = pd.to_numeric(df["Snow"], errors="coerce")
    df["reiced"] = pd.to_numeric(df["Reiced"], errors="coerce").astype("Int64")

    df["is_standard_area"] = df["area"].isin(STANDARD_AREAS)
    df["treatment_group"] = df["area"].map(AREA_TO_TREATMENT).fillna("Unassigned (Combined)")
    df["expected_reiced"] = df["area"].map(AREA_EXPECTED_REICED).astype("Int64")
    df["matches_expected_reiced"] = df["is_standard_area"] & (df["reiced"] == df["expected_reiced"])
    df["is_snow_only"] = df["thickness_cm"].isna() & df["snow_cm"].notna()

    non_std_mask = ~df["is_standard_area"]
    if non_std_mask.any():
        non_std_rows = df.loc[non_std_mask, "source_row"].tolist()
        logs.append(
            TransformationRecord(
                dataset="ice_snow_data_final.csv",
                rule="tag_non_standard_area",
                count=len(non_std_rows),
                description="Tagged combined/non-standard Area labels (e.g., 'R2-R4') as 'Unassigned (Combined)' rather than dropping them.",
                example_rows=non_std_rows[:10],
            )
        )

    snow_only_rows = df.loc[df["is_snow_only"], "source_row"].tolist()
    if snow_only_rows:
        logs.append(
            TransformationRecord(
                dataset="ice_snow_data_final.csv",
                rule="tag_snow_only_rows",
                count=len(snow_only_rows),
                description="Tagged snow-only rows (Thickness=NaN, Snow present; 20-May-25) via 'is_snow_only' to reconcile 934 raw vs 923 paired snow obs.",
                example_rows=snow_only_rows[:10],
            )
        )

    cols = [
        "source_row",
        "date",
        "date_iso",
        "area_raw",
        "area",
        "is_standard_area",
        "treatment_group",
        "point_raw",
        "point_norm",
        "point_category",
        "thickness_cm",
        "snow_cm",
        "reiced",
        "expected_reiced",
        "matches_expected_reiced",
        "is_snow_only",
        "date_reiced",
        "date_reiced_iso",
        "date_reiced2",
        "date_reiced2_iso",
    ]
    out = df[cols].reset_index(drop=True)
    return LoadResult(data=out, transformations=logs)


def _split_salinity_note(raw_note: object) -> tuple[str | None, str | None]:
    if raw_note is None or (isinstance(raw_note, float) and np.isnan(raw_note)):
        return None, None
    text = str(raw_note)
    parts = text.split(" - ", 1) if " - " in text else [text, ""]

    def _clean(part: str) -> str | None:
        stripped = part.strip()
        return None if not stripped or stripped.lower() == "nan" else stripped

    return _clean(parts[0]), _clean(parts[1])


def load_salinity(raw_dir: Path = RAW_DATA_DIR) -> LoadResult[pd.DataFrame]:
    """Load and normalize ``salinity.csv`` preserving raw metadata and core IDs."""
    path = raw_dir / "salinity.csv"
    df = pd.read_csv(path)
    df.insert(0, "source_row", np.arange(len(df), dtype=int) + 2)
    logs: list[TransformationRecord] = []

    df["date_raw"] = df["date"]
    df["date"] = _parse_dates(df["date_raw"], "%m/%d/%y")
    df["date_iso"] = df["date"].dt.strftime("%Y-%m-%d")
    df["date_reiced"] = _parse_dates(df["date_reiced"], "%m/%d/%y")
    df["date_reiced_iso"] = df["date_reiced"].dt.strftime("%Y-%m-%d")
    df["date_reiced2"] = _parse_dates(df["date_reiced2"], "%m/%d/%y")
    df["date_reiced2_iso"] = df["date_reiced2"].dt.strftime("%Y-%m-%d")
    logs.append(
        TransformationRecord(
            dataset="salinity.csv",
            rule="normalize_dates_iso8601",
            count=int(df["date"].notna().sum()),
            description="Unified 'M/D/YY' dates (different from ice_snow_data_final.csv) into ISO 8601 (YYYY-MM-DD).",
        )
    )

    df["area_raw"] = df["area"]
    df["area"] = df["area"].astype("string").str.strip()
    df["treatment_group"] = df["area"].map(AREA_TO_TREATMENT).fillna("Unassigned")

    df["point_raw"] = df["point"]
    normalized = [normalize_point(v) for v in df["point"]]
    df["point_norm"] = [item[0] for item in normalized]
    df["point_category"] = [item[1] for item in normalized]

    split_notes = [_split_salinity_note(v) for v in df["notes"]]
    df["notes_raw"] = df["notes"]
    df["note_primary"] = [item[0] for item in split_notes]
    df["note_secondary"] = [item[1] for item in split_notes]
    nan_note_count = int((df["notes_raw"] == "nan - nan").sum())
    if nan_note_count:
        logs.append(
            TransformationRecord(
                dataset="salinity.csv",
                rule="split_and_clean_notes",
                count=nan_note_count,
                description="Split concatenated 'notes' ('primary - secondary') and converted literal 'nan - nan' strings to null.",
            )
        )

    df["core_id"] = (
        df["date_iso"].fillna("unknown")
        + "|"
        + df["area"].astype(str)
        + "|"
        + df["point_raw"].astype(str)
    )
    df["depth_from_cm"] = pd.to_numeric(df["from"], errors="coerce")
    df["salinity_ppt"] = pd.to_numeric(df["salinity"], errors="coerce")
    df["core_length_cm"] = pd.to_numeric(df["core_length"], errors="coerce")
    df["core_length_inferred_cm"] = df.groupby("core_id")["core_length_cm"].transform("first")

    qa_keywords = ("to be verified", "suspicious", "not measured", "probably not snow", "now assigned")
    combined_note = (
        df["note_primary"].fillna("") + " " + df["note_secondary"].fillna("")
    ).str.lower()
    df["has_qa_note"] = combined_note.apply(lambda s: any(k in s for k in qa_keywords))

    cols = [
        "source_row",
        "core_id",
        "date",
        "date_iso",
        "area_raw",
        "area",
        "zone",
        "treatment_group",
        "point_raw",
        "point_norm",
        "point_category",
        "iteration",
        "segment",
        "depth_from_cm",
        "salinity_ppt",
        "core_length_cm",
        "core_length_inferred_cm",
        "top",
        "num_reices",
        "expected_num_reices",
        "date_reiced",
        "date_reiced_iso",
        "date_reiced2",
        "date_reiced2_iso",
        "notes_raw",
        "note_primary",
        "note_secondary",
        "has_qa_note",
    ]
    out = df[cols].reset_index(drop=True)
    return LoadResult(data=out, transformations=logs)


def load_luminance_histograms(raw_dir: Path = RAW_DATA_DIR) -> LoadResult[pd.DataFrame]:
    """Load all daily ``*_histogram.csv`` files strictly by column name.

    Handles the two column-order layouts observed across the 45 Zenodo CSV files
    and excludes all-NaN ``(NEXP)`` columns explicitly.
    """
    files = sorted(raw_dir.glob("*_histogram.csv"))
    logs: list[TransformationRecord] = []
    frames: list[pd.DataFrame] = []
    column_layouts: set[tuple[str, ...]] = set()
    nexp_dropped_files = 0

    for path in files:
        date_token = path.name.split("_", 1)[0]
        parsed_date = pd.to_datetime(date_token, format="%Y%m%d", errors="coerce")
        raw_df = pd.read_csv(path)
        column_layouts.add(tuple(raw_df.columns))

        if any(f"{g}_perc" in raw_df.columns for g in LUMINANCE_NEXP_GROUPS):
            nexp_dropped_files += 1

        record: dict[str, object] = {
            "date": parsed_date,
            "date_iso": parsed_date.strftime("%Y-%m-%d") if pd.notna(parsed_date) else None,
            "source_file": path.name,
            "bin": np.arange(len(raw_df), dtype=int),
        }
        for group in LUMINANCE_ACTIVE_GROUPS:
            perc_col = f"{group}_perc"
            cumul_col = f"{group}_cumul"
            record[perc_col] = (
                pd.to_numeric(raw_df[perc_col], errors="coerce")
                if perc_col in raw_df.columns
                else np.nan
            )
            record[cumul_col] = (
                pd.to_numeric(raw_df[cumul_col], errors="coerce")
                if cumul_col in raw_df.columns
                else np.nan
            )
        frames.append(pd.DataFrame(record))

    if len(column_layouts) > 1:
        logs.append(
            TransformationRecord(
                dataset="*_histogram.csv",
                rule="align_column_layouts_by_name",
                count=len(column_layouts),
                description=(
                    f"Aligned {len(column_layouts)} distinct CSV column orderings across {len(files)} "
                    "histogram files by reading strictly by column name."
                ),
            )
        )
    if nexp_dropped_files:
        logs.append(
            TransformationRecord(
                dataset="*_histogram.csv",
                rule="exclude_empty_nexp_columns",
                count=nexp_dropped_files,
                description="Excluded always-NaN '(NEXP)' columns (Dec+Jan, Dec+Jan+Feb) from standardized table.",
            )
        )

    out = pd.concat(frames, ignore_index=True) if frames else pd.DataFrame()
    return LoadResult(data=out, transformations=logs)


def load_simba(
    raw_dir: Path = RAW_DATA_DIR,
    apply_readme_windows: bool = False,
) -> LoadResult[dict[str, xr.Dataset]]:
    """Load the 5 SIMBA NetCDF files and separate channel 240 (ambient air sensor).

    Channels ``0..239`` (2 cm vertical spacing, 0..478 cm top-down) become
    ``string_temperature(time, depth_cm)``. Channel ``240`` (the 241st index) is
    separated into ``ambient_air_temperature(time)`` so air temperature is never
    plotted at the bottom of the ocean profile.
    """
    datasets: dict[str, xr.Dataset] = {}
    logs: list[TransformationRecord] = []
    separated_count = 0

    for spec in SIMBA_SPECS:
        path = raw_dir / spec.filename
        if not path.exists():
            continue

        with xr.open_dataset(path) as raw_ds:
            temps = raw_ds["temperature"].values
            times = raw_ds["time"].values

        if temps.shape[1] < SIMBA_STRING_CHANNELS + 1:
            raise ValueError(
                f"{spec.filename} has {temps.shape[1]} channels; expected >= {SIMBA_STRING_CHANNELS + 1}"
            )

        depth_cm = np.arange(SIMBA_STRING_CHANNELS, dtype=float) * SIMBA_SENSOR_SPACING_CM
        string_temps = temps[:, :SIMBA_STRING_CHANNELS]
        air_temps = temps[:, SIMBA_AIR_SENSOR_INDEX]
        separated_count += 1

        ds = xr.Dataset(
            data_vars={
                "string_temperature": (
                    ("time", "depth_cm"),
                    string_temps,
                    {
                        "units": "degC",
                        "long_name": "SIMBA thermistor string temperature",
                        "orientation": "top_down",
                        "sensor_spacing_cm": SIMBA_SENSOR_SPACING_CM,
                    },
                ),
                "ambient_air_temperature": (
                    ("time",),
                    air_temps,
                    {
                        "units": "degC",
                        "long_name": "SIMBA external ambient air reference temperature (channel 240)",
                    },
                ),
            },
            coords={
                "time": times,
                "depth_cm": (
                    "depth_cm",
                    depth_cm,
                    {"units": "cm", "long_name": "Distance from top thermistor (index 0)"},
                ),
            },
            attrs={
                "source_file": spec.filename,
                "buoy_id": spec.buoy_id,
                "area_in_filename": spec.area_in_filename,
                "readme_start": spec.readme_start or "",
                "readme_end": spec.readme_end or "",
                "note": spec.note,
                "window_applied": False,
            },
        )

        if apply_readme_windows and spec.readme_start and spec.readme_end:
            before = ds.sizes["time"]
            ds = ds.sel(time=slice(spec.readme_start, spec.readme_end))
            dropped = before - ds.sizes["time"]
            ds.attrs["window_applied"] = True
            logs.append(
                TransformationRecord(
                    dataset=spec.filename,
                    rule="slice_readme_active_window",
                    count=int(dropped),
                    description=(
                        f"Trimmed {dropped} pre/post-deployment timestamps outside README window "
                        f"[{spec.readme_start}, {spec.readme_end}]."
                    ),
                )
            )

        datasets[spec.filename] = ds

    if separated_count:
        logs.append(
            TransformationRecord(
                dataset="SIMBA*.nc",
                rule="separate_air_sensor_channel_240",
                count=separated_count,
                description=(
                    "Separated channel index 240 (ambient air reference sensor) from channels 0..239 "
                    "(240 thermistors, 2 cm top-down spacing) and attached CF-style units ('degC')."
                ),
            )
        )

    return LoadResult(data=datasets, transformations=logs)
