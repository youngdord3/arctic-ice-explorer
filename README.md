# Arctic Ice Data Explorer

Open-source data pipeline and static web platform to inspect and reproduce the published results of the **Real Ice 2024/25 Cambridge Bay** sea-ice artificial flooding field campaign (Nunavut, Canada).

**Live Explorer:** https://arctic-ice-explorer.vercel.app/

> **Status:** v1 deployed live on Vercel (M0–M6 complete). Verified by **30 automated `pytest` checks** covering Table 2 thickness reproduction, drone luminance parity with the authors' script, SIMBA channel-240 separation, 59 salinity cores, and 57 file-level QA rules. See [`docs/methodology.md`](docs/methodology.md) and [`PIANO_PROGETTO.md`](PIANO_PROGETTO.md).

## What it reproduces

| Treatment | Plots | Paper Table 2 (cm) | Pipeline May 3–15 raw mean | Poly-2 at May 9 (±95% CI) |
| :--- | :--- | :-: | :-: | :-: |
| Control | C1, C2, C3 | 161 | 161.46 cm (median 162.0 exact) | 161.24 ± 2.2 cm |
| Flood-Dec | R1, R2 | 174 (+13) | 174.24 cm (+12.8) | 175.01 ± 2.4 cm (+13.8) |
| Flood-Jan | R5, R8 | 182 (+21) | 182.94 cm (+21.5) | 181.91 ± 2.7 cm (+20.7) |
| Flood-DF | R3, R4 | 190 (+29) | 190.36 cm (+28.9) | 190.17 ± 2.3 cm (+28.9) |
| Flood-JF | R6, R7 | 193 (+32) | 193.50 cm (+32.0) | 193.11 ± 2.7 cm (+31.9) |

Reconciled counts across the raw Zenodo files match the paper 3/3: **1,040** ice thickness measurements, **923** paired snow depths (`934` raw minus `11` snow-only `Marker` rows on 2025-05-20), and **59** ice salinity cores (`522` segments).

## Web modules (`web/`)

Built with Next.js 15 (`output: "export"`, zero backend), TypeScript, Tailwind CSS v4, MapLibre GL, and Plotly.js, with light/dark mode support.

| Route | Module | Key data |
| :--- | :--- | :--- |
| `/` | Overview & Map | Interactive Cambridge Bay satellite/vector map (`69.1°N, 105°W`, schematic plot layout), plot inspector, Table 2 benchmarks |
| `/thickness/` | Thickness & Poly-2 | Raw boreholes, bounded order-2 polynomial curves, 95% Student-t CI bands, snow overlay, Table 2 verification |
| `/luminance/` | Luminance Scrubber | 45 daily drone orthomosaic histograms (`2025-02-17` to `2025-07-07`) normalized to `S.CTR = 100` |
| `/simba/` | SIMBA 2D Thermal | 5 NetCDF thermistor strings (4 physical buoys) with external ambient air channel 240 isolated |
| `/salinity/` | Salinity Core Profiler | Vertical depth profiles by treatment (±1 SD) plus interactive table of all 59 ice cores |
| `/qa/` | Data Quality Audit | 57 traceable findings with 1-based source CSV line numbers, 12 logged transformations, CSV/JSON downloads |
| `/methodology/` | Methodology & Caveats | Statistical guardrails, licensing, and documented caveats & author clarifications (SIMBA Fig. 12 alignment, `2025-07-04` partial drone coverage) |

## Quick start

```powershell
# 1. Python pipeline
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r pipeline\requirements.txt

# Download and MD5-verify the official Zenodo dataset (videos skipped by default)
.\.venv\Scripts\python.exe pipeline\src\fetch_zenodo.py

# Regenerate static JSON/CSV exports in data/processed/ and web/public/data/
$env:PYTHONPATH = "pipeline\src"
.\.venv\Scripts\python.exe pipeline\src\export.py

# Run all 30 reproducibility and QA checks
.\.venv\Scripts\python.exe -m pytest -c pipeline\pyproject.toml pipeline\tests -v

# 2. Static web frontend (Next.js 15 + MapLibre + Plotly)
cd web
npm install
npm run dev       # http://localhost:3000
npm run typecheck
npm run build     # static export into web/out/
```

Raw Zenodo files are **not** committed to this repository; `pipeline/src/fetch_zenodo.py` reproduces `data/raw/` directly from Zenodo with checksum verification.

## Deploying to Vercel (free static hosting)

1. Import this repository in Vercel.
2. Set **Root Directory** to `web`.
3. Keep **Framework Preset** as `Next.js` (Build Command: `npm run build`, Output Directory: `out`).
4. Deploy. No environment variables or backend services are required.

## Data & attribution

Independent open-source project. Not affiliated with or endorsed by Real Ice.

- **Data:** Real Ice (2026). *Data collected during the winter and spring 2024/25 by Real Ice in Cambridge Bay, Canada*. Zenodo. https://doi.org/10.5281/zenodo.19120738 (CC BY 4.0).
- **Paper:** Blanchard-Wrigglesworth, E., Ceccolini, A., et al. (2026). *Artificial Flooding Leads to Thicker and Brighter Arctic Sea Ice*. *Earth's Future*, 14(5). https://doi.org/10.1029/2025EF007894
- Field work in Cambridge Bay, Nunavut was carried out in partnership with Inuit co-researchers from the Ekaluktutiak Hunters & Trappers Organization (EHTO).
