r"""Export all processed scientific JSON/CSV artifacts for the static Next.js frontend.

Writes canonical outputs to ``data/processed/`` and mirrors them into
``web/public/data/`` so the static web application loads instantly with zero backend.

Usage:
    $env:PYTHONPATH = "pipeline\src"
    .\.venv\Scripts\python.exe pipeline\src\export.py
"""

from __future__ import annotations

import json
import shutil
from pathlib import Path

from constants import PROCESSED_DATA_DIR, PROJECT_ROOT, RAW_DATA_DIR
from luminance import analyze_luminance
from qa import run_qa
from salinity import analyze_salinity
from simba import analyze_simba
from thickness import analyze_thickness

WEB_PUBLIC_DATA_DIR = PROJECT_ROOT / "web" / "public" / "data"


def _write_json(path: Path, payload: object, compact: bool = False) -> None:
    text = (
        json.dumps(payload, separators=(",", ":"), ensure_ascii=False)
        if compact
        else json.dumps(payload, indent=2, ensure_ascii=False)
    )
    path.write_text(text, encoding="utf-8")


def export_all(
    raw_dir: Path = RAW_DATA_DIR,
    processed_dir: Path = PROCESSED_DATA_DIR,
    web_data_dir: Path | None = WEB_PUBLIC_DATA_DIR,
) -> dict[str, Path]:
    """Run QA + Thickness + Luminance + SIMBA + Salinity and emit static artifacts."""
    processed_dir.mkdir(parents=True, exist_ok=True)

    qa_report = run_qa(raw_dir=raw_dir, processed_dir=processed_dir, write_outputs=True)
    thickness = analyze_thickness(raw_dir=raw_dir)
    luminance = analyze_luminance(raw_dir=raw_dir)
    simba = analyze_simba(raw_dir=raw_dir)
    salinity = analyze_salinity(raw_dir=raw_dir)

    thickness_path = processed_dir / "thickness_analysis.json"
    luminance_path = processed_dir / "luminance_analysis.json"
    simba_path = processed_dir / "simba_analysis.json"
    salinity_path = processed_dir / "salinity_analysis.json"

    _write_json(thickness_path, thickness, compact=False)
    _write_json(luminance_path, luminance, compact=True)
    _write_json(simba_path, simba, compact=True)
    _write_json(salinity_path, salinity, compact=False)

    outputs = {
        "qa_report": processed_dir / "qa_report.json",
        "qa_findings": processed_dir / "qa_findings.csv",
        "thickness_analysis": thickness_path,
        "luminance_analysis": luminance_path,
        "simba_analysis": simba_path,
        "salinity_analysis": salinity_path,
    }

    if web_data_dir is not None:
        web_data_dir.mkdir(parents=True, exist_ok=True)
        for src in outputs.values():
            shutil.copy2(src, web_data_dir / src.name)

    print(
        f"Exported M1–M5 artifacts: "
        f"QA={qa_report.summary['total_findings']} findings, "
        f"Table2={len(thickness['table2_reproduction'])} groups, "
        f"Luminance={luminance['metadata']['total_days']} days, "
        f"SIMBA={simba['metadata']['netcdf_files']} files, "
        f"Salinity={salinity['metadata']['total_cores']} cores"
    )
    for key, p in outputs.items():
        print(f"  {key:20s}: {p.stat().st_size / 1024:7.1f} kB")
    return outputs


if __name__ == "__main__":
    export_all()
