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

function formatLanguageNames(
  locale: LanguageTag,
  list: readonly LanguageTag[],
): string {
  const separator = chromeLocale(locale) === "zh-TW" ? "、" : ", ";
  return list.map(endonym).join(separator);
}

function approvalFailureMessage(
  locale: LanguageTag,
  error: VisitorQuestionApprovalError,
  failedReloads: readonly LanguageTag[] = [],
): string {
  const zh = chromeLocale(locale) === "zh-TW";
  const remaining = error.total - error.approved;
  if (failedReloads.length > 0) {
    const failedNames = formatLanguageNames(locale, failedReloads);
    if (error.approved > 0) {
      return zh
        ? adminTemplate(
            locale,
          )`已核准 ${error.approved} 題，但有 ${remaining} 題未核准成功。重新讀取以下語言失敗：${failedNames}。這些語言顯示的仍是舊狀態，請先重新讀取後再確認。`
        : `Approved ${error.approved}, but ${remaining} could not be approved. Failed to reload: ${failedNames}. Their shown status may be outdated; reload them before trying again.`;
    }
    return zh
      ? adminTemplate(
          locale,
        )`核准未完成。重新讀取以下語言失敗：${failedNames}。這些語言顯示的仍是舊狀態，請先重新讀取後再確認。`
      : `Approval did not finish. Failed to reload: ${failedNames}. Their shown status may be outdated; reload them before trying again.`;
  }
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
  onApprovedCountChange,
}: {
  locale: LanguageTag;
  siteLanguages: readonly LanguageTag[];
  request: Request;
  repositories: string[];
  bundleId: string | null;
  onApprovedCountChange?: (count: number | null) => void;
}) {
  const zh = chromeLocale(locale) === "zh-TW";
  const languages = siteLanguages.length ? siteLanguages : [locale];
  const languagesKey = languages.join(",");
  const alive = useRef(true);
  const busyRef = useRef(false);
  const contextGenerationRef = useRef(0);
  const languageLoadSeqRef = useRef<Partial<Record<LanguageTag, number>>>({});
  const [views, setViews] = useState<Partial<Record<LanguageTag, FaqView>>>({});
  const [ticks, setTicks] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{
    render: (locale: LanguageTag) => string;
  } | null>(null);
  const [failedLanguages, setFailedLanguages] = useState<LanguageTag[] | null>(
    null,
  );
  const [loaded, setLoaded] = useState(false);
  const languagesRef = useRef(languages);
  languagesRef.current = languages;
  const requestRef = useRef(request);
  requestRef.current = request;
  const onApprovedCountChangeRef = useRef(onApprovedCountChange);
  onApprovedCountChangeRef.current = onApprovedCountChange;

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const loadLanguages = useCallback(
    async (
      targetLanguages?: readonly LanguageTag[],
      expectedContextGeneration = contextGenerationRef.current,
    ): Promise<LanguageTag[]> => {
      const targets = targetLanguages?.length
        ? targetLanguages
        : languagesRef.current;
      const assignedSeq = new Map<LanguageTag, number>();
      for (const language of targets) {
        const nextSeq = (languageLoadSeqRef.current[language] ?? 0) + 1;
        languageLoadSeqRef.current[language] = nextSeq;
        assignedSeq.set(language, nextSeq);
      }
      const results = await Promise.allSettled(
        targets.map(
          async (language) =>
            [
              language,
              await requestRef.current<FaqView>(
                `/api/admin/portfolio/faq?locale=${language}`,
              ),
            ] as const,
        ),
      );
      if (
        !alive.current ||
        contextGenerationRef.current !== expectedContextGeneration
      ) {
        return [];
      }
      const succeeded = new Set<LanguageTag>();
      const failed: LanguageTag[] = [];
      const freshViews = new Map<LanguageTag, FaqView>();
      results.forEach((result, index) => {
        const language = targets[index];
        if (
          languageLoadSeqRef.current[language] !== assignedSeq.get(language)
        ) {
          return;
        }
        if (result.status === "fulfilled") {
          succeeded.add(language);
          freshViews.set(language, result.value[1]);
        } else {
          failed.push(language);
        }
      });
      if (succeeded.size === 0 && failed.length === 0) {
        return [];
      }
      if (freshViews.size > 0) {
        setViews((current) => {
          const next: Partial<Record<LanguageTag, FaqView>> = { ...current };
          for (const [language, value] of freshViews) {
            next[language] = value;
          }
          return next;
        });
      }
      setFailedLanguages((current) => {
        const remaining = (current ?? []).filter(
          (language) =>
            languagesRef.current.includes(language) &&
            !succeeded.has(language) &&
            !failed.includes(language),
        );
        const combined = [...remaining, ...failed];
        return combined.length > 0 ? combined : null;
      });
      setLoaded(true);
      return failed;
    },
    [],
  );

  useEffect(() => {
    const contextGeneration = ++contextGenerationRef.current;
    languageLoadSeqRef.current = {};
    busyRef.current = false;
    setBusy(false);
    setViews({});
    setTicks({});
    setNotice(null);
    setFailedLanguages(null);
    setLoaded(false);
    if (bundleId) {
      void loadLanguages(undefined, contextGeneration);
    }
  }, [loadLanguages, languagesKey, bundleId]);

  async function retryReload(targets: readonly LanguageTag[]) {
    if (busyRef.current || targets.length === 0) return;
    const contextGeneration = contextGenerationRef.current;
    busyRef.current = true;
    setBusy(true);
    setNotice(null);
    const stillFailed = await loadLanguages(targets, contextGeneration).catch(
      () => [...targets],
    );
    if (!alive.current || contextGenerationRef.current !== contextGeneration) {
      return;
    }
    busyRef.current = false;
    if (stillFailed.length > 0) {
      setNotice({
        render: (targetLocale: LanguageTag) => {
          const names = formatLanguageNames(targetLocale, stillFailed);
          return chromeLocale(targetLocale) === "zh-TW"
            ? adminTemplate(
                targetLocale,
              )`重新讀取以下語言仍失敗：${names}。請確認本機服務可用後再試。`
            : `Still unable to reload: ${names}. Check that the local service is available and try again.`;
        },
      });
    } else {
      const reloadedTargets = [...targets];
      setNotice({
        render: (targetLocale: LanguageTag) => {
          const names = formatLanguageNames(targetLocale, reloadedTargets);
          return chromeLocale(targetLocale) === "zh-TW"
            ? adminTemplate(targetLocale)`已重新讀取 ${names} 的問答狀態。`
            : `Reloaded ${names} questions.`;
        },
      });
    }
    setBusy(false);
  }

  async function run(
    operation: (
      isCurrent: () => boolean,
    ) => Promise<(targetLocale: LanguageTag) => string>,
  ) {
    if (busyRef.current) return;
    const contextGeneration = contextGenerationRef.current;
    const isCurrent = () =>
      alive.current && contextGenerationRef.current === contextGeneration;
    busyRef.current = true;
    setBusy(true);
    setNotice(null);
    let messageBuilder: ((targetLocale: LanguageTag) => string) | null = null;
    let approvalError: VisitorQuestionApprovalError | null = null;
    try {
      messageBuilder = await operation(isCurrent);
    } catch (error) {
      if (error instanceof VisitorQuestionGenerationError) {
        messageBuilder = (targetLocale) =>
          generationFailureMessage(targetLocale, error);
      } else if (error instanceof VisitorQuestionApprovalError) {
        approvalError = error;
      } else {
        messageBuilder = (targetLocale) =>
          copyFor(
            targetLocale,
            "沒有全部完成。請確認模型可用後再按一次，已產生的回答會保留。",
            "Not everything finished. Check that the model is available and try again. Generated answers are kept.",
          );
      }
    }
    if (!isCurrent()) return;
    const failedReloads = await loadLanguages(
      undefined,
      contextGeneration,
    ).catch(() => [...languagesRef.current]);
    if (!isCurrent()) return;
    const finalNotice: (targetLocale: LanguageTag) => string = approvalError
      ? (targetLocale) =>
          approvalFailureMessage(targetLocale, approvalError, failedReloads)
      : failedReloads.length > 0
        ? (targetLocale) => {
            const base = messageBuilder ? messageBuilder(targetLocale) : "";
            const names = formatLanguageNames(targetLocale, failedReloads);
            const reloadWarning =
              chromeLocale(targetLocale) === "zh-TW"
                ? adminTemplate(
                    targetLocale,
                  )`重新讀取以下語言失敗：${names}。請使用下方重試按鈕重新讀取。`
                : `Failed to reload: ${names}. Use the retry button below to reload.`;
            return base ? `${base} ${reloadWarning}` : reloadWarning;
          }
        : (messageBuilder ?? (() => ""));
    busyRef.current = false;
    setNotice({ render: finalNotice });
    setBusy(false);
  }

  const failedReloads = failedLanguages ?? [];
  const groups = languages.map((language) => ({
    language,
    entries: visitorQuestionEntries(
      views[language]?.entries ?? [],
      repositories,
    ),
  }));
  const allEntries = groups.flatMap((group) => group.entries);
  const ticked = groups.flatMap((group) =>
    failedReloads.includes(group.language)
      ? []
      : group.entries.filter((entry) => isTicked(entry, ticks)),
  );
  const isApproved = (entry: FaqEntry) =>
    entry.review_state === "approved" && !needsAnswer(entry);
  const approved = allEntries.filter(isApproved).length;

  useEffect(() => {
    if (!bundleId || !loaded || failedReloads.length > 0) {
      onApprovedCountChangeRef.current?.(null);
      return;
    }
    onApprovedCountChangeRef.current?.(approved);
  }, [bundleId, loaded, approved, failedReloads.length]);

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
              void run(async (isCurrent) => {
                await generateVisitorAnswersForLanguages(
                  requestRef.current,
                  languages,
                  repositories,
                  (language, question, position, total) => {
                    if (!isCurrent()) return;
                    setNotice({
                      render: (targetLocale: LanguageTag) =>
                        chromeLocale(targetLocale) === "zh-TW"
                          ? adminTemplate(
                              targetLocale,
                            )`正在產生回答（${endonym(language)} ${position} / ${total}）：${question}`
                          : `Generating answers (${endonym(language)} ${position} / ${total}): ${question}`,
                    });
                  },
                  isCurrent,
                );
                return (targetLocale: LanguageTag) =>
                  copyFor(
                    targetLocale,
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
          <p role="status">{notice ? notice.render(locale) : ""}</p>
          {failedReloads.length > 1 && (
            <div className="publication-actions">
              <button
                className="px-button px-button--secondary"
                type="button"
                disabled={busy}
                onClick={() => void retryReload(failedReloads)}
              >
                {copyFor(
                  locale,
                  "重新讀取失敗的語言",
                  "Retry failed languages",
                )}
              </button>
            </div>
          )}
          {groups.map(({ language, entries }) => {
            const reloadFailed = failedReloads.includes(language);
            return (
              <section
                className="coverage-faq__language-group"
                key={language}
                aria-labelledby={`visitor-questions-lang-${language}`}
              >
                <h3 id={`visitor-questions-lang-${language}`} lang={language}>
                  {endonym(language)}
                </h3>
                {reloadFailed && (
                  <div className="publication-notice" role="alert">
                    <p>
                      {zh
                        ? adminTemplate(
                            locale,
                          )`${endonym(language)} 的問答狀態重新讀取失敗，目前顯示的可能不是最新狀態。`
                        : `Failed to reload ${endonym(language)} questions. The status shown may be outdated.`}
                    </p>
                    <button
                      className="px-button px-button--secondary"
                      type="button"
                      disabled={busy}
                      onClick={() => void retryReload([language])}
                    >
                      {zh
                        ? adminTemplate(locale)`重新讀取 ${endonym(language)}`
                        : `Retry loading ${endonym(language)}`}
                    </button>
                  </div>
                )}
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
                          disabled={busy || reloadFailed || !canApprove(entry)}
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
            );
          })}
          <button
            className="px-button px-button--primary"
            type="button"
            disabled={busy || ticked.length === 0}
            onClick={() =>
              void run(async () => {
                await approveVisitorAnswers(requestRef.current, ticked);
                return (targetLocale: LanguageTag) =>
                  copyFor(
                    targetLocale,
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
          <p data-testid="visitor-questions-summary">
            {failedReloads.length > 0
              ? zh
                ? adminTemplate(
                    locale,
                  )`部分語言（${formatLanguageNames(locale, failedReloads)}）尚未重新讀取成功，暫時無法確認所有語言的已核准總題數。請先重新讀取失敗的語言。`
                : `Could not confirm the total approved count because reloading failed for: ${formatLanguageNames(locale, failedReloads)}. Retry loading the failed languages first.`
              : approved > 0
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
