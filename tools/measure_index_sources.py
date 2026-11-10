"""Offline chunk/selection measurements over synthetic or explicit JSON source snapshots.

Run with PYTHONPATH=src. --snapshot accepts a JSON object of POSIX path -> UTF-8 text;
it deliberately never walks an owner's checkout or contacts a provider.
"""

from __future__ import annotations

import argparse
import json
import tempfile
from pathlib import Path

import numpy as np

from reponpc.admin.onboarding import _analysis_candidates, _analysis_config
from reponpc.bundles.index_reader import ReadOnlyIndex
from reponpc.indexing.exclusions import SourceEntryKind
from reponpc.indexing.index_database import IndexDatabaseBuilder
from reponpc.indexing.sources import (
    EmbeddingIdentity,
    RepositoryBlob,
    ResolvedConfiguration,
    ResolvedRepository,
)


class MeasurementEmbedding:
    """Flat vectors isolate the source/chunk/selection policy, not semantic quality."""

    def identity(self) -> EmbeddingIdentity:
        return EmbeddingIdentity("ollama", "synthetic-measurement", 3, True, "", "")

    def embed_passages(self, texts: list[str]) -> np.ndarray:
        return np.tile(np.array([[1, 0, 0]], dtype=np.float32), (len(texts), 1))

    def embed_query(self, texts: list[str]) -> np.ndarray:
        return self.embed_passages(texts)


def synthetic_sources() -> dict[str, str]:
    return {
        "README.md": "# Parcel desk\nA service for arranging parcel deliveries.\n\n"
        "## Usage\nCustomers book a delivery.\n",
        "SKILL.md": "# Operator guide\nArrange a delivery from the command line.\n",
        "README.zh-TW.md": "# 包裹服務\n讓使用者安排包裹運送。\n",
        "src/service.py": "import sqlite3\nfrom fastapi import FastAPI\n\n"
        "app = FastAPI()\n\ndef deliver(address):\n"
        + "".join(f"    step_{n} = address.strip()\n" for n in range(600))
        + "    return address\n",
        "src/entry.ts": "import { deliver } from './delivery';\n"
        "export function main(address: string) {\n  return deliver(address);\n}\n",
        "cmd/desk/main.go": 'package main\nimport "database/sql"\n'
        'func main() {\n  println("deliver")\n}\n',
        "src/lib.rs": 'use std::path::Path;\npub fn deliver() {\n  println!("deliver");\n}\n',
        **{
            f"tests/test_delivery_{i}.py": "import pytest\n\n"
            + "".join(
                f"def test_route_{n}():\n    actual = {n}\n    assert actual == {n}\n\n"
                for n in range(12)
            )
            for i in range(8)
        },
        "tests/entry.test.ts": "import {test, expect} from 'vitest';\n"
        "test('delivery', () => {\n  expect(true).toBe(true);\n});\n",
        "delivery_test.go": 'package main\nimport "testing"\n'
        'func TestDelivery(t *testing.T) {\n  t.Log("ok")\n}\n',
        "tests/delivery.rs": "#[test]\nfn delivers() {\n  assert_eq!(1, 1);\n}\n",
    }


def measure(sources: dict[str, str], staging: Path) -> dict[str, int | float]:
    provider = MeasurementEmbedding()
    config, content = _analysis_config(
        slug="fixture/parcel-desk",
        ref=None,
        include=(),
        exclude=(),
        identity=provider.identity(),
        for_analysis=True,
    )
    snapshot = ResolvedRepository(
        "fixture/parcel-desk",
        "a" * 40,
        "main",
        "https://github.com/fixture/parcel-desk",
        tuple(
            RepositoryBlob(path, SourceEntryKind.REGULAR_FILE, len(text.encode()), text.encode())
            for path, text in sources.items()
        ),
    )
    built = IndexDatabaseBuilder(provider).build(
        config=config,
        configuration_source=ResolvedConfiguration(
            "fixture/parcel-desk",
            "a" * 40,
            "reponpc.yml",
            content,
            "https://github.com/fixture/parcel-desk",
        ),
        repositories=(snapshot,),
        output_path=staging / "index.sqlite",
    )
    reader = ReadOnlyIndex.open(built.database_path, expected_embedding=provider.identity())
    try:
        records = [
            reader.evidence(identifier)
            for identifier, _, _ in reader.repository_outline(snapshot.slug)
        ]
        selected = [
            reader.evidence(identifier)
            for identifier in _analysis_candidates(
                reader, snapshot, provider.embed_query(["purpose", "flow", "architecture"])
            )
        ]
        singles = sum(record.start_line == record.end_line for record in records if record)
        tests = sum("tests" in record.path.split("/") for record in records if record)
        selected_tests = sum("tests" in record.path.split("/") for record in selected if record)
        return {
            "records": len(records),
            "single_line_records": singles,
            "single_line_ratio": round(singles / len(records), 4),
            "tests_path_records": tests,
            "tests_path_ratio": round(tests / len(records), 4),
            "analysis_candidates": len(selected),
            "analysis_tests_path_records": selected_tests,
            "analysis_tests_path_ratio": round(selected_tests / len(selected), 4),
        }
    finally:
        reader.close()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--snapshot", type=Path)
    args = parser.parse_args()
    sources = (
        json.loads(args.snapshot.read_text(encoding="utf-8"))
        if args.snapshot
        else synthetic_sources()
    )
    if not isinstance(sources, dict) or any(
        not isinstance(path, str) or not isinstance(text, str) for path, text in sources.items()
    ):
        parser.error("snapshot must map paths to source strings")
    staging_root = Path(__file__).resolve().parents[1] / ".tmp"
    staging_root.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="measure-sources-", dir=staging_root) as directory:
        print(json.dumps(measure(sources, Path(directory)), sort_keys=True))


if __name__ == "__main__":
    main()
