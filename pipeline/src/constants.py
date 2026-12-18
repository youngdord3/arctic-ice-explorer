"""Scientific constants, treatment mappings, and verified benchmarks.

All values are tied to:
- Dataset: Real Ice (2026), Zenodo DOI 10.5281/zenodo.19120738 (CC BY 4.0)
- Paper  : Blanchard-Wrigglesworth et al. (2026), Earth's Future, DOI 10.1029/2025EF007894
"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[2]
RAW_DATA_DIR = PROJECT_ROOT / "data" / "raw"
PROCESSED_DATA_DIR = PROJECT_ROOT / "data" / "processed"

ZENODO_DOI = "10.5281/zenodo.19120738"
ZENODO_LICENSE = "cc-by-4.0"
PAPER_DOI = "10.1029/2025EF007894"


@dataclass(frozen=True)
class TreatmentSpec:
    id: str
    label: str
    areas: tuple[str, ...]
    expected_reiced: int
    schedule: str
    color: str


TREATMENT_GROUPS: tuple[TreatmentSpec, ...] = (
    TreatmentSpec(
        id="Control",
        label="Control (Unflooded)",
        areas=("C1", "C2", "C3"),
        expected_reiced=0,
        schedule="None (C2 melt-pond drained 2025-05-29)",
        color="#121e1e",
    ),
    TreatmentSpec(
        id="Flood-Dec",
        label="Flood-Dec (1x)",
        areas=("R1", "R2"),
        expected_reiced=1,
        schedule="Nov–Dec 2024",
        color="#f5592b",
    ),
    TreatmentSpec(
        id="Flood-Jan",
        label="Flood-Jan (1x)",
        areas=("R5", "R8"),
        expected_reiced=1,
        schedule="Jan 2025",
        color="#008fa1",
    ),
    TreatmentSpec(
        id="Flood-DF",
        label="Flood-DF (2x Dec+Feb)",
        areas=("R3", "R4"),
        expected_reiced=2,
        schedule="Dec 2024 + Feb 2025",
        color="#6b46c1",
    ),
    TreatmentSpec(
        id="Flood-JF",
        label="Flood-JF (2x Jan+Feb)",
        areas=("R6", "R7"),
        expected_reiced=2,
        schedule="Jan 2025 + Feb 2025",
        color="#00c4d1",
    ),
)

TREATMENT_BY_ID: dict[str, TreatmentSpec] = {spec.id: spec for spec in TREATMENT_GROUPS}

AREA_TO_TREATMENT: dict[str, str] = {
    area: spec.id for spec in TREATMENT_GROUPS for area in spec.areas
}

AREA_EXPECTED_REICED: dict[str, int] = {
    area: spec.expected_reiced for spec in TREATMENT_GROUPS for area in spec.areas
}

STANDARD_AREAS: frozenset[str] = frozenset(AREA_TO_TREATMENT.keys())

# Published counts and Table 2 benchmarks (May 3-15 window, Earth's Future 2026)
PAPER_BENCHMARK_COUNTS: dict[str, int] = {
    "ice_thickness_observations": 1040,
    "snow_depth_observations": 923,
    "salinity_cores": 59,
}

PAPER_TABLE2_MAY: dict[str, dict[str, float]] = {
    "Control": {"thickness_cm": 161.0, "delta_cm": 0.0},
    "Flood-Dec": {"thickness_cm": 174.0, "delta_cm": 13.0},
    "Flood-Jan": {"thickness_cm": 182.0, "delta_cm": 21.0},
    "Flood-DF": {"thickness_cm": 190.0, "delta_cm": 29.0},
    "Flood-JF": {"thickness_cm": 193.0, "delta_cm": 32.0},
}

# Luminance groups in *_histogram.csv
LUMINANCE_ACTIVE_GROUPS: tuple[str, ...] = (
    "S.CTR",
    "CTR",
    "Dec",
    "Jan",
    "Feb",
    "Dec+Feb",
    "Jan+Feb",
)
LUMINANCE_PAPER_GROUPS: tuple[str, ...] = (
    "S.CTR",
    "CTR",
    "Dec",
    "Jan",
    "Dec+Feb",
    "Jan+Feb",
)
LUMINANCE_NEXP_GROUPS: tuple[str, ...] = (
    "Dec+Jan (NEXP)",
    "Dec+Jan+Feb (NEXP)",
)
LUMINANCE_PAPER_WINDOW: tuple[str, str] = ("2025-05-23", "2025-07-03")


@dataclass(frozen=True)
class SimbaSpec:
    filename: str
    buoy_id: str
    area_in_filename: str
    readme_start: str | None
    readme_end: str | None
    note: str


# Official filenames and active windows from README_data.docx
SIMBA_SPECS: tuple[SimbaSpec, ...] = (
    SimbaSpec(
        filename="SIMBA4_C1.nc",
        buoy_id="SIMBA4",
        area_in_filename="C1",
        readme_start="2025-01-25",
        readme_end="2025-02-10",
        note=(
            "README specifies 2025-01-25 to 2025-02-10 (pre/post-placement records present). "
            "Filename matches README_data.docx and Figure 12 caption; Data & Methods text swaps C1/C2 "
            "(likely manuscript typo per author correspondence, pending team confirmation)."
        ),
    ),
    SimbaSpec(
        filename="SIMBA2_R3.nc",
        buoy_id="SIMBA2",
        area_in_filename="R3",
        readme_start=None,
        readme_end=None,
        note="SIMBA2 initial deployment in R3 (Jan–Apr) before relocation.",
    ),
    SimbaSpec(
        filename="SIMBA3_R4.nc",
        buoy_id="SIMBA3",
        area_in_filename="R4",
        readme_start=None,
        readme_end=None,
        note="Continuous Jan–Jul deployment in double-flooded area R4.",
    ),
    SimbaSpec(
        filename="SIMBA5_R7.nc",
        buoy_id="SIMBA5",
        area_in_filename="R7",
        readme_start=None,
        readme_end=None,
        note="Continuous Jan–Jul deployment in double-flooded area R7.",
    ),
    SimbaSpec(
        filename="SIMBA2_C2.nc",
        buoy_id="SIMBA2",
        area_in_filename="C2",
        readme_start="2025-05-15",
        readme_end="2025-07-01",
        note=(
            "Relocated SIMBA2; README specifies 2025-05-15 to 2025-07-01 (pre-placement records present). "
            "Filename matches README_data.docx and Figure 12 caption; Data & Methods text swaps C1/C2 "
            "(likely manuscript typo per author correspondence, pending team confirmation)."
        ),
    ),
)

SIMBA_STRING_CHANNELS = 240  # indices 0..239 (2 cm vertical spacing = 0..478 cm top-down)
SIMBA_AIR_SENSOR_INDEX = 240  # 241st channel is the ambient air temperature sensor
SIMBA_SENSOR_SPACING_CM = 2.0
