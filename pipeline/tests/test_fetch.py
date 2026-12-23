import hashlib

import pytest

from birdle_pipeline import fetch
from birdle_pipeline.sources import Source


def make_source(body: bytes) -> Source:
    return Source("t", "Test", "v1", "https://example.invalid/t.csv", "t.csv", hashlib.md5(body).hexdigest(), "CC0-1.0", "", "", "")


def test_downloads_once_then_uses_cache(tmp_path):
    calls = []

    def download(url, dest):
        calls.append(url)
        dest.write_bytes(b"hello")

    src = make_source(b"hello")
    assert fetch.fetch(src, tmp_path, download).read_bytes() == b"hello"
    assert fetch.fetch(src, tmp_path, download).read_bytes() == b"hello"
    assert calls == [src.url]


def test_rejects_a_file_that_does_not_match_the_pin(tmp_path):
    src = make_source(b"expected")
    with pytest.raises(fetch.ChecksumError):
        fetch.fetch(src, tmp_path, lambda url, dest: dest.write_bytes(b"changed upstream"))
    assert list(tmp_path.iterdir()) == []


def test_replaces_a_corrupt_cached_copy(tmp_path):
    src = make_source(b"good")
    (tmp_path / src.filename).write_bytes(b"corrupt")
    assert fetch.fetch(src, tmp_path, lambda url, dest: dest.write_bytes(b"good")).read_bytes() == b"good"


def test_offline_never_downloads(tmp_path):
    def download(url, dest):
        raise AssertionError("network used in offline mode")

    with pytest.raises(FileNotFoundError):
        fetch.fetch(make_source(b"x"), tmp_path, download, offline=True)
