import { adminTemplate, copyFor } from "../../i18n/adminChrome";
import { chromeLocale, endonym, type LanguageTag } from "../../i18n/languages";
import "../../p4-w3.css";
import { useCallback, useEffect, useRef, useState } from "react";
import type { FaqEntry, FaqView } from "./CoverageFaqPanel";
import {
  VisitorQuestionApprovalError,
  VisitorQuestionGenerationError,
  approveVisitorAnswers,
  canApprove,
  generateVisitorAnswersForLanguages,
  isTicked,
  needsAnswer,
  visitorQuestionEntries,
  type Request,
} from "./visitorQuestions";

function generationFailureMessage(
  locale: LanguageTag,
  error: VisitorQuestionGenerationError,
): string {
  const languageName = endonym(error.language);
  const zh = chromeLocale(locale) === "zh-TW";
  if (error.remainingInLanguage !== null) {
    if (error.remainingLanguages > 0) {
      return zh
        ? adminTemplate(
            locale,
          )`「${languageName}」尚未全部完成，這個語言還剩 ${error.remainingInLanguage} 題，另有 ${error.remainingLanguages} 個語言待產生。已產生的回答會保留；請確認模型可用後再按一次繼續。`
        : `Stopped on ${languageName} with ${error.remainingInLanguage} left in this language and ${error.remainingLanguages} more ${error.remainingLanguages === 1 ? "language" : "languages"} remaining. Generated answers are kept. Check that the model is available and try again to continue.`;
    }
    return zh
      ? adminTemplate(
          locale,
        )`「${languageName}」尚未全部完成，還剩 ${error.remainingInLanguage} 題。已產生的回答會保留；請確認模型可用後再按一次繼續。`
      : `Stopped on ${languageName} with ${error.remainingInLanguage} left. Generated answers are kept. Check that the model is available and try again to continue.`;
  }
  const remainingTotal = error.remainingLanguages + 1;
  return zh
    ? adminTemplate(
        locale,
      )`「${languageName}」尚未全部完成，還有 ${remainingTotal} 個語言待產生。已產生的回答會保留；請確認模型可用後再按一次繼續。`
    : `Stopped on ${languageName} with ${remainingTotal} ${remainingTotal === 1 ? "language" : "languages"} remaining. Generated answers are kept. Check that the model is available and try again to continue.`;
}

function approvalFailureMessage(
  locale: LanguageTag,
  error: VisitorQuestionApprovalError,
): string {
  const zh = chromeLocale(locale) === "zh-TW";
  const remaining = error.total - error.approved;
  if (error.approved > 0) {
    return zh
      ? adminTemplate(
          locale,
        )`已核准 ${error.approved} 題，但有 ${remaining} 題未核准成功。已重新載入所有語言的狀態，請確認後再試。`
      : `Approved ${error.approved}, but ${remaining} could not be approved. Reloaded every language; check the status and try again.`;
  }
  return copyFor(
    locale,
    "核准未完成。已重新載入所有語言的狀態，請確認後再試。",
    "Approval did not finish. Reloaded every language; check the status and try again.",
  );
}

export function VisitorQuestionsStep({
  locale,
  siteLanguages,
  request,
  repositories,
  bundleId,
}: {
  locale: LanguageTag;
  siteLanguages: readonly LanguageTag[];
  request: Request;
  repositories: string[];
  bundleId: string | null;
}) {
  const zh = chromeLocale(locale) === "zh-TW";
  const languages = siteLanguages.length ? siteLanguages : [locale];
  const languagesKey = languages.join(",");
  const alive = useRef(true);
  const busyRef = useRef(false);
  const [views, setViews] = useState<Partial<Record<LanguageTag, FaqView>>>({});
  const [ticks, setTicks] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const languagesRef = useRef(languages);
  languagesRef.current = languages;

  const loadAll = useCallback(
    async (cancelled = () => !alive.current) => {
      const targets = languagesRef.current;
      const results = await Promise.allSettled(
        targets.map(
          async (language) =>
            [
              language,
              await request<FaqView>(
                `/api/admin/portfolio/faq?locale=${language}`,
              ),
            ] as const,
        ),
      );
      if (cancelled()) return;
      setViews((current) => {
        const next: Partial<Record<LanguageTag, FaqView>> = { ...current };
        for (const result of results) {
          if (result.status === "fulfilled") {
            const [language, value] = result.value;
            next[language] = value;
          }
        }
        return next;
      });
    },
    [request],
  );

  useEffect(() => {
    alive.current = true;
    let cancelled = false;
    if (bundleId) {
      void loadAll(() => cancelled || !alive.current);
    }
    return () => {
      cancelled = true;
      alive.current = false;
    };
  }, [loadAll, languagesKey, bundleId]);

  async function run(operation: () => Promise<string>) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setNotice("");
    let message: string;
    try {
      message = await operation();
    } catch (error) {
      if (error instanceof VisitorQuestionGenerationError) {
        message = generationFailureMessage(locale, error);
      } else if (error instanceof VisitorQuestionApprovalError) {
        message = approvalFailureMessage(locale, error);
      } else {
        message = copyFor(
          locale,
          "沒有全部完成。請確認模型可用後再按一次，已產生的回答會保留。",
          "Not everything finished. Check that the model is available and try again. Generated answers are kept.",
        );
      }
    }
    await loadAll().catch(() => undefined);
    busyRef.current = false;
    if (!alive.current) return;
    setNotice(message);
    setBusy(false);
  }

  const groups = languages.map((language) => ({
    language,
    entries: visitorQuestionEntries(
      views[language]?.entries ?? [],
      repositories,
    ),
  }));
  const allEntries = groups.flatMap((group) => group.entries);
  const ticked = allEntries.filter((entry) => isTicked(entry, ticks));
  const isApproved = (entry: FaqEntry) =>
    entry.review_state === "approved" && !needsAnswer(entry);
  const approved = allEntries.filter(isApproved).length;

  function statusText(entry: FaqEntry): string {
    if (entry.error_code)
      return copyFor(locale, "產生失敗。", "Generation failed.");
    if (entry.needs_reconfirmation && entry.answer_markdown)
      return copyFor(
        locale,
        "NPC 重新準備過，需要再產生一次。",
        "The NPC was prepared again. Generate this answer again.",
      );
    if (!entry.answer_markdown)
      return copyFor(locale, "尚未產生回答。", "No answer yet.");
    if (entry.citations.length === 0)
      return copyFor(
        locale,
        "查不到相關內容，不會提供給訪客。可以重新產生問答。",
        "Nothing relevant was found, so visitors will not see it. You can generate again.",
      );
    if (entry.review_state === "approved")
      return copyFor(
        locale,
        "已核准，訪客可以點。",
        "Approved. Visitors can select it.",
      );
    const count = entry.citations.length;
    const sources = copyFor(
      locale,
      `附 ${count} 個出處。`,
      `Sources: ${count}.`,
    );
    return entry.coverage_status === "partially_answered"
      ? `${sources} ${copyFor(locale, "只回答了一部分。", "Only partly answered.")}`
      : sources;
  }

  return (
    <section
      className="coverage-faq px-panel"
      aria-labelledby="visitor-questions-heading"
    >
      <h2 id="visitor-questions-heading">
        {copyFor(
          locale,
          "讓訪客有問題可以問",
          "Give visitors something to ask",
        )}
      </h2>
      <p>
        {copyFor(
          locale,
          "即時聊天沒開時，訪客只能點你核准過的問答。請在下載網站前完成。可以略過，網站就只展示作品。",
          "When live chat is off, visitors can only select answers you approved. Do this before downloading the site. You can skip this, and the site will only show your work.",
        )}
      </p>
      {!bundleId ? (
        <p>
          {copyFor(
            locale,
            "先準備本機 NPC，才能產生回答。",
            "Prepare the local NPC before generating answers.",
          )}
        </p>
      ) : (
        <>
          <button
            className="px-button px-button--secondary"
            type="button"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                await generateVisitorAnswersForLanguages(
                  request,
                  languages,
                  repositories,
                  (language, question, position, total) =>
                    setNotice(
                      zh
                        ? adminTemplate(
                            locale,
                          )`正在產生回答（${endonym(language)} ${position} / ${total}）：${question}`
                        : `Generating answers (${endonym(language)} ${position} / ${total}): ${question}`,
                    ),
                  () => alive.current,
                );
                return copyFor(
                  locale,
                  "回答已備好。看過內容後，核准要給訪客的題目。",
                  "Answers are ready. Read them, then approve the ones visitors may see.",
                );
              })
            }
          >
            {copyFor(
              locale,
              "產生所有語言的問答",
              "Generate answers for every language",
            )}
          </button>
          <p role="status">{notice}</p>
          {groups.map(({ language, entries }) => (
            <section
              className="coverage-faq__language-group"
              key={language}
              aria-labelledby={`visitor-questions-lang-${language}`}
            >
              <h3 id={`visitor-questions-lang-${language}`} lang={language}>
                {endonym(language)}
              </h3>
              {entries.map((entry) => (
                <article className="coverage-faq__entry" key={entry.entry_id}>
                  {isApproved(entry) ? (
                    // Nothing left to decide, and an empty box would read as "left out".
                    <p lang={language}>{entry.question}</p>
                  ) : (
                    <label className="checkbox-field">
                      <input
                        type="checkbox"
                        checked={isTicked(entry, ticks)}
                        disabled={busy || !canApprove(entry)}
                        onChange={(event) =>
                          setTicks({
                            ...ticks,
                            [entry.entry_id]: event.target.checked,
                          })
                        }
                      />
                      <span className="checkbox-field__text" lang={language}>
                        {entry.question}
                      </span>
                    </label>
                  )}
                  <p>{statusText(entry)}</p>
                  {entry.answer_markdown && (
                    <details>
                      <summary>
                        {copyFor(locale, "看回答", "Read answer")}
                      </summary>
                      <p className="coverage-faq__answer" lang={language}>
                        {entry.answer_markdown}
                      </p>
                      <ul>
                        {entry.citations.map((citation, index) => (
                          <li key={index}>
                            <a
                              href={citation.url}
                              target="_blank"
                              rel="noreferrer"
                            >
                              {citation.title}
                            </a>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </article>
              ))}
            </section>
          ))}
          <button
            className="px-button px-button--primary"
            type="button"
            disabled={busy || ticked.length === 0}
            onClick={() =>
              void run(async () => {
                await approveVisitorAnswers(request, ticked);
                return copyFor(
                  locale,
                  "已核准。重新下載網站並上傳後，訪客才看得到。",
                  "Approved. Download the site again and upload it so visitors can see the answers.",
                );
              })
            }
          >
            {copyFor(
              locale,
              `核准勾選的 ${ticked.length} 題`,
              `Approve ${ticked.length} selected`,
            )}
          </button>
          <p>
            {approved > 0
              ? copyFor(
                  locale,
                  `已核准 ${approved} 題。重新準備 NPC 後，要再產生並核准一次。`,
                  `Approved answers: ${approved}. Preparing the NPC again requires generating and approving again.`,
                )
              : copyFor(
                  locale,
                  "可以略過，照樣能發佈。沒有核准的問答、也沒開即時聊天時，公開網站只展示作品。",
                  "You can skip this and still publish. With no approved answer and no live chat, the public site only shows your work.",
                )}
          </p>
        </>
      )}
    </section>
  );
}
