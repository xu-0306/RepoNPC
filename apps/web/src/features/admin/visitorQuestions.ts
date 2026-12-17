import type { LanguageTag } from "../../i18n/languages";
import { planLanguages } from "../../i18n/plan";
import type { FaqEntry, FaqView } from "./CoverageFaqPanel";

export type Request = <T>(path: string, options?: RequestInit) => Promise<T>;

export class VisitorQuestionGenerationError extends Error {
  readonly language: LanguageTag;
  readonly remainingInLanguage: number | null;
  readonly remainingLanguages: number;
  readonly causeError: unknown;

  constructor(
    language: LanguageTag,
    remainingInLanguage: number | null,
    remainingLanguages: number,
    causeError: unknown,
  ) {
    super(
      causeError instanceof Error
        ? causeError.message
        : "FAQ_GENERATION_FAILED",
    );
    this.name = "VisitorQuestionGenerationError";
    this.language = language;
    this.remainingInLanguage = remainingInLanguage;
    this.remainingLanguages = remainingLanguages;
    this.causeError = causeError;
  }
}

export class VisitorQuestionApprovalError extends Error {
  readonly approved: number;
  readonly total: number;
  readonly causeError: unknown;

  constructor(approved: number, total: number, causeError: unknown) {
    super(
      causeError instanceof Error ? causeError.message : "FAQ_APPROVAL_FAILED",
    );
    this.name = "VisitorQuestionApprovalError";
    this.approved = approved;
    this.total = total;
    this.causeError = causeError;
  }
}

/**
 * Generation order mirroring `plan_languages(supported)`: written languages
 * first, then derived languages (so a derived language always runs after its
 * source when both are enabled in the site set).
 */
export function faqGenerationOrder(
  siteLanguages: readonly LanguageTag[],
): LanguageTag[] {
  if (siteLanguages.length === 0) return [];
  const unique = Array.from(new Set(siteLanguages));
  const plan = planLanguages(unique);
  return [...plan.written, ...plan.derived.map(({ target }) => target)];
}

/** One question per selected project, then the technologies question (ADR-122). */
export function visitorQuestionEntries(
  entries: FaqEntry[],
  repositories: string[],
): FaqEntry[] {
  return [
    ...repositories.flatMap((slug) =>
      entries.filter((entry) => entry.topic === `project:${slug}`),
    ),
    ...entries.filter((entry) => entry.topic === "technologies"),
  ];
}

export function needsAnswer(entry: FaqEntry): boolean {
  return (
    entry.needs_reconfirmation || !entry.answer_markdown || !!entry.error_code
  );
}

export function canApprove(entry: FaqEntry): boolean {
  return (
    !needsAnswer(entry) &&
    entry.citations.length > 0 &&
    entry.review_state !== "approved"
  );
}

/** Complete project answers start ticked; everything else is the owner's call. */
export function isTicked(
  entry: FaqEntry,
  ticks: Record<string, boolean>,
): boolean {
  return (
    canApprove(entry) &&
    (ticks[entry.entry_id] ??
      (entry.coverage_status === "answered" &&
        entry.review_state === "pending" &&
        !!entry.topic?.startsWith("project:")))
  );
}

// Answers with a current approval are left alone: regenerating withdraws it.
export async function generateVisitorAnswersForLanguages(
  request: Request,
  siteLanguages: readonly LanguageTag[],
  repositories: string[],
  onProgress: (
    language: LanguageTag,
    question: string,
    position: number,
    total: number,
  ) => void,
  active: () => boolean,
): Promise<void> {
  const ordered = faqGenerationOrder(siteLanguages);
  for (const [langIndex, language] of ordered.entries()) {
    if (!active()) return;
    const remainingLanguages = ordered.length - 1 - langIndex;
    let queue: FaqView;
    try {
      queue = await request<FaqView>("/api/admin/portfolio/faq/check", {
        method: "POST",
        body: JSON.stringify({ locale: language }),
      });
    } catch (error) {
      throw new VisitorQuestionGenerationError(
        language,
        null,
        remainingLanguages,
        error,
      );
    }
    if (!active()) return;
    // A reply that found nothing is asked again: a model can miss on one run.
    const pending = visitorQuestionEntries(queue.entries, repositories).filter(
      (entry) =>
        needsAnswer(entry) ||
        (entry.citations.length === 0 && entry.review_state !== "approved"),
    );
    for (const [index, entry] of pending.entries()) {
      if (!active()) return;
      onProgress(language, entry.question, index + 1, pending.length);
      try {
        await request(`/api/admin/portfolio/faq/${entry.entry_id}/regenerate`, {
          method: "POST",
          body: JSON.stringify({ revision: entry.revision }),
        });
      } catch (error) {
        throw new VisitorQuestionGenerationError(
          language,
          pending.length - index,
          remainingLanguages,
          error,
        );
      }
    }
  }
}

export async function approveVisitorAnswers(
  request: Request,
  entries: FaqEntry[],
): Promise<void> {
  let approved = 0;
  for (const entry of entries) {
    try {
      await request(`/api/admin/portfolio/faq/${entry.entry_id}/review`, {
        method: "POST",
        body: JSON.stringify({ revision: entry.revision, action: "approve" }),
      });
      approved += 1;
    } catch (error) {
      throw new VisitorQuestionApprovalError(approved, entries.length, error);
    }
  }
}
