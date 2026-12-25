import { adminCopy, adminTemplate, copyFor } from "../../i18n/adminChrome";
import type { ReactNode } from "react";

import {
  isLanguageTag,
  LANGUAGES,
  chromeLocale,
  type LanguageTag as Locale,
} from "../../i18n/languages";
import { resolveLocaleIn } from "../../i18n/initialLocale";
import { ANALYSIS_LOCALES } from "../../i18n/plan";
import type { AnalysisSelectionView } from "./analysisSelection";
import type { AdminPreview, AdminValidation } from "./AdminWorkspace";
import type { TranslateProfile } from "./profileTranslation";
import type { GuidedFieldError } from "./guidedValidation";
import type { ContributionFeedback } from "./contributionFailures";

export type LocalizedText = Record<Locale, string>;
export interface SiteLocales {
  default: Locale;
  supported: Locale[];
}

export function localizedFor(
  supported: readonly Locale[],
  value = "",
): LocalizedText {
  return Object.fromEntries(
    supported.map((tag) => [tag, value]),
  ) as LocalizedText;
}

export function localizedTags(value: LocalizedText): Locale[] {
  return Object.keys(value).filter(isLanguageTag);
}

export function parseSiteLocales(
  value: unknown,
  legacyKeys?: unknown,
): SiteLocales | null {
  if (value === undefined && isRecord(legacyKeys)) {
    const supported = Object.keys(legacyKeys);
    if (supported.length && supported.every(isLanguageTag))
      return { default: supported[0], supported };
  }
  if (
    !isRecord(value) ||
    !isLanguageTag(value.default) ||
    !Array.isArray(value.supported)
  )
    return null;
  const supported = value.supported;
  if (
    !supported.length ||
    supported.length > LANGUAGES.length ||
    !supported.every(isLanguageTag) ||
    new Set(supported).size !== supported.length ||
    !supported.includes(value.default)
  )
    return null;
  return { default: value.default, supported: [...supported] };
}

const AI_STEPS: readonly GuidedStep[] = [
  "models",
  "repositories",
  "analysis",
  "contributions",
  "profile",
];
const MANUAL_STEPS: readonly GuidedStep[] = [
  "repositories",
  "contributions",
  "profile",
];

export function onboardingProgress(state: GuidedOnboardingState) {
  const steps = state.route === "manual" ? MANUAL_STEPS : AI_STEPS;
  const index = steps.indexOf(state.step);
  const completed = state.step === "draft" ? steps.length : Math.max(0, index);
  const current =
    state.step === "draft" ? steps.length : Math.max(0, index + 1);
  return { steps, completed, current, total: steps.length };
}

export interface RepositoryMetadata {
  slug: string;
  name: string;
  description: string | null;
  primary_language: string | null;
  default_branch: string;
  is_fork: boolean;
  is_archived: boolean;
  updated_at: string | null;
  html_url: string;
  size_kb?: number | null;
  topics?: string[];
}

export function formatRepositorySize(sizeKb: number | null | undefined) {
  if (sizeKb == null) return null;
  if (sizeKb < 1024) return `${sizeKb} KB`;
  const divisor = sizeKb < 1024 * 1024 ? 1024 : 1024 * 1024;
  const unit = divisor === 1024 ? "MB" : "GB";
  return `${(sizeKb / divisor).toFixed(1).replace(/\.0$/, "")} ${unit}`;
}

export interface RepositoryFact {
  evidence_class: "REPOSITORY_FACT";
  evidence_id: string;
  path: string;
  start_line: number | null;
  end_line: number | null;
  url: string;
}

export interface ModelInference {
  evidence_class: "MODEL_INFERENCE";
  title: Record<(typeof ANALYSIS_LOCALES)[number], string>;
  statement: Record<(typeof ANALYSIS_LOCALES)[number], string>;
  supporting_evidence_ids: string[];
}

export interface SuggestedClaim {
  id: string;
  kind: "role" | "responsibility" | "achievement" | "context";
  statement: LocalizedText;
}

export interface ContributionProposal {
  role: LocalizedText;
  summary: LocalizedText;
  tags?: string[];
  claims: SuggestedClaim[];
}

export interface ConfirmedContribution extends ContributionProposal {
  evidence_class: "OWNER_ASSERTION";
}

export interface GuidedProfile {
  displayName: string;
  githubLogin: string;
  aliasesText: string;
  headline: LocalizedText;
  bio: LocalizedText;
  greeting: LocalizedText;
}

export interface RepositoryAnalysis {
  repository: {
    slug: string;
    commit_sha: string;
    default_branch: string;
    html_url: string;
    description?: string | null;
    primary_language?: string | null;
    topics?: string[];
  };
  facts: RepositoryFact[];
  inferences: ModelInference[];
  skipped_summary: { count: number; reasons: string[] };
}

export type AnalysisStatus = "idle" | "running" | "complete" | "unavailable";

export interface GuidedRepository {
  metadata: RepositoryMetadata;
  ref: string | null;
  include: string[];
  exclude: string[];
  selected: boolean;
  confirmedSelectionFingerprint: string | null;
  analysisStatus: AnalysisStatus;
  analysis: RepositoryAnalysis | null;
  analysisErrorCode?: string;
  newAnalysisAvailable?: boolean;
  ownerStatement: string;
  proposal: ContributionProposal | null;
  proposalSource?: "manual" | "model";
  previousContribution: ContributionProposal | null;
  confirmedContribution: ConfirmedContribution | null;
}

export function normalizeGithubAccount(input: string): string | null {
  const value = input.trim();
  if (/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/.test(value))
    return value;
  try {
    const url = new URL(value.includes("://") ? value : `https://${value}`);
    if (
      url.protocol !== "https:" ||
      !["github.com", "www.github.com"].includes(url.hostname) ||
      url.username ||
      url.password ||
      url.port ||
      url.search ||
      url.hash
    )
      return null;
    return (
      /^\/([A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?)\/?$/.exec(
        url.pathname,
      )?.[1] ?? null
    );
  } catch {
    return null;
  }
}

export type GuidedStep =
  | "intro"
  | "models"
  | "repositories"
  | "analysis"
  | "contributions"
  | "profile"
  | "draft";

export interface GuidedOnboardingState {
  step: GuidedStep;
  mode: "guided" | "advanced";
  githubAccount: string;
  discoveryPage: number;
  discoveryHasMore: boolean;
  repositories: GuidedRepository[];
  selectionConfirmed: boolean;
  // The owner-written text offered to every project that has no statement yet.
  // It lives here, not in the field, so it survives leaving and re-entering the step.
  sharedStatement: string;
  // Owner-written role name per site language; new suggestions use it as the role.
  sharedRole: Partial<Record<Locale, string>>;
  profile: GuidedProfile;
  locales: SiteLocales;
  profileConfirmed: boolean;
  modelsConfigured: boolean;
  modelSetupReturn?: {
    step: GuidedStep;
    mode: "guided" | "advanced";
    route: "ai" | "manual";
  };
  route: "ai" | "manual";
  rawYamlHasUnmappedChanges: boolean;
  syncedDraftDigest?: string;
}

export type GuidedOnboardingAction =
  | { type: "START" }
  | { type: "START_AI" }
  | { type: "OPEN_PUBLICATION_MODEL_SETUP" }
  | { type: "START_MANUAL" }
  | { type: "COMPLETE_MODEL_SETUP" }
  | { type: "SET_MODELS_CONFIGURED"; value: boolean }
  | { type: "SET_ACCOUNT"; account: string }
  | {
      type: "MERGE_REPOSITORIES";
      repositories: RepositoryMetadata[];
      page: number;
      hasMore: boolean;
    }
  | { type: "ADD_REPOSITORY"; repository: RepositoryMetadata }
  | { type: "TOGGLE_REPOSITORY"; slug: string }
  | {
      type: "SET_REPOSITORY_OPTIONS";
      slug: string;
      ref: string | null;
      include: string[];
      exclude: string[];
    }
  | { type: "CONFIRM_SELECTION" }
  | { type: "GO_BACK" }
  | { type: "ANALYSIS_STARTED"; slug: string }
  | { type: "ANALYSIS_COMPLETED"; slug: string; analysis: RepositoryAnalysis }
  | { type: "ANALYSIS_UNAVAILABLE"; slug: string; errorCode?: string }
  | { type: "CONTINUE_TO_CONTRIBUTIONS" }
  | { type: "SET_OWNER_STATEMENT"; slug: string; statement: string }
  | { type: "SET_SHARED_STATEMENT"; statement: string }
  | { type: "SET_SHARED_ROLE"; locale: Locale; role: string }
  | { type: "APPLY_DEFAULT_OWNER_STATEMENT"; statement: string }
  | { type: "BEGIN_MANUAL_CONTRIBUTION"; slug: string }
  | { type: "OPEN_CLAIM_EDITOR"; slug: string; kind: SuggestedClaim["kind"] }
  | { type: "EDIT_CONFIRMED_CONTRIBUTION"; slug: string }
  | { type: "RESTORE_PREVIOUS_CONTRIBUTION"; slug: string }
  | {
      type: "SET_CONTRIBUTION_PROPOSAL";
      slug: string;
      originalStatement: string;
      proposal: ContributionProposal;
      source?: "manual" | "model";
    }
  | {
      type: "CONFIRM_CONTRIBUTION";
      slug: string;
      contribution: ContributionProposal;
    }
  | { type: "REJECT_CONTRIBUTION"; slug: string }
  | { type: "CONTINUE_TO_PROFILE" }
  | { type: "SET_PROFILE"; profile: GuidedProfile }
  | { type: "SET_LOCALES"; locales: SiteLocales }
  | { type: "CONFIRM_PROFILE" }
  | { type: "DRAFT_READY"; syncedDraftDigest?: string }
  | { type: "SET_MODE"; mode: "guided" | "advanced" }
  | {
      type: "MARK_RAW_YAML_UNMAPPED";
      value: boolean;
      syncedDraftDigest?: string;
    }
  | { type: "RESTORE_DRAFT"; state: GuidedOnboardingState }
  | { type: "RESET" };

export interface GuidedOnboardingViewProps {
  locale: Locale;
  draft: string;
  cardPreview?: AdminPreview | null;
  validation: AdminValidation | null;
  onOpenPublication: () => void;
  state: GuidedOnboardingState;
  busy: boolean;
  contributionPendingSlug?: string | null;
  contributionBatch?: { done: number; total: number; retry?: number } | null;
  contributionFeedback?: ContributionFeedback;
  contributionModelLabel?: (
    profileId: string | undefined,
  ) => string | undefined;
  errorCode: string;
  errorFields?: GuidedFieldError[];
  batchAnalysisView?: ReactNode;
  analysisCleanup?: ReactNode;
  analysisRunTimes?: ReadonlyMap<
    string,
    import("./analysisRunTimes").AnalysisRunTime
  >;
  batchAnalysisTerminal?: boolean;
  batchAnalysisActive?: boolean;
  batchStatus?: import("./BatchAnalysisPanel").BatchJobStatus | null;
  batchCanCreate?: boolean;
  batchCreatePending?: boolean;
  batchPreflight?: import("./BatchAnalysisPanel").BatchPreflightState;
  batchActions?: import("./BatchAnalysisPanel").BatchActionState;
  completedSingleAnalysisSlug?: string | null;
  modelSetupView?: ReactNode;
  modelSetupReturn?: boolean;
  analysisSelection: AnalysisSelectionView | null;
  analysisSelectionPending: boolean;
  onAction: (action: GuidedOnboardingAction) => void;
  onDiscover: (account: string, page: number) => void;
  onResolve: (repository: string, ref: string | null) => void;
  onAnalyze: (slug: string) => void;
  onCreateBatch?: () => void;
  onRefreshAnalysisSelection: () => void;
  onSuggestContribution: (slug: string) => void;
  onSuggestAllContributions?: () => void;
  onTranslateProfile?: TranslateProfile;
  onCreateDraft: () => void;
  onCopyDraft: () => void;
  onDownloadDraft: () => void;
}

interface PersistedRepository {
  slug: string;
  metadata: RepositoryMetadata;
  ref: string | null;
  include: string[];
  exclude: string[];
  ownerStatement: string;
  confirmedContribution: ConfirmedContribution | null;
}

interface PersistedGuidedOnboarding {
  version: 1;
  step: GuidedStep;
  githubAccount: string;
  discoveryPage: number;
  discoveryHasMore: boolean;
  selectionConfirmed: boolean;
  profile: GuidedProfile;
  locales: SiteLocales;
  profileConfirmed: boolean;
  modelsConfigured?: boolean;
  route?: "ai" | "manual";
  sharedStatement?: string;
  sharedRole?: Partial<Record<Locale, string>>;
  rawYamlHasUnmappedChanges?: boolean;
  syncedDraftDigest?: string;
  repositories: PersistedRepository[];
}

/** Compact deterministic fingerprint for matching a cached YAML draft to guided state. */
export function draftContentDigest(content: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let index = 0; index < content.length; index += 1) {
    const code = content.charCodeAt(index);
    h1 = Math.imul(h1 ^ code, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (code + index), 0x85ebca6b) >>> 0;
  }
  return `${content.length}:${h1.toString(16).padStart(8, "0")}${h2.toString(16).padStart(8, "0")}`;
}

const LEGACY_DEFAULT_INCLUDE_PATTERNS = new Set([
  "*.md",
  "*.markdown",
  "docs/**",
  "src/**",
  "apps/**",
  "pyproject.toml",
  "package.json",
  "Cargo.toml",
]);

const BLOCK_SCALAR_HEADER_RE =
  /^( *)(?:-\s+|[^:\n]+:\s*)[|>](?:[+-]\d?|\d[+-]?)?\s*$/;

/** Detects real YAML comments while ignoring `#` inside quotes, block scalars, or tokens like `C#`. */
export function hasYamlComment(content: string): boolean {
  let inSingleQuote = false;
  let inDoubleQuote = false;
  let blockParentIndent: number | null = null;
  for (const rawLine of content.split(/\r?\n/)) {
    if (blockParentIndent !== null) {
      if (!rawLine.trim()) continue;
      const indent = rawLine.length - rawLine.trimStart().length;
      if (indent > blockParentIndent) continue;
      blockParentIndent = null;
    }
    for (let index = 0; index < rawLine.length; index += 1) {
      const ch = rawLine[index];
      if (inSingleQuote) {
        if (ch === "'") {
          if (rawLine[index + 1] === "'") {
            index += 1;
          } else {
            inSingleQuote = false;
          }
        }
        continue;
      }
      if (inDoubleQuote) {
        if (ch === "\\") {
          index += 1;
        } else if (ch === '"') {
          inDoubleQuote = false;
        }
        continue;
      }
      if (ch === "'" || ch === '"') {
        // Quotes within plain text (e.g. I'm) cannot start a quoted scalar.
        let before = index - 1;
        while (before >= 0 && /\s/.test(rawLine[before])) before -= 1;
        if (
          before < 0 ||
          ":,[{".includes(rawLine[before]) ||
          (rawLine[before] === "-" && before < index - 1)
        ) {
          inSingleQuote = ch === "'";
          inDoubleQuote = ch === '"';
        }
      } else if (
        ch === "#" &&
        (index === 0 ||
          rawLine[index - 1] === " " ||
          rawLine[index - 1] === "\t")
      ) {
        return true;
      }
    }
    if (!inSingleQuote && !inDoubleQuote) {
      const blockMatch = BLOCK_SCALAR_HEADER_RE.exec(rawLine);
      if (blockMatch) {
        blockParentIndent = blockMatch[1].length;
      }
    }
  }
  return false;
}

export function hasDisabledRepositories(parsed: unknown): boolean {
  return (
    isRecord(parsed) &&
    Array.isArray(parsed.repositories) &&
    parsed.repositories.some((item) => isRecord(item) && item.enabled === false)
  );
}

export function hasUnmappedYamlFeatures(
  parsed: unknown,
  content: string,
): boolean {
  return hasYamlComment(content) || hasDisabledRepositories(parsed);
}

function sameStringArray(
  left: readonly string[],
  right: readonly string[],
): boolean {
  return (
    left.length === right.length &&
    left.every((value, index) => value === right[index])
  );
}

function sameLocalizedText(
  left: LocalizedText,
  right: LocalizedText,
  supported: readonly Locale[],
): boolean {
  return supported.every(
    (tag) => (left[tag] ?? "").trim() === (right[tag] ?? "").trim(),
  );
}

function nonEmptyTrimmedLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function canonicalIncludePatterns(patterns: readonly string[]): string[] {
  const trimmed = patterns.map((pattern) => pattern.trim()).filter(Boolean);
  if (trimmed.length === 0) return ["**"];
  const unique = new Set(trimmed);
  if (
    unique.size === LEGACY_DEFAULT_INCLUDE_PATTERNS.size &&
    Array.from(unique).every((pattern) =>
      LEGACY_DEFAULT_INCLUDE_PATTERNS.has(pattern),
    )
  ) {
    return ["**"];
  }
  return trimmed;
}

/**
 * Verifies that a validated config + raw YAML from the server only differs from
 * the current guided state in non-guided fields (such as appearance/scene or
 * canonical formatting/default include normalization), with no YAML comments,
 * disabled repositories, or diverged guided fields.
 */
export function storedConfigMatchesGuidedState(
  parsed: unknown,
  content: string,
  state: GuidedOnboardingState,
): boolean {
  if (hasUnmappedYamlFeatures(parsed, content)) return false;
  const mapped = guidedOnboardingFromConfig(parsed);
  if (!mapped) return false;
  if (
    mapped.locales.default !== state.locales.default ||
    !sameStringArray(mapped.locales.supported, state.locales.supported)
  ) {
    return false;
  }
  const supported = state.locales.supported;
  if (
    mapped.profile.displayName.trim() !== state.profile.displayName.trim() ||
    mapped.profile.githubLogin.trim() !== state.profile.githubLogin.trim() ||
    !sameStringArray(
      nonEmptyTrimmedLines(mapped.profile.aliasesText),
      nonEmptyTrimmedLines(state.profile.aliasesText),
    ) ||
    !sameLocalizedText(
      mapped.profile.headline,
      state.profile.headline,
      supported,
    ) ||
    !sameLocalizedText(mapped.profile.bio, state.profile.bio, supported) ||
    !sameLocalizedText(
      mapped.profile.greeting,
      state.profile.greeting,
      supported,
    )
  ) {
    return false;
  }
  const chosen = selectedRepositories(state);
  if (
    !state.selectionConfirmed ||
    chosen.length === 0 ||
    chosen.length !== mapped.repositories.length
  ) {
    return false;
  }
  for (let index = 0; index < chosen.length; index += 1) {
    const guided = chosen[index];
    const incoming = mapped.repositories[index];
    if (guided.metadata.slug !== incoming.metadata.slug) return false;
    if ((guided.ref?.trim() || null) !== (incoming.ref?.trim() || null)) {
      return false;
    }
    if (
      !sameStringArray(
        canonicalIncludePatterns(guided.include),
        canonicalIncludePatterns(incoming.include),
      ) ||
      !sameStringArray(
        guided.exclude.map((item) => item.trim()),
        incoming.exclude.map((item) => item.trim()),
      )
    ) {
      return false;
    }
    if (!guided.confirmedContribution || !incoming.confirmedContribution) {
      return false;
    }
    if (
      !sameLocalizedText(
        guided.confirmedContribution.role,
        incoming.confirmedContribution.role,
        supported,
      ) ||
      !sameLocalizedText(
        guided.confirmedContribution.summary,
        incoming.confirmedContribution.summary,
        supported,
      ) ||
      !sameStringArray(
        (guided.confirmedContribution.tags ?? []).map((tag) => tag.trim()),
        (incoming.confirmedContribution.tags ?? []).map((tag) => tag.trim()),
      )
    ) {
      return false;
    }
    if (
      guided.confirmedContribution.claims.length !==
      incoming.confirmedContribution.claims.length
    ) {
      return false;
    }
    for (
      let claimIndex = 0;
      claimIndex < guided.confirmedContribution.claims.length;
      claimIndex += 1
    ) {
      const guidedClaim = guided.confirmedContribution.claims[claimIndex];
      const incomingClaim = incoming.confirmedContribution.claims[claimIndex];
      if (
        guidedClaim.id.trim() !== incomingClaim.id.trim() ||
        guidedClaim.kind !== incomingClaim.kind ||
        !sameLocalizedText(
          guidedClaim.statement,
          incomingClaim.statement,
          supported,
        )
      ) {
        return false;
      }
    }
  }
  return true;
}

const STORAGE_LIMIT = 128 * 1024;
const STEPS: readonly GuidedStep[] = [
  "intro",
  "models",
  "repositories",
  "analysis",
  "contributions",
  "profile",
  "draft",
];

export function initialGuidedOnboardingState(
  hasExistingDraft = false,
  initialLocale = resolveLocaleIn(
    LANGUAGES.map(({ tag }) => tag),
    "zh-TW",
  ),
): GuidedOnboardingState {
  const supported = Array.from(new Set<Locale>([initialLocale, "en"]));
  return {
    locales: { default: initialLocale, supported },
    step: hasExistingDraft ? "draft" : "intro",
    mode: hasExistingDraft ? "advanced" : "guided",
    githubAccount: "",
    discoveryPage: 0,
    discoveryHasMore: false,
    repositories: [],
    selectionConfirmed: false,
    sharedStatement: "",
    sharedRole: {},
    profile: emptyGuidedProfile(supported),
    profileConfirmed: false,
    rawYamlHasUnmappedChanges: false,
    modelsConfigured: false,
    route: "ai",
  };
}

/** Maps a validated public config into the editable guided journey. */
export function guidedOnboardingFromConfig(
  value: unknown,
): GuidedOnboardingState | null {
  if (
    !isRecord(value) ||
    !isRecord(value.profile) ||
    !Array.isArray(value.repositories)
  ) {
    return null;
  }
  const profileValue = value.profile;
  const locales = parseSiteLocales(value.locales, profileValue.headline);
  if (!locales) return null;
  if (
    typeof profileValue.display_name !== "string" ||
    typeof profileValue.github_login !== "string"
  )
    return null;
  const headline = localizedText(profileValue.headline, locales.supported);
  const bio = localizedText(profileValue.bio, locales.supported);
  const greeting = localizedText(profileValue.greeting, locales.supported);
  if (!headline || !bio || !greeting) return null;

  const repositories: GuidedRepository[] = [];
  for (const item of value.repositories) {
    if (!isRecord(item) || typeof item.slug !== "string") return null;
    if (item.enabled === false) continue;
    const metadata = metadataFromConfig(item.slug);
    const role = localizedText(item.role, locales.supported);
    const summary = localizedText(item.summary, locales.supported);
    const claims = parseConfigClaims(item.claims, locales.supported);
    const tags = item.tags === undefined ? undefined : stringArray(item.tags);
    const include = stringArray(item.include);
    const exclude = stringArray(item.exclude);
    if (!role || !summary || !claims || !include || !exclude || tags === null)
      return null;
    const ref = item.ref === null || item.ref === undefined ? null : item.ref;
    if (typeof ref !== "string" && ref !== null) return null;
    repositories.push({
      metadata,
      ref,
      include,
      exclude,
      selected: true,
      confirmedSelectionFingerprint: selectionFingerprint({
        ref,
        include,
        exclude,
      }),
      analysisStatus: "idle",
      analysis: null,
      ownerStatement: summary[locales.default],
      proposal: cloneProposal({
        role,
        summary,
        claims,
        ...(tags ? { tags } : {}),
      }),
      proposalSource: "manual",
      previousContribution: null,
      confirmedContribution: {
        evidence_class: "OWNER_ASSERTION",
        role,
        summary,
        claims,
        ...(tags ? { tags } : {}),
      },
    });
  }
  if (repositories.length === 0) return null;
  return {
    locales,
    step: "profile",
    mode: "guided",
    githubAccount: profileValue.github_login,
    discoveryPage: 0,
    discoveryHasMore: false,
    repositories,
    selectionConfirmed: true,
    sharedStatement: "",
    sharedRole: {},
    profile: {
      displayName: profileValue.display_name,
      githubLogin: profileValue.github_login,
      aliasesText: Array.isArray(profileValue.aliases)
        ? profileValue.aliases.join("\n")
        : "",
      headline,
      bio,
      greeting,
    },
    profileConfirmed: false,
    rawYamlHasUnmappedChanges: false,
    modelsConfigured: false,
    route: "manual",
  };
}

export interface StoredAnalysisSelection {
  slug: string;
  ref: string | null;
  include: string[];
  exclude: string[];
}

export function guidedOnboardingFromAnalysisSelection(
  state: GuidedOnboardingState,
  selection: readonly StoredAnalysisSelection[],
): GuidedOnboardingState {
  return {
    ...state,
    step: "analysis",
    selectionConfirmed: true,
    repositories: selection.map(({ slug, ref, include, exclude }) => ({
      metadata: metadataFromConfig(slug),
      ref,
      include,
      exclude,
      selected: true,
      confirmedSelectionFingerprint: selectionFingerprint({
        ref,
        include,
        exclude,
      }),
      analysisStatus: "idle",
      analysis: null,
      ownerStatement: "",
      proposal: null,
      previousContribution: null,
      confirmedContribution: null,
    })),
  };
}

export function selectedRepositories(
  state: GuidedOnboardingState,
): GuidedRepository[] {
  return state.repositories.filter(
    (repository) => repository.selected && !repository.metadata.is_archived,
  );
}

export function selectionAlreadyAnalyzed(
  state: GuidedOnboardingState,
): boolean {
  const selected = selectedRepositories(state);
  return (
    selected.length > 0 &&
    selected.every(
      (repository) =>
        repository.analysisStatus === "complete" &&
        repository.analysis !== null &&
        repository.confirmedSelectionFingerprint ===
          selectionFingerprint(repository),
    )
  );
}

// Projects "generate all" may fill: the owner wrote a statement and nothing,
// proposed or confirmed, exists yet, so no owner edit is ever replaced.
export function contributionSuggestionTargets(
  state: GuidedOnboardingState,
): string[] {
  return selectedRepositories(state)
    .filter(
      (repository) =>
        repository.ownerStatement.trim() &&
        !repository.proposal &&
        !repository.confirmedContribution,
    )
    .map((repository) => repository.metadata.slug);
}

// The owner's shared role name wins over the model's, per language. With one
// project the field is hidden, so a stored value must not act.
export function withSharedRole(
  state: GuidedOnboardingState,
  proposal: ContributionProposal,
): ContributionProposal {
  if (selectedRepositories(state).length <= 1) return proposal;
  return {
    ...proposal,
    role: Object.fromEntries(
      Object.entries(proposal.role).map(([tag, role]) => [
        tag,
        state.sharedRole[tag as Locale]?.trim() || role,
      ]),
    ) as LocalizedText,
  };
}

export function guidedOnboardingReducer(
  state: GuidedOnboardingState,
  action: GuidedOnboardingAction,
): GuidedOnboardingState {
  if (
    state.modelSetupReturn &&
    state.step === "models" &&
    (action.type === "COMPLETE_MODEL_SETUP" ||
      action.type === "START_MANUAL" ||
      action.type === "GO_BACK")
  ) {
    if (action.type === "COMPLETE_MODEL_SETUP" && !state.modelsConfigured)
      throw new Error("ONBOARDING_MODELS_REQUIRED");
    return { ...state, ...state.modelSetupReturn, modelSetupReturn: undefined };
  }
  switch (action.type) {
    case "OPEN_PUBLICATION_MODEL_SETUP":
      return {
        ...state,
        step: "models",
        mode: "guided",
        route: "ai",
        modelSetupReturn: state.modelSetupReturn ?? {
          step: state.step,
          mode: state.mode,
          route: state.route,
        },
      };
    case "START":
      requireStep(state, "intro");
      return { ...state, step: "repositories", mode: "guided", route: "ai" };
    case "START_AI":
      requireStep(state, "intro");
      return { ...state, step: "models", mode: "guided", route: "ai" };
    case "START_MANUAL":
      if (state.step !== "intro" && state.step !== "models") {
        throw new Error("ONBOARDING_ILLEGAL_TRANSITION");
      }
      return {
        ...state,
        step: "repositories",
        mode: "guided",
        route: "manual",
      };
    case "COMPLETE_MODEL_SETUP":
      requireStep(state, "models");
      if (!state.modelsConfigured)
        throw new Error("ONBOARDING_MODELS_REQUIRED");
      return { ...state, step: "repositories" };
    case "SET_MODELS_CONFIGURED":
      return { ...state, modelsConfigured: action.value };
    case "SET_ACCOUNT": {
      requireUnconfirmedSelection(state);
      if (action.account && normalizeGithubAccount(action.account) === null)
        throw new Error("ONBOARDING_INVALID_ACCOUNT");
      const account = normalizeGithubAccount(action.account) ?? "";
      if (state.githubAccount === account) return state;
      return {
        ...state,
        githubAccount: account,
        profile: {
          ...state.profile,
          githubLogin:
            !state.profile.githubLogin ||
            state.profile.githubLogin === state.githubAccount
              ? account
              : state.profile.githubLogin,
        },
        discoveryPage: 0,
        discoveryHasMore: true,
      };
    }
    case "MERGE_REPOSITORIES":
      requireUnconfirmedSelection(state);
      return {
        ...state,
        repositories: mergeRepositories(
          state.repositories,
          action.repositories,
        ),
        discoveryPage: action.page,
        discoveryHasMore: action.hasMore,
      };
    case "ADD_REPOSITORY":
      requireUnconfirmedSelection(state);
      return {
        ...state,
        repositories: mergeRepositories(state.repositories, [
          action.repository,
        ]),
      };
    case "TOGGLE_REPOSITORY":
      requireUnconfirmedSelection(state);
      return updateRepository(state, action.slug, (repository) => ({
        ...repository,
        selected: !repository.metadata.is_archived && !repository.selected,
      }));
    case "SET_REPOSITORY_OPTIONS":
      requireUnconfirmedSelection(state);
      return updateRepository(state, action.slug, (repository) => ({
        ...repository,
        ref: action.ref,
        include: [...action.include],
        exclude: [...action.exclude],
      }));
    case "CONFIRM_SELECTION":
      requireStep(state, "repositories");
      if (selectedRepositories(state).length === 0) {
        throw new Error("ONBOARDING_SELECTION_REQUIRED");
      }
      return {
        ...state,
        step: state.route === "manual" ? "contributions" : "analysis",
        selectionConfirmed: true,
        repositories: state.repositories.map((repository) => {
          const selected =
            repository.selected && !repository.metadata.is_archived;
          const nextFingerprint = selected
            ? selectionFingerprint(repository)
            : null;
          if (
            selected === repository.selected &&
            nextFingerprint === repository.confirmedSelectionFingerprint
          ) {
            return repository;
          }
          return {
            ...repository,
            selected,
            confirmedSelectionFingerprint: nextFingerprint,
            analysisStatus: "idle",
            analysis: null,
            ownerStatement: "",
            proposalSource: "manual",
            proposal: null,
            previousContribution: null,
            confirmedContribution: null,
          };
        }),
      };
    case "GO_BACK":
      switch (state.step) {
        case "repositories":
          return { ...state, step: "intro" };
        case "models":
          return { ...state, step: "intro" };
        case "analysis":
          return {
            ...state,
            step: "repositories",
            selectionConfirmed: false,
          };
        case "contributions":
          return {
            ...state,
            step: state.route === "manual" ? "repositories" : "analysis",
            selectionConfirmed:
              state.route === "manual" ? false : state.selectionConfirmed,
          };
        case "profile":
          return { ...state, step: "contributions", profileConfirmed: false };
        case "draft":
          return { ...state, step: "profile", profileConfirmed: false };
        case "intro":
          throw new Error("ONBOARDING_ILLEGAL_TRANSITION");
      }
      throw new Error("ONBOARDING_ILLEGAL_TRANSITION");
    case "ANALYSIS_STARTED":
      requireStep(state, "analysis");
      return updateSelectedRepository(state, action.slug, (repository) => ({
        ...repository,
        analysisStatus: "running",
        analysis: null,
        analysisErrorCode: undefined,
      }));
    case "ANALYSIS_COMPLETED":
      requireStep(state, "analysis");
      if (action.analysis.repository.slug !== action.slug) {
        throw new Error("ONBOARDING_ANALYSIS_SLUG_MISMATCH");
      }
      return updateSelectedRepository(state, action.slug, (repository) => ({
        ...repository,
        analysisStatus: "complete",
        analysis: action.analysis,
        newAnalysisAvailable: Boolean(repository.confirmedContribution),
        analysisErrorCode: undefined,
      }));
    case "ANALYSIS_UNAVAILABLE":
      requireStep(state, "analysis");
      return updateSelectedRepository(state, action.slug, (repository) => ({
        ...repository,
        analysisStatus: "unavailable",
        analysis: null,
        analysisErrorCode: action.errorCode,
      }));
    case "CONTINUE_TO_CONTRIBUTIONS":
      requireStep(state, "analysis");
      if (
        selectedRepositories(state).some(
          (repository) => repository.analysisStatus === "running",
        )
      ) {
        throw new Error("ONBOARDING_ANALYSIS_IN_PROGRESS");
      }
      return { ...state, step: "contributions" };
    case "SET_OWNER_STATEMENT":
      requireStep(state, "contributions");
      return updateSelectedRepository(state, action.slug, (repository) => {
        const editableProposal =
          repository.proposal ??
          (repository.confirmedContribution
            ? cloneProposal(repository.confirmedContribution)
            : null);
        return {
          ...repository,
          ownerStatement: action.statement,
          // Changing the source assertion invalidates confirmation, but the
          // owner's prior editable wording remains available for revision.
          proposal: editableProposal,
          previousContribution:
            repository.previousContribution ??
            (repository.confirmedContribution
              ? cloneProposal(repository.confirmedContribution)
              : null),
          confirmedContribution: null,
        };
      });
    case "SET_SHARED_STATEMENT":
      requireStep(state, "contributions");
      return { ...state, sharedStatement: action.statement };
    case "SET_SHARED_ROLE":
      requireStep(state, "contributions");
      return {
        ...state,
        sharedRole: { ...state.sharedRole, [action.locale]: action.role },
      };
    case "APPLY_DEFAULT_OWNER_STATEMENT": {
      requireStep(state, "contributions");
      // The owner wrote this text; it only fills projects that are still empty.
      const statement = action.statement.trim();
      if (!statement) throw new Error("ONBOARDING_OWNER_STATEMENT_REQUIRED");
      const targets = new Set(
        selectedRepositories(state)
          .filter((repository) => !repository.ownerStatement.trim())
          .map((repository) => repository.metadata.slug),
      );
      return {
        ...state,
        repositories: state.repositories.map((repository) =>
          targets.has(repository.metadata.slug)
            ? { ...repository, ownerStatement: statement }
            : repository,
        ),
      };
    }
    case "BEGIN_MANUAL_CONTRIBUTION":
      requireStep(state, "contributions");
      return updateSelectedRepository(state, action.slug, (repository) => {
        if (!repository.ownerStatement.trim()) {
          throw new Error("ONBOARDING_OWNER_STATEMENT_REQUIRED");
        }
        return {
          ...repository,
          proposalSource: "manual",
          proposal: {
            role: localizedFor(state.locales.supported),
            summary: localizedFor(state.locales.supported),
            claims: [],
          },
          previousContribution: repository.confirmedContribution
            ? cloneProposal(repository.confirmedContribution)
            : repository.previousContribution,
          confirmedContribution: null,
        };
      });
    case "OPEN_CLAIM_EDITOR":
      return updateSelectedRepository(
        { ...state, step: "contributions", mode: "guided" },
        action.slug,
        (repository) => {
          const proposal = cloneProposal(
            repository.proposal ??
              repository.confirmedContribution ?? {
                role: localizedFor(state.locales.supported),
                summary: localizedFor(state.locales.supported),
                claims: [],
              },
          );
          proposal.claims.push({
            id: `claim_${crypto.randomUUID().replaceAll("-", "")}`,
            kind: action.kind,
            statement: localizedFor(state.locales.supported),
          });
          return {
            ...repository,
            proposal,
            proposalSource: "manual",
            confirmedContribution: null,
            previousContribution:
              repository.confirmedContribution ??
              repository.previousContribution,
          };
        },
      );
    case "EDIT_CONFIRMED_CONTRIBUTION":
      requireStep(state, "contributions");
      return updateSelectedRepository(state, action.slug, (repository) => {
        if (!repository.confirmedContribution) {
          throw new Error("ONBOARDING_CONFIRMATION_REQUIRED");
        }
        return {
          ...repository,
          proposal: cloneProposal(repository.confirmedContribution),
          proposalSource: "manual",
          previousContribution: cloneProposal(repository.confirmedContribution),
          confirmedContribution: null,
        };
      });
    case "SET_CONTRIBUTION_PROPOSAL":
      requireStep(state, "contributions");
      return updateSelectedRepository(state, action.slug, (repository) => {
        if (repository.ownerStatement !== action.originalStatement) {
          throw new Error("ONBOARDING_OWNER_STATEMENT_CHANGED");
        }
        return {
          ...repository,
          proposal: cloneProposal(action.proposal),
          proposalSource: action.source ?? "model",
          newAnalysisAvailable: false,
          previousContribution: repository.confirmedContribution
            ? cloneProposal(repository.confirmedContribution)
            : repository.previousContribution,
          // A provider result or any subsequent edit is a new draft version.
          // It must never inherit confirmation from older visible text.
          confirmedContribution: null,
        };
      });
    case "CONFIRM_CONTRIBUTION":
      requireStep(state, "contributions");
      return updateSelectedRepository(state, action.slug, (repository) => {
        if (!repository.ownerStatement.trim()) {
          throw new Error("ONBOARDING_OWNER_STATEMENT_REQUIRED");
        }
        if (
          !contributionIsComplete(action.contribution, state.locales.supported)
        ) {
          throw new Error("ONBOARDING_BILINGUAL_CONTRIBUTION_REQUIRED");
        }
        return {
          ...repository,
          confirmedContribution: {
            ...cloneProposal(action.contribution),
            evidence_class: "OWNER_ASSERTION",
          },
          previousContribution: null,
        };
      });
    case "RESTORE_PREVIOUS_CONTRIBUTION":
      requireStep(state, "contributions");
      return updateSelectedRepository(state, action.slug, (repository) => {
        if (!repository.previousContribution) {
          throw new Error("ONBOARDING_PROPOSAL_REQUIRED");
        }
        return {
          ...repository,
          proposal: cloneProposal(repository.previousContribution),
          proposalSource: "manual",
          previousContribution: null,
          confirmedContribution: null,
        };
      });
    case "REJECT_CONTRIBUTION":
      requireStep(state, "contributions");
      return updateSelectedRepository(state, action.slug, (repository) => {
        if (repository.previousContribution) {
          return {
            ...repository,
            proposal: cloneProposal(repository.previousContribution),
            proposalSource: "manual",
            previousContribution: null,
            confirmedContribution: null,
          };
        }
        return {
          ...repository,
          proposal: null,
          previousContribution: null,
          confirmedContribution: null,
        };
      });
    case "CONTINUE_TO_PROFILE":
      requireStep(state, "contributions");
      if (
        selectedRepositories(state).some(
          (repository) => repository.confirmedContribution === null,
        )
      ) {
        throw new Error("ONBOARDING_CONFIRMATION_REQUIRED");
      }
      return { ...state, step: "profile" };
    case "SET_LOCALES": {
      if (state.step !== "repositories" && state.step !== "profile") {
        throw new Error("ONBOARDING_ILLEGAL_TRANSITION");
      }
      const locales = parseSiteLocales(action.locales);
      if (!locales) throw new Error("ONBOARDING_PROFILE_REQUIRED");
      const project = (text: LocalizedText) =>
        Object.fromEntries(
          locales.supported.map((tag) => [tag, text[tag] ?? ""]),
        ) as LocalizedText;
      const proposal = (value: ContributionProposal | null) =>
        value && {
          ...value,
          role: project(value.role),
          summary: project(value.summary),
          claims: value.claims.map((claim) => ({
            ...claim,
            statement: project(claim.statement),
          })),
        };
      const changed =
        locales.supported.some(
          (tag) => !state.locales.supported.includes(tag),
        ) ||
        state.locales.supported.some((tag) => !locales.supported.includes(tag));
      return {
        ...state,
        locales,
        profileConfirmed: false,
        profile: {
          ...state.profile,
          headline: project(state.profile.headline),
          bio: project(state.profile.bio),
          greeting: project(state.profile.greeting),
        },
        repositories: state.repositories.map((repository) => ({
          ...repository,
          proposal: proposal(
            repository.proposal ?? repository.confirmedContribution,
          ),
          previousContribution: proposal(repository.previousContribution),
          confirmedContribution: changed
            ? null
            : repository.confirmedContribution,
        })),
      };
    }
    case "SET_PROFILE":
      requireStep(state, "profile");
      return {
        ...state,
        profile: cloneProfile(action.profile),
        profileConfirmed: false,
      };
    case "CONFIRM_PROFILE":
      requireStep(state, "profile");
      if (!profileIsComplete(state.profile, state.locales.supported)) {
        throw new Error("ONBOARDING_PROFILE_REQUIRED");
      }
      return { ...state, profileConfirmed: true };
    case "DRAFT_READY":
      if (state.step !== "profile" && state.step !== "draft") {
        throw new Error("ONBOARDING_ILLEGAL_TRANSITION");
      }
      return {
        ...state,
        step: "draft",
        profileConfirmed: true,
        rawYamlHasUnmappedChanges: false,
        ...(action.syncedDraftDigest
          ? { syncedDraftDigest: action.syncedDraftDigest }
          : {}),
      };
    case "SET_MODE":
      if (action.mode === "guided" && state.rawYamlHasUnmappedChanges) {
        throw new Error("ONBOARDING_RAW_YAML_UNMAPPED");
      }
      return { ...state, mode: action.mode };
    case "MARK_RAW_YAML_UNMAPPED": {
      const next: GuidedOnboardingState = {
        ...state,
        mode: action.value ? "advanced" : state.mode,
        rawYamlHasUnmappedChanges: action.value,
      };
      if (action.value) {
        delete next.syncedDraftDigest;
      } else if (action.syncedDraftDigest !== undefined) {
        if (action.syncedDraftDigest) {
          next.syncedDraftDigest = action.syncedDraftDigest;
        } else {
          delete next.syncedDraftDigest;
        }
      }
      return next;
    }
    case "RESTORE_DRAFT":
      return {
        ...action.state,
        modelsConfigured: state.modelsConfigured,
        repositories: action.state.repositories.map((repository) =>
          repository.metadata.is_archived
            ? {
                ...repository,
                selected: false,
                confirmedSelectionFingerprint: null,
              }
            : repository,
        ),
      };
    case "RESET":
      return {
        ...initialGuidedOnboardingState(),
        modelsConfigured: state.modelsConfigured,
      };
  }
}

export function serializeGuidedOnboarding(
  state: GuidedOnboardingState,
): string {
  const persisted: PersistedGuidedOnboarding = {
    version: 1,
    step: state.modelSetupReturn?.step ?? state.step,
    githubAccount: state.githubAccount,
    discoveryPage: state.discoveryPage,
    discoveryHasMore: state.discoveryHasMore,
    selectionConfirmed: state.selectionConfirmed,
    profile: cloneProfile(state.profile),
    locales: state.locales,
    profileConfirmed: state.profileConfirmed,
    modelsConfigured: state.modelsConfigured,
    route: state.modelSetupReturn?.route ?? state.route,
    sharedStatement: state.sharedStatement,
    sharedRole: state.sharedRole,
    ...(state.rawYamlHasUnmappedChanges
      ? { rawYamlHasUnmappedChanges: true }
      : {}),
    ...(state.syncedDraftDigest
      ? { syncedDraftDigest: state.syncedDraftDigest }
      : {}),
    repositories: selectedRepositories(state).map((repository) => ({
      slug: repository.metadata.slug,
      metadata: { ...repository.metadata },
      ref: repository.ref,
      include: [...repository.include],
      exclude: [...repository.exclude],
      ownerStatement: repository.ownerStatement,
      confirmedContribution: repository.confirmedContribution
        ? {
            ...cloneProposal(repository.confirmedContribution),
            evidence_class: "OWNER_ASSERTION",
          }
        : null,
    })),
  };
  const content = JSON.stringify(persisted);
  if (content.length > STORAGE_LIMIT) {
    throw new Error("ONBOARDING_RESUME_TOO_LARGE");
  }
  return content;
}

/** Never replace a retired-language draft with the empty wizard on first load. */
export function hasRetiredDraftLanguage(content: string): boolean {
  if (!content || content.length > STORAGE_LIMIT) return false;
  try {
    const value: unknown = JSON.parse(content);
    if (!isRecord(value) || value.version !== 1 || !isRecord(value.profile))
      return false;
    const locales = value.locales;
    // A partially converted draft may still have translated text even if
    // the language list was already changed. Preserve it for recovery.
    const hasSpanish = (field: unknown) =>
      isRecord(field) && Object.hasOwn(field, "es");
    if (
      (isRecord(locales) &&
        (locales.default === "es" ||
          (Array.isArray(locales.supported) &&
            locales.supported.includes("es")))) ||
      Object.values(value.profile).some(hasSpanish) ||
      hasSpanish(value.sharedRole)
    )
      return true;
    return (
      Array.isArray(value.repositories) &&
      value.repositories.some((item) => {
        if (!isRecord(item) || !isRecord(item.confirmedContribution))
          return false;
        const { role, summary, claims } = item.confirmedContribution;
        return (
          hasSpanish(role) ||
          hasSpanish(summary) ||
          (Array.isArray(claims) &&
            claims.some(
              (claim) => isRecord(claim) && hasSpanish(claim.statement),
            ))
        );
      })
    );
  } catch {
    return false;
  }
}

export function parseGuidedOnboarding(
  content: string,
  metadata?: RepositoryMetadata[],
): GuidedOnboardingState | null {
  if (!content || content.length > STORAGE_LIMIT) return null;
  try {
    const value: unknown = JSON.parse(content);
    if (!isRecord(value) || value.version !== 1) return null;
    const restoredStep = value.step === "review" ? "profile" : value.step;
    if (!isGuidedStep(restoredStep) || typeof value.githubAccount !== "string")
      return null;
    const locales = parseSiteLocales(
      value.locales,
      isRecord(value.profile) ? value.profile.headline : undefined,
    );
    if (!locales) return null;
    const profile = parseProfile(value.profile, locales.supported);
    if (
      typeof value.selectionConfirmed !== "boolean" ||
      typeof value.discoveryPage !== "number" ||
      typeof value.discoveryHasMore !== "boolean" ||
      typeof value.profileConfirmed !== "boolean" ||
      !profile ||
      !Array.isArray(value.repositories)
    ) {
      return null;
    }
    const bySlug = metadata
      ? new Map(metadata.map((repository) => [repository.slug, repository]))
      : null;
    const repositories: GuidedRepository[] = [];
    for (const item of value.repositories) {
      const persisted = parsePersistedRepository(item, locales.supported);
      if (!persisted) return null;
      const repositoryMetadata = bySlug
        ? bySlug.get(persisted.slug)
        : persisted.metadata;
      if (!repositoryMetadata) return null;
      repositories.push({
        metadata: repositoryMetadata,
        ref: persisted.ref,
        include: persisted.include,
        exclude: persisted.exclude,
        selected: !repositoryMetadata.is_archived,
        confirmedSelectionFingerprint: repositoryMetadata.is_archived
          ? null
          : selectionFingerprint({
              ref: persisted.ref,
              include: persisted.include,
              exclude: persisted.exclude,
            }),
        analysisStatus: "idle",
        analysis: null,
        ownerStatement: persisted.ownerStatement,
        proposalSource: "manual",
        proposal: persisted.confirmedContribution
          ? cloneProposal(persisted.confirmedContribution)
          : null,
        previousContribution: null,
        confirmedContribution: persisted.confirmedContribution,
      });
    }
    const rawYamlHasUnmappedChanges = value.rawYamlHasUnmappedChanges === true;
    const syncedDraftDigest =
      typeof value.syncedDraftDigest === "string" &&
      value.syncedDraftDigest.length > 0
        ? value.syncedDraftDigest
        : undefined;
    return {
      step: restoredStep,
      mode: rawYamlHasUnmappedChanges ? "advanced" : "guided",
      githubAccount: value.githubAccount,
      discoveryPage: value.discoveryPage,
      discoveryHasMore: value.discoveryHasMore,
      repositories,
      selectionConfirmed: value.selectionConfirmed,
      sharedStatement:
        typeof value.sharedStatement === "string" ? value.sharedStatement : "",
      sharedRole: parseSharedRole(value.sharedRole),
      profile,
      locales,
      profileConfirmed:
        value.step === "review" ? false : value.profileConfirmed,
      rawYamlHasUnmappedChanges,
      ...(syncedDraftDigest ? { syncedDraftDigest } : {}),
      modelsConfigured: value.modelsConfigured === true,
      route: value.route === "manual" ? "manual" : "ai",
    };
  } catch {
    return null;
  }
}

export const CONTRIBUTION_RETRY_DELAYS_MS = [2000, 5000] as const;

export function guidedErrorMessage(
  locale: Locale,
  code: string,
  step?: GuidedStep,
  repositories: readonly GuidedRepository[] = [],
  creatingDraft = false,
): string {
  if (
    creatingDraft &&
    (code === "VALIDATION_ERROR" || code === "CONFIG_INVALID")
  ) {
    const claims = repositories.flatMap((repository) =>
      (repository.confirmedContribution?.claims ?? []).map((claim) => ({
        id: claim.id,
        slug: repository.metadata.slug,
      })),
    );
    const duplicates = repositories
      .filter((repository) =>
        claims.some(
          (claim) =>
            claim.slug === repository.metadata.slug &&
            claims.filter((other) => other.id === claim.id).length > 1,
        ),
      )
      .map((repository) => repository.metadata.slug);
    if (duplicates.length) {
      return chromeLocale(locale) === "zh-TW"
        ? adminTemplate(
            locale,
          )`這些專案有重複的貢獻項目：${duplicates.join("、")}。請刪除重複項目後再試。你的輸入已保留。`
        : `These projects have duplicate contribution items: ${duplicates.join(", ")}. Remove the duplicates and try again. Your input is kept.`;
    }
    return copyFor(
      locale,
      "草稿內容未通過驗證，目前輸入仍保留。請返回檢查必填欄位、所有網站語言的內容，以及專案、貢獻和基本資料的確認狀態，再重試建立草稿。",
      "The draft did not pass validation. Your input is kept. Go back and check required fields, all site languages, and project, contribution and profile confirmations, then retry creating the draft.",
    );
  }
  const messages: Record<
    string,
    Record<ReturnType<typeof chromeLocale>, string>
  > = {
    ANALYSIS_TIMEOUT: {
      "zh-TW": "這個專案已達分析時間上限。請重試，或繼續手動填寫。",
      en: "This project reached its analysis time limit. Retry or continue filling in the details yourself.",
    },
    GITHUB_TIMEOUT: {
      "zh-TW": "等了太久，GitHub 還沒有傳回專案資料。請重試，或繼續手動填寫。",
      en: "GitHub took too long to send the project data. Retry or continue filling in the details yourself.",
    },
    CANCELLED: {
      "zh-TW": "操作已取消，可重新開始或繼續手動填寫。",
      en: "The operation was cancelled; start again or continue manually.",
    },
    AUTHENTICATION_REQUIRED: {
      "zh-TW": "請重新登入後重試。",
      en: "Sign in again and retry.",
    },
    SERVICE_NOT_READY: {
      "zh-TW": creatingDraft
        ? "草稿建立服務尚未就緒，目前輸入仍保留。請確認本機 RepoNPC 服務已啟動完成，再重試建立草稿；若持續失敗，先保留未儲存內容，再到「維護」查看服務狀態。"
        : "目前所需的服務尚未就緒，輸入仍保留。請確認本機 RepoNPC 服務狀態後重試；若持續失敗，先保留未儲存內容，再到「維護」查看服務狀態。",
      en: creatingDraft
        ? "The draft creation service is not ready. Your input is kept. Check that the local RepoNPC service has finished starting, then retry creating the draft. If it still fails, keep a copy of unsaved content and open Maintenance to check service status."
        : "The required service is not ready. Your input is kept. Check the local RepoNPC service and retry. If it still fails, keep a copy of unsaved content and open Maintenance to check service status.",
    },
    REQUEST_FAILED: {
      "zh-TW":
        "無法確認操作結果，目前輸入仍保留。請檢查本機 RepoNPC 服務與網路連線，恢復後再明確重試；不需要重新填寫內容。",
      en: "The operation result could not be confirmed. Your input is kept. Check the local RepoNPC service and network connection, then retry explicitly once restored; you do not need to re-enter your content.",
    },
    NOT_FOUND: {
      "zh-TW":
        "找不到這個公開 GitHub 帳號或專案。請檢查名稱，或改貼專案的 GitHub 網址。",
      en: "This public GitHub account or project was not found. Check the name or paste the project's GitHub URL.",
    },
    RATE_LIMITED: {
      "zh-TW":
        "GitHub 暫時限制查詢次數。你的選擇已保留，請稍後重試，或改用手動加入專案。",
      en: "GitHub temporarily limited requests. Your selection is preserved; retry later or add a project manually.",
    },
    GITHUB_ERROR: {
      "zh-TW": "目前連不上 GitHub。請檢查網路後重試，或改用手動加入專案。",
      en: "GitHub could not be reached. Check the network and retry, or add a project manually.",
    },
    EMPTY_REPOSITORY: {
      "zh-TW": "這個 GitHub 專案是空的，沒有內容可以分析。請改選其他專案。",
      en: "This GitHub project is empty, so there is nothing to analyze. Choose another project.",
    },
    VALIDATION_ERROR: {
      "zh-TW":
        step === "profile"
          ? "請檢查要翻譯的欄位；來源文字需為 1–2,000 個字元。原有內容仍保留。"
          : "GitHub 使用者名稱或個人檔案 URL 格式無效。請輸入 username 或 https://github.com/username。",
      en:
        step === "profile"
          ? "Check the fields to translate. Source text must contain 1–2,000 characters. Your existing text is kept."
          : "The GitHub username or profile URL is invalid. Enter a username or https://github.com/username.",
    },
    MODEL_UNAVAILABLE: {
      "zh-TW":
        "目前無法使用設定好的模型。你的選擇已保留，可稍後重試或繼續手動填寫貢獻。",
      en: "The configured model is unavailable. Your selection is preserved; retry later or continue with manual contribution details.",
    },
    PROVIDER_TIMEOUT: {
      "zh-TW":
        "模型操作逾時且未儲存部分結果。你的輸入已保留，可明確重試或改為手動填寫。",
      en: "The model operation timed out and no partial result was saved. Your input is preserved; retry explicitly or continue manually.",
    },
    PROVIDER_ERROR: {
      "zh-TW":
        "模型沒有回傳可用的結果。你的輸入已保留，可稍後重試或改為手動填寫。",
      en: "The model did not return a usable result. Your input is preserved; retry later or continue manually.",
    },
    PROVIDER_CONTEXT_OVERFLOW: {
      "zh-TW":
        "專案內容超過模型可處理的範圍。請減少分析檔案，或改用其他模型。你的輸入已保留。",
      en: "The project content exceeds what this model can read. Analyze fewer files or choose another model. Your input is kept.",
    },
    PROVIDER_OUTPUT_LIMIT_REACHED: {
      "zh-TW":
        "模型的輸出（含思考過程）達到上限，因此未採用不完整提案。你的輸入已保留，可重試或改為手動填寫；若常發生，請改用思考較少的模型。",
      en: "The model reached its output limit, which includes its thinking, so the incomplete proposal was not used. Your input is preserved; retry or continue manually. If this keeps happening, use a model that thinks less.",
    },
    PROVIDER_OUTPUT_SCHEMA_INVALID: {
      "zh-TW":
        "模型沒有回傳可安全使用的完整提案。你的原始說明已保留，可重試或改為手動填寫。",
      en: "The model did not return a complete proposal that can be used safely. Your original description is preserved; retry or continue manually.",
    },
    CONFIG_INVALID: {
      "zh-TW": "目前的設定無效。請檢查欄位內容後再試一次。",
      en: "The current configuration is invalid. Review the fields and try again.",
    },
    CONTRIBUTION_CONTEXT_INVALID: {
      "zh-TW":
        "這份貢獻說明對目前模型來說太長了。請精簡說明、調整模型設定，或改為手動填寫。",
      en: "This contribution description is too long for the current model. Shorten the description, adjust the model, or continue manually.",
    },
    NO_ELIGIBLE_CONTENT: {
      "zh-TW":
        "這個專案沒有可安全分析的內容。請調整包含／排除路徑，或繼續手動填寫。",
      en: "This project has no content eligible for safe analysis. Adjust include/exclude paths or continue manually.",
    },
    CONCURRENCY_LIMIT: {
      "zh-TW":
        step === "contributions"
          ? "已有一個專案正在產生建議。請等候完成後再試。"
          : "已有一個分析正在進行。請等待完成後再試。",
      en:
        step === "contributions"
          ? "A project suggestion is already running. Wait for it to finish and try again."
          : "Another analysis is already running. Wait for it to finish before retrying.",
    },
    ONBOARDING_MODELS_REQUIRED: {
      "zh-TW":
        "請先完成分析與回答模型、找專案內容的模型的測試與確認；也可以改走手動流程。",
      en: "Test and select both the analysis/chat model and content finder first, or continue manually.",
    },
    ONBOARDING_RAW_YAML_UNMAPPED: {
      "zh-TW":
        "草稿含有這個表單無法回填的設定（例如套用的外觀或手動修改的設定檔），內容都已保留。請到「進階：編輯設定檔」繼續編輯與驗證；若要重新開始引導設定，請先複製或下載草稿。",
      en: "Your draft includes settings guided setup cannot fill in (such as applied appearance changes or manual edits to the settings file); all content is kept. Continue editing and validating in “Advanced: edit the settings file”, or copy or download the draft before restarting guided setup.",
    },
  };
  return (
    adminCopy(locale, messages[code]) ??
    copyFor(
      locale,
      "操作未完成，目前無法確認原因，但輸入仍保留。請確認本機服務狀態後重試；若持續失敗，先保留未儲存內容，再到「維護」查看服務狀態。",
      "The operation did not complete and the cause is unknown. Your input is kept. Check the local service and retry; if it still fails, keep a copy of unsaved content and open Maintenance to check service status.",
    )
  );
}

function newGuidedRepository(metadata: RepositoryMetadata): GuidedRepository {
  return {
    metadata,
    ref: null,
    include: [],
    exclude: [],
    selected: false,
    confirmedSelectionFingerprint: null,
    analysisStatus: "idle",
    analysis: null,
    ownerStatement: "",
    proposal: null,
    proposalSource: "manual",
    previousContribution: null,
    confirmedContribution: null,
  };
}

function selectionFingerprint(
  repository: Pick<GuidedRepository, "ref" | "include" | "exclude">,
): string {
  return JSON.stringify([
    repository.ref,
    [...repository.include],
    [...repository.exclude],
  ]);
}

function mergeRepositories(
  existing: GuidedRepository[],
  incoming: RepositoryMetadata[],
): GuidedRepository[] {
  const result = [...existing];
  const indexes = new Map(
    result.map((repository, index) => [repository.metadata.slug, index]),
  );
  for (const metadata of incoming) {
    const index = indexes.get(metadata.slug);
    if (index === undefined) {
      indexes.set(metadata.slug, result.length);
      result.push(newGuidedRepository(metadata));
    } else {
      result[index] = {
        ...result[index],
        metadata,
        selected: result[index].selected && !metadata.is_archived,
      };
    }
  }
  return result;
}

function updateRepository(
  state: GuidedOnboardingState,
  slug: string,
  update: (repository: GuidedRepository) => GuidedRepository,
): GuidedOnboardingState {
  let found = false;
  const repositories = state.repositories.map((repository) => {
    if (repository.metadata.slug !== slug) return repository;
    found = true;
    return update(repository);
  });
  if (!found) throw new Error("ONBOARDING_REPOSITORY_NOT_FOUND");
  return { ...state, repositories };
}

function updateSelectedRepository(
  state: GuidedOnboardingState,
  slug: string,
  update: (repository: GuidedRepository) => GuidedRepository,
): GuidedOnboardingState {
  return updateRepository(state, slug, (repository) => {
    if (!state.selectionConfirmed || !repository.selected) {
      throw new Error("ONBOARDING_REPOSITORY_NOT_CONFIRMED");
    }
    return update(repository);
  });
}

function requireStep(state: GuidedOnboardingState, step: GuidedStep): void {
  if (state.step !== step) throw new Error("ONBOARDING_ILLEGAL_TRANSITION");
}

function requireUnconfirmedSelection(state: GuidedOnboardingState): void {
  requireStep(state, "repositories");
  if (state.selectionConfirmed)
    throw new Error("ONBOARDING_SELECTION_ALREADY_CONFIRMED");
}

function cloneProposal(proposal: ContributionProposal): ContributionProposal {
  return {
    ...(proposal.tags ? { tags: [...proposal.tags] } : {}),
    role: { ...proposal.role },
    summary: { ...proposal.summary },
    claims: proposal.claims.map((claim) => ({
      ...claim,
      statement: { ...claim.statement },
    })),
  };
}

// Committed starter greetings. A language without one starts empty; the owner writes it or fills
// it with the translate or convert action.
const STARTER_GREETING: Readonly<Record<string, string>> = {
  "zh-TW": "嗨，我是你的 RepoNPC。想先了解哪一個專案？",
  en: "Hi, I am your RepoNPC. Which project would you like to explore?",
};

function emptyGuidedProfile(supported: readonly Locale[]): GuidedProfile {
  return {
    displayName: "",
    githubLogin: "",
    aliasesText: "",
    headline: localizedFor(supported),
    bio: localizedFor(supported),
    greeting: Object.fromEntries(
      supported.map((tag) => [tag, STARTER_GREETING[tag] ?? ""]),
    ) as LocalizedText,
  };
}

function cloneProfile(profile: GuidedProfile): GuidedProfile {
  return {
    displayName: profile.displayName,
    githubLogin: profile.githubLogin,
    aliasesText: profile.aliasesText,
    headline: { ...profile.headline },
    bio: { ...profile.bio },
    greeting: { ...profile.greeting },
  };
}

export function profileIsComplete(
  profile: GuidedProfile,
  supported = localizedTags(profile.headline),
): boolean {
  return (
    supported.length > 0 &&
    [profile.headline, profile.bio, profile.greeting].every(
      (text) => Object.keys(text).length === supported.length,
    ) &&
    [
      profile.displayName,
      profile.githubLogin,
      // The bio is optional (ADR-126): its keys are required above, not its text.
      ...[profile.headline, profile.greeting].flatMap((text) =>
        supported.map((tag) => text[tag] ?? ""),
      ),
    ].every((value) => value.trim().length > 0)
  );
}

export function contributionIsComplete(
  contribution: ContributionProposal,
  supported = localizedTags(contribution.role),
): boolean {
  return (
    supported.length > 0 &&
    (contribution.tags ?? []).every(
      (tag) => Boolean(tag.trim()) && Array.from(tag).length <= 64,
    ) &&
    [
      contribution.role,
      contribution.summary,
      ...contribution.claims.map((claim) => claim.statement),
    ].every(
      (text) =>
        Object.keys(text).length === supported.length &&
        supported.every((tag) => Boolean(text[tag]?.trim())),
    )
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseSharedRole(value: unknown): Partial<Record<Locale, string>> {
  if (!isRecord(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter(
      ([tag, role]) => isLanguageTag(tag) && typeof role === "string",
    ),
  ) as Partial<Record<Locale, string>>;
}

function isGuidedStep(value: unknown): value is GuidedStep {
  return typeof value === "string" && STEPS.includes(value as GuidedStep);
}

function stringArray(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string"))
    return null;
  return [...value];
}

function localizedText(
  value: unknown,
  supported: readonly Locale[],
): LocalizedText | null {
  if (
    !isRecord(value) ||
    Object.keys(value).length !== supported.length ||
    !supported.every((tag) => typeof value[tag] === "string")
  )
    return null;
  return Object.fromEntries(
    supported.map((tag) => [tag, value[tag]]),
  ) as LocalizedText;
}

function parseProfile(
  value: unknown,
  supported: readonly Locale[],
): GuidedProfile | null {
  if (!isRecord(value) || typeof value.displayName !== "string") return null;
  const headline = localizedText(value.headline, supported);
  const bio = localizedText(value.bio, supported);
  const greeting = localizedText(value.greeting, supported);
  if (!headline || !bio || !greeting) return null;
  return {
    displayName: value.displayName,
    githubLogin: typeof value.githubLogin === "string" ? value.githubLogin : "",
    aliasesText: typeof value.aliasesText === "string" ? value.aliasesText : "",
    headline,
    bio,
    greeting,
  };
}

function metadataFromConfig(slug: string): RepositoryMetadata {
  const name = slug.split("/", 2)[1] ?? slug;
  return {
    slug,
    name: name ?? slug,
    description: null,
    primary_language: null,
    default_branch: "main",
    is_fork: false,
    is_archived: false,
    updated_at: null,
    html_url: `https://github.com/${slug}`,
    size_kb: null,
  };
}

function parseConfigClaims(
  value: unknown,
  supported: readonly Locale[],
): SuggestedClaim[] | null {
  if (!Array.isArray(value)) return null;
  const claims: SuggestedClaim[] = [];
  for (const item of value) {
    if (!isRecord(item) || typeof item.id !== "string") return null;
    if (
      item.kind !== "role" &&
      item.kind !== "responsibility" &&
      item.kind !== "achievement" &&
      item.kind !== "context"
    ) {
      return null;
    }
    const statement = localizedText(item.statement, supported);
    if (!statement) return null;
    claims.push({
      id: item.id,
      kind: item.kind as SuggestedClaim["kind"],
      statement,
    });
  }
  return claims;
}

function parseConfirmedContribution(
  value: unknown,
  supported: readonly Locale[],
): ConfirmedContribution | null | false {
  if (value === null) return null;
  if (!isRecord(value) || value.evidence_class !== "OWNER_ASSERTION")
    return false;
  const role = localizedText(value.role, supported);
  const summary = localizedText(value.summary, supported);
  const tags = value.tags;
  if (
    tags !== undefined &&
    (!Array.isArray(tags) ||
      tags.some(
        (tag) =>
          typeof tag !== "string" || !tag.trim() || Array.from(tag).length > 64,
      ))
  )
    return false;
  if (!role || !summary || !Array.isArray(value.claims)) return false;
  const claims: SuggestedClaim[] = [];
  for (const claim of value.claims) {
    if (!isRecord(claim) || typeof claim.id !== "string") return false;
    if (
      !["role", "responsibility", "achievement", "context"].includes(
        String(claim.kind),
      )
    ) {
      return false;
    }
    const statement = localizedText(claim.statement, supported);
    if (!statement) return false;
    claims.push({
      id: claim.id,
      kind: claim.kind as SuggestedClaim["kind"],
      statement,
    });
  }
  return {
    evidence_class: "OWNER_ASSERTION",
    role,
    summary,
    claims,
    ...(Array.isArray(tags) ? { tags: [...tags] } : {}),
  };
}

function parsePersistedRepository(
  value: unknown,
  supported: readonly Locale[],
): PersistedRepository | null {
  if (!isRecord(value) || typeof value.slug !== "string") return null;
  if (value.ref !== null && typeof value.ref !== "string") return null;
  const include = stringArray(value.include);
  const exclude = stringArray(value.exclude);
  const metadata = parseRepositoryMetadata(value.metadata);
  const confirmedContribution = parseConfirmedContribution(
    value.confirmedContribution,
    supported,
  );
  if (
    !metadata ||
    metadata.slug !== value.slug ||
    !include ||
    !exclude ||
    typeof value.ownerStatement !== "string" ||
    confirmedContribution === false
  ) {
    return null;
  }
  return {
    slug: value.slug,
    metadata,
    ref: value.ref,
    include,
    exclude,
    ownerStatement: value.ownerStatement,
    confirmedContribution,
  };
}

function parseRepositoryMetadata(value: unknown): RepositoryMetadata | null {
  if (!isRecord(value)) return null;
  if (
    typeof value.slug !== "string" ||
    !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(value.slug) ||
    typeof value.name !== "string" ||
    typeof value.default_branch !== "string" ||
    typeof value.is_fork !== "boolean" ||
    typeof value.is_archived !== "boolean" ||
    typeof value.html_url !== "string" ||
    value.html_url !== `https://github.com/${value.slug}` ||
    (value.description !== null && typeof value.description !== "string") ||
    (value.primary_language !== null &&
      typeof value.primary_language !== "string") ||
    (value.updated_at !== null && typeof value.updated_at !== "string") ||
    (value.size_kb != null &&
      (typeof value.size_kb !== "number" ||
        !Number.isFinite(value.size_kb) ||
        value.size_kb < 0))
  ) {
    return null;
  }
  return {
    slug: value.slug,
    name: value.name,
    description: value.description,
    primary_language: value.primary_language,
    default_branch: value.default_branch,
    is_fork: value.is_fork,
    is_archived: value.is_archived,
    updated_at: value.updated_at,
    html_url: value.html_url,
    ...(value.size_kb !== undefined ? { size_kb: value.size_kb } : {}),
  };
}

export function activeAnalysisHeading(
  status: import("./BatchAnalysisPanel").BatchJobStatus | null | undefined,
  count: number,
  locale: Locale,
): string {
  if (status === "paused") {
    return copyFor(locale, "分析已暫停", "Analysis paused");
  }
  if (status === "cancelling") {
    return copyFor(locale, "正在取消分析", "Cancelling analysis");
  }
  if (chromeLocale(locale) === "zh-TW") {
    return count > 0
      ? adminTemplate(locale)`正在分析 ${count} 個專案`
      : copyFor(locale, "正在分析專案", "Analyzing projects");
  }
  if (count === 1) return "Analyzing 1 project";
  return count > 0 ? `Analyzing ${count} projects` : "Analyzing projects";
}
