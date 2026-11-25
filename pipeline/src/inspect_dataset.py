"""M0 audit: print a structured overview of every file in data/raw.

Usage:
    .venv/Scripts/python.exe pipeline/src/inspect_dataset.py > docs/M0_dataset_audit.txt
"""

from __future__ import annotations

from pathlib import Path

import docx
import pandas as pd
import xarray as xr

RAW = Path(__file__).resolve().parents[2] / "data" / "raw"


def section(title: str) -> None:
    print("\n" + "=" * 80 + f"\n{title}\n" + "=" * 80)


def readme() -> None:
    section("README_data.docx")
    document = docx.Document(RAW / "README_data.docx")
    for paragraph in document.paragraphs:
        if paragraph.text.strip():
            print(paragraph.text)
    for t_index, table in enumerate(document.tables):
        print(f"\n[table {t_index}]")
        for row in table.rows:
            print(" | ".join(cell.text.strip() for cell in row.cells))


def csv_summary(name: str) -> None:
    section(name)
    df = pd.read_csv(RAW / name)
    print(f"shape: {df.shape}")
    print("dtypes:\n" + df.dtypes.to_string())
    print("\nnull counts:\n" + df.isna().sum().to_string())
    for column in df.columns:
        uniques = df[column].dropna().unique()
        if len(uniques) <= 25:
            print(f"\nunique {column!r} ({len(uniques)}): {list(uniques)}")
        else:
            print(f"\n{column!r}: {len(uniques)} unique, e.g. {list(uniques[:8])}")
    print("\nhead:\n" + df.head(8).to_string())
    numeric = df.select_dtypes("number")
    if not numeric.empty:
        print("\ndescribe:\n" + numeric.describe().T.to_string())


def histograms() -> None:
    section("*_histogram.csv (46 daily files)")
    files = sorted(RAW.glob("*_histogram.csv"))
    print(f"count: {len(files)}  first: {files[0].name}  last: {files[-1].name}")
    column_sets = {tuple(pd.read_csv(f, nrows=0).columns) for f in files}
    print(f"distinct column layouts: {len(column_sets)}")
    for layout in column_sets:
        print(" -", list(layout))
    sample = pd.read_csv(files[0])
    print(f"\n{files[0].name} shape {sample.shape}")
    print(sample.head(5).to_string())
    print("...")
    print(sample.tail(3).to_string())
    print("\ncolumn sums of *_perc (should be ~100 if percentages):")
    print(sample.filter(like="_perc").sum().to_string())
    print("\nall-NaN columns per file (first 5 files):")
    for f in files[:5]:
        frame = pd.read_csv(f)
        print(f"  {f.name}: {[c for c in frame.columns if frame[c].isna().all()]}")


def netcdf() -> None:
    for path in sorted(RAW.glob("*.nc")):
        section(path.name)
        with xr.open_dataset(path) as ds:
            print(ds)
            for name, var in ds.variables.items():
                print(f"\n  {name}: dims={var.dims} shape={var.shape} attrs={dict(var.attrs)}")
            if "time" in ds.coords or "time" in ds.dims:
                time = ds["time"].values
                print(f"\n  time range: {time.min()} -> {time.max()} ({time.size} steps)")


if __name__ == "__main__":
    readme()
    csv_summary("ice_snow_data_final.csv")
    csv_summary("salinity.csv")
    histograms()
    netcdf()
