"""Stage 1, fetch: download each registered source into the cache and check it against its pinned MD5."""
from __future__ import annotations

import hashlib
import shutil
import urllib.request
from pathlib import Path
from typing import Callable

from .sources import Source

USER_AGENT = "birdle-pipeline (+https://github.com/ahnncode/birdle)"


class ChecksumError(RuntimeError):
    pass


def md5_of(path: Path) -> str:
    h = hashlib.md5()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def _download(url: str, dest: Path) -> None:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=300) as resp, dest.open("wb") as out:
        shutil.copyfileobj(resp, out)


def fetch(source: Source, cache_dir: Path, download: Callable[[str, Path], None] = _download, offline: bool = False) -> Path:
    """Return the cached path of `source`, downloading it if needed. Never accepts a file whose MD5 differs from the pin."""
    cache_dir.mkdir(parents=True, exist_ok=True)
    dest = cache_dir / source.filename
    if dest.exists() and md5_of(dest) == source.md5:
        return dest
    if offline:
        raise FileNotFoundError(f"{source.id}: no valid cached copy at {dest} and offline mode is on")
    tmp = dest.with_name(dest.name + ".part")
    download(source.url, tmp)
    got = md5_of(tmp)
    if got != source.md5:
        tmp.unlink()
        raise ChecksumError(
            f"{source.id}: downloaded file has MD5 {got}, expected {source.md5}. "
            "The upstream file changed. Review it, then update the pin and docs/data-sources.md."
        )
    tmp.replace(dest)
    return dest
