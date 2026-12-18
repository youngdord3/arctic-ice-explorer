"""Download the official Real Ice Cambridge Bay 2024/25 dataset from Zenodo.

Source: https://doi.org/10.5281/zenodo.19120738 (license: CC BY 4.0, creator: Real Ice)

- Reads the file list from the Zenodo REST API (no hardcoded URLs).
- Skips large video files by default (use --with-videos to include them).
- Verifies every file against the MD5 checksum published by Zenodo.
- Re-running is safe: files already present with a valid checksum are skipped,
  and a fully verified local cache skips the Zenodo API unless --refresh is passed.

Usage:
    python pipeline/src/fetch_zenodo.py [--with-videos] [--refresh]
"""

from __future__ import annotations

import argparse
import datetime
import email.utils
import hashlib
import http.client
import json
import math
import os
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

RECORD_ID = "19120738"
API_URL = f"https://zenodo.org/api/records/{RECORD_ID}"
VIDEO_EXTENSIONS = {".mp4", ".mov"}

USER_AGENT = "arctic-ice-explorer/1.0 (+https://github.com/youngdord3/arctic-ice-explorer)"
RECORD_CACHE_FILE = "_zenodo_record.json"
DEFAULT_TIMEOUT = 60
DEFAULT_ATTEMPTS = 6
MAX_RETRY_WAIT = 120.0
RETRYABLE_HTTP_STATUSES = frozenset({408, 429, 500, 502, 503, 504})

PROJECT_ROOT = Path(__file__).resolve().parents[2]
RAW_DIR = PROJECT_ROOT / "data" / "raw"


def md5sum(path: Path) -> str:
    digest = hashlib.md5()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def _build_headers(accept: str | None = None) -> dict[str, str]:
    headers = {"User-Agent": USER_AGENT}
    if accept:
        headers["Accept"] = accept
    token = os.environ.get("ZENODO_TOKEN", "").strip()
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return headers


def _parse_retry_after(value: str | None, now: float) -> float | None:
    if not value:
        return None
    stripped = value.strip()
    if not stripped:
        return None
    try:
        seconds = float(stripped)
    except ValueError:
        try:
            dt = email.utils.parsedate_to_datetime(stripped)
        except (TypeError, ValueError, IndexError):
            return None
        if dt is None:
            return None
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=datetime.timezone.utc)
        return max(0.0, dt.timestamp() - now)
    if not math.isfinite(seconds) or seconds < 0:
        return None
    return seconds


def _compute_retry_wait(error: Exception, attempt: int, now: float | None = None) -> float:
    current_time = time.time() if now is None else now
    if isinstance(error, urllib.error.HTTPError) and error.headers is not None:
        retry_after = _parse_retry_after(error.headers.get("Retry-After"), current_time)
        if retry_after is not None and retry_after > 0:
            return min(max(retry_after + 1.0, 1.0), MAX_RETRY_WAIT)

        reset_raw = error.headers.get("X-RateLimit-Reset")
        if reset_raw is not None:
            try:
                reset_ts = float(reset_raw.strip())
            except ValueError:
                reset_ts = math.nan
            if math.isfinite(reset_ts):
                wait = reset_ts - current_time
                if wait > 0:
                    return min(max(wait + 1.0, 1.0), MAX_RETRY_WAIT)

    return min(float(2 ** attempt), MAX_RETRY_WAIT)


def _pace_if_needed(headers, sleep_fn=time.sleep, now_fn=time.time) -> None:
    if headers is None:
        return
    remaining_raw = headers.get("X-RateLimit-Remaining")
    if remaining_raw is None:
        return
    try:
        remaining = int(str(remaining_raw).strip())
    except ValueError:
        return
    if remaining > 2:
        return

    wait = 5.0
    reset_raw = headers.get("X-RateLimit-Reset")
    if reset_raw is not None:
        try:
            reset_ts = float(str(reset_raw).strip())
        except ValueError:
            reset_ts = math.nan
        if math.isfinite(reset_ts):
            diff = reset_ts - now_fn()
            if diff > 0:
                wait = min(max(diff + 1.0, 1.0), MAX_RETRY_WAIT)

    print(f"  rate limit low (remaining={remaining}); pacing {wait:.1f}s")
    sleep_fn(wait)


def download_with_retry(
    url: str,
    target: Path,
    attempts: int = DEFAULT_ATTEMPTS,
    timeout: int = DEFAULT_TIMEOUT,
    sleep_fn=time.sleep,
) -> bool:
    """Download URL atomically, retrying transient HTTP 429/5xx and network errors."""
    part_path = target.parent / f".{target.name}.part"
    total_attempts = max(1, attempts)

    for attempt in range(1, total_attempts + 1):
        request = urllib.request.Request(url, headers=_build_headers())
        try:
            with urllib.request.urlopen(request, timeout=timeout) as response:
                headers = response.headers
                with part_path.open("wb") as handle:
                    while True:
                        chunk = response.read(1 << 20)
                        if not chunk:
                            break
                        handle.write(chunk)
            part_path.replace(target)
            _pace_if_needed(headers, sleep_fn=sleep_fn)
            return True
        except urllib.error.HTTPError as error:
            part_path.unlink(missing_ok=True)
            if error.code not in RETRYABLE_HTTP_STATUSES or attempt == total_attempts:
                print(f"  download error ({error})")
                return False
            wait = _compute_retry_wait(error, attempt)
            print(f"  retry {attempt}/{total_attempts} in {wait:.1f}s ({error})")
            sleep_fn(wait)
        except (urllib.error.URLError, TimeoutError, http.client.IncompleteRead, OSError) as error:
            part_path.unlink(missing_ok=True)
            if attempt == total_attempts:
                print(f"  download error ({error})")
                return False
            wait = _compute_retry_wait(error, attempt)
            print(f"  retry {attempt}/{total_attempts} in {wait:.1f}s ({error})")
            sleep_fn(wait)

    part_path.unlink(missing_ok=True)
    return False


def fetch_record(
    attempts: int = DEFAULT_ATTEMPTS,
    timeout: int = DEFAULT_TIMEOUT,
    sleep_fn=time.sleep,
) -> dict:
    """Fetch Zenodo record metadata, retrying on HTTP 429/5xx and transient errors."""
    total_attempts = max(1, attempts)
    for attempt in range(1, total_attempts + 1):
        request = urllib.request.Request(API_URL, headers=_build_headers(accept="application/json"))
        try:
            with urllib.request.urlopen(request, timeout=timeout) as response:
                headers = response.headers
                record = json.load(response)
            _pace_if_needed(headers, sleep_fn=sleep_fn)
            return record
        except urllib.error.HTTPError as error:
            if error.code not in RETRYABLE_HTTP_STATUSES or attempt == total_attempts:
                raise
            wait = _compute_retry_wait(error, attempt)
            print(f"  metadata retry {attempt}/{total_attempts} in {wait:.1f}s ({error})")
            sleep_fn(wait)
        except (
            urllib.error.URLError,
            TimeoutError,
            http.client.IncompleteRead,
            OSError,
            json.JSONDecodeError,
        ) as error:
            if attempt == total_attempts:
                raise
            wait = _compute_retry_wait(error, attempt)
            print(f"  metadata retry {attempt}/{total_attempts} in {wait:.1f}s ({error})")
            sleep_fn(wait)
    raise RuntimeError("Unreachable: exhausted fetch_record attempts")


def _load_cached_record(raw_dir: Path) -> dict | None:
    cache_path = raw_dir / RECORD_CACHE_FILE
    if not cache_path.is_file():
        return None
    try:
        record = json.loads(cache_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return None
    if not isinstance(record, dict):
        return None
    if not isinstance(record.get("files"), list) or not isinstance(record.get("metadata"), dict):
        return None
    record_id = str(record.get("id", ""))
    doi = str(record["metadata"].get("doi", ""))
    if record_id != RECORD_ID and RECORD_ID not in doi:
        return None
    return record


def _all_files_verified(record: dict, raw_dir: Path, with_videos: bool) -> bool:
    expected_count = 0
    for entry in record["files"]:
        name = entry.get("key")
        checksum = entry.get("checksum", "")
        if not name or ":" not in checksum:
            return False
        if Path(name).suffix.lower() in VIDEO_EXTENSIONS and not with_videos:
            continue
        expected_count += 1
        expected = checksum.split(":", 1)[1]
        target = raw_dir / name
        if not target.is_file() or md5sum(target) != expected:
            return False
    return expected_count > 0


def _print_record_summary(record: dict) -> None:
    metadata = record["metadata"]
    license_id = metadata.get("license", {}).get("id", "unknown")
    print(f"Record : {metadata.get('title', 'unknown')}")
    print(f"DOI    : {metadata.get('doi', 'unknown')}")
    print(f"License: {license_id}")
    if license_id != "cc-by-4.0":
        print("WARNING: license is not cc-by-4.0 - review before redistributing anything.")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--with-videos", action="store_true", help="also download .mp4/.MOV files")
    parser.add_argument(
        "--refresh",
        action="store_true",
        help="query Zenodo API even when local cached files are already MD5-verified",
    )
    args = parser.parse_args(argv)

    RAW_DIR.mkdir(parents=True, exist_ok=True)
    cached = _load_cached_record(RAW_DIR)

    if not args.refresh and cached is not None and _all_files_verified(cached, RAW_DIR, args.with_videos):
        _print_record_summary(cached)
        print("All cached files verified via MD5; skipping Zenodo API call.")
        return 0

    try:
        record = fetch_record()
    except Exception as error:
        if cached is not None:
            print(f"WARNING: Zenodo API lookup failed ({error}); falling back to cached metadata.")
            record = cached
        else:
            raise
    else:
        cache_path = RAW_DIR / RECORD_CACHE_FILE
        cache_part = RAW_DIR / f".{RECORD_CACHE_FILE}.part"
        cache_part.write_text(json.dumps(record, indent=2), encoding="utf-8")
        cache_part.replace(cache_path)

    _print_record_summary(record)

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
