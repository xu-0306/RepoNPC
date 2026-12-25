import { adminTemplate, chromeText, copyFor } from "../../i18n/adminChrome";
import { chromeLocale } from "../../i18n/languages";
import type { LanguageTag as Locale } from "../../i18n/languages";
import { ConfirmButton } from "./ConfirmDialog";

export function DeleteSettingButton({
  locale,
  name,
  kind,
  pending,
  blockedReason,
  onDelete,
}: {
  locale: Locale;
  name: string;
  kind: "connection" | "model";
  pending: boolean;
  blockedReason?: string;
  onDelete: () => void;
}) {
  const label = copyFor(locale, "刪除設定", "Delete setting");
  const title =
    chromeLocale(locale) === "zh-TW"
      ? adminTemplate(
          locale,
        )`刪除「${name}」的${kind === "connection" ? chromeText(locale, "連線") : chromeText(locale, "模型")}設定？`
      : `Delete the ${kind === "connection" ? "connection" : "model"} setting for “${name}”?`;
  const description =
    chromeLocale(locale) === "zh-TW"
      ? adminTemplate(
          locale,
        )`此操作無法復原，但不會卸載 AI 服務或模型檔案。${kind === "connection" ? chromeText(locale, "若仍有模型使用此連線，請先刪除或改用其他連線。") : chromeText(locale, "之後若要使用，需重新新增並測試。")}`
      : `This cannot be undone. It does not uninstall AI services or model files. ${kind === "connection" ? "Remove or reassign models using this connection first." : "To use it again, add and test it again."}`;
  return (
    <>
      <ConfirmButton
        className="px-button px-button--danger-quiet model-card__danger"
        locale={locale}
        title={title}
        description={description}
        confirmLabel={copyFor(locale, "刪除設定", "Delete setting")}
        destructive
        disabled={pending || Boolean(blockedReason)}
        aria-label={`${label}: ${name}`}
        onConfirm={() => {
          if (!pending && !blockedReason) onDelete();
        }}
      >
        {label}
      </ConfirmButton>
      {blockedReason && <p className="model-card__note">{blockedReason}</p>}
    </>
  );
}
