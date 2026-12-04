import type { CSSProperties } from "react";

import { copyFor } from "../../i18n/adminChrome";
import {
  deriveConverter,
  endonym,
  type LanguageTag as Locale,
} from "../../i18n/languages";
import { localizedTags, type GuidedProfile } from "./guidedOnboarding";
import { ConfirmButton } from "./ConfirmDialog";
import { translateActionLabel } from "./translateActionLabel";
import {
  PROFILE_FIELDS,
  fitHeight,
  profileLanguages,
  profileTranslationSource,
  type useProfileTranslation,
} from "./profileTranslation";

const FIELD_ROWS = { headline: 1, bio: 4, greeting: 3 } as const;

export function ProfileTranslationFields({
  locale,
  profile,
  supported = localizedTags(profile.headline),
  touched,
  busy,
  modelReason,
  failureMessage = "",
  translation,
  copy,
}: {
  locale: Locale;
  profile: GuidedProfile;
  supported?: Locale[];
  touched: ReadonlySet<string>;
  busy: boolean;
  modelReason: string | null;
  // The page-level error text, repeated next to the column that failed.
  failureMessage?: string;
  translation: ReturnType<typeof useProfileTranslation>;
  copy: {
    headlineLabel: string;
    bioLabel: string;
    optionalMark: string;
    greetingLabel: string;
    p4Required: string;
    disabledBusy: string;
    translatingProfile: string;
    translatingField: string;
    translationSkipped: string;
    translationSourceRequired: string;
    retranslateDescription: string;
    translationUnreviewed: string;
    conversionUnreviewed: string;
    markTranslationReviewed: string;
    restoreTranslation: string;
  };
}) {
  return PROFILE_FIELDS.map((field) => (
    <fieldset
      className="p4-w2__fields p4-w2__wide profile-translation__fieldset"
      disabled={busy}
      key={field}
    >
      <legend>
        {field === "bio"
          ? `${copy.bioLabel}${copy.optionalMark}`
          : copy[`${field}Label`]}
      </legend>
      {profileLanguages(supported).map(({ tag, direction }) => {
        const id = `guided-profile-${field}-${tag}`;
        const value = profile[field][tag];
        const required = field !== "bio";
        const invalid = required && touched.has(id) && !value.trim();
        const source = profileTranslationSource(profile, field, tag, supported);
        const review = translation.review(field, tag);
        const unreviewed =
          review && !review.reviewed && review.translatedText === value;
        const reason = busy
          ? copy.disabledBusy
          : translation.pending
            ? copy.translatingProfile
            : source &&
                deriveConverter(source.source_locale, source.target_locale)
              ? null
              : (modelReason ??
                (source ? null : copy.translationSourceRequired));
        const activity = translation.activity(field, tag);
        // The section status line already says "translating"; only the columns
        // being translated repeat it, next to the button the owner pressed.
        const hint =
          (activity === "pending"
            ? copy.translatingField
            : activity === "skipped"
              ? copy.translationSkipped
              : activity === "failed"
                ? failureMessage
                : null) || (!busy && translation.pending ? null : reason);
        const label = translateActionLabel(
          locale,
          source ? endonym(source.source_locale) : null,
          endonym(tag),
        );
        const actionProps = {
          "aria-describedby": hint ? `${id}-translate-reason` : undefined,
          "aria-disabled": Boolean(reason),
          // Body font: the label names a language ("English") beside CJK text.
          className: "px-button px-button--body px-button--secondary",
        };
        const translate = () => {
          if (!reason && source) void translation.run([source]);
        };
        return (
          <div className="profile-translation__field" key={tag}>
            <label htmlFor={id}>{endonym(tag)}</label>
            <textarea
              className="px-field"
              id={id}
              dir={direction}
              lang={tag}
              aria-invalid={invalid || undefined}
              aria-describedby={
                [invalid && `${id}-required`, unreviewed && `${id}-review`]
                  .filter(Boolean)
                  .join(" ") || undefined
              }
              required={required}
              onChange={(event) =>
                translation.edit(field, tag, event.target.value)
              }
              rows={FIELD_ROWS[field]}
              style={{ "--profile-rows": FIELD_ROWS[field] } as CSSProperties}
              ref={(element) => fitHeight(element)}
              value={value}
            />
            {invalid && (
              <span
                className="p4-w2__required profile-translation__note"
                id={`${id}-required`}
              >
                {copy.p4Required}
              </span>
            )}
            {unreviewed && (
              <p
                className="profile-translation__marker profile-translation__note"
                id={`${id}-review`}
              >
                {review.method === "converted"
                  ? copy.conversionUnreviewed
                  : copy.translationUnreviewed}
              </p>
            )}
            <div className="profile-translation__actions">
              <ConfirmButton
                {...actionProps}
                locale={locale}
                title={`${label} — ${copy[`${field}Label`]}`}
                description={copy.retranslateDescription}
                confirmLabel={copyFor(locale, "翻譯", "Translate")}
                onClickCapture={(event) => {
                  if (reason || !value.trim()) {
                    event.stopPropagation();
                    if (!reason) translate();
                  }
                }}
                onConfirm={translate}
              >
                {label}
              </ConfirmButton>
              {review && (
                <>
                  <button
                    className="px-button px-button--secondary"
                    aria-disabled={!unreviewed}
                    type="button"
                    onClick={() => {
                      if (unreviewed) translation.markReviewed(field, tag);
                    }}
                  >
                    {copy.markTranslationReviewed}
                  </button>
                  <button
                    className="px-button px-button--secondary"
                    aria-disabled={value === review.previousText}
                    type="button"
                    onClick={() => translation.restore(field, tag)}
                  >
                    {copy.restoreTranslation}
                  </button>
                </>
              )}
            </div>
            {hint && (
              <p
                className="guided-onboarding__disabled-reason profile-translation__hint"
                id={`${id}-translate-reason`}
              >
                {hint}
              </p>
            )}
          </div>
        );
      })}
    </fieldset>
  ));
}
