import type { LanguageTag } from "../../i18n/languages";
import type { FaqEntry, FaqView } from "./CoverageFaqPanel";

export type Request = <T>(path: string, options?: RequestInit) => Promise<T>;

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
export async function generateVisitorAnswers(
  request: Request,
  contentLocale: LanguageTag,
  repositories: string[],
  onProgress: (question: string, position: number, total: number) => void,
  active: () => boolean,
): Promise<void> {
  const queue = await request<FaqView>("/api/admin/portfolio/faq/check", {
    method: "POST",
    body: JSON.stringify({ locale: contentLocale }),
  });
  // A reply that found nothing is asked again: a model can miss on one run.
  const pending = visitorQuestionEntries(queue.entries, repositories).filter(
    (entry) =>
      needsAnswer(entry) ||
      (entry.citations.length === 0 && entry.review_state !== "approved"),
  );
  for (const [index, entry] of pending.entries()) {
    if (!active()) return;
    onProgress(entry.question, index + 1, pending.length);
    await request(`/api/admin/portfolio/faq/${entry.entry_id}/regenerate`, {
      method: "POST",
      body: JSON.stringify({ revision: entry.revision }),
    });
  }
}

export async function approveVisitorAnswers(
  request: Request,
  entries: FaqEntry[],
): Promise<void> {
  for (const entry of entries) {
    await request(`/api/admin/portfolio/faq/${entry.entry_id}/review`, {
      method: "POST",
      body: JSON.stringify({ revision: entry.revision, action: "approve" }),
    });
  }
}
