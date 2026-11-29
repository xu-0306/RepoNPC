import { copyFor } from "../../i18n/adminChrome";
import type { LanguageTag } from "../../i18n/languages";
import "../../p4-w3.css";
import { useEffect, useRef, useState } from "react";
import type { FaqEntry, FaqView } from "./CoverageFaqPanel";
import {
  approveVisitorAnswers,
  canApprove,
  generateVisitorAnswers,
  isTicked,
  needsAnswer,
  visitorQuestionEntries,
  type Request,
} from "./visitorQuestions";

export function VisitorQuestionsStep({
  locale,
  contentLocale,
  request,
  repositories,
  bundleId,
}: {
  locale: LanguageTag;
  contentLocale: LanguageTag;
  request: Request;
  repositories: string[];
  bundleId: string | null;
}) {
  const alive = useRef(true);
  const busyRef = useRef(false);
  const [view, setView] = useState<FaqView | null>(null);
  const [ticks, setTicks] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const load = () =>
    request<FaqView>(`/api/admin/portfolio/faq?locale=${contentLocale}`).then(
      (value) => {
        if (alive.current) setView(value);
      },
    );
  useEffect(() => {
    alive.current = true;
    if (bundleId)
      void request<FaqView>(`/api/admin/portfolio/faq?locale=${contentLocale}`)
        .then((value) => {
          if (alive.current) setView(value);
        })
        .catch(() => undefined);
    return () => {
      alive.current = false;
    };
  }, [request, contentLocale, bundleId]);

  async function run(operation: () => Promise<string>) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setNotice("");
    let message: string;
    try {
      message = await operation();
    } catch (error) {
      message =
        error instanceof Error && error.message === "FAQ_NOT_READY"
          ? copyFor(
              locale,
              "請先把「內容語言」切到原文語言產生回答。",
              "Switch the content language to the original language and generate there first.",
            )
          : copyFor(
              locale,
              "沒有全部完成。請確認模型可用後再按一次，已產生的回答會保留。",
              "Not everything finished. Check that the model is available and try again. Generated answers are kept.",
            );
    }
    await load().catch(() => undefined);
    busyRef.current = false;
    if (!alive.current) return;
    setNotice(message);
    setBusy(false);
  }

  const entries = visitorQuestionEntries(view?.entries ?? [], repositories);
  const ticked = entries.filter((entry) => isTicked(entry, ticks));
  const isApproved = (entry: FaqEntry) =>
    entry.review_state === "approved" && !needsAnswer(entry);
  const approved = entries.filter(isApproved).length;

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
        "查不到相關內容，不會提供給訪客。可以再按一次產生回答。",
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
          "即時聊天沒開時，訪客只能點您核准過的問答。請在下載網站前完成；網站有多種語言時，每種語言各做一次。",
          "When live chat is off, visitors can only select answers you approved. Do this before downloading the site, once for each language the site has.",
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
                await generateVisitorAnswers(
                  request,
                  contentLocale,
                  repositories,
                  (question, position, total) =>
                    setNotice(
                      `${copyFor(locale, "正在產生回答", "Generating answers")} ${position} / ${total}: ${question}`,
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
            {copyFor(locale, "一次產生回答", "Generate all answers")}
          </button>
          <p role="status">{notice}</p>
          {entries.map((entry) => (
            <article className="coverage-faq__entry" key={entry.entry_id}>
              {isApproved(entry) ? (
                // Nothing left to decide, and an empty box would read as "left out".
                <p lang={contentLocale}>{entry.question}</p>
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
                  <span className="checkbox-field__text" lang={contentLocale}>
                    {entry.question}
                  </span>
                </label>
              )}
              <p>{statusText(entry)}</p>
              {entry.answer_markdown && (
                <details>
                  <summary>{copyFor(locale, "看回答", "Read answer")}</summary>
                  <p className="coverage-faq__answer" lang={contentLocale}>
                    {entry.answer_markdown}
                  </p>
                  <ul>
                    {entry.citations.map((citation, index) => (
                      <li key={index}>
                        <a href={citation.url} target="_blank" rel="noreferrer">
                          {citation.title}
                        </a>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </article>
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
