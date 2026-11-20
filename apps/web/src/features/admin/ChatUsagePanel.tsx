import { adminTemplate, copyFor } from "../../i18n/adminChrome";
import { useEffect, useState } from "react";
import { chromeLocale } from "../../i18n/languages";
import type { AdminLocale } from "./AdminWorkspace";
import {
  type ChatUsageDraft,
  type ChatUsageView,
  draftFromSettings,
  formatCost,
  parseChatUsageDraft,
} from "./chatUsage";
import { InfoParagraphs } from "./InfoParagraphs";
import type { VisitorGatewayRequest } from "./VisitorGatewayPanel";

const PATH = "/api/admin/chat-usage";

export function ChatUsageForm({
  locale,
  view,
  draft,
  saving,
  notice,
  onEdit,
  onSave,
}: {
  locale: AdminLocale;
  view: ChatUsageView;
  draft: ChatUsageDraft;
  saving: boolean;
  notice: "" | "saved" | "failed";
  onEdit: (field: keyof ChatUsageDraft, value: string) => void;
  onSave: () => void;
}) {
  const zh = chromeLocale(locale) === "zh-TW";
  const numberLocale = copyFor(locale, "zh-TW", "en");
  const valid = parseChatUsageDraft(draft) !== null;
  const env = view.environment;
  const currency = view.settings.price_currency;
  const field = (
    id: string,
    label: string,
    key: keyof ChatUsageDraft,
    placeholder = "",
  ) => (
    <label htmlFor={id}>
      {label}
      <input
        className="px-field"
        id={id}
        inputMode="decimal"
        onChange={(event) => onEdit(key, event.target.value)}
        placeholder={placeholder}
        spellCheck={false}
        type="text"
        value={draft[key]}
      />
    </label>
  );
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (valid && !saving) onSave();
      }}
    >
      <fieldset disabled={saving}>
        <legend>
          {copyFor(locale, "訪客提問上限", "Visitor question limit")}
        </legend>
        {field(
          "chat-usage-visitor-limit",
          copyFor(
            locale,
            "每位訪客每天最多可以問幾次",
            "Questions each visitor can ask per day",
          ),
          "visitorLimit",
        )}
        <InfoParagraphs
          locale={locale}
          text={copyFor(
            locale,
            "每位訪客各自計算，隔天重新開始。分辨不出訪客時（本機測試、共用模式），這個上限不會生效，只有下面的全站上限保護。",
            "Each visitor is counted separately and starts again the next day. When visitors cannot be told apart (local testing, shared mode), this limit does not apply. Only the overall limit below protects you.",
          )}
        />
        {field(
          "chat-usage-ceiling",
          copyFor(
            locale,
            "全站每天安全上限（所有訪客加總）",
            "Overall daily safety limit (all visitors together)",
          ),
          "ceiling",
          env.global_daily_ceiling === null
            ? ""
            : zh
              ? adminTemplate(
                  locale,
                )`留空使用預設值 ${env.global_daily_ceiling}`
              : `Empty uses the default ${env.global_daily_ceiling}`,
        )}
        <InfoParagraphs
          locale={locale}
          text={copyFor(
            locale,
            "不管有多少訪客，加總超過這個數字就暫停到明天。這是花費的天花板。",
            "No matter how many visitors there are, chat pauses until tomorrow after this many questions. It caps your cost.",
          )}
        />
      </fieldset>
      <fieldset disabled={saving}>
        <legend>
          {copyFor(locale, "模型單價（選填）", "Model price (optional)")}
        </legend>
        {field(
          "chat-usage-input-price",
          copyFor(
            locale,
            "輸入：每一百萬 token 的價格",
            "Input: price per million tokens",
          ),
          "inputPrice",
          env.input_price_per_million === null
            ? ""
            : String(env.input_price_per_million),
        )}
        {field(
          "chat-usage-output-price",
          copyFor(
            locale,
            "輸出：每一百萬 token 的價格",
            "Output: price per million tokens",
          ),
          "outputPrice",
          env.output_price_per_million === null
            ? ""
            : String(env.output_price_per_million),
        )}
        {field(
          "chat-usage-currency",
          copyFor(locale, "貨幣名稱", "Currency name"),
          "currency",
        )}
        <InfoParagraphs
          locale={locale}
          text={copyFor(
            locale,
            "兩個價格都填了才會顯示估計金額。價格請看你的模型供應商。金額只是估計，不等於帳單。",
            "The estimated cost shows only when both prices are set. Check your model provider for the prices. The cost is an estimate, not your bill.",
          )}
        />
      </fieldset>
      {!valid && (
        <p role="alert">
          {copyFor(
            locale,
            "請檢查數字：次數要是 1 以上的整數，價格要是 0 以上的數字，貨幣名稱 1 到 8 個字。",
            "Check the numbers. Counts must be whole numbers from 1. Prices must be 0 or more. The currency name is 1 to 8 characters.",
          )}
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
      <h4>{copyFor(locale, "最近每日用量", "Recent daily usage")}</h4>
      {view.days.length === 0 ? (
        <p>
          {copyFor(locale, "還沒有訪客提問。", "No visitor questions yet.")}
        </p>
      ) : (
        <table>
          <thead>
            <tr>
              <th scope="col">
                {copyFor(locale, "日期（UTC）", "Date (UTC)")}
              </th>
              <th scope="col">{copyFor(locale, "提問數", "Questions")}</th>
              <th scope="col">
                {copyFor(locale, "輸入 token", "Input tokens")}
              </th>
              <th scope="col">
                {copyFor(locale, "輸出 token", "Output tokens")}
              </th>
              <th scope="col">
                {copyFor(locale, "估計金額", "Estimated cost")}
              </th>
            </tr>
          </thead>
          <tbody>
            {view.days.map((day) => (
              <tr key={day.usage_date}>
                <td>{day.usage_date}</td>
                <td>{day.accepted_count}</td>
                <td>{day.input_token_count ?? "—"}</td>
                <td>{day.output_token_count ?? "—"}</td>
                <td>
                  {day.estimated_cost_micros === null
                    ? "—"
                    : formatCost(
                        day.estimated_cost_micros,
                        currency,
                        numberLocale,
                      )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <InfoParagraphs
        locale={locale}
        text={copyFor(
          locale,
          "token 只計算模型有回報用量的提問。金額用提問當時的價格計算，之後改價格不會改動舊的日子。",
          "Tokens count only the questions where the model reported its usage. The cost uses the price at the time of each question, so changing a price later does not change earlier days.",
        )}
      />
    </form>
  );
}

export function ChatUsagePanel({
  locale,
  request,
}: {
  locale: AdminLocale;
  request: VisitorGatewayRequest;
}) {
  const [view, setView] = useState<ChatUsageView | null>(null);
  const [draft, setDraft] = useState<ChatUsageDraft | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<"" | "saved" | "failed">("");

  useEffect(() => {
    let closed = false;
    request<ChatUsageView>(PATH)
      .then((next) => {
        if (closed) return;
        setView(next);
        setDraft(draftFromSettings(next.settings));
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
          "無法載入提問上限與用量。",
          "Could not load the question limit and usage.",
        )}
      </p>
    );
  }
  if (view === null || draft === null) {
    return <p role="status">{copyFor(locale, "載入中…", "Loading…")}</p>;
  }

  const save = () => {
    const body = parseChatUsageDraft(draft);
    if (body === null) return;
    setSaving(true);
    setNotice("");
    request<ChatUsageView>(PATH, { method: "PUT", body: JSON.stringify(body) })
      .then((next) => {
        setView(next);
        setDraft(draftFromSettings(next.settings));
        setNotice("saved");
      })
      .catch(() => setNotice("failed"))
      .finally(() => setSaving(false));
  };

  return (
    <ChatUsageForm
      draft={draft}
      locale={locale}
      notice={notice}
      onEdit={(key, value) => {
        setNotice("");
        setDraft({ ...draft, [key]: value });
      }}
      onSave={save}
      saving={saving}
      view={view}
    />
  );
}
