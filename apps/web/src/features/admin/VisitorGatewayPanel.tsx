import {
  adminCopy,
  adminTemplate,
  chromeText,
  copyFor,
} from "../../i18n/adminChrome";
import { chromeLocale } from "../../i18n/languages";
import { InfoParagraphs } from "./InfoParagraphs";
import "../../p4-w3.css";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
} from "react";
import type { AdminLocale } from "./AdminWorkspace";
import { formatBundleDisplay } from "./bundleDisplay";
import { CloudflareGuide } from "./CloudflareGuide";
import { CloudflareWorkerGuide } from "./CloudflareWorkerGuide";
import { ModelSetupRequests } from "./modelSetupRequests";
import { TailscaleLivePanel } from "./TailscaleLivePanel";
import { sectionRef, sectionTitle } from "./sharingSections";
import {
  type FunnelHttpsPort,
  funnelHttpsPort,
  parseVisitorPort,
  withFunnelPort,
} from "./visitorGatewayPort";

export interface VisitorGatewayStatus {
  revision: number;
  gateway_origin: string | null;
  pages_origin: string | null;
  enabled: boolean;
  listener_ready: boolean;
  error_code: string | null;
  local_ready: boolean;
  entry_configured: boolean;
  external_verified: boolean;
  verified_at: string | null;
  verification_method: "owner_reported" | null;
  active_bundle_id: string | null;
  /** The owner's choice of live-chat connection (ADR-100): Tailscale or Cloudflare. */
  visitor_identity: "aggregate" | "cloudflare" | "cloudflare_worker";
  client_identity_mode:
    | "aggregate"
    | "trusted_proxy"
    | "cloudflare"
    | "cloudflare_worker";
  visitor_port: number;
  visitor_port_source: "owner" | "environment";
}

export type VisitorGatewayRequest = <T>(
  path: string,
  options?: RequestInit,
) => Promise<T>;
type Request = VisitorGatewayRequest;
type GatewayError =
  | "conflict"
  | "configuration"
  | "unavailable"
  | "auth"
  | "csrf"
  | "validation"
  | "service"
  | "unknown";

const ERROR_MESSAGES: Record<
  GatewayError,
  Record<ReturnType<typeof chromeLocale>, string>
> = {
  conflict: {
    "zh-TW": "設定已在其他位置變更。請載入最新設定後再編輯。",
    en: "The settings changed elsewhere. Load the latest settings before editing.",
  },
  configuration: {
    "zh-TW": `網址或即時聊天狀態不符合設定條件；請檢查 Funnel URL（或 Cloudflare 公開網址）和${sectionRef("zh-TW", "pages")}的 Pages 網址，並在變更前先停止即時聊天。`,
    en: `The URLs or the live chat state do not meet the requirements. Check the Funnel URL (or Cloudflare public URL) and the Pages URL in ${sectionRef("en", "pages")}. Stop live chat before changing them.`,
  },
  unavailable: {
    "zh-TW": "本機即時聊天無法完成操作。請確認本機就緒狀態與連接埠後重試。",
    en: "The local visitor service could not complete the operation. Check local readiness and the port, then retry.",
  },
  auth: {
    "zh-TW": "管理工作階段已失效。請重新登入後再試。",
    en: "The admin session has expired. Sign in again and retry.",
  },
  csrf: {
    "zh-TW": "安全工作階段已過期。請重新載入管理頁後再試。",
    en: "The security session has expired. Reload the admin page and retry.",
  },
  validation: {
    "zh-TW":
      "設定格式不正確。請檢查 Funnel URL（或 Cloudflare 公開網址）和本機連接埠。",
    en: "The settings are invalid. Check the Funnel URL (or Cloudflare public URL) and the local port.",
  },
  service: {
    "zh-TW": "本機訪客服務尚未就緒。請先準備內容並確認回答服務可用。",
    en: "The local visitor service is not ready. Prepare the portfolio and make sure the answer service is available.",
  },
  unknown: {
    "zh-TW": "操作未完成。請檢查管理工作階段與本機服務狀態後重試。",
    en: "The operation could not be completed. Check the admin session and local service, then retry.",
  },
};

function gatewayErrorKind(code: unknown): GatewayError {
  switch (code) {
    case "GATEWAY_CONFLICT":
      return "conflict";
    case "GATEWAY_CONFIGURATION_INVALID":
      return "configuration";
    case "GATEWAY_UNAVAILABLE":
      return "unavailable";
    case "AUTHENTICATION_REQUIRED":
      return "auth";
    case "CSRF_FAILED":
      return "csrf";
    case "VALIDATION_ERROR":
      return "validation";
    case "SERVICE_NOT_READY":
      return "service";
    default:
      return "unknown";
  }
}

export function visitorGatewayErrorMessage(
  code: unknown,
  locale: AdminLocale,
): string {
  return adminCopy(locale, ERROR_MESSAGES[gatewayErrorKind(code)]);
}

function useVisitorGateway(request: Request, locale: AdminLocale) {
  const [status, setStatus] = useState<VisitorGatewayStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<{ code: unknown } | null>(null);
  const pendingRef = useRef(false);
  const mounted = useRef(false);
  const requests = useRef(new ModelSetupRequests());

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const refresh = useCallback(async () => {
    if (pendingRef.current) return null;
    let response: VisitorGatewayStatus | null = null;
    try {
      await requests.current.read(
        () => request<VisitorGatewayStatus>("/api/admin/visitor-gateway"),
        (next) => {
          if (!mounted.current) return;
          response = next;
          setStatus(next);
          setLoadFailed(false);
        },
      );
    } catch {
      if (mounted.current) setLoadFailed(true);
    } finally {
      if (mounted.current) setLoading(false);
    }
    return response;
  }, [request]);

  useEffect(() => {
    let closed = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      await refresh();
      if (!closed) timer = setTimeout(() => void poll(), 3000);
    };
    void poll();
    return () => {
      closed = true;
      clearTimeout(timer);
    };
  }, [refresh]);

  const mutate = useCallback(
    async (
      path: string,
      method: "PUT" | "POST",
      body: Record<string, string | number | boolean | null>,
    ) => {
      if (pendingRef.current) return null;
      pendingRef.current = true;
      setPending(true);
      setNotice(null);
      let refreshAfterMutation = false;
      try {
        return await requests.current.mutate(
          () =>
            request<VisitorGatewayStatus>(path, {
              method,
              body: JSON.stringify(body),
            }),
          (next) => {
            if (!mounted.current) return;
            setStatus(next);
            setLoadFailed(false);
          },
        );
      } catch (error) {
        if (mounted.current) {
          const code = error instanceof Error ? error.message : error;
          setNotice({ code });
          refreshAfterMutation = true;
        }
        return null;
      } finally {
        pendingRef.current = false;
        if (mounted.current) {
          setPending(false);
          if (refreshAfterMutation) void refresh();
        }
      }
    },
    [refresh, request],
  );

  return {
    status,
    loading,
    loadFailed,
    pending,
    refresh,
    mutate,
    notice: notice ? visitorGatewayErrorMessage(notice.code, locale) : "",
  };
}

interface GatewayDraft {
  gateway: string;
  port: string;
  revision: number;
  baseGateway: string;
}

function originValue(value: string | null | undefined) {
  return value?.trim() ?? "";
}

function draftChanged(
  draft: GatewayDraft | null,
  status: VisitorGatewayStatus | null,
) {
  return Boolean(
    draft &&
      status &&
      (originValue(draft.gateway) !== (status.gateway_origin ?? "") ||
        draft.port.trim() !== String(status.visitor_port)),
  );
}

/**
 * The Tailscale one-button panel only belongs to the Tailscale choice. With
 * Cloudflare chosen the setup form stands alone and nothing asks Tailscale
 * anything (ADR-100).
 */
function ProviderWrapper({
  cloudflare,
  children,
  ...panel
}: ComponentProps<typeof TailscaleLivePanel> & { cloudflare: boolean }) {
  if (cloudflare) return children ?? null;
  return <TailscaleLivePanel {...panel}>{children}</TailscaleLivePanel>;
}

type ProviderChoice = VisitorGatewayStatus["visitor_identity"];

export function VisitorGatewayPanel({
  locale,
  request,
  pagesOrigin,
  onSharingChanged,
}: {
  locale: AdminLocale;
  request: Request;
  /**
   * Origin of the Pages URL saved in the Pages section; null when none is
   * saved. The owner never types it here (ADR-081).
   */
  pagesOrigin: string | null;
  onSharingChanged?: () => void;
}) {
  const zh = chromeLocale(locale) === "zh-TW";
  const gateway = useVisitorGateway(request, locale);
  const status = gateway.status;
  const worker = status?.visitor_identity === "cloudflare_worker";
  const cloudflare = status?.visitor_identity === "cloudflare" || worker;
  const [draft, setDraft] = useState<GatewayDraft | null>(null);
  const serverGateway = status?.gateway_origin ?? "";
  const serverPages = status?.pages_origin ?? "";
  const draftEdited = draftChanged(draft, status);
  const gatewayValue = draftEdited ? (draft?.gateway ?? "") : serverGateway;
  // Both addresses are saved together or not at all. The Pages address is
  // always the saved Pages URL's origin, and only while a Funnel URL is set.
  const wantedPages = gatewayValue.trim() ? (pagesOrigin ?? "") : "";
  const changed = draftEdited || wantedPages !== serverPages;
  const portValue = draftEdited
    ? (draft?.port ?? "")
    : status
      ? String(status.visitor_port)
      : "";
  // A blank port means "use the environment default" and is valid.
  const portBlank = portValue.trim() === "";
  const portNumber = parseVisitorPort(portValue);
  const portValid = portBlank || portNumber !== null;
  const hasBothOrNeither =
    Boolean(gatewayValue.trim()) === Boolean(wantedPages);
  const localListenerActive = Boolean(
    status?.enabled || status?.listener_ready,
  );
  const funnelPort = funnelHttpsPort(gatewayValue);
  const funnelPortText = funnelPort ?? "<https-port>";
  const visitorPortText = status
    ? String(portNumber ?? status.visitor_port)
    : "<visitor-port>";
  const canStart = Boolean(
    status &&
      !gateway.pending &&
      !changed &&
      status.local_ready &&
      status.gateway_origin &&
      status.pages_origin &&
      !status.listener_ready,
  );
  const canStop = Boolean(status && !gateway.pending && localListenerActive);
  const [checks, setChecks] = useState([false, false, false, false]);
  const checksComplete = checks.every(Boolean);
  const canVerify = Boolean(
    status &&
      !gateway.pending &&
      !changed &&
      status.local_ready &&
      status.listener_ready &&
      status.gateway_origin &&
      status.pages_origin &&
      status.active_bundle_id &&
      checksComplete,
  );

  function edit(field: "gateway" | "port", value: string) {
    if (!status) return;
    setDraft((current) => {
      const keepCurrent = draftChanged(current, status);
      const base =
        keepCurrent && current
          ? current
          : {
              gateway: status.gateway_origin ?? "",
              port: String(status.visitor_port),
              revision: status.revision,
              baseGateway: status.gateway_origin ?? "",
            };
      return { ...base, [field]: value };
    });
  }

  async function save() {
    if (!status || !changed || !hasBothOrNeither || !portValid) return;
    const body: Record<string, string | number | boolean | null> = {
      revision: draft?.revision ?? status.revision,
      gateway_origin: gatewayValue.trim() || null,
      pages_origin: wantedPages || null,
    };
    // Omitting visitor_port keeps the stored value; null clears it to the default.
    const nextPort = portBlank ? null : portNumber;
    if (nextPort !== status.visitor_port) body.visitor_port = nextPort;
    const saved = await gateway.mutate(
      "/api/admin/visitor-gateway",
      "PUT",
      body,
    );
    if (saved) {
      setDraft(null);
      setChecks([false, false, false, false]);
    }
  }

  function rebaseDraft(next: VisitorGatewayStatus) {
    setDraft((current) => {
      if (!draftChanged(current, status) || !current) return null;
      return {
        ...current,
        revision: next.revision,
        baseGateway: next.gateway_origin ?? "",
      };
    });
  }

  // Choosing how live chat reaches the internet saves at once and forgets the saved
  // live-chat address, because an address belongs to one choice (ADR-100). The
  // Pages URL of section 2 is not touched.
  async function chooseProvider(choice: ProviderChoice) {
    if (
      !status ||
      gateway.pending ||
      localListenerActive ||
      choice === status.visitor_identity
    )
      return;
    const next = await gateway.mutate("/api/admin/visitor-gateway", "PUT", {
      revision: status.revision,
      gateway_origin: null,
      pages_origin: null,
      visitor_identity: choice,
    });
    if (next) {
      setDraft(null);
      setChecks([false, false, false, false]);
      onSharingChanged?.();
    }
  }

  async function start() {
    if (!status) return;
    const next = await gateway.mutate(
      "/api/admin/visitor-gateway/start",
      "POST",
      { revision: status.revision },
    );
    if (next) {
      rebaseDraft(next);
      setChecks([false, false, false, false]);
    }
  }

  async function stop() {
    if (!status) return;
    const next = await gateway.mutate(
      "/api/admin/visitor-gateway/stop",
      "POST",
      { revision: status.revision },
    );
    if (next) {
      rebaseDraft(next);
      setChecks([false, false, false, false]);
    }
  }

  async function verify() {
    if (!status || !canVerify) return;
    const next = await gateway.mutate(
      "/api/admin/visitor-gateway/verify",
      "POST",
      {
        revision: status.revision,
        external_checks_confirmed: true,
      },
    );
    if (next) {
      setDraft(null);
      setChecks([false, false, false, false]);
    }
  }

  const checklist = zh
    ? [
        cloudflare
          ? chromeText(locale, "使用這台電腦網路之外的獨立外網檢查")
          : chromeText(locale, "使用非 tailnet 的獨立外網檢查"),
        chromeText(locale, "開啟公開狀態頁與個人資料頁"),
        chromeText(locale, "實際使用聊天並檢查引用來源"),
        chromeText(locale, "確認管理、模型與未知路徑無法從公開入口存取"),
      ]
    : [
        cloudflare
          ? "Check from an independent network outside this computer's network"
          : "Check from an independent network outside your tailnet",
        "Open the public status and profile pages",
        "Use chat and inspect its citations",
        "Confirm admin, model, and unknown paths are unavailable publicly",
      ];
  const fact = (ready: boolean) =>
    ready
      ? copyFor(locale, "就緒", "Ready")
      : copyFor(locale, "未就緒", "Not ready");

  return (
    <section
      aria-labelledby="visitor-gateway-heading"
      className="visitor-gateway px-panel"
    >
      <p className="publication-kicker px-meta">
        {copyFor(locale, "選填", "Optional")}
      </p>
      <h2 id="visitor-gateway-heading">
        {sectionTitle(
          "liveChat",
          copyFor(locale, "即時聊天（選填）", "Live chat (optional)"),
        )}
      </h2>
      <p id="visitor-gateway-purpose">
        {worker
          ? copyFor(
              locale,
              "訪客可在你的電腦開機時得到即時回答。Cloudflare Workers 不需要自己的網域，請依下方步驟設定。",
              "Visitors can get live answers while this computer is on. Cloudflare Workers needs no domain; follow the steps below.",
            )
          : cloudflare
            ? copyFor(
                locale,
                "不做這一段，訪客也能打開你的聊天頁，看到常見問答和「休息中」訊息。做了這一段，訪客可在你的電腦開機時得到即時回答。你選了 Cloudflare Tunnel：需要 Cloudflare 帳號和自己的網域，照下方步驟設定一次。",
                "Skip this section and visitors can still open your chat page. They see the FAQ and a resting message. Set it up and visitors get live answers while this computer is on. You chose Cloudflare Tunnel: it needs a Cloudflare account and your own domain, and you set it up once by following the steps below.",
              )
            : copyFor(
                locale,
                "不做這一段，訪客也能打開你的聊天頁，看到常見問答和「休息中」訊息。做了這一段，訪客可在你的電腦開機時得到即時回答。這一段需要 Tailscale，RepoNPC 會用一個按鈕幫你開啟。",
                `Skip this section and visitors can still open your chat page. They see the FAQ and a resting message. Set it up and visitors get live answers while this computer is on. This section needs Tailscale, and RepoNPC turns it on with one button.`,
              )}
      </p>
      {status && (
        <div
          aria-describedby="visitor-gateway-provider-help"
          aria-labelledby="visitor-gateway-provider-label"
          className="visitor-gateway__checklist"
          role="radiogroup"
        >
          <p id="visitor-gateway-provider-label">
            <strong>
              {copyFor(
                locale,
                "即時聊天用哪一種連線？",
                "How should live chat reach the internet?",
              )}
            </strong>
          </p>
          {(["aggregate", "cloudflare", "cloudflare_worker"] as const).map(
            (choice) => (
              <label key={choice}>
                <input
                  className="px-field"
                  checked={status.visitor_identity === choice}
                  disabled={gateway.pending || localListenerActive}
                  name="visitor-provider"
                  onChange={() => void chooseProvider(choice)}
                  type="radio"
                />
                <span>
                  {choice === "aggregate"
                    ? copyFor(
                        locale,
                        "Tailscale Funnel（預設，一個按鈕）",
                        "Tailscale Funnel (default, one button)",
                      )
                    : choice === "cloudflare"
                      ? copyFor(
                          locale,
                          "Cloudflare Tunnel（需要自己的網域，可讓每位訪客各有每日上限）",
                          "Cloudflare Tunnel (needs your own domain, and gives each visitor their own daily limit)",
                        )
                      : copyFor(
                          locale,
                          "Cloudflare Workers（不用自己的網域，免費 workers.dev 網址，測試版）",
                          "Cloudflare Workers (no own domain, free workers.dev address, beta)",
                        )}
                </span>
              </label>
            ),
          )}
          <p id="visitor-gateway-provider-help">
            {localListenerActive
              ? copyFor(
                  locale,
                  "即時聊天執行中，請先停止再切換。",
                  "Live chat is running. Stop it before you switch.",
                )
              : zh
                ? adminTemplate(
                    locale,
                  )`切換會清除已儲存的即時聊天網址；${sectionRef("zh-TW", "pages")}的 Pages 網址不受影響。`
                : `Switching clears the saved live chat address. The Pages URL in ${sectionRef("en", "pages")} is not affected.`}
          </p>
        </div>
      )}
      <ProviderWrapper
        cloudflare={cloudflare}
        locale={locale}
        request={request}
        pagesOrigin={pagesOrigin}
        gateway={status}
        onChanged={() => {
          void gateway.refresh();
          onSharingChanged?.();
        }}
      >
        <details
          className="visitor-gateway__setup"
          open={cloudflare || Boolean(status?.gateway_origin)}
        >
          <summary>
            {cloudflare
              ? copyFor(
                  locale,
                  "Cloudflare 連線設定",
                  "Cloudflare connection settings",
                )
              : copyFor(
                  locale,
                  "進階：手動設定 Funnel URL",
                  "Advanced: set the Funnel URL by hand",
                )}
          </summary>

          {gateway.loading && !status && (
            <p role="status">
              {copyFor(
                locale,
                "正在載入即時聊天狀態…",
                "Loading live chat status…",
              )}
            </p>
          )}
          {gateway.loadFailed && (
            <p role="alert">
              {copyFor(
                locale,
                "無法讀取即時聊天狀態，請確認登入狀態後重新整理。",
                "RepoNPC could not read the live chat status. Check your sign-in status and refresh.",
              )}
            </p>
          )}
          {gateway.notice && <p role="alert">{gateway.notice}</p>}

          {status && (
            <>
              <dl className="visitor-gateway__facts">
                <div>
                  <dt>{copyFor(locale, "NPC", "NPC")}</dt>
                  <dd>{fact(status.local_ready)}</dd>
                </div>
                <div>
                  <dt>{copyFor(locale, "網址", "URL")}</dt>
                  <dd>{fact(status.entry_configured)}</dd>
                </div>
                <div>
                  <dt>{copyFor(locale, "外網檢查", "External check")}</dt>
                  <dd>{fact(status.external_verified)}</dd>
                </div>
                <div>
                  <dt>{copyFor(locale, "即時聊天", "Live chat")}</dt>
                  <dd>
                    {status.listener_ready
                      ? copyFor(locale, "執行中", "Running")
                      : status.enabled
                        ? copyFor(
                            locale,
                            "已要求啟動，但尚未就緒",
                            "Start requested, but not ready",
                          )
                        : copyFor(locale, "已停止", "Stopped")}
                  </dd>
                </div>
              </dl>

              {status.error_code && (
                <p role="alert">
                  {visitorGatewayErrorMessage(status.error_code, locale)}
                </p>
              )}
            </>
          )}

          {(!status || gateway.pending) && (
            <p className="visitor-gateway__lock px-badge">
              <span aria-hidden="true">▣ </span>
              {copyFor(
                locale,
                "已鎖定：請等候狀態更新後再編輯",
                "Locked: wait for the status update before editing",
              )}
            </p>
          )}
          <fieldset
            aria-disabled={!status || gateway.pending}
            className="visitor-gateway__origins"
            disabled={!status || gateway.pending}
          >
            <legend>{copyFor(locale, "連線", "Connection")}</legend>
            <label htmlFor="visitor-gateway-origin">
              {worker
                ? copyFor(
                    locale,
                    "Cloudflare Workers 網址",
                    "Cloudflare Workers URL",
                  )
                : cloudflare
                  ? copyFor(
                      locale,
                      "Cloudflare 公開網址",
                      "Cloudflare public URL",
                    )
                  : "Funnel URL"}
              <input
                className="px-field"
                autoCapitalize="none"
                autoComplete="url"
                id="visitor-gateway-origin"
                maxLength={2048}
                onChange={(event) => edit("gateway", event.target.value)}
                placeholder={
                  worker
                    ? "https://reponpc-chat.your-name.workers.dev"
                    : cloudflare
                      ? "https://chat.example.com"
                      : undefined
                }
                spellCheck={false}
                type="url"
                value={gatewayValue}
              />
            </label>
            {!cloudflare && (
              <label htmlFor="visitor-funnel-port">
                {copyFor(locale, "公開連接埠", "Public port")}
                <select
                  className="px-field"
                  id="visitor-funnel-port"
                  onChange={(event) =>
                    edit(
                      "gateway",
                      withFunnelPort(
                        gatewayValue,
                        event.target.value as FunnelHttpsPort,
                      ),
                    )
                  }
                  value={funnelPort ?? "443"}
                >
                  <option value="443">443</option>
                  <option value="8443">8443</option>
                  <option value="10000">10000</option>
                </select>
              </label>
            )}
            <label htmlFor="visitor-local-port">
              {copyFor(locale, "本機連接埠", "Local port")}
              <input
                className="px-field"
                id="visitor-local-port"
                inputMode="numeric"
                max={65535}
                min={1024}
                onChange={(event) => edit("port", event.target.value)}
                pattern="[0-9]*"
                spellCheck={false}
                type="text"
                value={portValue}
              />
            </label>
            {status?.visitor_port_source === "environment" && (
              <InfoParagraphs
                locale={locale}
                text={copyFor(locale, "目前使用預設值", "Using the default")}
              />
            )}
          </fieldset>
          <details className="publication-info px-info">
            <summary>
              ⓘ {copyFor(locale, "連線說明", "Connection details")}
            </summary>
            <InfoParagraphs
              locale={locale}
              text={copyFor(
                locale,
                "這裡只設定 RepoNPC 的訪客入口。主機與已選回答模型必須保持可用。停止分享不影響本機預覽、準備內容、FAQ 審核或一般編輯。",
                "Configure only the RepoNPC visitor entry here. The host and selected answer model must stay available. Stopping sharing does not affect local preview, preparation, FAQ review, or ordinary editing.",
              )}
            />

            {status && (
              <>
                {status.local_ready === false && (
                  <InfoParagraphs
                    locale={locale}
                    text={copyFor(
                      locale,
                      "先在本機準備可用版本，並確認已選回答模型可用，再啟動訪客入口。",
                      "Prepare a local version and make sure the selected answer model is available before starting the visitor entry.",
                    )}
                  />
                )}

                <p>
                  {status.client_identity_mode === "aggregate"
                    ? copyFor(
                        locale,
                        "訪客保護模式：共用每日額度與同時工作上限；不採用轉送的訪客身分。",
                        "Visitor protection: shared daily and concurrency limits; forwarded visitor identity is ignored.",
                      )
                    : status.client_identity_mode === "cloudflare_worker"
                      ? copyFor(
                          locale,
                          "訪客保護模式：Cloudflare Workers 使用訪客位址，讓每位訪客各有每日上限，另有全站上限。只有 Worker 是此連接埠唯一的公開入口時才可靠；未完成外網確認前請勿依賴個別訪客保護。",
                          "Visitor protection: Cloudflare Workers uses each visitor's address, so each visitor has their own daily limit, plus the overall limit. It is reliable only while the Worker is the only public way to this port; do not rely on per-visitor protection until externally confirmed.",
                        )
                      : status.client_identity_mode === "cloudflare"
                        ? copyFor(
                            locale,
                            "訪客保護模式：採用 Cloudflare 隧道附上的訪客位址，每位訪客各有每日上限，另有全站上限。只有 Cloudflare 隧道是這個連接埠唯一的對外入口時才可靠；未完成外網確認前請勿依賴個別訪客保護。",
                            "Visitor protection: uses the visitor address that the Cloudflare tunnel adds, so each visitor has their own daily limit, plus the overall limit. It is reliable only while the Cloudflare tunnel is the only public way to this port; do not rely on per-visitor protection until externally confirmed.",
                          )
                        : copyFor(
                            locale,
                            "訪客保護模式：使用已設定的 loopback proxy 身分限制。依賴該 proxy 的來源位址覆寫行為；未完成外網確認前請勿依賴個別 IP 保護。",
                            "Visitor protection: configured loopback-proxy identity limits. These depend on the proxy's source-address overwrite behavior; do not rely on per-IP protection until externally confirmed.",
                          )}
                </p>
              </>
            )}
            <InfoParagraphs
              locale={locale}
              text={
                worker
                  ? zh
                    ? adminTemplate(
                        locale,
                      )`填入 Cloudflare Workers 網址。Pages 位址取自${sectionRef("zh-TW", "pages")}已儲存的 Pages 網址。儲存後啟動本機訪客服務，並保持隧道執行。`
                    : `Enter the Cloudflare Workers URL. The Pages address comes from the Pages URL saved in ${sectionRef("en", "pages")}. After saving, start the local visitor service and keep the tunnel running.`
                  : cloudflare
                    ? zh
                      ? adminTemplate(
                          locale,
                        )`只需填 Cloudflare 公開網址。Pages 位址取自${sectionRef("zh-TW", "pages")}已儲存的 Pages 網址，不必在這裡再填。儲存後啟動本機訪客服務，並確認 Cloudflare 隧道正在執行。`
                      : `Enter only the Cloudflare public URL. The Pages address comes from the Pages URL you saved in ${sectionRef("en", "pages")}, so you do not enter it here. After saving, start the local visitor service and check that the Cloudflare tunnel is running.`
                    : zh
                      ? adminTemplate(
                          locale,
                        )`只需填 Funnel URL。Pages 位址取自${sectionRef("zh-TW", "pages")}已儲存的 Pages 網址，不必在這裡再填。儲存後啟動本機訪客服務，並依下方說明在 Tailscale 啟用 Funnel。`
                      : `Enter only the Funnel URL. The Pages address comes from the Pages URL you saved in ${sectionRef("en", "pages")}, so you do not enter it here. After saving, start the local visitor service and enable Funnel in Tailscale using the instructions below.`
              }
            />
            <InfoParagraphs
              locale={locale}
              text={
                zh
                  ? adminTemplate(
                      locale,
                    )`開啟即時聊天前，先在${sectionRef("zh-TW", "pages")}儲存 Pages 網址。儲存不會驗證 Pages 託管狀態、GitHub 卡片或外網連線。即時聊天執行中時，須先停止才能變更網址。開啟或變更後，要重新下載網站、重新上傳並再核對一次。`
                  : `Save the Pages URL in ${sectionRef("en", "pages")} before you turn on live chat. Saving does not check Pages hosting, GitHub cards, or external reachability. Stop live chat before changing the URL while it is running. After you turn it on or change it, download the site again, upload it again and check it again.`
              }
            />
          </details>
          {changed && status?.external_verified && (
            <p role="status">
              {copyFor(
                locale,
                "外網檢查狀態只適用於已儲存的網址；目前未儲存的編輯尚未檢查。",
                "The external-check status applies only to the saved URLs. These unsaved edits have not been checked.",
              )}
            </p>
          )}
          {changed && !hasBothOrNeither && (
            <p role="alert">
              {zh
                ? adminTemplate(
                    locale,
                  )`請先在${sectionRef("zh-TW", "pages")}儲存 Pages 網址，再儲存${cloudflare ? chromeText(locale, " Cloudflare 公開網址") : " Funnel URL"}。`
                : `Save your Pages URL in ${sectionRef("en", "pages")} before you save the ${cloudflare ? "Cloudflare public URL" : "Funnel URL"}.`}
            </p>
          )}
          {!portValid && (
            <p role="alert">
              {copyFor(
                locale,
                "連接埠必須是 1024 到 65535 之間的整數。",
                "The port must be a whole number from 1024 to 65535.",
              )}
            </p>
          )}
          {changed && status?.enabled && (
            <p role="status">
              {copyFor(
                locale,
                "請先停止即時聊天，再儲存網址變更。",
                "Stop live chat before saving URL changes.",
              )}
            </p>
          )}

          <div className="publication-actions visitor-gateway__actions">
            <button
              className="px-button px-button--secondary"
              disabled={
                !status ||
                !changed ||
                !hasBothOrNeither ||
                !portValid ||
                localListenerActive ||
                gateway.pending
              }
              onClick={() => void save()}
              type="button"
            >
              {copyFor(locale, "儲存", "Save")}
            </button>
            {changed && (
              <button
                className="px-button px-button--secondary"
                disabled={gateway.pending}
                onClick={() => {
                  setDraft(null);
                  void gateway.refresh();
                }}
                type="button"
              >
                {copyFor(
                  locale,
                  "捨棄變更並載入最新設定",
                  "Discard changes and load latest settings",
                )}
              </button>
            )}
            <button
              className="px-button px-button--secondary"
              disabled={!canStart}
              onClick={() => void start()}
              type="button"
            >
              {status?.enabled
                ? copyFor(
                    locale,
                    "重試啟動訪客連線",
                    "Retry starting visitor access",
                  )
                : copyFor(locale, "啟動", "Start")}
            </button>
            <button
              className="px-button px-button--secondary"
              disabled={!canStop}
              onClick={() => void stop()}
              type="button"
            >
              {copyFor(locale, "停止", "Stop")}
            </button>
            <button
              className="px-button px-button--secondary"
              disabled={!status || gateway.pending}
              onClick={() => void gateway.refresh()}
              type="button"
            >
              {copyFor(locale, "重新整理", "Refresh")}
            </button>
          </div>

          {status && (
            <details className="visitor-gateway__verification">
              <summary>
                <h3 id="visitor-gateway-verification-heading">
                  {copyFor(
                    locale,
                    "由擁有者確認外網連線",
                    "Owner-confirmed external checks",
                  )}
                </h3>
              </summary>
              <p>
                {status.external_verified &&
                status.verification_method === "owner_reported"
                  ? zh
                    ? adminTemplate(
                        locale,
                      )`目前訪客服務啟動期間已由擁有者回報檢查完成；時間：${status.verified_at ?? chromeText(locale, "未知")}。這是當時的觀察，不是持續連線監控。`
                    : `The owner reported completing the checks during this visitor service start at ${status.verified_at ?? "an unknown time"}. This is a dated observation, not ongoing uptime monitoring.`
                  : status.verified_at &&
                      status.verification_method === "owner_reported"
                    ? zh
                      ? adminTemplate(
                          locale,
                        )`上次擁有者回報檢查時間：${status.verified_at}。目前檢查已失效，請重新完成清單。`
                      : `Last owner-reported check: ${status.verified_at}. It is no longer current; complete the checklist again.`
                    : copyFor(
                        locale,
                        "尚無擁有者回報的外網檢查。",
                        "No owner-reported external check is recorded.",
                      )}
              </p>
              {status.active_bundle_id &&
                (() => {
                  const bundle = formatBundleDisplay(
                    status.active_bundle_id,
                    locale,
                  );
                  return (
                    <p>
                      {copyFor(
                        locale,
                        "目前網站資料：",
                        "Active website data: ",
                      )}
                      {bundle.formatted ? (
                        <time
                          dateTime={bundle.iso ?? undefined}
                          title={bundle.raw}
                        >
                          {bundle.label}
                        </time>
                      ) : (
                        <code>{bundle.raw}</code>
                      )}
                    </p>
                  );
                })()}
              <fieldset
                className="visitor-gateway__checklist"
                disabled={gateway.pending}
              >
                <legend>
                  {copyFor(
                    locale,
                    "只有完成所有獨立外網檢查後才勾選",
                    "Check each item only after completing the independent external test",
                  )}
                </legend>
                {checklist.map((item, index) => (
                  <label key={item}>
                    <input
                      className="px-field"
                      checked={checks[index]}
                      onChange={(event) =>
                        setChecks(
                          checks.map((checked, itemIndex) =>
                            itemIndex === index
                              ? event.target.checked
                              : checked,
                          ),
                        )
                      }
                      type="checkbox"
                    />
                    <span>{item}</span>
                  </label>
                ))}
              </fieldset>
              <button
                className="px-button px-button--secondary"
                disabled={!canVerify}
                onClick={() => void verify()}
                type="button"
              >
                {copyFor(
                  locale,
                  "記錄擁有者回報檢查",
                  "Record owner-reported check",
                )}
              </button>
              <InfoParagraphs
                locale={locale}
                text={copyFor(
                  locale,
                  "重新啟動、停止或來源變更會清除檢查；版本與本機就緒變更不會清除這筆當時的觀察；Funnel 或網際網路的未觀察中斷不會被偵測。這不會驗證 GitHub Pages 或卡片。",
                  "Restart, stop or origin changes clear the check. Bundle and local readiness changes do not clear this dated observation. Unobserved Funnel or internet outages are not detected. This does not verify GitHub Pages or cards.",
                )}
              />
            </details>
          )}

          {worker && (
            <CloudflareWorkerGuide
              locale={locale}
              visitorPort={visitorPortText}
            />
          )}
          {cloudflare && !worker && (
            <CloudflareGuide locale={locale} visitorPort={visitorPortText} />
          )}
          {!cloudflare && (
            <details className="visitor-gateway__commands">
              <summary>
                {copyFor(locale, "Tailscale Funnel", "Tailscale Funnel")}
              </summary>
              <InfoParagraphs
                locale={locale}
                text={copyFor(
                  locale,
                  "請自行在 Tailscale 官方流程安裝、登入、授權並執行指令。RepoNPC 不會執行命令或管理 Tailscale。",
                  "Install, sign in, authorize, and run these commands yourself through Tailscale's official flow. RepoNPC does not run commands or manage Tailscale.",
                )}
              />
              <p>
                {status && funnelPort
                  ? copyFor(
                      locale,
                      "指令中的連接埠已依上方設定填入。",
                      "The ports in these commands come from the settings above.",
                    )
                  : status
                    ? copyFor(
                        locale,
                        "請將 <https-port> 替換為 Funnel URL 的連接埠（443、8443 或 10000）。",
                        "Replace <https-port> with the port of the Funnel URL (443, 8443, or 10000).",
                      )
                    : copyFor(
                        locale,
                        "請將 <https-port> 替換為訪客網址的連接埠（443、8443 或 10000），<visitor-port> 替換為 REPONPC_VISITOR_GATEWAY_PORT（預設 8001）。",
                        "Replace <https-port> with the visitor origin's port (443, 8443, or 10000) and <visitor-port> with REPONPC_VISITOR_GATEWAY_PORT (default 8001).",
                      )}
              </p>
              <pre>
                <code>
                  {`tailscale funnel --bg --https=${funnelPortText} http://127.0.0.1:${visitorPortText}`}
                </code>
              </pre>
              <InfoParagraphs
                locale={locale}
                text={copyFor(
                  locale,
                  "停用 Funnel 的官方指令：",
                  "Official command to turn Funnel off:",
                )}
              />
              <pre>
                <code>{`tailscale funnel --https=${funnelPortText} off`}</code>
              </pre>
              <InfoParagraphs
                locale={locale}
                text={copyFor(
                  locale,
                  "停止本機即時聊天不代表 Funnel 已停用。Funnel 可能在測試階段，或有使用限制與方案資格條件。啟用前請確認 Tailscale 官方最新說明與你的方案。",
                  "Stopping the local visitor service does not turn Funnel off. Funnel may have beta status, usage limits, or plan eligibility requirements. Check Tailscale's current official guidance and your plan before enabling it.",
                )}
              />
            </details>
          )}
        </details>
      </ProviderWrapper>
    </section>
  );
}
