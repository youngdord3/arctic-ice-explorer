"""Mocked unit tests for Zenodo rate-limit handling and offline cache reuse."""

from __future__ import annotations

import email.message
import hashlib
import io
import json
import urllib.error
from pathlib import Path

import pytest

import fetch_zenodo


class _FakeResponse:
    def __init__(self, payload: bytes, headers: dict[str, str] | None = None) -> None:
        self._stream = io.BytesIO(payload)
        msg = email.message.Message()
        for key, value in (headers or {}).items():
            msg[key] = value
        self.headers = msg

    def read(self, size: int = -1) -> bytes:
        return self._stream.read(size)

    def __enter__(self) -> _FakeResponse:
        return self

    def __exit__(self, exc_type, exc, tb) -> None:
        self._stream.close()


def _http_error(url: str, code: int, headers: dict[str, str] | None = None) -> urllib.error.HTTPError:
    msg = email.message.Message()
    for key, value in (headers or {}).items():
        msg[key] = value
    return urllib.error.HTTPError(url, code, f"HTTP {code}", msg, io.BytesIO(b""))


def test_fetch_record_retries_429_with_retry_after_and_user_agent(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    seen_headers: list[dict[str, str]] = []
    sleeps: list[float] = []
    calls = 0

    def fake_urlopen(request, timeout=0):
        nonlocal calls
        calls += 1
        seen_headers.append({k.lower(): v for k, v in request.header_items()})
        if calls == 1:
            raise _http_error(request.full_url, 429, {"Retry-After": "7"})
        return _FakeResponse(
            json.dumps({"id": fetch_zenodo.RECORD_ID, "files": [], "metadata": {}}).encode("utf-8"),
            headers={"X-RateLimit-Remaining": "50"},
        )

    monkeypatch.delenv("ZENODO_TOKEN", raising=False)
    monkeypatch.setattr(fetch_zenodo.urllib.request, "urlopen", fake_urlopen)

    record = fetch_zenodo.fetch_record(attempts=3, sleep_fn=sleeps.append)

    assert record["id"] == fetch_zenodo.RECORD_ID
    assert calls == 2
    assert sleeps == [8.0]  # Retry-After (7s) + 1s buffer
    assert seen_headers[0]["user-agent"] == fetch_zenodo.USER_AGENT
    assert "authorization" not in seen_headers[0]


def test_fetch_record_bearer_token_only_when_non_empty(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    seen_headers: list[dict[str, str]] = []

    def fake_urlopen(request, timeout=0):
        seen_headers.append({k.lower(): v for k, v in request.header_items()})
        return _FakeResponse(b'{"id": "19120738", "files": [], "metadata": {}}')

    monkeypatch.setattr(fetch_zenodo.urllib.request, "urlopen", fake_urlopen)

    monkeypatch.setenv("ZENODO_TOKEN", "secret-token-123")
    fetch_zenodo.fetch_record(attempts=1, sleep_fn=lambda _: None)

    monkeypatch.setenv("ZENODO_TOKEN", "   ")
    fetch_zenodo.fetch_record(attempts=1, sleep_fn=lambda _: None)

    assert seen_headers[0]["authorization"] == "Bearer secret-token-123"
    assert "authorization" not in seen_headers[1]


def test_fetch_record_does_not_retry_non_retryable_404(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    sleeps: list[float] = []
    calls = 0

    def fake_urlopen(request, timeout=0):
        nonlocal calls
        calls += 1
        raise _http_error(request.full_url, 404)

    monkeypatch.setattr(fetch_zenodo.urllib.request, "urlopen", fake_urlopen)

    with pytest.raises(urllib.error.HTTPError) as exc_info:
        fetch_zenodo.fetch_record(attempts=4, sleep_fn=sleeps.append)

    assert exc_info.value.code == 404
    assert calls == 1
    assert sleeps == []


def test_download_with_retry_429_rate_limit_reset_atomic_write(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    sleeps: list[float] = []
    calls = 0
    payload = b"salinity,depth\n10.2,5\n"
    target = tmp_path / "sample.csv"

    monkeypatch.setattr(fetch_zenodo.time, "time", lambda: 1000.0)

    def fake_urlopen(request, timeout=0):
        nonlocal calls
        calls += 1
        if calls == 1:
            raise _http_error(request.full_url, 429, {"X-RateLimit-Reset": "1012"})
        return _FakeResponse(payload, headers={"X-RateLimit-Remaining": "42"})

    monkeypatch.setattr(fetch_zenodo.urllib.request, "urlopen", fake_urlopen)

    ok = fetch_zenodo.download_with_retry(
        "https://zenodo.org/api/records/19120738/files/sample.csv/content",
        target,
        attempts=3,
        sleep_fn=sleeps.append,
    )

    assert ok is True
    assert calls == 2
    assert sleeps == [13.0]  # (1012 - 1000) + 1s buffer
    assert target.read_bytes() == payload
    assert not (tmp_path / ".sample.csv.part").exists()


def _seed_valid_cache(raw_dir: Path) -> tuple[dict, bytes]:
    raw_dir.mkdir(parents=True, exist_ok=True)
    content = b"cached-scientific-data"
    digest = hashlib.md5(content).hexdigest()
    (raw_dir / "sample.csv").write_bytes(content)
    record = {
        "id": fetch_zenodo.RECORD_ID,
        "metadata": {
            "title": "Real Ice Cambridge Bay 2024/25",
            "doi": f"10.5281/zenodo.{fetch_zenodo.RECORD_ID}",
            "license": {"id": "cc-by-4.0"},
        },
        "files": [
            {
                "key": "sample.csv",
                "checksum": f"md5:{digest}",
                "links": {"self": "https://zenodo.org/example/sample.csv"},
            },
            {
                "key": "V1.MOV",
                "checksum": "md5:00000000000000000000000000000000",
                "links": {"self": "https://zenodo.org/example/V1.MOV"},
            },
        ],
    }
    (raw_dir / fetch_zenodo.RECORD_CACHE_FILE).write_text(
        json.dumps(record), encoding="utf-8"
    )
    return record, content


def test_main_uses_verified_cache_without_network(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    _seed_valid_cache(tmp_path)
    monkeypatch.setattr(fetch_zenodo, "RAW_DIR", tmp_path)

    def fail_if_called(*args, **kwargs):
        raise AssertionError("fetch_record should not be called when cache is verified")

    monkeypatch.setattr(fetch_zenodo, "fetch_record", fail_if_called)

    exit_code = fetch_zenodo.main([])
    captured = capsys.readouterr()

    assert exit_code == 0
    assert "skipping Zenodo API call" in captured.out


def test_main_refresh_calls_fetch_record_even_with_valid_cache(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    record, _ = _seed_valid_cache(tmp_path)
    monkeypatch.setattr(fetch_zenodo, "RAW_DIR", tmp_path)

    fetch_calls = 0

    def fake_fetch_record(*args, **kwargs):
        nonlocal fetch_calls
        fetch_calls += 1
        return record

    monkeypatch.setattr(fetch_zenodo, "fetch_record", fake_fetch_record)

    exit_code = fetch_zenodo.main(["--refresh"])

    assert exit_code == 0
    assert fetch_calls == 1
