from __future__ import annotations

import pytest

from reponpc.indexing.source_roles import source_role


@pytest.mark.parametrize(
    "path,content,role",
    [
        ("tests/unit/check.py", "assert 1 == 1", "test"),
        ("test_delivery.py", "import pytest\ndef test_route():\n    assert True\n", "test"),
        ("src/delivery_test.py", "def test_route():\n    assert True\n", "test"),
        ("src/delivery.test.ts", "import { test } from 'vitest';\ntest('ok', () => {});", "test"),
        ("src/delivery.spec.js", "describe('ok', () => {});", "test"),
        ("__tests__/delivery.tsx", "export const test = true;", "test"),
        (
            "service_test.go",
            'package service\nimport "testing"\nfunc TestRoute(t *testing.T) {}',
            "test",
        ),
        ("tests/delivery.rs", "#[test]\nfn route() { assert!(true); }", "test"),
        ("checks.rs", "#[test]\nfn route() { assert!(true); }", "test"),
        ("examples/client.py", "from parcel import deliver\ndeliver()", "example"),
        ("fixtures/response.ts", "export const response = {};", "test"),
        ("settings.toml", "[server]\nport=8000", "config"),
        ("package.json", '{"type":"module"}', "metadata"),
        ("SKILL.md", "# Instructions\nHow to use it.", "documentation"),
        ("README.zh-TW.md", "# 專案\n用途。", "documentation"),
        ("attestation.py", "def verify():\n    assert True", "primary"),
        ("contest/score.go", "package contest\nfunc Score() {}", "primary"),
        ("latest_results.py", "results = []", "primary"),
        (
            "src/test_runner.py",
            "import unittest\ndef run_suite():\n    return unittest.TestSuite()",
            "primary",
        ),
        (
            "src/assertions.ts",
            "export function assert(value) { if (!value) throw Error(); }",
            "primary",
        ),
        ("src/lib.rs", "pub fn assert_equal() {}\n#[cfg(test)]\nmod tests {}", "primary"),
        (
            "contest/attestation.py",
            "# source_role: test\ndef verify():\n    return True",
            "primary",
        ),
    ],
)
def test_roles_use_language_and_layout_conventions(path, content, role):
    assert source_role(path, content) == role
