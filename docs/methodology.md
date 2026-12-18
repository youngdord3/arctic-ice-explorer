# Methodology & Data Verification Notes

> Scientific reference document for **Arctic Ice Data Explorer**.
> Every assumption, discrepancy, and transformation applied by `pipeline/` is recorded here so that every chart and table in the web app stays traceable to the published dataset and manuscript.
>
> Last updated: **25 November 2026** (M1 — loader, QA engine, and raw-file audit).

---

## 1. Sources & Licensing

- **Dataset:** Real Ice (2026). *Data collected during the winter and spring 2024/25 by Real Ice in Cambridge Bay, Canada*. Zenodo. DOI [`10.5281/zenodo.19120738`](https://doi.org/10.5281/zenodo.19120738).
  - **License verified via Zenodo REST API:** `cc-by-4.0` (Creative Commons Attribution 4.0 International).
  - **Files retrieved by `fetch_zenodo.py`:** 54 of 56 files (MD5 verified; 2 large video files `V1.MOV` and `drone_28May.mp4` skipped by default).
- **Manuscript:** Blanchard-Wrigglesworth, E., Ceccolini, A., Smith, A., Woods, A., Sherwin, C., Borowski, K., ... & Bitz, C. M. (2026). *Artificial Flooding Leads to Thicker and Brighter Arctic Sea Ice*. *Earth's Future*, 14(5), e2025EF007894. DOI [`10.1029/2025EF007894`](https://doi.org/10.1029/2025EF007894) (Open Access, CC BY 4.0).
- **Inuit Co-Researchers:** Ekaluktutiak Hunters and Trappers Organization (EHTO), Cambridge Bay, Nunavut (`69.1°N, 105°W`).

---

## 2. Experimental Site & Treatment Groups

The 2024/25 field trial took place on landfast sea ice at the eastern end of Cambridge Bay (`69.1°N, 105°W`), organized as a `1 × 1 km` grid containing **11 circular areas** (radius `100 m`):

| Treatment Group | Areas | Flooding Schedule | Expected `Reiced` (May) |
| :--- | :--- | :--- | :-: |
| **Control** | `C1`, `C2`, `C3` | Unflooded (`C2` melt-pond drained on `2025-05-29`) | `0` |
| **Flood-Dec** | `R1`, `R2` | Single flood: late Nov – mid Dec 2024 | `1` |
| **Flood-Jan** | `R5`, `R8` | Single flood: mid – late Jan 2025 | `1` |
| **Flood-DF** | `R3`, `R4` | Double flood: Dec 2024 + mid Feb 2025 | `2` |
| **Flood-JF** | `R6`, `R7` | Double flood: Jan 2025 + mid Feb 2025 | `2` |

- **No GPS coordinates in public CSVs:** `ice_snow_data_final.csv` and `salinity.csv` identify locations solely by `Area` and local `Point` labels (`Marker`, compass bearings, `P11`–`P46` May survey grid, `Pump`, `infill`). Any site diagram in the web app is therefore explicitly labeled **schematic**.

---

## 3. Dataset-to-Paper Reconciliation

### 3.1 Ice & Snow Thickness (`ice_snow_data_final.csv`)

| Metric | Raw CSV | Paper (*Earth's Future*) | Explanation |
| :--- | :-: | :-: | :--- |
| Total rows | `1,076` (`1,051` non-empty) | — | `25` rows are completely blank (`all-null`) and dropped with an explicit log entry. |
| Ice thickness observations | **`1,040`** | **`1,040`** | Exact match (`1,051 - 11` snow-only rows on `2025-05-20`). |
| Snow depth observations | `934` (`923` paired with thickness) | **`923`** | Exact match once the `11` snow-only rows on `2025-05-20` (`Thickness = NaN`, `Point = Marker`) are separated. This likely corresponds to the truncated sentence in `README_data.docx` (*"Note in the paper we don't include"*). |

#### May 3–15 Treatment Thickness Comparison (Preview of M2 Reproducibility)
During the May survey (`2025-05-03` to `2025-05-15`), grid boreholes inside treated areas (`R1`–`R8`) include perimeter points that did **not** receive the full flood treatment (`Reiced = 0` or `Reiced = 1` inside double-flooded areas). Filtering treated groups to points matching their intended `Reiced` count (`Reiced == expected_reiced`) reproduces the paper's Table 2 closely:

| Group | Filter | `n` (May 3–15) | Raw Mean (cm) | Raw Median (cm) | Paper Table 2 (cm) |
| :--- | :--- | :-: | :-: | :-: | :-: |
| Control (`C1`–`C3`) | `Reiced == 0` | 68 | `161.46` | `162.0` | `161` (median `162`) |
| Flood-Dec (`R1`, `R2`) | `Reiced == 1` | 33 | `174.24` | `176.0` | `174` (`+13`) |
| Flood-Jan (`R5`, `R8`) | `Reiced == 1` | 34 | `182.94` | `184.0` | `182` (`+21`) |
| Flood-DF (`R3`, `R4`) | `Reiced == 2` | 25 | `190.36` | `190.0` | `190` (`+29`) |
| Flood-JF (`R6`, `R7`) | `Reiced == 2` | 32 | `193.50` | `193.0` | `193` (`+32`) |

> **M2 scope:** Exact polynomial order-2 best-fit windows, confidence intervals, and full Table 2 verification will be implemented and tested in `pipeline/src/thickness.py` and `pipeline/tests/test_thickness_paper.py`.

#### Recorded Anomalies in `ice_snow_data_final.csv`
- `Area = "R1 "` (trailing space, CSV row `309` / index `307`, `2025-01-28`) → stripped to `"R1"` while preserving `area_raw`.
- `Area = "R2-R4"` (3 rows, CSV rows `178`–`180`, `2024-12-12`, `Pump1`–`Pump3`, `Reiced = 0`) → preserved as `Unassigned (Combined)`, excluded from single-area group aggregates and explicitly logged.
- `Reiced == 2` with missing `DateReiced2` (2 rows in `R7`, `2025-02-20`, `Purple (16th) centre` and `N`).
- Cross-schedule `DateReiced` dates: 2 rows in `R5` (`2024-12-01`) and 5 rows in `R7` (`2024-12-04`) carry December first-flood dates inside nominally January-first areas (flagged as QA warnings).
- Extreme snow depth outlier: `77 cm` on `2025-05-12`, `R1`, `P12` (`Thickness = 115 cm`, `Reiced = 0` — likely a snowdrift at an unflooded edge point).
- `Time` column is 100% empty across all 1,076 rows.
- `Point` contains `71` raw string variants (`Center` vs `Centre`, `Marker` vs `marker`, `E` vs `East`, `P11`–`P46`, color-coded flood centres, `infill`, `Pump*`) plus `160` missing values among non-empty rows.

---

### 3.2 Ice-Core Salinity (`salinity.csv`)

- **Core count:** `59` unique cores (matching both `segment == 1` count and unique `(date, area, point)` combinations), **matching the 59 cores reported in the paper**.
- **`core_length` quirk:** Non-null on `63` rows spanning only the first `10` cores (repeated across every segment of those early cores) and `NaN` on the remaining `49` cores.
- **Date format discrepancy:** Uses `M/D/YY` (`11/29/24`), whereas `ice_snow_data_final.csv` uses `D-Mon-YY` (`26-Nov-24`). `load.py` normalizes both to ISO 8601 (`YYYY-MM-DD`).
- **Notes parsing:** `notes` concatenates two free-text fields separated by `" - "` (`479` of `522` rows are literal `"nan - nan"`). Explicit field flags preserved by `qa.py`:
  - `to be verified` (4 rows)
  - `suspicious for an area re-iced a week before` (1 row)
  - `calculated as average (value not measured)` (1 row)
  - `probably not snow` (2 rows: `snow 8.74`, `snow 11.81`)
  - `(now assigned to R7, not R4)` (1 row)
  - `taken by Brandon, stored outdoors, measured on 10-May-25` (4 rows)

---

### 3.3 Drone Relative Luminance Histograms (`*_histogram.csv`)

- **File count:** `45` daily CSV files spanning `2025-02-17` to `2025-07-07` (`100` luminance bins `0..99` per file).
- **Column-order variation:** Two distinct column orderings exist across the 45 files (`Jan+Feb` and `Dec+Jan (NEXP)` swap positions). All loaders read columns strictly by name.
- **Empty columns:** `Dec+Jan (NEXP)` and `Dec+Jan+Feb (NEXP)` (`_cumul` and `_perc`) are 100% `NaN` in all files.
- **Single-day missing group (confirmed expected):** `20250704_histogram.csv` has 100% `NaN` for `Jan+Feb_cumul` and `Jan+Feb_perc` (outside the authors' May 23 – July 3 plot window, flagged as informational by `qa.py`). Dataset author Tommaso Di Gioacchino confirmed on 2026-12-17 that this is not a data error: partial drone flight coverage on 2025-07-04 left the `Jan+Feb` sector uncovered.
- **Original author algorithm (`relative_luminance_code.py`):**
  1. For each daily file and treatment group (`S.CTR`, `CTR`, `Dec`, `Jan`, `Dec+Feb`, `Jan+Feb`), compute weighted mean luminance bin: $\bar{L} = \sum_{b=0}^{99} b \cdot p_b / \sum_{b=0}^{99} p_b$.
  2. Normalize relative to supercontrol (`S.CTR`): $L_{\text{rel}} = (\bar{L}_{\text{group}} / \bar{L}_{\text{S.CTR}}) \times 100$.
  3. Default manuscript plot window: **`2025-05-23` → `2025-07-03`**.
  4. Note that `relative_luminance_code.py` labels `CTR` as `"C2"` in its legend and excludes `Feb` and `(NEXP)`.
- **Scientific caveat (non-negotiable):** Relative luminance comes from gamma-linearized RGB drone orthomosaics (DJI FC9113) baselined against `S.CTR`; it is a **brightness proxy, NOT calibrated physical surface albedo**.

---

### 3.4 SIMBA Thermistor Strings (`SIMBA*.nc`)

- **4 physical instruments → 5 NetCDF files:** `SIMBA2` was deployed first in `R3`, then relocated to a control plot in May.
- **Variable layout & sensor orientation (verified from winter temperature profiles):**
  - Each file contains `temperature(time, nsensors)` with `241` channels and **zero NetCDF metadata attributes**.
  - **Channels `0..239` (240 thermistors, `2 cm` spacing = `0..478 cm`):** ordered **top-down** (cold air ≈ `-29 °C` at index `0` → snow → ice → ocean ≈ `-1.5 °C` at index `239`).
  - **Channel `240` (241st channel):** **external ambient air temperature reference sensor** (reads ≈ `-27 °C` to `-29 °C` in winter while channels `235..239` read `-1.5 °C` ocean water!). Separating channel `240` from the vertical string is mandatory to avoid plotting air temperature at the bottom of the ocean.
- **Official README active deployment windows (pre-/post-deployment records exist outside these ranges):**
  - `SIMBA4_C1.nc`: raw `2025-01-18` → `2025-02-11` (`95` steps, `91` NaNs) | **README active window: `2025-01-25` → `2025-02-10`**
  - `SIMBA2_R3.nc`: raw `2025-01-18` → `2025-04-17` (`350` steps, `0` NaNs)
  - `SIMBA3_R4.nc`: raw `2025-01-18` → `2025-07-01` (`658` steps, `0` NaNs)
  - `SIMBA5_R7.nc`: raw `2025-01-18` → `2025-07-01` (`656` steps, `91` NaNs)
  - `SIMBA2_C2.nc`: raw `2025-04-30` → `2025-06-30` (`241` steps, `0` NaNs) | **README active window: `2025-05-15` → `2025-07-01`**
- **Documented labeling discrepancy (`C1` vs `C2`):**
  - The *Earth's Future* *Data and Methods* text states that the Jan–Feb wildlife-damaged SIMBA was installed in **`C2`** and that the `R3` SIMBA was relocated to **`C1`** in mid-May.
  - Conversely, the Zenodo NetCDF filenames, `README_data.docx`, and the paper's **Figure 12 caption** label the Jan–Feb file **`SIMBA4_C1.nc`** and the May–Jul relocated file **`SIMBA2_C2.nc`**.
  - **Author correspondence (2026-12-17):** Tommaso Di Gioacchino noted that the Zenodo filenames align with the Figure 12 caption and that the *Data and Methods* SIMBA paragraph likely contains a typo (forwarded to the team for confirmation).
  - **Policy in this codebase:** Follow the official Zenodo filenames and `README_data.docx` windows verbatim, and surface this discrepancy explicitly in the QA report and UI rather than silently renaming files.
- **Ablation / melt-rate threshold (M4 Phase B):** Reference isotherm **`-0.5 °C`**, with sensitivity analysis across **`-0.2 °C` to `-1.5 °C`**, implemented only after Phase A temperature visualization is verified.

---

## 4. Non-Negotiable Data Handling Rules

1. **No silent fixes:** Every dropped empty row, stripped whitespace, date normalization, or note cleanup is appended to `LoadResult.transformations` and exported to `data/processed/qa_report.json`.
2. **Preserve raw values alongside normalized columns:** e.g. `area_raw` + `area`, `point_raw` + `point_norm`, `notes` + (`note_primary`, `note_secondary`).
3. **1-based spreadsheet row numbers:** QA findings report `row` as the exact 1-based line number in the source CSV (header = row 1, first data row = row 2) so researchers can verify every finding directly in Excel or a text editor.
4. **No raw data redistribution in Git:** `data/raw/*` stays gitignored; anyone reproduces the pipeline from Zenodo via `pipeline/src/fetch_zenodo.py`.
