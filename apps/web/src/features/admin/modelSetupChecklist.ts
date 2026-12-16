import { useCallback, useEffect, useRef, useState } from "react";

import { chromeText, copyFor } from "../../i18n/adminChrome";
import { chromeLocale, type LanguageTag as Locale } from "../../i18n/languages";
import type {
  BuiltinDevice,
  BuiltinModelInfo,
  BuiltinModelOperation,
} from "./BuiltinModelPanel";
import type { ChatProfileView } from "./ChatProfilePanel";
import type { EmbeddingProfileView } from "./EmbeddingProfilePanel";
import type { ModelConnectionView } from "./ModelConnectionPanel";
import { embeddingProfileErrorMessage } from "./embeddingProfileError";

export type AdminRequest = <T>(path: string, init?: RequestInit) => Promise<T>;

export interface BuiltinModelController {
  info: BuiltinModelInfo | null;
  operation: BuiltinModelOperation | null;
  gpuOperation: BuiltinModelOperation | null;
  pending: boolean;
  error: string;
  deviceError: string;
  download: () => Promise<void>;
  installGpu: () => Promise<void>;
  changeDevice: (device: BuiltinDevice) => Promise<void>;
  cancel: () => Promise<void>;
  refresh: () => Promise<void>;
}

export function eligibleChatProfiles(
  chatProfiles: readonly ChatProfileView[],
  connections?: readonly ModelConnectionView[],
): ChatProfileView[] {
  return chatProfiles.filter(
    (profile) =>
      profile.status === "ready" &&
      profile.last_probed_at !== null &&
      !profile.last_error_code &&
      (!connections ||
        connections.some(
          (c) =>
            c.connection_id === profile.connection_id &&
            c.revision === profile.connection_revision,
        )),
  );
}

export function eligibleEmbeddingProfiles(
  embeddingProfiles: readonly EmbeddingProfileView[],
  connections?: readonly ModelConnectionView[],
): EmbeddingProfileView[] {
  return embeddingProfiles.filter(
    (profile) =>
      ["ready", "reindex_required", "last_known_good"].includes(
        profile.status,
      ) &&
      profile.last_probed_at !== null &&
      profile.last_error_code === null &&
      ((profile.provider === "builtin_onnx" &&
        profile.connection_reference === null &&
        profile.connection_revision === 0) ||
        !connections ||
        connections.some(
          (c) =>
            c.connection_id === profile.connection_reference &&
            c.revision === profile.connection_revision,
        )),
  );
}

export function resolveDisplayedProfile<T extends { profile_id: string }>(
  ready: readonly T[],
  preferredId: string | null,
  selectedId: string | null,
): T | null {
  if (preferredId) {
    const preferred = ready.find((item) => item.profile_id === preferredId);
    if (preferred) return preferred;
  }
  if (selectedId) {
    const selected = ready.find((item) => item.profile_id === selectedId);
    if (selected) return selected;
  }
  return ready.length === 1 ? ready[0] : null;
}

export function analysisConfirmLabel(
  locale: Locale,
  returning = false,
): string {
  return chromeLocale(locale) === "zh-TW"
    ? returning
      ? chromeText(locale, "完成設定並返回準備 NPC")
      : chromeText(locale, "使用這兩項，去選專案")
    : returning
      ? "Finish setup and return to prepare NPC"
      : "Use these two and choose projects";
}

export function validBuiltinBytes(value: number | null): value is number {
  return value !== null && Number.isSafeInteger(value) && value >= 0;
}

export function formatCompactBytes(bytes: number, locale: Locale): string {
  const gb = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 2,
  }).format(bytes / 1_000_000_000);
  return `${gb} GB`;
}

export function publicBuiltinSource(source: string): string | undefined {
  try {
    const url = new URL(source);
    if (url.protocol === "https:" && !url.username && !url.password)
      return source;
  } catch {
    return undefined;
  }
  return undefined;
}

function operationRunning(operation: BuiltinModelOperation | null): boolean {
  return operation?.status === "queued" || operation?.status === "running";
}

export function useBuiltinModel({
  locale,
  request,
  onProfilesChanged,
  onStartedDownloadSucceeded,
  disabled = false,
}: {
  locale: Locale;
  request?: AdminRequest;
  onProfilesChanged?: () => Promise<void>;
  onStartedDownloadSucceeded?: (profileId: string) => void;
  disabled?: boolean;
}): BuiltinModelController {
  const [info, setInfo] = useState<BuiltinModelInfo | null>(null);
  const [operation, setOperation] = useState<BuiltinModelOperation | null>(
    null,
  );
  const [gpuOperation, setGpuOperation] =
    useState<BuiltinModelOperation | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [deviceError, setDeviceError] = useState("");
  const lifetime = useRef(0);
  const startedDownloadOpId = useRef<string | null>(null);
  const autoProbedOps = useRef<Set<string>>(new Set());
  const onStartedDownloadSucceededRef = useRef(onStartedDownloadSucceeded);
  onStartedDownloadSucceededRef.current = onStartedDownloadSucceeded;

  const tracked = [operation, gpuOperation].find(operationRunning) ?? null;
  const trackedIsGpu = tracked !== null && tracked === gpuOperation;
  const operationId = tracked?.operation_id;
  const active = tracked !== null;
  const failure = copyFor(
    locale,
    "模型設定暫時無法完成。請重新整理或重試；手動編輯仍可使用。",
    "Model setup could not finish. Refresh or retry; manual editing remains available.",
  );

  const maybeAutoProbe = useCallback(
    (opId: string, profileId: string | null) => {
      if (
        !profileId ||
        startedDownloadOpId.current !== opId ||
        autoProbedOps.current.has(opId)
      )
        return;
      autoProbedOps.current.add(opId);
      startedDownloadOpId.current = null;
      onStartedDownloadSucceededRef.current?.(profileId);
    },
    [],
  );

  const refreshInfo = useCallback(async (): Promise<
    (BuiltinModelInfo & { operation: BuiltinModelOperation | null }) | null
  > => {
    if (disabled || !request) return null;
    const generation = lifetime.current;
    try {
      const value = await request<
        BuiltinModelInfo & { operation: BuiltinModelOperation | null }
      >("/api/admin/embedding-models/builtin");
      if (generation !== lifetime.current) return null;
      setInfo(value);
      setOperation(value.operation);
      setGpuOperation(value.gpu_runtime.operation);
      setError("");
      return value;
    } catch {
      if (generation === lifetime.current) setError(failure);
      return null;
    }
  }, [disabled, request, failure]);

  const refresh = useCallback(async () => {
    await refreshInfo();
  }, [refreshInfo]);

  useEffect(() => {
    if (disabled || !request) return;
    const generation = ++lifetime.current;
    void refreshInfo();
    return () => {
      lifetime.current = generation + 1;
    };
  }, [disabled, request, refreshInfo]);

  useEffect(() => {
    if (disabled || !request || !active || !operationId) return;
    const controller = new AbortController();
    const generation = lifetime.current;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const value = await request<BuiltinModelOperation>(
          `/api/admin/embedding-model-operations/${encodeURIComponent(operationId)}`,
          { signal: controller.signal },
        );
        if (controller.signal.aborted) return;
        (trackedIsGpu ? setGpuOperation : setOperation)(value);
        if (operationRunning(value)) {
          timer = setTimeout(() => void poll(), 1000);
        } else {
          if (!trackedIsGpu) await onProfilesChanged?.();
          const latest = await refreshInfo();
          // Storing the finished operation ends this effect and aborts its
          // controller, so only leaving the screen may stop the follow-up test.
          if (generation !== lifetime.current) return;
          if (!trackedIsGpu) {
            if (value.status === "succeeded") {
              maybeAutoProbe(
                value.operation_id,
                value.profile_id || latest?.profile_id || null,
              );
            } else if (startedDownloadOpId.current === value.operation_id) {
              startedDownloadOpId.current = null;
            }
          }
        }
      } catch {
        if (!controller.signal.aborted) setError(failure);
      }
    };
    timer = setTimeout(() => void poll(), 1000);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [
    disabled,
    active,
    operationId,
    trackedIsGpu,
    request,
    onProfilesChanged,
    refreshInfo,
    maybeAutoProbe,
    failure,
  ]);

  async function download() {
    if (disabled || !request) return;
    const generation = lifetime.current;
    setPending(true);
    setError("");
    try {
      const value = await request<BuiltinModelOperation>(
        "/api/admin/embedding-models/builtin/download",
        { method: "POST", body: JSON.stringify({ confirmed: true }) },
      );
      if (generation !== lifetime.current) return;
      startedDownloadOpId.current = value.operation_id;
      setOperation(value);
      await onProfilesChanged?.();
      const latest = await refreshInfo();
      if (generation !== lifetime.current) return;
      const finalOp =
        latest?.operation &&
        latest.operation.operation_id === value.operation_id
          ? latest.operation
          : value;
      if (finalOp.status === "succeeded") {
        maybeAutoProbe(
          finalOp.operation_id,
          finalOp.profile_id || latest?.profile_id || null,
        );
      } else if (!operationRunning(finalOp)) {
        startedDownloadOpId.current = null;
      }
    } catch {
      if (generation === lifetime.current) setError(failure);
    } finally {
      if (generation === lifetime.current) setPending(false);
    }
  }

  async function installGpu() {
    if (disabled || !request) return;
    const generation = lifetime.current;
    setPending(true);
    setDeviceError("");
    try {
      const value = await request<BuiltinModelOperation>(
        "/api/admin/embedding-models/builtin/gpu-runtime/install",
        { method: "POST", body: JSON.stringify({ confirmed: true }) },
      );
      if (generation !== lifetime.current) return;
      setGpuOperation(value);
      await refreshInfo();
    } catch (cause) {
      if (generation === lifetime.current)
        setDeviceError(embeddingProfileErrorMessage(locale, cause));
    } finally {
      if (generation === lifetime.current) setPending(false);
    }
  }

  async function changeDevice(device: BuiltinDevice) {
    if (disabled || !request) return;
    const generation = lifetime.current;
    setPending(true);
    setDeviceError("");
    try {
      const value = await request<
        BuiltinModelInfo & { operation: BuiltinModelOperation | null }
      >("/api/admin/embedding-models/builtin/device", {
        method: "PUT",
        body: JSON.stringify({ device }),
      });
      if (generation !== lifetime.current) return;
      setInfo(value);
      setOperation(value.operation);
      setGpuOperation(value.gpu_runtime.operation);
      await onProfilesChanged?.();
    } catch (cause) {
      if (generation === lifetime.current)
        setDeviceError(embeddingProfileErrorMessage(locale, cause));
    } finally {
      if (generation === lifetime.current) setPending(false);
    }
  }

  async function cancel() {
    if (disabled || !request || !operationId) return;
    const generation = lifetime.current;
    setPending(true);
    try {
      const value = await request<BuiltinModelOperation>(
        `/api/admin/embedding-model-operations/${encodeURIComponent(operationId)}`,
        { method: "DELETE" },
      );
      if (generation === lifetime.current) {
        if (!trackedIsGpu && startedDownloadOpId.current === operationId) {
          startedDownloadOpId.current = null;
        }
        (trackedIsGpu ? setGpuOperation : setOperation)(value);
      }
    } catch {
      if (generation === lifetime.current) setError(failure);
    } finally {
      if (generation === lifetime.current) setPending(false);
    }
  }

  return {
    info,
    operation,
    gpuOperation,
    pending,
    error,
    deviceError,
    download,
    installGpu,
    changeDevice,
    cancel,
    refresh,
  };
}
