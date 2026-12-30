import { adminCopy, copyFor } from "../../i18n/adminChrome";
import type { LanguageTag } from "../../i18n/languages";
import "../../p4-w3.css";
import { useEffect, useRef, useState } from "react";
import type { ClaimKind } from "./guidedOnboarding";

const noMatchLabels = {
  MODEL_INSUFFICIENT_EVIDENCE: {
    "zh-TW": "模型判斷證據不足",
    en: "Model found too little evidence",
  },
  ENVELOPE_SCHEMA_INVALID: {
    "zh-TW": "回覆格式不符",
    en: "Reply format invalid",
  },
  SOURCE_ID_UNKNOWN: {
    "zh-TW": "引用了不存在的來源",
    en: "Cited an unknown source",
  },
  MODEL_AUTHORED_MARKUP: {
    "zh-TW": "回覆含不允許的連結或標記",
    en: "Reply contained disallowed links or markup",
  },
  INFERENCE_CYCLE: {
    "zh-TW": "推論引用了推論",
    en: "Inference cited an inference",
  },
  ALL_SEGMENTS_DROPPED: {
    "zh-TW": "每段都未通過檢查",
    en: "Every part failed checks",
  },
  SELECTED_MAP_INVALID: {
    "zh-TW": "系統檢查錯誤",
    en: "Internal check error",
  },
  VALIDATION_UNEXPECTED: {
    "zh-TW": "系統檢查錯誤",
    en: "Internal check error",
  },
  NO_EVIDENCE_SELECTED: {
    "zh-TW": "沒有找到相關資料",
    en: "No relevant content found",
  },
} as const;

type Request = <T>(path: string, options?: RequestInit) => Promise<T>;
export interface FaqEntry {
  entry_id: string;
  bundle_id: string;
  question: string;
  variants: string[];
  topic: string | null;
  claim_kind: ClaimKind;
  answer_markdown: string | null;
  citations: { title: string; url: string }[];
  dropped_segments: { segment_index: number; reason_codes: string[] }[];
  no_match_reason: keyof typeof noMatchLabels | null;
  coverage_status:
    | "unchecked"
    | "answered"
    | "partially_answered"
    | "no_relevant_content";
  review_state: "pending" | "approved" | "rejected";
  needs_reconfirmation: boolean;
  error_code: string | null;
  revision: number;
}
export interface FaqView {
  bundle_id: string | null;
  locale: string;
  entries: FaqEntry[];
}
export function CoverageFaqPanel({
  locale,
  contentLocale = locale,
  request,
  repositories,
  bundleId,
  draftChanged,
  onAddClaim,
}: {
  locale: LanguageTag;
  contentLocale?: LanguageTag;
  request: Request;
  repositories: string[];
  bundleId: string | null;
  draftChanged: boolean;
  onAddClaim: (repository: string, kind: ClaimKind) => void;
}) {
  const mounted = useRef(true);
  const currentLocale = useRef(contentLocale);
  const generation = useRef(0);
  if (currentLocale.current !== contentLocale) {
    currentLocale.current = contentLocale;
    generation.current += 1;
  }
  const requestGeneration = generation.current;
  const active = () =>
    mounted.current && generation.current === requestGeneration;
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const [view, setView] = useState<FaqView | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [notice, setNotice] = useState("");
  const [repository, setRepository] = useState(repositories[0] ?? "");
  const [variantsEntryId, setVariantsEntryId] = useState<string | null>(null);
  const [variantsText, setVariantsText] = useState("");
  useEffect(() => {
    busyRef.current = false;
    setBusy(false);
    setNotice("");
    setVariantsEntryId(null);
    setVariantsText("");
    setView(null);
  }, [contentLocale]);
  const refresh = () =>
    request<FaqView>(`/api/admin/portfolio/faq?locale=${contentLocale}`).then(
      (value) => {
        if (active()) setView(value);
      },
    );
  useEffect(() => {
    let closed = false;
    void request<FaqView>(`/api/admin/portfolio/faq?locale=${contentLocale}`)
      .then((value) => {
        if (!closed) setView(value);
      })
      .catch(() => {
        if (!closed) setView(null);
      });
    return () => {
      closed = true;
    };
  }, [request, contentLocale, bundleId]);
  const statusNames = {
    unchecked: copyFor(locale, "尚未檢查", "Not checked"),
    answered: copyFor(locale, "已回答", "Answered"),
    partially_answered: copyFor(locale, "部分回答", "Partially answered"),
    no_relevant_content: copyFor(locale, "沒有相關內容", "No relevant content"),
  };
  function errorText(code: string) {
    if (code === "FAQ_VARIANTS_INVALID")
      return copyFor(
        locale,
        "替代問法最多八個，每個不超過二百字，且必須彼此不同並與主問題不同。",
        "Use at most eight alternatives of up to 200 characters each. They must be unique and differ from the main question.",
      );
    if (code.includes("CONFLICT") || code.includes("STALE"))
      return copyFor(
        locale,
        "內容版本已變更，請重新檢查後操作。",
        "The content version changed. Refresh and review again.",
      );
    return copyFor(
      locale,
      "操作未完成。請檢查模型與本機準備狀態後重試。",
      "Could not complete. Check models and local preparation, then retry.",
    );
  }
  async function run(operation: () => Promise<void>) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setNotice("");
    try {
      if (active()) await operation();
    } catch (error) {
      if (active())
        setNotice(
          errorText(error instanceof Error ? error.message : "REQUEST_FAILED"),
        );
    } finally {
      if (active()) {
        await refresh().catch(() => undefined);
        if (active()) {
          busyRef.current = false;
          setBusy(false);
        }
      }
    }
  }
  async function generate(entry: FaqEntry) {
    return request<FaqEntry>(
      `/api/admin/portfolio/faq/${entry.entry_id}/regenerate`,
      {
        method: "POST",
        body: JSON.stringify({ revision: entry.revision }),
      },
    );
  }
  async function check() {
    const queue = await request<FaqView>("/api/admin/portfolio/faq/check", {
      method: "POST",
      body: JSON.stringify({ locale: contentLocale }),
    });
    if (!active()) return;
    setView(queue);
    // Per-project questions belong to the visitor questions step; regenerating
    // them here would withdraw their approval.
    const standard = queue.entries.filter(
      (entry) => entry.topic !== null && !entry.topic.startsWith("project:"),
    );
    for (const entry of standard) {
      if (!active()) return;
      setNotice(
        `${copyFor(locale, "使用模型檢查", "Checking with models")}: ${entry.question}`,
      );
      await generate(entry);
      if (!active()) return;
      await refresh();
    }
    if (!active()) return;
    setNotice(
      copyFor(
        locale,
        "問答檢查完成；可以逐題產生與審核。",
        "Questions checked. Generate and review answers one by one.",
      ),
    );
  }
  return (
    <section className="coverage-faq px-panel" aria-labelledby="faq-heading">
      <h2 id="faq-heading">
        {copyFor(
          locale,
          "檢查問答與審核",
          "Check and review questions and answers",
        )}
      </h2>
      <details className="publication-info px-info">
        <summary>
          ⓘ {copyFor(locale, "模型使用與審核說明", "Model use and review")}
        </summary>
        <p>
          {copyFor(
            locale,
            "檢查目前已準備的本機版本，會使用已選模型。缺口不會阻擋發布。問答只有核准後才提供給訪客。",
            "Check the prepared local version using your selected models. Gaps never block publication. Visitors receive only approved answers.",
          )}
        </p>
        <p>
          {copyFor(
            locale,
            "改寫會開啟貢獻編輯頁。儲存說明並更新 NPC 後，請重新產生並審核問答。新回答不保證會引用這段說明。",
            "Rewrite opens the contribution editor. Save your note and update the NPC, then regenerate and review the answer. The new answer may not quote this note.",
          )}
        </p>
      </details>
      {draftChanged && (
        <p>
          {copyFor(
            locale,
            "草稿已變更。檢查結果仍對應目前版本；更新 NPC 後再檢查新內容。",
            "The draft changed. Results refer to the current version; update the NPC to check the new content.",
          )}
        </p>
      )}
      <button
        className="px-button px-button--primary"
        type="button"
        disabled={busy || !bundleId}
        onClick={() => void run(check)}
      >
        {copyFor(
          locale,
          "使用模型檢查六個標準問題",
          "Check six standard questions with models",
        )}
      </button>
      <button
        className="px-button px-button--secondary"
        type="button"
        disabled={busy}
        onClick={() => void run(refresh)}
      >
        {copyFor(locale, "重新整理清單", "Refresh list")}
      </button>
      <button
        className="px-button px-button--secondary"
        type="button"
        disabled={busy || !bundleId}
        onClick={() =>
          void run(async () => {
            const payload = await request(
              `/api/admin/portfolio/faq/export?locale=${contentLocale}`,
            );
            const url = URL.createObjectURL(
              new Blob([JSON.stringify(payload, null, 2)], {
                type: "application/json",
              }),
            );
            const link = document.createElement("a");
            link.href = url;
            link.download = `faq-${contentLocale}.json`;
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          })
        }
      >
        {copyFor(locale, "下載已核准 FAQ JSON", "Download approved FAQ JSON")}
      </button>
      <label htmlFor="faq-repository">
        {copyFor(locale, "要補充說明的專案", "Project to add a note to")}
      </label>
      <select
        className="px-field"
        id="faq-repository"
        value={
          repositories.includes(repository)
            ? repository
            : (repositories[0] ?? "")
        }
        onChange={(event) => setRepository(event.target.value)}
      >
        {repositories.map((slug) => (
          <option key={slug} value={slug}>
            {slug}
          </option>
        ))}
      </select>
      <p role="status">{notice}</p>
      {(view?.locale === contentLocale ? view.entries : []).map((entry) => (
        <article
          lang={contentLocale}
          className="coverage-faq__entry"
          key={entry.entry_id}
          aria-label={entry.question}
        >
          <h3>{entry.question}</h3>
          {entry.variants.length > 0 && (
            <p>
              {copyFor(
                locale,
                "核准的替代問法：",
                "Approved alternate questions: ",
              )}
              {entry.variants.join(copyFor(locale, "、", " · "))}
            </p>
          )}
          <p>
            {statusNames[entry.coverage_status]}
            {entry.no_match_reason && (
              <span>
                {" "}
                · {adminCopy(locale, noMatchLabels[entry.no_match_reason])}
              </span>
            )}
          </p>
          {entry.needs_reconfirmation && (
            <p>
              {copyFor(
                locale,
                "網站資料已更新，需要重新產生並確認；目前不會顯示給訪客。",
                "The website data changed. Regenerate and confirm again; visitors cannot see this answer yet.",
              )}
            </p>
          )}
          <p>
            {entry.review_state === "approved"
              ? copyFor(locale, "已核准", "Approved")
              : entry.review_state === "rejected"
                ? copyFor(locale, "已拒絕", "Rejected")
                : copyFor(locale, "待審核", "Pending review")}
          </p>
          {entry.answer_markdown && (
            <p className="coverage-faq__answer">{entry.answer_markdown}</p>
          )}
          <ul>
            {entry.citations.map((citation, index) => (
              <li key={index}>
                <a href={citation.url} target="_blank" rel="noreferrer">
                  {citation.title}
                </a>
              </li>
            ))}
          </ul>
          {entry.dropped_segments.length > 0 && (
            <details>
              <summary>
                {copyFor(
                  locale,
                  "只有你看得到：哪些段落沒採用",
                  "Only you can see this: parts that were skipped",
                )}
              </summary>
              <ul>
                {entry.dropped_segments.map((segment) => (
                  <li key={segment.segment_index}>
                    {segment.segment_index + 1}:{" "}
                    {segment.reason_codes.join(", ")}
                  </li>
                ))}
              </ul>
            </details>
          )}
          {entry.error_code && (
            <p role="alert">{errorText(entry.error_code)}</p>
          )}
          <button
            className="px-button px-button--secondary"
            type="button"
            disabled={
              busy ||
              entry.needs_reconfirmation ||
              !entry.answer_markdown ||
              !!entry.error_code
            }
            onClick={() =>
              void run(async () => {
                await request(
                  `/api/admin/portfolio/faq/${entry.entry_id}/review`,
                  {
                    method: "POST",
                    body: JSON.stringify({
                      revision: entry.revision,
                      action: "approve",
                    }),
                  },
                );
              })
            }
          >
            {copyFor(locale, "核准", "Approve")}
          </button>
          <button
            className="px-button px-button--secondary"
            type="button"
            disabled={busy || entry.needs_reconfirmation}
            onClick={() =>
              void run(async () => {
                await request(
                  `/api/admin/portfolio/faq/${entry.entry_id}/review`,
                  {
                    method: "POST",
                    body: JSON.stringify({
                      revision: entry.revision,
                      action: "reject",
                    }),
                  },
                );
              })
            }
          >
            {copyFor(locale, "拒絕", "Reject")}
          </button>
          <button
            className="px-button px-button--secondary"
            type="button"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                await generate(entry);
              })
            }
          >
            {copyFor(locale, "使用模型重新產生", "Regenerate with models")}
          </button>
          <button
            className="px-button px-button--secondary"
            type="button"
            disabled={busy || entry.needs_reconfirmation}
            aria-expanded={variantsEntryId === entry.entry_id}
            onClick={() => {
              setVariantsEntryId(entry.entry_id);
              setVariantsText(entry.variants.join("\n"));
            }}
          >
            {copyFor(locale, "編輯替代問法", "Edit alternate questions")}
          </button>
          <button
            className="px-button px-button--secondary"
            type="button"
            disabled={busy || !repositories.length}
            onClick={() =>
              onAddClaim(repository || repositories[0], entry.claim_kind)
            }
          >
            {copyFor(locale, "改寫為我的說明", "Rewrite as my note")}
          </button>
          {entry.coverage_status !== "answered" && entry.topic && (
            <button
              className="px-button px-button--secondary"
              type="button"
              disabled={busy || !repositories.length}
              onClick={() =>
                onAddClaim(repository || repositories[0], entry.claim_kind)
              }
            >
              {copyFor(locale, "補一段說明", "Add a note to fill this gap")}
            </button>
          )}
          {variantsEntryId === entry.entry_id && (
            <div>
              <label htmlFor={`faq-variants-${entry.entry_id}`}>
                {copyFor(
                  locale,
                  "每行輸入一個替代問法（最多八個，每個 200 字）",
                  "Enter one alternate question per line (up to eight, 200 characters each)",
                )}
              </label>
              <textarea
                className="px-field"
                id={`faq-variants-${entry.entry_id}`}
                maxLength={1607}
                onChange={(event) => setVariantsText(event.target.value)}
                rows={4}
                value={variantsText}
              />
              <p>
                {copyFor(
                  locale,
                  "儲存後這題會回到待審核；答案不會被修改。",
                  "Saving returns this item to pending review; its answer is not changed.",
                )}
              </p>
              <button
                className="px-button px-button--secondary"
                type="button"
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    await request<FaqEntry>(
                      `/api/admin/portfolio/faq/${entry.entry_id}/variants`,
                      {
                        method: "PUT",
                        body: JSON.stringify({
                          revision: entry.revision,
                          bundle_id: entry.bundle_id,
                          variants: variantsText
                            .split(/\r?\n/)
                            .map((variant) => variant.trim())
                            .filter(Boolean),
                        }),
                      },
                    );
                    setVariantsEntryId(null);
                    setVariantsText("");
                  })
                }
              >
                {copyFor(locale, "儲存替代問法", "Save alternate questions")}
              </button>
              <button
                className="px-button px-button--secondary"
                type="button"
                disabled={busy}
                onClick={() => {
                  setVariantsEntryId(null);
                  setVariantsText("");
                }}
              >
                {copyFor(locale, "取消", "Cancel")}
              </button>
            </div>
          )}
        </article>
      ))}
    </section>
  );
}
