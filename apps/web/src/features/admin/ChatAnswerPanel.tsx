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
              )`每題提供給模型的資料塊數量（${CHUNK_COUNT_MIN} 到 ${CHUNK_COUNT_MAX}）`
            : `Data blocks given to the model per question (${CHUNK_COUNT_MIN} to ${CHUNK_COUNT_MAX})`}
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
            "資料塊是建立網站資料時，把專案的程式與文件切成的小段。數字越大，越容易找到答案，但每次送給模型的文字也越多、回答越慢。改了馬上對下一個問題生效。",
            "A data block is a small piece of a project's code or documents, cut when the site data was built. A higher number finds more answers, but sends more text to the model and answers more slowly. A change applies to the very next question.",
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
            "讓模型回答前自己查程式（只讀）",
            "Let the model look things up in the code before answering (read-only)",
          )}
        </label>
        <InfoParagraphs
          locale={locale}
          text={copyFor(
            locale,
            "開啟後，模型回答前可以先搜尋專案、讀取已收錄的檔案，再挑出要用的資料塊。它只能讀網站資料裡的內容，不能讀你的電腦，也不能執行任何指令。找得更準，但每個問題會多幾次模型呼叫，花得更久也更貴。",
            "When on, the model may first search the project and read files that are in the site data, then pick the data blocks to use. It can only read what is in the site data, never your computer, and it cannot run anything. It finds answers more reliably, but each question makes a few more model calls, so it is slower and costs more.",
          )}
        />
      </fieldset>
      {!valid && (
        <p role="alert">
          {zh
            ? adminTemplate(
                locale,
              )`資料塊數量要是 ${CHUNK_COUNT_MIN} 到 ${CHUNK_COUNT_MAX} 的整數。`
            : `The number of data blocks must be a whole number from ${CHUNK_COUNT_MIN} to ${CHUNK_COUNT_MAX}.`}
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
