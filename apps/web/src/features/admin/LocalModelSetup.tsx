import type { LanguageTag as Locale } from "../../i18n/languages";
import { BuiltinModelPanel } from "./BuiltinModelPanel";
import { useBuiltinModel, type AdminRequest } from "./modelSetupChecklist";

export function LocalModelSetup({
  locale,
  request,
  onProfilesChanged,
}: {
  locale: Locale;
  request: AdminRequest;
  onProfilesChanged: () => Promise<void>;
}) {
  const builtin = useBuiltinModel({ locale, request, onProfilesChanged });

  return (
    <BuiltinModelPanel
      locale={locale}
      info={builtin.info}
      operation={builtin.operation}
      gpuOperation={builtin.gpuOperation}
      pending={builtin.pending}
      error={builtin.error}
      deviceError={builtin.deviceError}
      onDevice={(device) => void builtin.changeDevice(device)}
      onDownload={() => void builtin.download()}
      onInstallGpu={() => void builtin.installGpu()}
      onCancel={() => void builtin.cancel()}
      onRefresh={() => void builtin.refresh()}
      onExternal={() => {
        const target = document.getElementById("embedding-external-setup");
        target?.scrollIntoView({ block: "start" });
        const summary = target?.querySelector<HTMLElement>("summary");
        if (summary && !summary.parentElement?.hasAttribute("open"))
          summary.click();
        (
          target?.querySelector<HTMLElement>("input") ??
          summary ??
          target?.querySelector<HTMLElement>("button")
        )?.focus();
      }}
      onLater={() => document.getElementById("admin-config-draft")?.focus()}
    />
  );
}
