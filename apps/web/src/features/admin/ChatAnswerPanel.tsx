import { adminTemplate, copyFor } from "../../i18n/adminChrome";
import { useEffect, useState } from "react";
import { chromeLocale } from "../../i18n/languages";
import type { AdminLocale } from "./AdminWorkspace";
import {
  type ChatAnswerDraft,
  type ChatAnswerSettingsView,
  CHUNK_COUNT_MAX,
  CHUNK_COUNT_MIN,
  draftFromAnswerSettings,
  parseChatAnswerDraft,
} from "./chatAnswerSettings";
import { InfoParagraphs } from "./InfoParagraphs";
import type { VisitorGatewayRequest } from "./VisitorGatewayPanel";

const PATH = "/api/admin/chat-answer-settings";

export function ChatAnswerForm({
  locale,
  draft,
  saving,
  notice,
  onEdit,
  onSave,
}: {
  locale: AdminLocale;
  draft: ChatAnswerDraft;
  saving: boolean;
  notice: "" | "saved" | "failed";
  onEdit: (next: ChatAnswerDraft) => void;
  onSave: () => void;
}) {
  const zh = chromeLocale(locale) === "zh-TW";
  const valid = parseChatAnswerDraft(draft) !== null;
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (valid && !saving) onSave();
      }}
    >
      <fieldset disabled={saving}>
        <legend>{copyFor(locale, "回答設定", "Answer settings")}</legend>
        <label htmlFor="chat-answer-chunk-count">
          {zh
            ? adminTemplate(
                locale,
              )`每題給 AI 看幾段專案內容（${CHUNK_COUNT_MIN} 到 ${CHUNK_COUNT_MAX}）`
            : `How many passages of project content to give the AI per question (${CHUNK_COUNT_MIN} to ${CHUNK_COUNT_MAX})`}
          <input
            className="px-field"
            id="chat-answer-chunk-count"
            inputMode="numeric"
            onChange={(event) =>
              onEdit({ ...draft, chunkCount: event.target.value })
            }
            spellCheck={false}
            type="text"
            value={draft.chunkCount}
          />
        </label>
        <InfoParagraphs
          locale={locale}
          text={copyFor(
            locale,
            "建立網站資料時，RepoNPC 會把專案的程式與文件切成一小段一小段。數字越大，越容易找到答案，但每次送給 AI 的文字也越多、回答越慢。改了馬上對下一個問題生效。",
            "When building the website data, RepoNPC splits your project's code and documents into small passages. A higher number finds more answers, but sends more text to the AI and answers more slowly. A change applies to the very next question.",
          )}
        />
        <label htmlFor="chat-answer-tools">
          <input
            checked={draft.toolsEnabled}
            id="chat-answer-tools"
            onChange={(event) =>
              onEdit({ ...draft, toolsEnabled: event.target.checked })
            }
            type="checkbox"
          />{" "}
          {copyFor(
            locale,
            "回答前讓 AI 先查看專案檔案",
            "Let the AI look through project files before answering",
          )}
        </label>
        <InfoParagraphs
          locale={locale}
          text={copyFor(
            locale,
            "開啟後，AI 回答前可以先搜尋專案、查看已收錄的檔案，再挑出要用的段落。它只會讀取網站資料裡的內容，不能碰你的電腦或網路，也不能執行任何指令。找得更準，但每個問題會多呼叫幾次 AI，回答更久，使用外部服務時也可能花更多費用。",
            "When on, the AI may first search the project and read files already included in the website data, then pick the passages to use. It can only read what is in the website data—never your computer or the network, and it cannot run commands. It finds answers more reliably, but each question makes a few more AI calls, so answers take longer and may cost more with a paid service.",
          )}
        />
      </fieldset>
      {!valid && (
        <p role="alert">
          {zh
            ? adminTemplate(
                locale,
              )`每題給 AI 看的段落數要是 ${CHUNK_COUNT_MIN} 到 ${CHUNK_COUNT_MAX} 的整數。`
            : `The number of passages per question must be a whole number from ${CHUNK_COUNT_MIN} to ${CHUNK_COUNT_MAX}.`}
        </p>
      )}
      {notice !== "" && (
        <p role="status">
          {notice === "saved"
            ? copyFor(locale, "已儲存。", "Saved.")
            : copyFor(
                locale,
                "無法儲存。請稍後再試。",
                "Could not save. Please try again later.",
              )}
        </p>
      )}
      <button
        className="px-button px-button--secondary"
        disabled={!valid || saving}
        type="submit"
      >
        {copyFor(locale, "儲存", "Save")}
      </button>
    </form>
  );
}

export function ChatAnswerPanel({
  locale,
  request,
}: {
  locale: AdminLocale;
  request: VisitorGatewayRequest;
}) {
  const [draft, setDraft] = useState<ChatAnswerDraft | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<"" | "saved" | "failed">("");

  useEffect(() => {
    let closed = false;
    request<ChatAnswerSettingsView>(PATH)
      .then((next) => {
        if (!closed) setDraft(draftFromAnswerSettings(next.settings));
      })
      .catch(() => {
        if (!closed) setLoadFailed(true);
      });
    return () => {
      closed = true;
    };
  }, [request]);

  if (loadFailed) {
    return (
      <p role="alert">
        {copyFor(
          locale,
          "無法載入回答設定。",
          "Could not load the answer settings.",
        )}
      </p>
    );
  }
  if (draft === null) {
    return <p role="status">{copyFor(locale, "載入中…", "Loading…")}</p>;
  }

  const save = () => {
    const body = parseChatAnswerDraft(draft);
    if (body === null) return;
    setSaving(true);
    setNotice("");
    request<ChatAnswerSettingsView>(PATH, {
      method: "PUT",
      body: JSON.stringify(body),
    })
      .then((next) => {
        setDraft(draftFromAnswerSettings(next.settings));
        setNotice("saved");
      })
      .catch(() => setNotice("failed"))
      .finally(() => setSaving(false));
  };

  return (
    <ChatAnswerForm
      draft={draft}
      locale={locale}
      notice={notice}
      onEdit={(next) => {
        setNotice("");
        setDraft(next);
      }}
      onSave={save}
      saving={saving}
    />
  );
}
