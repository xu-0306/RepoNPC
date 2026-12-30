import { useEffect, useRef, useState } from "react";

import { adminTemplate, chromeText, copyFor } from "../../i18n/adminChrome";
import {
  chromeLocale,
  deriveConverter,
  endonym,
  type LanguageTag as Locale,
} from "../../i18n/languages";
import { ConfirmButton } from "./ConfirmDialog";
import { translateActionLabel } from "./translateActionLabel";
import {
  profileTranslationBody,
  type ContributionField,
  type TranslateProfile,
} from "./profileTranslation";

interface Applied {
  locale: Locale;
  previous: string;
  text: string;
}

// Source: the column edited last, else the default language, else the first
// column with text. Targets: the other empty columns, or every other column
// (after a confirmation) when none is empty.
export function planContributionTranslation({
  supported,
  defaultLocale,
  lastEdited,
  texts,
}: {
  supported: Locale[];
  defaultLocale: Locale;
  lastEdited: Locale | undefined;
  texts: Record<string, string>;
}) {
  const source =
    lastEdited && supported.includes(lastEdited)
      ? lastEdited
      : ([defaultLocale, ...supported].find(
          (tag) => supported.includes(tag) && texts[tag]?.trim(),
        ) ?? supported[0]);
  const others = supported.filter((tag) => tag !== source);
  const empty = others.filter((tag) => !texts[tag]?.trim());
  const targets = empty.length ? empty : others;
  return {
    source,
    empty,
    targets,
    overwrite: targets.some((tag) => texts[tag]?.trim()),
  };
}

// One button per field group. It translates the column the owner edited last
// into the empty others, or into the single other column after a confirmation.
export function ContributionTranslate({
  locale,
  field,
  fieldLabel,
  supported,
  defaultLocale,
  lastEdited,
  texts,
  busyReason,
  modelReason,
  translate,
  id,
  reasonShownIn,
  sourceInputId,
  onApply,
}: {
  locale: Locale;
  field: ContributionField;
  fieldLabel: string;
  supported: Locale[];
  defaultLocale: Locale;
  lastEdited: Locale | undefined;
  texts: Record<string, string>;
  busyReason: string | null;
  modelReason: string | null;
  translate: TranslateProfile | undefined;
  id: string;
  /** Id of a sibling group that already shows the disabled reason. */
  reasonShownIn?: string;
  sourceInputId: (locale: Locale) => string;
  onApply: (changes: { locale: Locale; text: string }[]) => void;
}) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [applied, setApplied] = useState<Applied[]>([]);
  const abort = useRef<AbortController | null>(null);
  const latest = useRef(texts);
  latest.current = texts;
  const { source, empty, targets, overwrite } = planContributionTranslation({
    supported,
    defaultLocale,
    lastEdited,
    texts,
  });
  const sourceText = texts[source] ?? "";
  useEffect(() => () => abort.current?.abort(), []);
  // A "write the text first" or "skipped" note is stale once the source changes.
  useEffect(() => setMessage(""), [source, sourceText]);

  if (supported.length < 2) return null;
  const zh = chromeLocale(locale) === "zh-TW";
  const tpl = adminTemplate(locale);
  const names = targets.map(endonym).join(zh ? "、" : ", ");
  const many = targets.length > 1;
  const targetName = many
    ? zh
      ? chromeText(locale, empty.length ? "其他空白語言" : "其他語言")
      : empty.length
        ? "the empty languages"
        : "the other languages"
    : endonym(targets[0]);
  const label = translateActionLabel(locale, endonym(source), targetName);
  const reason =
    busyReason ??
    (targets.some((tag) => !deriveConverter(source, tag)) ? modelReason : null);
  const unreviewed = applied.filter((item) => texts[item.locale] === item.text);

  async function run() {
    if (reason || pending || !translate) return;
    const text = texts[source] ?? "";
    if (!text.trim()) {
      setMessage(
        zh
          ? tpl`請先填寫${endonym(source)}的內容。`
          : `Write the ${endonym(source)} text first.`,
      );
      document.getElementById(sourceInputId(source))?.focus();
      return;
    }
    const items = targets.map((tag) => ({
      field,
      source_locale: source,
      target_locale: tag,
      text,
    }));
    const before = Object.fromEntries(targets.map((tag) => [tag, texts[tag]]));
    const controller = new AbortController();
    abort.current = controller;
    setPending(true);
    setMessage("");
    setApplied([]);
    try {
      const body = profileTranslationBody(
        await translate(items, controller.signal),
        items,
      );
      if (controller.signal.aborted) return;
      if (!body) throw new Error("PROVIDER_OUTPUT_SCHEMA_INVALID");
      const now = latest.current;
      if (
        now[source] !== text ||
        targets.some((tag) => now[tag] !== before[tag])
      )
        setMessage(
          copyFor(
            locale,
            "翻譯期間文字被修改，已略過這次結果。",
            "The text changed during translation, so the result was skipped.",
          ),
        );
      else {
        onApply(
          body.map((item) => ({ locale: item.target_locale, text: item.text })),
        );
        setApplied(
          body.map((item) => ({
            locale: item.target_locale,
            previous: before[item.target_locale],
            text: item.text,
          })),
        );
      }
    } catch {
      if (!controller.signal.aborted)
        setMessage(
          copyFor(
            locale,
            "翻譯失敗，文字沒有變動。請稍後再試。",
            "Translation failed. Your text is unchanged. Try again later.",
          ),
        );
    } finally {
      if (abort.current === controller) {
        abort.current = null;
        setPending(false);
      }
    }
  }

  const status = pending
    ? copyFor(locale, "翻譯中…", "Translating…")
    : unreviewed.length
      ? zh
        ? tpl`自動翻譯，尚未檢視：${unreviewed.map((item) => endonym(item.locale)).join("、")}`
        : `Machine-translated, not reviewed yet: ${unreviewed
            .map((item) => endonym(item.locale))
            .join(", ")}`
      : message;
  const actionProps = {
    "aria-describedby": reasonShownIn
      ? `${id}-status ${reasonShownIn}-status`
      : `${id}-status`,
    "aria-disabled": Boolean(reason) || pending,
    className: "px-button px-button--body px-button--secondary",
  };
  const targetColumn =
    targets.length === 1 ? (supported.indexOf(targets[0]) % 2) + 1 : undefined;
  return (
    <div
      aria-label={fieldLabel}
      className="p4-w2__wide contribution-translate"
      data-field={field}
      role="group"
    >
      <div
        className="profile-translation__actions"
        data-target-column={targetColumn}
      >
        {overwrite ? (
          <ConfirmButton
            {...actionProps}
            locale={locale}
            title={label}
            description={
              zh
                ? tpl`會用譯文取代${names}目前的內容。翻完可以按「還原」。`
                : `This replaces the current text in ${names}. You can restore it after translating.`
            }
            confirmLabel={copyFor(locale, "翻譯", "Translate")}
            onClickCapture={(event) => {
              if (reason || pending || !texts[source]?.trim()) {
                event.stopPropagation();
                void run();
              }
            }}
            onConfirm={() => void run()}
          >
            {label}
          </ConfirmButton>
        ) : (
          <button {...actionProps} onClick={() => void run()} type="button">
            {label}
          </button>
        )}
        {unreviewed.length > 0 && (
          <button
            className="px-button px-button--secondary"
            onClick={() => {
              onApply(
                unreviewed.map((item) => ({
                  locale: item.locale,
                  text: item.previous,
                })),
              );
              setApplied([]);
            }}
            type="button"
          >
            {copyFor(locale, "還原", "Restore")}
          </button>
        )}
        <p
          className={
            !status && !reasonShownIn && busyReason
              ? "visually-hidden"
              : "guided-onboarding__disabled-reason"
          }
          id={`${id}-status`}
          role="status"
        >
          {status || (reasonShownIn ? "" : reason)}
        </p>
      </div>
    </div>
  );
}
