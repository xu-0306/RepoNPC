"""Root package-manager conventions shared by collection and source roles."""

from fnmatch import fnmatchcase

SOURCE_POLICY_VERSION = "source-policy-v2-package-manifests"
DEPENDENCY_MANIFEST_PATTERNS = (
    "pyproject.toml",
    "package.json",
    "Cargo.toml",
    "go.mod",
    "requirements*.txt",
    "requirements*.in",
    "Pipfile",
    "setup.py",
    "setup.cfg",
    "Gemfile",
    "composer.json",
    "pom.xml",
    "build.gradle",
    "build.gradle.kts",
    "settings.gradle",
    "settings.gradle.kts",
    "gradle.properties",
    "mix.exs",
    "pubspec.yaml",
    "Package.swift",
    "*.csproj",
    "*.fsproj",
    "*.vbproj",
)


def is_dependency_manifest(path: str) -> bool:
    # Root scope avoids treating documentation/examples with these names as package facts.
    return "/" not in path and any(
        fnmatchcase(path.casefold(), pattern.casefold()) for pattern in DEPENDENCY_MANIFEST_PATTERNS
    )
