r"""Export processed scientific JSON/CSV artifacts for the static Next.js frontend.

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
from qa import run_qa
from thickness import analyze_thickness

WEB_PUBLIC_DATA_DIR = PROJECT_ROOT / "web" / "public" / "data"


def export_all(
    raw_dir: Path = RAW_DATA_DIR,
    processed_dir: Path = PROCESSED_DATA_DIR,
    web_data_dir: Path | None = WEB_PUBLIC_DATA_DIR,
) -> dict[str, Path]:
    """Run QA + thickness analysis and emit static artifacts."""
    processed_dir.mkdir(parents=True, exist_ok=True)

    qa_report = run_qa(raw_dir=raw_dir, processed_dir=processed_dir, write_outputs=True)
    thickness = analyze_thickness(raw_dir=raw_dir)

    thickness_path = processed_dir / "thickness_analysis.json"
    thickness_path.write_text(json.dumps(thickness, indent=2, ensure_ascii=False), encoding="utf-8")

    outputs = {
        "qa_report": processed_dir / "qa_report.json",
        "qa_findings": processed_dir / "qa_findings.csv",
        "thickness_analysis": thickness_path,
    }

    if web_data_dir is not None:
        web_data_dir.mkdir(parents=True, exist_ok=True)
        for src in outputs.values():
            shutil.copy2(src, web_data_dir / src.name)

    print(
        f"Exported M1+M2 artifacts: "
        f"QA findings={qa_report.summary['total_findings']}, "
        f"Table 2 rows={len(thickness['table2_reproduction'])}"
    )
    for row in thickness["table2_reproduction"]:
        print(
            f"  {row['treatment']:10s} | paper={row['paper_cm']:5.1f} cm | "
            f"May raw={row['may_raw_mean_cm']:6.2f}±{row['may_raw_ci95_cm']:.1f} (Δ={row['diff_raw_vs_paper_cm']:+.2f}) | "
            f"Poly2@May09={row['poly2_may09_cm']:6.2f}±{row['poly2_may09_ci95_cm']:.1f} (Δ={row['diff_poly2_vs_paper_cm']:+.2f})"
        )
    return outputs


if __name__ == "__main__":
    export_all()
