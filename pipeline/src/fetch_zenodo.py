"""Download the official Real Ice Cambridge Bay 2024/25 dataset from Zenodo.

Source: https://doi.org/10.5281/zenodo.19120738 (license: CC BY 4.0, creator: Real Ice)

- Reads the file list from the Zenodo REST API (no hardcoded URLs).
- Skips large video files by default (use --with-videos to include them).
- Verifies every file against the MD5 checksum published by Zenodo.
- Re-running is safe: files already present with a valid checksum are skipped.

Usage:
    python pipeline/src/fetch_zenodo.py [--with-videos]
"""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

RECORD_ID = "19120738"
API_URL = f"https://zenodo.org/api/records/{RECORD_ID}"
VIDEO_EXTENSIONS = {".mp4", ".mov"}

PROJECT_ROOT = Path(__file__).resolve().parents[2]
RAW_DIR = PROJECT_ROOT / "data" / "raw"


def md5sum(path: Path) -> str:
    digest = hashlib.md5()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def download_with_retry(url: str, target: Path, attempts: int = 5) -> bool:
    """Zenodo occasionally answers with transient 5xx/429 errors: retry with backoff."""
    for attempt in range(1, attempts + 1):
        try:
            urllib.request.urlretrieve(url, target)
            return True
        except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError) as error:
            wait = 2 ** attempt
            print(f"  retry {attempt}/{attempts} in {wait}s ({error})")
            time.sleep(wait)
    target.unlink(missing_ok=True)
    return False


def fetch_record() -> dict:
    with urllib.request.urlopen(API_URL, timeout=60) as response:
        return json.load(response)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--with-videos", action="store_true", help="also download .mp4/.MOV files")
    args = parser.parse_args()

    RAW_DIR.mkdir(parents=True, exist_ok=True)
    record = fetch_record()

    license_id = record["metadata"].get("license", {}).get("id", "unknown")
    print(f"Record : {record['metadata']['title']}")
    print(f"DOI    : {record['metadata']['doi']}")
    print(f"License: {license_id}")
    if license_id != "cc-by-4.0":
        print("WARNING: license is not cc-by-4.0 - review before redistributing anything.")

    (RAW_DIR / "_zenodo_record.json").write_text(json.dumps(record, indent=2), encoding="utf-8")

    downloaded = skipped = failed = 0
    for entry in sorted(record["files"], key=lambda f: f["key"]):
        name = entry["key"]
        expected = entry["checksum"].split(":", 1)[1]
        target = RAW_DIR / name

        if Path(name).suffix.lower() in VIDEO_EXTENSIONS and not args.with_videos:
            print(f"  skip (video)   {name}")
            skipped += 1
            continue

        if target.exists() and md5sum(target) == expected:
            skipped += 1
            continue

        url = entry["links"]["self"]
        if not download_with_retry(url, target):
            failed += 1
            print(f"  DOWNLOAD FAIL  {name}")
            continue
        if md5sum(target) == expected:
            downloaded += 1
            print(f"  ok             {name}")
        else:
            failed += 1
            print(f"  CHECKSUM FAIL  {name}")
            target.unlink(missing_ok=True)

    print(f"\nDownloaded: {downloaded} | Already present / skipped: {skipped} | Failed: {failed}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
