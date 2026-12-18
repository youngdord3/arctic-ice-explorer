"""Tests for the automated QA engine on both real Zenodo data and synthetic anomalies."""

from __future__ import annotations

import json
from pathlib import Path

import pandas as pd

from constants import RAW_DATA_DIR
from qa import check_ice_snow, check_luminance, check_salinity, run_qa


def test_run_qa_on_real_dataset(tmp_path: Path) -> None:
    report = run_qa(raw_dir=RAW_DATA_DIR, processed_dir=tmp_path, write_outputs=True)

    # All 3 paper count reconciliations must match
    assert len(report.count_reconciliation) == 3
    assert all(item["matches_paper"] for item in report.count_reconciliation)

    # Zero hard parse errors in the real Zenodo dataset
    assert report.summary["by_severity"]["error"] == 0

    # Key real-world anomalies discovered in M0/M1 must be surfaced
    rules = {f.rule for f in report.findings}
    expected_rules = {
        "empty_rows",
        "unused_empty_column",
        "area_whitespace",
        "non_standard_area",
        "snow_only_rows",
        "reiced2_missing_second_date",
        "cross_schedule_reiced_date",
        "may_treated_area_reiced_mismatch",
        "snow_extreme_value",
        "inconsistent_date_format_across_files",
        "core_length_sparse_and_repeated",
        "field_note_to_be_verified",
        "field_note_suspicious",
        "field_note_not_measured",
        "histogram_column_order_varies",
        "histogram_group_missing_for_date",
        "simba_channel_240_air_sensor",
        "simba_pre_post_deployment_data",
        "simba_c1_c2_paper_discrepancy",
        "readme_truncated_sentence",
    }
    assert expected_rules.issubset(rules)

    jul4_findings = [
        f
        for f in report.findings
        if f.rule == "histogram_group_missing_for_date" and f.file == "20250704_histogram.csv"
    ]
    assert len(jul4_findings) == 1
    assert jul4_findings[0].severity == "info"
    assert "partial drone" in jul4_findings[0].message.lower()

    simba_discrepancy = [f for f in report.findings if f.rule == "simba_c1_c2_paper_discrepancy"]
    assert len(simba_discrepancy) == 1
    assert "Figure 12" in simba_discrepancy[0].message

    # JSON and CSV outputs must be valid and non-empty
    json_path = tmp_path / "qa_report.json"
    csv_path = tmp_path / "qa_findings.csv"
    assert json_path.exists()
    assert csv_path.exists()

    parsed = json.loads(json_path.read_text(encoding="utf-8"))
    assert parsed["summary"]["total_findings"] == len(report.findings)

    csv_df = pd.read_csv(csv_path)
    assert len(csv_df) == len(report.findings)
    assert list(csv_df.columns) == ["file", "row", "column", "value", "rule", "severity", "message"]


def test_qa_catches_synthetic_ice_snow_errors(tmp_path: Path) -> None:
    sample = pd.DataFrame(
        [
            {
                "Date": "not-a-date",
                "Time": None,
                "Area": "R1",
                "Point": "Marker",
                "Thickness": 100.0,
                "Reiced": 1,
                "Snow": 5.0,
                "DateReiced": "1-Dec-24",
                "DateReiced2": None,
            },
            {
                "Date": "26-Nov-24",
                "Time": None,
                "Area": "R1",
                "Point": "E",
                "Thickness": 95.0,
                "Reiced": 1,
                "Snow": 4.0,
                "DateReiced": "10-Dec-24",  # Date < DateReiced
                "DateReiced2": None,
            },
        ]
    )
    sample.to_csv(tmp_path / "ice_snow_data_final.csv", index=False)

    findings, _, _ = check_ice_snow(tmp_path)
    rules = {f.rule for f in findings}
    assert "unparseable_date" in rules
    assert "date_before_reiced" in rules
    assert any(f.rule == "date_before_reiced" and f.row == 3 and f.severity == "error" for f in findings)


def test_qa_catches_synthetic_salinity_mismatches(tmp_path: Path) -> None:
    sample = pd.DataFrame(
        [
            {
                "date": "11/20/24",
                "area": "R1",
                "point": "Centre",
                "core_length": 50.0,
                "segment": 1,
                "from": 0,
                "salinity": 8.5,
                "top": 0.0,
                "notes": "to be verified - nan",
                "num_reices": 0,
                "date_reiced": "12/1/24",  # date < date_reiced
                "date_reiced2": None,
                "expected_num_reices": 1,  # mismatch
                "zone": "R2",  # mismatch with area
                "iteration": 1,
            }
        ]
    )
    sample.to_csv(tmp_path / "salinity.csv", index=False)

    findings, _, _ = check_salinity(tmp_path)
    rules = {f.rule for f in findings}
    assert {"reices_expected_mismatch", "area_zone_mismatch", "date_before_reiced", "field_note_to_be_verified"}.issubset(
        rules
    )


def test_qa_catches_synthetic_histogram_drift(tmp_path: Path) -> None:
    rows = {f"{g}_perc": [1.0] * 100 for g in ("S.CTR", "CTR", "Dec", "Jan", "Feb", "Dec+Feb", "Jan+Feb")}
    rows.update({f"{g}_cumul": list(range(1, 101)) for g in ("S.CTR", "CTR", "Dec", "Jan", "Feb", "Dec+Feb", "Jan+Feb")})
    rows["Dec_perc"][0] = 5.0  # sum = 104.0 -> drift
    pd.DataFrame(rows).to_csv(tmp_path / "20250601_histogram.csv", index=False)

    findings, _, _ = check_luminance(tmp_path)
    assert any(f.rule == "luminance_perc_sum_drift" and f.column == "Dec_perc" for f in findings)
