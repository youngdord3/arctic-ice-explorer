# Arctic Ice Data Explorer

Open-source tools to explore and **reproduce** the results of the Real Ice 2024/25 sea-ice flooding experiment in Cambridge Bay, Nunavut (Canada).

> **Status:** M2 completed (Table 2 reproducibility verified via 27/27 `pytest`, static Next.js frontend with Thickness, QA Inspector, and Methodology pages). See [`PIANO_PROGETTO.md`](PIANO_PROGETTO.md) and [`docs/methodology.md`](docs/methodology.md).

## Goals

- Clean and quality-check the public field data (ice/snow thickness, salinity, SIMBA thermistor strings, drone luminance histograms).
- Reproduce the published results from the raw data, with automated tests.
- Provide interactive, transparent visualisations that always show raw observations next to fitted curves.

## Quick start

```powershell
# 1. Python pipeline
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r pipeline\requirements.txt

# Download the official dataset from Zenodo (checksums verified, videos skipped)
.\.venv\Scripts\python.exe pipeline\src\fetch_zenodo.py

# Export processed JSON/CSV artifacts (data/processed/ and web/public/data/)
$env:PYTHONPATH = "pipeline\src"
.\.venv\Scripts\python.exe pipeline\src\export.py

# Run the reproducibility & QA test suite (27 tests)
.\.venv\Scripts\python.exe -m pytest -c pipeline\pyproject.toml pipeline\tests -v

# 2. Static web frontend (Next.js + Plotly)
cd web
npm install
npm run dev       # http://localhost:3000
npm run build     # static export into web/out/
```

Raw data is **not** stored in this repository: it is always downloaded from the original Zenodo record.

## Data & attribution

Independent open-source project. Not affiliated with or endorsed by Real Ice.

- **Data:** Real Ice (2026). *Data collected during the winter and spring 2024/25 by Real Ice in Cambridge Bay, Canada*. Zenodo. https://doi.org/10.5281/zenodo.19120738 — CC BY 4.0.
- **Paper:** Blanchard-Wrigglesworth, E., Ceccolini, A., et al. (2026). *Artificial Flooding Leads to Thicker and Brighter Arctic Sea Ice*. *Earth's Future*. https://doi.org/10.1029/2025EF007894
- The field campaign was carried out with Inuit co-researchers from the Ekaluktutiak Hunters and Trappers Organization (EHTO), Cambridge Bay, Nunavut.
