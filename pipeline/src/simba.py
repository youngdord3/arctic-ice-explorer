"""SIMBA thermistor string Phase-A temperature export (5 NetCDF files, 4 buoys).

Phase A focuses strictly on verified temperature visualization:
- Separates channel 240 (external ambient air reference sensor) from channels
  0..239 (240 thermistors at 2 cm vertical spacing, 0..478 cm top-down).
- Preserves both raw deployment bounds and official README_data.docx active
  windows (`SIMBA4_C1.nc`: 2025-01-25..2025-02-10; `SIMBA2_C2.nc`: 2025-05-15..2025-07-01).
- Surfaces the C1/C2 filename-vs-manuscript labeling discrepancy transparently.
"""

from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd

from constants import PAPER_DOI, RAW_DATA_DIR, SIMBA_SPECS, ZENODO_DOI
from load import load_simba


def analyze_simba(raw_dir: Path = RAW_DATA_DIR, depth_stride: int = 2) -> dict[str, object]:
    """Export 2D temperature matrices (depth x time) and channel-240 air curves."""
    loaded = load_simba(raw_dir, apply_readme_windows=False)
    datasets = loaded.data

    buoys_payload: list[dict[str, object]] = []
    for spec in SIMBA_SPECS:
        ds = datasets.get(spec.filename)
        if ds is None:
            continue

        times_iso = [pd.Timestamp(t).strftime("%Y-%m-%d %H:%M") for t in ds["time"].values]
        depths_full = ds["depth_cm"].values
        temps_full = ds["string_temperature"].values  # shape (time, 240)
        air_full = ds["ambient_air_temperature"].values  # shape (time,)

        # Downsample depth stride (default 2 -> every 4 cm = 120 rows) to keep static JSON crisp & fast
        depth_indices = np.arange(0, temps_full.shape[1], depth_stride)
        depths_out = [float(depths_full[i]) for i in depth_indices]
        sub_temps = temps_full[:, depth_indices]

        # Transpose to (depth, time) for direct Plotly Heatmap z[row=depth][col=time]
        z_matrix: list[list[float | None]] = []
        for d_idx in range(sub_temps.shape[1]):
            col_vals = sub_temps[:, d_idx]
            z_matrix.append(
                [None if np.isnan(v) else round(float(v), 2) for v in col_vals]
            )

        air_series = [None if np.isnan(v) else round(float(v), 2) for v in air_full]

        in_window_mask = [True] * len(times_iso)
        if spec.readme_start and spec.readme_end:
            t_start = pd.Timestamp(spec.readme_start)
            t_end = pd.Timestamp(spec.readme_end) + pd.Timedelta(days=1) - pd.Timedelta(seconds=1)
            in_window_mask = [
                bool(t_start <= pd.Timestamp(t) <= t_end) for t in ds["time"].values
            ]

        valid_temps = temps_full[~np.isnan(temps_full)]
        buoys_payload.append(
            {
                "id": spec.filename.replace(".nc", ""),
                "filename": spec.filename,
                "buoy_id": spec.buoy_id,
                "area_in_filename": spec.area_in_filename,
                "readme_start": spec.readme_start,
                "readme_end": spec.readme_end,
                "note": spec.note,
                "total_steps": len(times_iso),
                "readme_window_steps": int(sum(in_window_mask)),
                "depth_spacing_cm": float(2.0 * depth_stride),
                "nan_count": int(np.isnan(temps_full).sum()),
                "temp_min_c": round(float(valid_temps.min()), 2),
                "temp_max_c": round(float(valid_temps.max()), 2),
                "times": times_iso,
                "in_readme_window": in_window_mask,
                "depths_cm": depths_out,
                "z_temp_c": z_matrix,
                "ambient_air_c": air_series,
            }
        )

    return {
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "metadata": {
            "zenodo_doi": ZENODO_DOI,
            "paper_doi": PAPER_DOI,
            "physical_buoys": 4,
            "netcdf_files": len(buoys_payload),
            "phase": "Phase A — Pure Temperature Visualization",
            "orientation_note": (
                "Channels 0..239 run top-down (air → snow → ice → ocean) at 2 cm native spacing "
                "(exported at 4 cm stride for fast static rendering). Channel 240 is the external "
                "ambient air temperature sensor and is plotted separately."
            ),
            "discrepancy_note": (
                "Zenodo filenames and README_data.docx label them SIMBA4_C1.nc (Jan–Feb) and "
                "SIMBA2_C2.nc (May–Jul), consistent with the paper's Figure 12 caption. "
                "The Data & Methods paragraph instead swaps C1 and C2 (likely a manuscript typo "
                "per author correspondence, pending team confirmation). Official filenames are preserved verbatim."
            ),
            "reference_isotherm_c": -0.5,
            "sensitivity_isotherms_c": [-0.2, -0.5, -1.0, -1.5],
        },
        "buoys": buoys_payload,
    }
