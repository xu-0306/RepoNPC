"""Disposable, bounded storage for GitHub reads in local publication."""

from __future__ import annotations

import hashlib
import os
import tempfile
import threading
from collections.abc import Callable, Iterator
from contextlib import suppress
from pathlib import Path
from typing import BinaryIO, Final

_CHUNK_BYTES: Final = 64 * 1024
_DIGEST_BYTES: Final = hashlib.sha256().digest_size
GITHUB_PUBLISH_CACHE_MAX_BYTES: Final = 512 * 1024 * 1024


class GitHubPublishCacheMiss(Exception):
    """An entry was absent, unreadable, oversized or corrupt."""


def github_publish_cache_key(*identity: str) -> str:
    return hashlib.sha256("\0".join(identity).encode()).hexdigest()


class GitHubPublishCache:
    def __init__(self, root: Path, *, max_bytes: int = GITHUB_PUBLISH_CACHE_MAX_BYTES) -> None:
        self.root = root
        self._max_bytes = max_bytes
        self._lock = threading.Lock()

    def chunks(self, key: str, *, max_bytes: int) -> Iterator[bytes]:
        """Yield bytes for isolated staging; a hit requires consuming the entire stream."""
        path = self.root / f"{key}.entry"
        try:
            if (
                self.root.is_symlink()
                or self.root.is_junction()
                or path.is_symlink()
                or not path.is_file()
            ):
                raise GitHubPublishCacheMiss
            with path.open("rb") as source:
                size = os.fstat(source.fileno()).st_size - _DIGEST_BYTES
                if not 0 < size <= min(max_bytes, self._max_bytes - _DIGEST_BYTES):
                    raise GitHubPublishCacheMiss
                expected = source.read(_DIGEST_BYTES)
                digest = hashlib.sha256()
                remaining = size
                while remaining:
                    chunk = source.read(min(remaining, _CHUNK_BYTES))
                    if not chunk:
                        raise GitHubPublishCacheMiss
                    digest.update(chunk)
                    remaining -= len(chunk)
                    yield chunk
                if source.read(1) or digest.digest() != expected:
                    raise GitHubPublishCacheMiss
        except OSError as exc:
            raise GitHubPublishCacheMiss from exc

    def store(
        self,
        key: str,
        source: BinaryIO,
        *,
        size: int,
        check_stopped: Callable[[], None] | None = None,
    ) -> None:
        """Keep only complete entries and evict the oldest before adding new bytes."""
        entry_size = size + _DIGEST_BYTES
        if size <= 0 or entry_size > self._max_bytes:
            return
        with self._lock, suppress(OSError):
            if self.root.is_symlink() or self.root.is_junction():
                return
            self.root.mkdir(mode=0o700, parents=True, exist_ok=True)
            target = self.root / f"{key}.entry"
            self._make_room(entry_size)
            with tempfile.NamedTemporaryFile(
                mode="w+b", dir=self.root, prefix="pending-", suffix=".tmp", delete=False
            ) as output:
                temporary = Path(output.name)
                try:
                    digest = hashlib.sha256()
                    output.write(bytes(_DIGEST_BYTES))
                    remaining = size
                    while remaining:
                        if check_stopped is not None:
                            check_stopped()
                        chunk = source.read(min(remaining, _CHUNK_BYTES))
                        if not chunk:
                            return
                        digest.update(chunk)
                        output.write(chunk)
                        remaining -= len(chunk)
                    if source.read(1):
                        return
                    output.seek(0)
                    output.write(digest.digest())
                    output.close()
                    os.replace(temporary, target)
                finally:
                    output.close()
                    temporary.unlink(missing_ok=True)

    def _make_room(self, entry_size: int) -> None:
        entries: list[tuple[int, Path, int]] = []
        for path in self.root.iterdir():
            if path.is_symlink() or not path.is_file():
                continue
            if path.name.startswith("pending-") and path.suffix == ".tmp":
                path.unlink()
            elif path.suffix == ".entry":
                details = path.stat()
                entries.append((details.st_mtime_ns, path, details.st_size))
        total = sum(size for _, _, size in entries)
        for _, path, size in sorted(entries):
            if total + entry_size <= self._max_bytes:
                break
            path.unlink()
            total -= size
