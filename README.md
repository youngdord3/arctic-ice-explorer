# Arctic Ice Data Explorer

Open-source tools to explore and **reproduce** the results of the Real Ice 2024/25 sea-ice flooding experiment in Cambridge Bay, Nunavut (Canada).

> **Status:** M1 completed (data loaders, QA engine, methodology notes, 23/23 `pytest` passing). See [`PIANO_PROGETTO.md`](PIANO_PROGETTO.md) and [`docs/methodology.md`](docs/methodology.md).

## Goals

- Clean and quality-check the public field data (ice/snow thickness, salinity, SIMBA thermistor strings, drone luminance histograms).
- Reproduce the published results from the raw data, with automated tests.
- Provide interactive, transparent visualisations that always show raw observations next to fitted curves.

## Quick start

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r pipeline\requirements.txt

# Download the official dataset from Zenodo (checksums verified, videos skipped)
.\.venv\Scripts\python.exe pipeline\src\fetch_zenodo.py

# Run the M1 QA engine (generates data/processed/qa_report.json & qa_findings.csv)
$env:PYTHONPATH = "pipeline\src"
.\.venv\Scripts\python.exe pipeline\src\qa.py

# Run the test suite
.\.venv\Scripts\python.exe -m pytest -c pipeline\pyproject.toml pipeline\tests -v
```

Raw data is **not** stored in this repository: it is always downloaded from the original Zenodo record.

## Data & attribution

Independent open-source project. Not affiliated with or endorsed by Real Ice.

- **Data:** Real Ice (2026). *Data collected during the winter and spring 2024/25 by Real Ice in Cambridge Bay, Canada*. Zenodo. https://doi.org/10.5281/zenodo.19120738 — CC BY 4.0.
- **Paper:** Blanchard-Wrigglesworth, E., Ceccolini, A., et al. (2026). *Artificial Flooding Leads to Thicker and Brighter Arctic Sea Ice*. *Earth's Future*. https://doi.org/10.1029/2025EF007894
- The field campaign was carried out with Inuit co-researchers from the Ekaluktutiak Hunters and Trappers Organization (EHTO), Cambridge Bay, Nunavut.
