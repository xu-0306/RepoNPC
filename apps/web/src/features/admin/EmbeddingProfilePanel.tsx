import { adminCopy, adminTemplate, copyFor } from "../../i18n/adminChrome";
import { chromeLocale } from "../../i18n/languages";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";

import type { LanguageTag as Locale } from "../../i18n/languages";
import { ModelBrandIcon } from "./ModelBrandIcon";
import { ModelEditor } from "./ModelEditor";
import { modelProbeError } from "./modelProbeError";
import { embeddingProfileErrorMessage } from "./embeddingProfileError";
import { DeleteSettingButton } from "./DeleteSettingButton";
import { ConfirmButton } from "./ConfirmDialog";
import type { ModelConnectionView } from "./ModelConnectionPanel";

export interface EmbeddingProfileView {
  profile_id: string;
  provider: "ollama" | "openai_compatible" | "vllm" | "builtin_onnx";
  model_id: string;
  dimension: number | null;
  query_prefix?: string;
  passage_prefix?: string;
  connection_revision?: number;
  normalized: boolean;
  connection_reference: string | null;
  status:
    | "probe"
    | "reindex_required"
    | "reindexing"
    | "ready"
    | "last_known_good"
    | "probe_failed";
  active: boolean;
  last_error_code: string | null;
  last_error_message?: string | null;
  last_probed_at: string | null;
  compute_device?: "cpu" | "gpu";
}

/** Built-in model ids end in a 40-character digest; people only need the name. */
export function withoutModelDigest(modelId: string): string {
  return modelId.replace(/:[\da-f]{40}$/i, "");
}

export function embeddingModelName(
  profile: Pick<EmbeddingProfileView, "provider" | "model_id">,
): string {
  return profile.provider === "builtin_onnx"
    ? withoutModelDigest(profile.model_id)
    : profile.model_id;
}

export interface EmbeddingModelCatalogEntry {
  provider: "ollama";
  model_id: string;
  recommended: boolean;
  license: string;
  language_context_notes: string;
  resource_hint: string;
  operations: string[];
}

export interface EmbeddingProfileDraft {
  provider: Exclude<EmbeddingProfileView["provider"], "builtin_onnx">;
  model_id: string;
  dimension: number | null;
  normalized: true;
  query_prefix: string;
  passage_prefix: string;
  connection_reference: string;
}

interface Props {
  locale: Locale;
  connections: ModelConnectionView[];
  catalog: EmbeddingModelCatalogEntry[];
  installedModels: string[];
  profiles: EmbeddingProfileView[];
  pending: boolean;
  error: string;
  notice?: string;
  onRefresh: () => void;
  onCreate: (draft: EmbeddingProfileDraft) => void;
  onUpdate?: (profileId: string, draft: EmbeddingProfileDraft) => void;
  onLoadInstalled?: (connectionId: string) => void;
  installedState?: {
    connectionId: string;
    status: "idle" | "loading" | "loaded" | "failed";
    models: string[];
  };
  pendingProfileId?: string | null;
  onProbe: (profileId: string) => void;
  onActivate: (profileId: string) => void;
  onDelete: (profileId: string) => void;
  onOllamaPull: (profileId: string) => void;
  onOllamaDelete: (profileId: string) => void;
  managementActions?: boolean;
}

const COPY = {
  "zh-TW": {
    heading: "資料查找模型",
    guidedHeading: "新增與測試模型",
    description:
      "把作品內容整理成可查找的資料，讓回答模型找到相關依據。技術名稱是 Embedding model。私有 URL 與憑證不會顯示在此頁。",
    guidedDescription:
      "選擇服務、填入模型名稱，再按「測試模型」。通過後，按底部的「使用這兩項，去選專案」。",
    add: "新增模型",
    cancel: "取消",
    recommended: "建議起始值：Ollama qwen3-embedding:0.6b（1024 維）。",
    provider: "連線方式",
    model: "模型",
    dimension: "維度",
    status: "狀態",
    connection: "服務",
    selectService: "選擇服務",
    technical: "技術資訊",
    queryPrefix: "Query prefix",
    passagePrefix: "Passage prefix",
    savedService: "已儲存的服務",
    errorCode: "錯誤代碼",
    catalog: "經核准的 Ollama 目錄",
    installed: "已安裝於設定的 Ollama host",
    probeAuthoritative: "維度與相容性仍以實際 probe 結果為準。",
    create: "新增模型",
    refresh: "重新整理",
    probe: "測試資料查找",
    activate: "啟用",
    remove: "刪除",
    pullModel: "由 Ollama 安裝模型",
    deleteModel: "由 Ollama 刪除模型",
    installModelConfirm: "模型會下載到這台電腦，需要一些時間與儲存空間。",
    deleteModelConfirm: "模型會從這台電腦移除，之後要用時需重新下載。",
    active: "目前啟用",
    empty: "尚未設定資料查找模型。",
    pending: "正在處理資料查找模型…",
  },
  en: {
    heading: "Content finder models",
    guidedHeading: "Add and test models",
    description:
      "Organize portfolio content so the answer model can find relevant evidence. The technical name is an embedding model. Private URLs and credentials are never shown here.",
    guidedDescription:
      "Choose a service, enter its model name, and test the model. When it passes, choose “Use these two and choose projects” below.",
    add: "Add model",
    cancel: "Cancel",
    recommended:
      "Suggested starting point: Ollama qwen3-embedding:0.6b (1024 dimensions).",
    provider: "Provider",
    model: "Model",
    dimension: "Dimensions",
    status: "Status",
    connection: "Service",
    selectService: "Select a service",
    technical: "Technical details",
    queryPrefix: "Query prefix",
    passagePrefix: "Passage prefix",
    savedService: "Saved service",
    errorCode: "Error code",
    catalog: "Approved Ollama catalog",
    installed: "Installed on the configured Ollama host",
    probeAuthoritative:
      "The live probe remains authoritative for dimensions and compatibility.",
    create: "Add model",
    refresh: "Refresh",
    probe: "Test content finding",
    activate: "Activate",
    remove: "Delete",
    pullModel: "Install through Ollama",
    deleteModel: "Delete through Ollama",
    installModelConfirm:
      "The model will download to this computer and needs time and storage space.",
    deleteModelConfirm:
      "The model will be removed from this computer. Download it again to use it later.",
    active: "Active",
    empty: "No content finder model has been set up.",
    pending: "Working on content finder models…",
  },
} as const;

export function connectionLabel(
  connections: ModelConnectionView[],
  connectionId: string | null,
  locale: Locale,
): string {
  if (connectionId === null)
    return copyFor(locale, "本機內建模型", "Built-in local model");
  const connection = connections.find(
    (candidate) => candidate.connection_id === connectionId,
  );
  if (!connection) return "";
  if (connection.source === "host-managed") {
    return copyFor(
      locale,
      "啟動時設定的資料查找服務",
      "Content finder service set at startup",
    );
  }
  return connection.display_name;
}

export function EmbeddingProfilePanel({
  locale,
  connections,
  catalog,
  installedModels,
  profiles,
  pending,
  error,
  notice,
  onRefresh,
  onCreate,
  onUpdate,
  onLoadInstalled,
  installedState,
  pendingProfileId,
  onProbe,
  onActivate,
  onDelete,
  onOllamaPull,
  onOllamaDelete,
  managementActions = true,
}: Props) {
  const copy = adminCopy(locale, COPY);
  const editorRef = useRef<HTMLDetailsElement>(null);
  const [model, setModel] = useState("");
  const [dimension, setDimension] = useState("");
  const [connection, setConnection] = useState("");
  const [queryPrefix, setQueryPrefix] = useState("");
  const [passagePrefix, setPassagePrefix] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const ollamaModels = catalog.filter((entry) => entry.provider === "ollama");
  const selectedConnection = connections.find(
    (candidate) => candidate.connection_id === connection,
  );
  const provider = selectedConnection?.provider ?? "";
  const Heading = managementActions ? "h2" : "h4";

  function resetForm() {
    setEditingId(null);
    setConnection("");
    setModel("");
    setDimension("");
    setQueryPrefix("");
    setPassagePrefix("");
  }
  useEffect(() => {
    if (editingId && !profiles.some((item) => item.profile_id === editingId)) {
      resetForm();
      if (editorRef.current) editorRef.current.open = false;
    }
  }, [profiles, editingId]);

  function edit(profile: EmbeddingProfileView) {
    setEditingId(profile.profile_id);
    setConnection(profile.connection_reference ?? "");
    setModel(profile.model_id);
    setDimension(profile.dimension === null ? "" : String(profile.dimension));
    setQueryPrefix(profile.query_prefix ?? "");
    setPassagePrefix(profile.passage_prefix ?? "");
    if (editorRef.current) {
      editorRef.current.open = true;
      editorRef.current.querySelector("select")?.focus();
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const parsedDimension = dimension.trim() ? Number(dimension) : null;
    if (
      !provider ||
      !model.trim() ||
      !connection.trim() ||
      (parsedDimension !== null &&
        (!Number.isInteger(parsedDimension) ||
          parsedDimension < 1 ||
          parsedDimension > 65536))
    )
      return;
    const draft: EmbeddingProfileDraft = {
      provider,
      model_id: model.trim(),
      dimension: parsedDimension,
      normalized: true,
      query_prefix: queryPrefix,
      passage_prefix: passagePrefix,
      connection_reference: connection,
    };
    if (editingId && onUpdate) onUpdate(editingId, draft);
    else onCreate(draft);
  }

  return (
    <section
      aria-labelledby="embedding-profile-heading"
      className="model-panel model-panel--embedding"
    >
      <Heading id="embedding-profile-heading">
        {managementActions ? copy.heading : copy.guidedHeading}
      </Heading>
      <p>{managementActions ? copy.description : copy.guidedDescription}</p>
      {provider === "ollama" && (
        <details className="model-card__technical">
          <summary>
            {copyFor(
              locale,
              "查看此服務的已安裝模型",
              "View this service's installed models",
            )}
          </summary>
          {provider === "ollama" && <p>{copy.recommended}</p>}
          {provider === "ollama" && <h3>{copy.catalog}</h3>}
          <ul>
            {provider === "ollama" &&
              ollamaModels.map((entry) => (
                <li key={entry.model_id}>
                  <strong>{entry.model_id}</strong> — {entry.license};{" "}
                  {entry.language_context_notes}; {entry.resource_hint}
                </li>
              ))}
          </ul>
          <p>{copy.probeAuthoritative}</p>
          {onLoadInstalled && (
            <button
              className="px-button px-button--secondary"
              type="button"
              disabled={pending || installedState?.status === "loading"}
              onClick={() => onLoadInstalled(connection)}
            >
              {copyFor(locale, "讀取模型清單", "Load model list")}
            </button>
          )}
          {installedState?.connectionId === connection &&
            installedState.status === "loading" && (
              <p role="status">
                {copyFor(locale, "正在讀取模型清單…", "Loading models…")}
              </p>
            )}
          {installedState?.connectionId === connection &&
            installedState.status === "failed" && (
              <p role="alert">
                {copyFor(
                  locale,
                  "讀取失敗，請確認這個 Ollama 服務正在執行，再按「讀取模型清單」重試。",
                  "Could not load models. Check that this Ollama service is running, then load the list again.",
                )}
              </p>
            )}
          {(installedState?.connectionId === connection &&
          installedState.status === "loaded"
            ? installedState.models
            : installedModels
          ).length > 0 ? (
            <ul>
              {(installedState?.connectionId === connection &&
              installedState.status === "loaded"
                ? installedState.models
                : installedModels
              ).map((installedModel) => (
                <li key={installedModel}>{installedModel}</li>
              ))}
            </ul>
          ) : installedState?.connectionId !== connection ||
            installedState?.status === "idle" ||
            installedState?.status === "loaded" ? (
            <p>
              {installedState?.connectionId === connection &&
              installedState.status === "loaded"
                ? copyFor(
                    locale,
                    "此服務尚未安裝模型。",
                    "No models are installed on this service.",
                  )
                : copyFor(
                    locale,
                    "尚未讀取；你也可以直接輸入模型名稱並測試。",
                    "Not loaded yet. You can also enter a model name and test it directly.",
                  )}
            </p>
          ) : null}
        </details>
      )}
      <button
        className="px-button px-button--secondary"
        disabled={pending}
        onClick={onRefresh}
        type="button"
      >
        {copy.refresh}
      </button>
      {pending && (
        <p className="visually-hidden" role="status">
          {copy.pending}
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {profiles.length === 0 ? (
        <p>{copy.empty}</p>
      ) : (
        <ul className="model-card-list">
          {profiles.map((profile) => (
            <li className="model-card" key={profile.profile_id}>
              <div className="model-card__heading">
                <ModelBrandIcon
                  modelId={profile.model_id}
                  provider={profile.provider}
                />
                <strong>{embeddingModelName(profile)}</strong>
                <span className="model-card__provider">
                  {profile.last_error_code
                    ? copyFor(locale, "測試失敗", "Test failed")
                    : profile.last_probed_at &&
                        [
                          "ready",
                          "reindex_required",
                          "last_known_good",
                        ].includes(profile.status)
                      ? copyFor(locale, "測試通過", "Test passed")
                      : profile.status === "probe"
                        ? copyFor(locale, "待測試", "Needs test")
                        : profile.status === "reindexing"
                          ? copyFor(
                              locale,
                              "正在更新網站資料",
                              "Updating website data",
                            )
                          : copyFor(locale, "待測試", "Needs test")}
                </span>
              </div>
              <dl>
                <dt>{copy.provider}</dt>
                <dd>
                  {profile.provider === "openai_compatible"
                    ? "OpenAI-compatible"
                    : profile.provider === "builtin_onnx"
                      ? `${copyFor(locale, "本機 ONNX", "Local ONNX")} · ${profile.compute_device === "gpu" ? "GPU" : "CPU"}`
                      : profile.provider === "vllm"
                        ? "vLLM"
                        : "Ollama"}
                </dd>
                <dt>{copy.connection}</dt>
                <dd>
                  {connectionLabel(
                    connections,
                    profile.connection_reference,
                    locale,
                  ) || copy.savedService}
                </dd>
              </dl>
              {managementActions && profile.active && (
                <strong className="model-card__state">{copy.active}</strong>
              )}
              {profile.status === "reindex_required" &&
                profile.last_probed_at &&
                !profile.last_error_code && (
                  <p>
                    {copyFor(
                      locale,
                      "搜尋用的網站資料尚未準備完成。",
                      "The website data for search still needs to be prepared.",
                    )}
                  </p>
                )}
              {profile.last_error_code && (
                <p
                  role="alert"
                  style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
                >
                  {profile.last_error_code === "EMPTY_REPOSITORY"
                    ? embeddingProfileErrorMessage(
                        locale,
                        new Error(profile.last_error_code),
                      )
                    : modelProbeError(
                        locale,
                        profile.last_error_code,
                        profile.last_error_message,
                      )}
                </p>
              )}
              <div className="model-card__actions">
                {onUpdate &&
                  profile.provider !== "builtin_onnx" &&
                  !profile.active &&
                  profile.status !== "reindexing" && (
                    <button
                      className="px-button px-button--secondary"
                      type="button"
                      disabled={pending}
                      aria-label={`${copyFor(locale, "編輯", "Edit")} ${embeddingModelName(profile)} · ${connectionLabel(connections, profile.connection_reference, locale)}`}
                      onClick={() => edit(profile)}
                    >
                      {copyFor(locale, "編輯", "Edit")}
                    </button>
                  )}
                <button
                  className="px-button px-button--secondary"
                  disabled={pending || profile.status === "reindexing"}
                  aria-label={`${copyFor(locale, "測試模型", "Test model")} ${embeddingModelName(profile)} · ${connectionLabel(connections, profile.connection_reference, locale)}`}
                  onClick={() => onProbe(profile.profile_id)}
                  type="button"
                >
                  {pending && pendingProfileId === profile.profile_id
                    ? copyFor(locale, "正在測試…", "Testing…")
                    : copyFor(locale, "測試模型", "Test model")}
                </button>
                {managementActions && !profile.active && (
                  <>
                    <ConfirmButton
                      className="px-button px-button--primary"
                      locale={locale}
                      title={copyFor(
                        locale,
                        "重建索引並啟用？",
                        "Rebuild and activate?",
                      )}
                      description={copyFor(
                        locale,
                        "更換資料查找模型需要完整重建索引。重建完成前會保留目前公開資料。",
                        "Changing the content finder model requires a full reindex. Current public data remains available until it finishes.",
                      )}
                      confirmLabel={copyFor(
                        locale,
                        "重建並啟用",
                        "Rebuild and activate",
                      )}
                      disabled={
                        pending ||
                        !profile.last_probed_at ||
                        Boolean(profile.last_error_code) ||
                        !["ready", "reindex_required"].includes(profile.status)
                      }
                      onConfirm={() => onActivate(profile.profile_id)}
                    >
                      {profile.status === "reindex_required"
                        ? copyFor(
                            locale,
                            "更新網站資料並啟用",
                            "Update website data and activate",
                          )
                        : copy.activate}
                    </ConfirmButton>
                  </>
                )}
                {managementActions &&
                  profile.provider === "ollama" &&
                  !profile.active && (
                    <>
                      <ConfirmButton
                        className="px-button px-button--secondary"
                        locale={locale}
                        title={
                          chromeLocale(locale) === "zh-TW"
                            ? adminTemplate(
                                locale,
                              )`由 Ollama 安裝「${profile.model_id}」？`
                            : `Install “${profile.model_id}” through Ollama?`
                        }
                        description={copy.installModelConfirm}
                        confirmLabel={copyFor(locale, "安裝", "Install")}
                        disabled={pending}
                        onConfirm={() => onOllamaPull(profile.profile_id)}
                      >
                        {copy.pullModel}
                      </ConfirmButton>
                      <ConfirmButton
                        className="px-button px-button--danger-quiet model-card__danger"
                        locale={locale}
                        title={
                          chromeLocale(locale) === "zh-TW"
                            ? adminTemplate(
                                locale,
                              )`由 Ollama 刪除「${profile.model_id}」？`
                            : `Delete “${profile.model_id}” through Ollama?`
                        }
                        description={copy.deleteModelConfirm}
                        confirmLabel={copyFor(locale, "刪除", "Delete")}
                        destructive
                        disabled={pending}
                        onConfirm={() => onOllamaDelete(profile.profile_id)}
                      >
                        {copy.deleteModel}
                      </ConfirmButton>
                    </>
                  )}
                <DeleteSettingButton
                  locale={locale}
                  name={embeddingModelName(profile)}
                  kind="model"
                  pending={pending}
                  blockedReason={
                    profile.active
                      ? copyFor(
                          locale,
                          "公開網站正在使用此模型，請先到進階設定切換模型後再刪除。",
                          "The public site uses this model. Switch to another model in advanced settings before deleting it.",
                        )
                      : profile.status === "reindexing"
                        ? copyFor(
                            locale,
                            "此模型正在重建索引，完成後才能刪除。",
                            "This model is rebuilding the index. Wait for completion before deleting it.",
                          )
                        : undefined
                  }
                  onDelete={() => onDelete(profile.profile_id)}
                />
              </div>
              <details className="model-card__technical">
                <summary>{copy.technical}</summary>
                <dl>
                  {embeddingModelName(profile) !== profile.model_id && (
                    <>
                      <dt>{copyFor(locale, "模型版本", "Model version")}</dt>
                      <dd>{profile.model_id}</dd>
                    </>
                  )}
                  <dt>{copy.dimension}</dt>
                  <dd>
                    {profile.dimension ??
                      copyFor(locale, "測試後取得", "Detected during testing")}
                  </dd>
                  <dt>{copy.status}</dt>
                  <dd>{profile.status}</dd>
                  {profile.last_error_code &&
                    profile.last_error_code !== "EMPTY_REPOSITORY" && (
                      <>
                        <dt>{copy.errorCode}</dt>
                        <dd>{profile.last_error_code}</dd>
                      </>
                    )}
                </dl>
              </details>
            </li>
          ))}
        </ul>
      )}
      {connections.length === 0 ? (
        <p>
          {copyFor(
            locale,
            "要新增外部模型，請先在上方新增一個服務。",
            "To add an external model, add a service above first.",
          )}
        </p>
      ) : (
        <ModelEditor
          label={
            editingId ? copyFor(locale, "編輯模型", "Edit model") : copy.add
          }
          cancel={copy.cancel}
          editorRef={editorRef}
          pending={pending}
          error={error}
          onClose={resetForm}
        >
          <form onSubmit={submit}>
            <label htmlFor="embedding-profile-connection">
              {copy.connection}
              <select
                disabled={pending}
                id="embedding-profile-connection"
                onChange={(event) => {
                  setConnection(event.target.value);
                  setModel("");
                  setDimension("");
                  setQueryPrefix("");
                  setPassagePrefix("");
                }}
                required
                value={connection}
              >
                <option value="">{copy.selectService}</option>
                {connections.map((modelConnection) => (
                  <option
                    key={modelConnection.connection_id}
                    value={modelConnection.connection_id}
                  >
                    {connectionLabel(
                      connections,
                      modelConnection.connection_id,
                      locale,
                    )}
                  </option>
                ))}
              </select>
            </label>
            <label htmlFor="embedding-profile-model">
              {copy.model}
              {provider === "ollama" ? (
                <>
                  <input
                    autoComplete="off"
                    disabled={pending}
                    id="embedding-profile-model"
                    list="embedding-profile-model-options"
                    maxLength={256}
                    onChange={(event) => {
                      setModel(event.target.value);
                      setDimension("");
                    }}
                    required
                    value={model}
                  />
                  <datalist id="embedding-profile-model-options">
                    {ollamaModels.map((entry) => (
                      <option key={entry.model_id} value={entry.model_id} />
                    ))}
                  </datalist>
                </>
              ) : (
                <input
                  disabled={pending}
                  id="embedding-profile-model"
                  maxLength={256}
                  onChange={(event) => {
                    setModel(event.target.value);
                    setDimension("");
                  }}
                  required
                  value={model}
                />
              )}
            </label>
            <p>
              {copyFor(
                locale,
                "模型名稱請從服務商複製。新增只會儲存設定；按「測試模型」才會連線，服務商可能計費。",
                "Copy the model name from your provider. Adding only saves the settings; testing connects to the service and may incur provider charges.",
              )}
            </p>
            <details className="model-form__technical">
              <summary>
                {copyFor(
                  locale,
                  "進階設定（一般不需修改）",
                  "Advanced settings (usually unchanged)",
                )}
              </summary>
              <label htmlFor="embedding-profile-dimension">
                {copy.dimension}
                <input
                  disabled={pending}
                  id="embedding-profile-dimension"
                  max={65536}
                  min={1}
                  onChange={(event) => setDimension(event.target.value)}
                  type="number"
                  value={dimension}
                />
              </label>
              <p>
                {copyFor(
                  locale,
                  "維度留空即可，測試時會自動取得。前綴只有服務商特別要求時才需填寫。",
                  "Leave dimensions blank to detect them during testing. Enter prefixes only if your provider requires them.",
                )}
              </p>
              <label htmlFor="embedding-profile-query-prefix">
                {copy.queryPrefix}
                <input
                  disabled={pending}
                  id="embedding-profile-query-prefix"
                  maxLength={128}
                  onChange={(event) => setQueryPrefix(event.target.value)}
                  value={queryPrefix}
                />
              </label>
              <label htmlFor="embedding-profile-passage-prefix">
                {copy.passagePrefix}
                <input
                  disabled={pending}
                  id="embedding-profile-passage-prefix"
                  maxLength={128}
                  onChange={(event) => setPassagePrefix(event.target.value)}
                  value={passagePrefix}
                />
              </label>
            </details>
            <button
              className="px-button px-button--primary"
              disabled={pending}
              type="submit"
            >
              {editingId
                ? copyFor(locale, "儲存修改", "Save changes")
                : copy.create}
            </button>
          </form>
        </ModelEditor>
      )}
    </section>
  );
}
