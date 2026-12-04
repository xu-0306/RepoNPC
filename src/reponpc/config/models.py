"""Strict public configuration contract for ``reponpc.yml``.

The public YAML file is untrusted input. This module intentionally exposes a
sanitized error representation that omits rejected values.
"""

from __future__ import annotations

import re
from pathlib import Path, PurePosixPath
from typing import Annotated, Any, Literal
from urllib.parse import urlsplit

import yaml
from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    ValidationError,
    ValidationInfo,
    field_validator,
    model_validator,
)

from reponpc.i18n.languages import Locale as Locale

LocalizedText = dict[str, str]
CLAIM_ID_RE = re.compile(r"^[a-z][a-z0-9_-]{2,63}$")
HEX_COLOR_RE = re.compile(r"^#[0-9a-fA-F]{6}$")
CHARACTER_PACK_ID_RE = re.compile(r"^[a-z][a-z0-9]*(?:[._/-][a-z0-9]+)*$")
CHARACTER_OPTION_ID_RE = re.compile(r"^[a-z][a-z0-9_]{0,63}$")
GITHUB_LOGIN_RE = re.compile(r"^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$")
MAX_CONFIG_BYTES = 1024 * 1024
DEFAULT_INCLUDE_PATTERNS = ("**",)
# Frozen to the historical guided preset, even if manifest conventions change.
_LEGACY_DEFAULT_INCLUDE_PATTERNS = (
    "*.md",
    "*.markdown",
    "docs/**",
    "src/**",
    "apps/**",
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
    "*.c",
    "*.cc",
    "*.cpp",
    "*.cs",
    "*.css",
    "*.go",
    "*.h",
    "*.hpp",
    "*.html",
    "*.java",
    "*.js",
    "*.jsx",
    "*.kt",
    "*.kts",
    "*.php",
    "*.py",
    "*.rb",
    "*.rs",
    "*.sh",
    "*.sql",
    "*.swift",
    "*.ts",
    "*.tsx",
    "*.vue",
    "*.ps1",
    "*.bat",
    "*.cmd",
)
SECRET_KEY_PARTS = (
    "api_key",
    "apikey",
    "password",
    "secret",
    "token",
    "credential",
    "private_url",
)


class StrictModel(BaseModel):
    """Base for versioned public structures: unknown keys always fail."""

    model_config = ConfigDict(extra="forbid", frozen=True, str_strip_whitespace=True)


class ConfigIssue(StrictModel):
    path: str
    code: str
    message: str


class ConfigValidationError(ValueError):
    """Safe configuration failure that never contains rejected values."""

    def __init__(self, issues: list[ConfigIssue]) -> None:
        self.issues = tuple(issues)
        super().__init__("public configuration is invalid")


def _localized(
    value: LocalizedText, supported: tuple[Locale, ...], path: str, *, optional: bool = False
) -> None:
    expected = set(supported)
    actual = set(value)
    if actual != expected:
        missing = sorted(expected - actual)
        extra = sorted(actual - expected)
        raise ValueError(f"{path} locale keys mismatch; missing={missing}, extra={extra}")
    if not optional and any(not text for text in value.values()):
        raise ValueError(f"{path} localized values must be non-empty")


def _https_url(value: str | None) -> str | None:
    if value is None:
        return None
    parsed = urlsplit(value)
    localhost = parsed.hostname in {"localhost", "127.0.0.1", "::1"}
    if not parsed.netloc or parsed.username or parsed.password:
        raise ValueError("URL must be absolute and must not contain credentials")
    if parsed.scheme != "https" and not (parsed.scheme == "http" and localhost):
        raise ValueError("URL must use HTTPS")
    return value


def _relative_pattern(value: str) -> str:
    if not value or "\\" in value or value.startswith("/"):
        raise ValueError("path pattern must be a repository-relative POSIX path")
    parts = PurePosixPath(value).parts
    if ".." in parts or "." in parts:
        raise ValueError("path pattern must not traverse parent/current directories")
    return value


def _reject_secret_keys(value: Any, path: tuple[str, ...] = ()) -> None:
    if isinstance(value, dict):
        for raw_key, nested in value.items():
            key = str(raw_key).casefold().replace("-", "_")
            if any(part in key for part in SECRET_KEY_PARTS):
                location = ".".join((*path, str(raw_key)))
                raise ConfigValidationError(
                    [
                        ConfigIssue(
                            path=location,
                            code="secret_field",
                            message="secrets are not allowed",
                        )
                    ]
                )
            _reject_secret_keys(nested, (*path, str(raw_key)))
    elif isinstance(value, list):
        for index, nested in enumerate(value):
            _reject_secret_keys(nested, (*path, str(index)))


class LocalesConfig(StrictModel):
    default: Locale
    supported: tuple[Locale, ...]

    @model_validator(mode="after")
    def validate_supported(self) -> LocalesConfig:
        if not self.supported:
            raise ValueError("supported locales must not be empty")
        if len(self.supported) != len(set(self.supported)):
            raise ValueError("supported locales must be unique")
        if self.default not in self.supported:
            raise ValueError("default locale must be supported")
        return self


class LocalizedLink(StrictModel):
    label: LocalizedText
    url: str

    _validate_url = field_validator("url")(_https_url)


class ProfileConfig(StrictModel):
    display_name: Annotated[str, Field(min_length=1, max_length=80)]
    github_login: str
    aliases: Annotated[
        tuple[Annotated[str, Field(min_length=1, max_length=80)], ...], Field(max_length=12)
    ] = ()
    headline: LocalizedText
    bio: LocalizedText
    location: Annotated[str | None, Field(max_length=120)] = None
    avatar_url: str | None = None
    links: tuple[LocalizedLink, ...] = ()
    greeting: LocalizedText
    suggested_questions: dict[str, tuple[str, ...]]

    _validate_avatar = field_validator("avatar_url")(_https_url)

    @field_validator("github_login")
    @classmethod
    def validate_github_login(cls, value: str) -> str:
        if not GITHUB_LOGIN_RE.fullmatch(value):
            raise ValueError("GitHub login is invalid")
        return value

    @field_validator("aliases")
    @classmethod
    def validate_aliases(cls, values: tuple[str, ...]) -> tuple[str, ...]:
        if len({value.casefold() for value in values}) != len(values):
            raise ValueError("profile aliases must be unique")
        return values


class ClaimConfig(StrictModel):
    id: str
    kind: Literal["role", "responsibility", "achievement", "context"]
    statement: LocalizedText

    @field_validator("id")
    @classmethod
    def validate_id(cls, value: str) -> str:
        if not CLAIM_ID_RE.fullmatch(value):
            raise ValueError("claim ID has an invalid format")
        return value


class RepositoryConfig(StrictModel):
    slug: str
    enabled: bool = True
    ref: str | None = None
    role: LocalizedText
    summary: LocalizedText
    tags: tuple[Annotated[str, Field(min_length=1, max_length=64)], ...] = Field(
        default=(), max_length=100
    )
    demo_url: str | None = None
    include: tuple[str, ...] = DEFAULT_INCLUDE_PATTERNS
    exclude: tuple[str, ...] = ()
    claims: tuple[ClaimConfig, ...] = ()

    _validate_demo = field_validator("demo_url")(_https_url)

    @field_validator("slug")
    @classmethod
    def validate_slug(cls, value: str) -> str:
        parts = value.split("/")
        if len(parts) != 2 or any(not part or part in {".", ".."} for part in parts):
            raise ValueError("repository slug must be owner/name")
        return value

    @field_validator("include", "exclude")
    @classmethod
    def validate_patterns(cls, values: tuple[str, ...]) -> tuple[str, ...]:
        return tuple(_relative_pattern(value) for value in values)


def upgrade_legacy_include(patterns: tuple[str, ...]) -> tuple[str, ...]:
    if {pattern.strip() for pattern in patterns} == set(_LEGACY_DEFAULT_INCLUDE_PATTERNS):
        return DEFAULT_INCLUDE_PATTERNS
    return patterns


class BuiltinCharacterPackConfig(StrictModel):
    """Select one versioned built-in pack without encoding a species taxonomy."""

    pack_id: Annotated[str, Field(min_length=1, max_length=128)]
    pack_version: Annotated[int, Field(ge=1)]
    options: Annotated[dict[str, str], Field(max_length=32)] = Field(default_factory=dict)

    @field_validator("pack_id")
    @classmethod
    def validate_pack_id(cls, value: str) -> str:
        if not CHARACTER_PACK_ID_RE.fullmatch(value):
            raise ValueError("character pack ID is invalid")
        return value

    @field_validator("options")
    @classmethod
    def validate_option_shape(cls, value: dict[str, str]) -> dict[str, str]:
        if any(not CHARACTER_OPTION_ID_RE.fullmatch(key) for key in value):
            raise ValueError("character option ID is invalid")
        if any(not option or len(option) > 128 for option in value.values()):
            raise ValueError("character option value is invalid")
        return value


class CustomCharacterConfig(StrictModel):
    sprite_path: str

    @field_validator("sprite_path")
    @classmethod
    def validate_sprite_path(cls, value: str) -> str:
        value = _relative_pattern(value)
        if not value.startswith("assets/character/") or not value.endswith(".png"):
            raise ValueError("custom sprite must be a PNG below assets/character/")
        if len(PurePosixPath(value).parts) != 3:
            raise ValueError("nested custom sprite paths are not allowed")
        return value


class CharacterAnimationConfig(StrictModel):
    frame_duration_ms: Annotated[int, Field(ge=80, le=1000)]
    movement: Literal["none", "subtle"]


class SceneFocusConfig(StrictModel):
    x: Annotated[int, Field(strict=True, ge=0, le=100)] = 50
    y: Annotated[int, Field(strict=True, ge=0, le=100)] = 50


def _default_color_scheme_id() -> str:
    from reponpc.scene.registry import DEFAULT_SCHEME_ID

    return DEFAULT_SCHEME_ID


class SceneConfig(StrictModel):
    color_scheme: Annotated[str, Field(min_length=1, max_length=64)] = Field(
        default_factory=_default_color_scheme_id
    )
    color_mode: Literal["system", "light", "dark"] = "system"
    visitor_mode_toggle: Annotated[bool, Field(strict=True)] = True
    visitor_scheme_choice: Annotated[bool, Field(strict=True)] = True
    accent: str | None = None
    background_path: str | None = None
    background_scaling: Literal["smooth", "pixelated"] = "smooth"
    background_focus: SceneFocusConfig = Field(default_factory=SceneFocusConfig)
    background_dim: Literal["auto", "none", "low", "medium", "high"] = "auto"

    @field_validator("color_scheme")
    @classmethod
    def validate_color_scheme(cls, value: str, info: ValidationInfo) -> str:
        from reponpc.scene.registry import default_scene_registry

        registry = (info.context or {}).get("scene_registry") or default_scene_registry()
        try:
            return registry.canonical_id(value)
        except KeyError:
            valid_ids = ", ".join(sorted(registry.schemes))
            raise ValueError(f"unknown color scheme; valid ids: {valid_ids}") from None

    @field_validator("accent")
    @classmethod
    def validate_accent(cls, value: str | None) -> str | None:
        if value is not None and not HEX_COLOR_RE.fullmatch(value):
            raise ValueError("accent must be a six-digit hexadecimal color")
        return value.lower() if value is not None else None

    @field_validator("background_path")
    @classmethod
    def validate_background_path(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = _relative_pattern(value)
        path = PurePosixPath(value)
        if (
            len(path.parts) != 3
            or path.parts[:2] != ("assets", "scene")
            or path.suffix not in {".png", ".webp"}
            or path.name in {".", ".."}
        ):
            raise ValueError("background must be a PNG or WebP directly below assets/scene/")
        return value


class CharacterConfig(StrictModel):
    mode: Literal["builtin", "custom"]
    revision: Annotated[int, Field(ge=0)]
    builtin: BuiltinCharacterPackConfig | None = None
    custom: CustomCharacterConfig | None = None
    animation: CharacterAnimationConfig
    scene: SceneConfig = Field(default_factory=SceneConfig)

    @model_validator(mode="after")
    def validate_mode(self) -> CharacterConfig:
        if self.mode == "builtin" and (self.builtin is None or self.custom is not None):
            raise ValueError("builtin mode requires builtin settings only")
        if self.mode == "custom" and (self.custom is None or self.builtin is not None):
            raise ValueError("custom mode requires custom settings only")
        return self


class CardAnimationConfig(StrictModel):
    enabled: bool
    frame_duration_ms: Annotated[int, Field(ge=80, le=1000)]


class CardThemeConfig(StrictModel):
    background: str
    panel: str
    text: str
    accent: str
    border: str

    @field_validator("background", "panel", "text", "accent", "border")
    @classmethod
    def validate_color(cls, value: str) -> str:
        if not HEX_COLOR_RE.fullmatch(value):
            raise ValueError("color must be a six-digit hexadecimal value")
        return value.lower()


class CardThemesConfig(StrictModel):
    light: CardThemeConfig
    dark: CardThemeConfig


class CardConfig(StrictModel):
    revision: Annotated[int, Field(ge=0)]
    call_to_action: LocalizedText
    show_repository_count: bool
    animation: CardAnimationConfig
    themes: CardThemesConfig


class ParserConfig(StrictModel):
    tree_sitter_languages: tuple[Literal["python", "javascript", "typescript", "go", "rust"], ...]


class ChunkingConfig(StrictModel):
    max_characters: Annotated[int, Field(gt=0, le=12000)]
    max_lines: Annotated[int, Field(gt=0, le=400)]
    fallback_overlap_lines: Annotated[int, Field(ge=0, le=40)]

    @model_validator(mode="after")
    def validate_overlap(self) -> ChunkingConfig:
        if self.fallback_overlap_lines >= self.max_lines:
            raise ValueError("fallback overlap must be smaller than max lines")
        return self


class RetrievalLimitsConfig(StrictModel):
    max_file_bytes: Annotated[int, Field(gt=0, le=16 * 1024 * 1024)]
    max_repository_text_bytes: Annotated[int, Field(gt=0, le=500 * 1024 * 1024)]
    max_corpus_text_bytes: Annotated[int, Field(gt=0, le=1024 * 1024 * 1024)]
    max_evidence_records: Annotated[int, Field(gt=0, le=100000)]


class EmbeddingConfig(StrictModel):
    # Prefix whitespace is part of the declared embedding identity (for
    # example ``query: ``).  The base model strips presentation fields, but
    # stripping here would silently change both index and runtime semantics.
    model_config = ConfigDict(extra="forbid", frozen=True, str_strip_whitespace=False)

    adapter: Literal["local_sentence_transformers", "openai_compatible", "ollama", "builtin_onnx"]
    model: Annotated[str, Field(min_length=1, max_length=200)]
    dimension: Annotated[int, Field(gt=0, le=65536)]
    normalized: Literal[True]
    query_prefix: Annotated[str, Field(max_length=64)]
    passage_prefix: Annotated[str, Field(max_length=64)]

    @model_validator(mode="after")
    def validate_builtin_identity(self) -> EmbeddingConfig:
        if self.adapter == "builtin_onnx":
            # The source pin lives in one trusted resource. Public YAML cannot
            # select another local model, revision or tokenizer behaviour.
            from reponpc.providers.builtin_artifacts import builtin_embedding_identity

            expected = builtin_embedding_identity()
            if (
                self.model != expected.model_id
                or self.dimension != expected.dimension
                or self.query_prefix != expected.query_prefix
                or self.passage_prefix != expected.passage_prefix
            ):
                raise ValueError("built-in embedding identity must match the pinned source")
        return self


class FusionConfig(StrictModel):
    rrf_k: Annotated[int, Field(gt=0, le=1000)]
    lexical_weight: Annotated[float, Field(ge=0)]
    vector_weight: Annotated[float, Field(ge=0)]
    candidate_count_per_channel: Annotated[int, Field(gt=0, le=100)]
    final_context_records: Annotated[int, Field(gt=0, le=20)]
    max_records_per_repository: Annotated[int, Field(gt=0, le=20)]

    @model_validator(mode="after")
    def validate_weights(self) -> FusionConfig:
        if self.lexical_weight == 0 and self.vector_weight == 0:
            raise ValueError("at least one retrieval channel weight must be positive")
        return self


class SourceWeightsConfig(StrictModel):
    owner_assertions: Annotated[float, Field(ge=0)]
    repository_metadata: Annotated[float, Field(ge=0)]
    documentation: Annotated[float, Field(ge=0)]
    source_code: Annotated[float, Field(ge=0)]


class RetrievalConfig(StrictModel):
    enabled_sources: tuple[
        Literal["owner_assertions", "repository_metadata", "documentation", "source_code"], ...
    ]
    parsers: ParserConfig
    chunking: ChunkingConfig
    limits: RetrievalLimitsConfig
    embedding: EmbeddingConfig
    fusion: FusionConfig
    source_weights: SourceWeightsConfig


class PublicConfig(StrictModel):
    schema_version: Literal[1]
    locales: LocalesConfig
    profile: ProfileConfig
    repositories: tuple[RepositoryConfig, ...]
    character: CharacterConfig
    card: CardConfig
    retrieval: RetrievalConfig

    @model_validator(mode="after")
    def validate_cross_field_contracts(self) -> PublicConfig:
        supported = self.locales.supported
        _localized(self.profile.headline, supported, "profile.headline")
        _localized(self.profile.bio, supported, "profile.bio", optional=True)
        _localized(self.profile.greeting, supported, "profile.greeting")
        if set(self.profile.suggested_questions) != set(supported):
            raise ValueError("profile.suggested_questions locale keys mismatch")
        for questions in self.profile.suggested_questions.values():
            if not questions or any(not question for question in questions):
                raise ValueError("profile.suggested_questions must be non-empty")
        for link in self.profile.links:
            _localized(link.label, supported, "profile.links.label")
        _localized(self.card.call_to_action, supported, "card.call_to_action")

        slugs = [repository.slug for repository in self.repositories]
        if len(slugs) != len(set(slugs)):
            raise ValueError("repository slugs must be unique")
        claim_ids: list[str] = []
        for repository in self.repositories:
            _localized(repository.role, supported, f"repositories.{repository.slug}.role")
            _localized(repository.summary, supported, f"repositories.{repository.slug}.summary")
            for claim in repository.claims:
                _localized(claim.statement, supported, f"claims.{claim.id}.statement")
                claim_ids.append(claim.id)
        if len(claim_ids) != len(set(claim_ids)):
            duplicates = {identifier for identifier in claim_ids if claim_ids.count(identifier) > 1}
            repositories = sorted(
                repository.slug
                for repository in self.repositories
                if any(claim.id in duplicates for claim in repository.claims)
            )
            raise ValueError(
                "owner claim IDs must be globally unique; check repositories: "
                + ", ".join(repositories)
            )
        return self


def _safe_issues(exc: ValidationError) -> list[ConfigIssue]:
    return [
        ConfigIssue(
            path=".".join(str(item) for item in error["loc"]) or "$",
            code=str(error["type"]),
            message=str(error["msg"]),
        )
        for error in exc.errors(include_url=False, include_context=False, include_input=False)
    ]


def validate_public_config(data: Any) -> PublicConfig:
    """Validate decoded YAML data and return an immutable public configuration."""

    from reponpc.scene.registry import default_scene_registry

    scene_registry = default_scene_registry()
    _reject_secret_keys(data)
    try:
        config = PublicConfig.model_validate(data, context={"scene_registry": scene_registry})
    except ValidationError as exc:
        raise ConfigValidationError(_safe_issues(exc)) from None
    if config.character.builtin is not None:
        # Import lazily so the generic configuration models do not own the
        # finite built-in catalog. The pack registry remains the one source of
        # truth for pack-local options and rendering capabilities.
        from reponpc.cards.sprite_composer import SpriteComposerError, validate_builtin_pack

        try:
            validate_builtin_pack(config.character.builtin)
        except SpriteComposerError as exc:
            suffix = f".options.{exc.field}" if exc.field else ""
            raise ConfigValidationError(
                [
                    ConfigIssue(
                        path=f"character.builtin{suffix}",
                        code=exc.code.lower(),
                        message="built-in character pack configuration is invalid",
                    )
                ]
            ) from None
    return config


def load_public_config(path: str | Path, *, max_bytes: int = MAX_CONFIG_BYTES) -> PublicConfig:
    """Load bounded UTF-8 YAML without accepting aliases or custom objects."""

    config_path = Path(path)
    return parse_public_config_bytes(config_path.read_bytes(), max_bytes=max_bytes)


def parse_public_config_bytes(raw: bytes, *, max_bytes: int = MAX_CONFIG_BYTES) -> PublicConfig:
    """Parse bounded untrusted configuration bytes without filesystem side effects."""

    if len(raw) > max_bytes:
        raise ConfigValidationError(
            [
                ConfigIssue(
                    path="$",
                    code="file_too_large",
                    message="configuration exceeds size limit",
                )
            ]
        )
    try:
        text = raw.decode("utf-8")
    except UnicodeDecodeError:
        raise ConfigValidationError(
            [ConfigIssue(path="$", code="invalid_encoding", message="configuration must be UTF-8")]
        ) from None
    try:
        data = yaml.safe_load(text)
    except yaml.YAMLError:
        raise ConfigValidationError(
            [ConfigIssue(path="$", code="invalid_yaml", message="configuration is not valid YAML")]
        ) from None
    return validate_public_config(data)
