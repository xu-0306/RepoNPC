import type { LocalizedText } from "./guidedOnboarding";
import {
  Children,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { messages } from "../../i18n/messages";
import { chromeText } from "../../i18n/adminChrome";
import { expectAdminChrome } from "./__fixtures__/adminChromeSweep";
import { LANGUAGES, deriveConverter, endonym } from "../../i18n/languages";
import { ADMIN_CHROMES, siteState } from "./__fixtures__/siteLanguages";
const initialLanguages = LANGUAGES.filter(({ tag }) =>
  initialGuidedOnboardingState(false, "zh-TW").locales.supported.includes(tag),
);
import { describe, expect, it, vi } from "vitest";

import {
  initialGuidedOnboardingState,
  guidedOnboardingReducer,
  type ContributionProposal,
  type GuidedOnboardingState,
  type GuidedOnboardingViewProps,
  type GuidedProfile,
  type GuidedRepository,
  type RepositoryAnalysis,
  type RepositoryMetadata,
} from "./guidedOnboarding";
import {
  AnalysisHighlight,
  GuidedOnboardingView,
} from "./GuidedOnboardingView";
import { ConfirmButton } from "./ConfirmDialog";
import { translateActionLabel } from "./translateActionLabel";
import { localPreviewLabel } from "./localPreview";
import {
  BatchAnalysisPanel,
  type BatchAnalysisPanelProps,
} from "./BatchAnalysisPanel";
import { ProfileTranslationFields } from "./ProfileTranslationFields";
import {
  PROFILE_FIELDS,
  type ProfileTranslationItem,
  type useProfileTranslation,
} from "./profileTranslation";
import type { AnalysisSelectionView } from "./analysisSelection";
import { Dialog, DialogTrigger, Popover } from "react-aria-components";

// Keep server rendering real; direct handler checks opt into the shared hook pattern.
const directHooks = vi.hoisted(() => ({
  values: null as unknown[] | null,
  cursor: 0,
  effects: null as Array<() => unknown> | null,
  refs: null as Array<{ current: unknown }> | null,
  refCursor: 0,
}));
vi.mock("react", async (importOriginal) => {
  const react = await importOriginal<typeof import("react")>();
  return {
    ...react,
    useId: () =>
      directHooks.values === null ? react.useId() : "highlight-body",
    useEffect: (...args: Parameters<typeof react.useEffect>) => {
      if (directHooks.values === null) react.useEffect(...args);
      else directHooks.effects?.push(args[0]);
    },
    useRef: (initial: unknown) => {
      if (directHooks.values === null) return react.useRef(initial);
      if (!directHooks.refs) return { current: initial };
      const index = directHooks.refCursor++;
      return (directHooks.refs[index] ??= { current: initial });
    },
    useState: (initial: unknown) => {
      if (directHooks.values === null) return react.useState(initial);
      const index = directHooks.cursor++;
      if (!(index in directHooks.values)) {
        directHooks.values[index] =
          typeof initial === "function" ? initial() : initial;
      }
      return [
        directHooks.values[index],
        (next: unknown) => {
          directHooks.values![index] =
            typeof next === "function"
              ? next(directHooks.values![index])
              : next;
        },
      ];
    },
  };
});

function elements(node: ReactNode): ReactElement<Record<string, unknown>>[] {
  return Children.toArray(node).flatMap((child) =>
    isValidElement<Record<string, unknown>>(child)
      ? [child, ...elements(child.props.children as ReactNode)]
      : [],
  );
}

const metadata: RepositoryMetadata = {
  slug: "octocat/demo",
  name: "demo",
  description: "A public demonstration repository.",
  primary_language: "TypeScript",
  default_branch: "main",
  is_fork: false,
  is_archived: false,
  updated_at: "2026-08-14T00:00:00Z",
  html_url: "https://github.com/octocat/demo",
};

function translationResponse(items: ProfileTranslationItem<string>[]) {
  return {
    items: items.map((item) => ({
      field: item.field,
      target_locale: item.target_locale,
      text: `Translated ${item.field}`,
      method: deriveConverter(item.source_locale, item.target_locale)
        ? "converted"
        : "model",
      confirmed: false,
    })),
  };
}

function profileView(input: GuidedOnboardingViewProps) {
  directHooks.cursor = directHooks.refCursor = 0;
  directHooks.effects = [];
  const tree = GuidedOnboardingView(input);
  const step = elements(tree).find(
    (node) =>
      typeof node.type === "function" && node.type.name === "ProfileStep",
  )!;
  const body = (step.type as (props: unknown) => ReactNode)(step.props);
  const fields = elements(body).find(
    (node) => node.type === ProfileTranslationFields,
  );
  const fieldTree = fields
    ? ProfileTranslationFields(
        fields.props as Parameters<typeof ProfileTranslationFields>[0],
      )
    : null;
  return {
    body,
    nodes: [...elements(body), ...elements(fieldTree)],
    translation: step.props.translation as ReturnType<
      typeof useProfileTranslation
    >,
    copy: step.props.copy as Record<
      string,
      string | ((...args: number[]) => string)
    >,
  };
}

describe("ADR-078 profile UI", () => {
  it.each(
    ADMIN_CHROMES.flatMap((locale) =>
      LANGUAGES.filter((language) => "derive" in language).map((language) => ({
        locale,
        target: language.tag,
        source: LANGUAGES.find(
          ({ tag }) =>
            tag === ("derive" in language ? language.derive.from : ""),
        )!.tag,
      })),
    ),
  )(
    "converts $source to $target with $locale chrome while no model is accepted",
    async ({ locale, source, target }) => {
      directHooks.values = [];
      directHooks.refs = [];
      try {
        const current = siteState([source, target]);
        for (const field of PROFILE_FIELDS) current.profile[field][target] = "";
        const input = props({
          locale,
          state: current,
          analysisSelection: null,
          onTranslateProfile: vi.fn(async (items) =>
            translationResponse(items),
          ),
        });
        input.onAction = vi.fn((action) => {
          input.state = guidedOnboardingReducer(input.state, action);
        });
        let view = profileView(input);
        const fill = view.nodes.find(
          (node) =>
            node.type === "button" &&
            node.props.children === view.copy.translateEmpty,
        )!;
        expect(fill.props["aria-disabled"]).toBe(false);
        (fill.props.onClick as () => void)();
        await Promise.resolve();
        await Promise.resolve();
        view = profileView(input);
        expect(input.onTranslateProfile).toHaveBeenCalledTimes(1);
        expect(view.translation.unreviewedCount).toBe(PROFILE_FIELDS.length);
        const html = renderToStaticMarkup(view.body);
        expect(html).toContain(view.copy.conversionUnreviewed);
        expect(html).not.toContain(view.copy.translationUnreviewed);
        expect(html).toContain(
          (view.copy.unreviewedTranslations as (count: number) => string)(
            PROFILE_FIELDS.length,
          ),
        );
        expect(html).toContain(
          `<ul>${PROFILE_FIELDS.map(
            (field) =>
              `<li>${view.copy[`${field}Label`]} (${endonym(target)})</li>`,
          ).join("")}</ul>`,
        );
        const create = view.nodes.find(
          (node) =>
            node.type === "button" &&
            node.props.children === view.copy.confirmProfile,
        )!;
        expect(create.props.disabled).toBe(false);
      } finally {
        directHooks.values = null;
        directHooks.refs = null;
        directHooks.effects = null;
      }
    },
  );

  it.each(initialLanguages)(
    "localizes source guidance and pending status in $tag",
    async ({ tag }) => {
      directHooks.values = [];
      directHooks.refs = [];
      let resolve!: (result: unknown) => void;
      const pending = new Promise<unknown>((done) => {
        resolve = done;
      });
      try {
        const input = props({
          locale: tag,
          analysisSelection: confirmedModels,
          onTranslateProfile: vi.fn(() => pending),
          state: state({
            step: "profile",
            profile: {
              ...profile,
              headline: { ...profile.headline, [tag]: "" },
              bio: { "zh-TW": "", en: "" } as LocalizedText,
            },
          }),
        });
        let view = profileView(input);
        expect(renderToStaticMarkup(view.body)).toContain(
          view.copy.translationSourceRequired,
        );
        const items: ProfileTranslationItem[] = [
          {
            field: "headline",
            source_locale: initialLanguages.find(
              (language) => language.tag !== tag,
            )!.tag,
            target_locale: tag,
            text: profile.headline[
              initialLanguages.find((language) => language.tag !== tag)!.tag
            ],
          },
        ];
        const request = view.translation.run(items);
        view = profileView(input);
        expect(view.translation.pending).toBe(true);
        const status = view.nodes.find(
          (node) => node.props["aria-live"] === "polite",
        )!;
        expect(status.props.children).toBe(view.copy.translatingProfile);
        expect(renderToStaticMarkup(view.body)).toContain(
          view.copy.translatingProfile,
        );
        // The pending text is announced once, by the status line only.
        expect(
          renderToStaticMarkup(view.body).split(
            view.copy.translatingProfile as string,
          ),
        ).toHaveLength(2);
        const sectionAction = view.nodes.find(
          (node) =>
            node.type === "button" &&
            node.props.children === view.copy.translateEmpty,
        )!;
        expect(sectionAction.props["aria-disabled"]).toBe(true);
        (sectionAction.props.onClick as () => void)();
        expect(input.onTranslateProfile).toHaveBeenCalledTimes(1);
        resolve(translationResponse(items));
        await request;
      } finally {
        directHooks.values = null;
        directHooks.refs = null;
        directHooks.effects = null;
      }
    },
  );

  it.each(initialLanguages)(
    "keeps site order in the draft overview with admin $tag",
    ({ tag }) => {
      const markup = renderToStaticMarkup(
        <GuidedOnboardingView
          {...props({
            locale: tag,
            state: state({ step: "draft", profile }),
          })}
        />,
      );
      const labels = [...markup.matchAll(/<dt>[^<(]*\(([^)]+)\)<\/dt>/g)].map(
        (match) => match[1],
      );
      const perLanguage = PROFILE_FIELDS.length;
      expect(labels).toHaveLength(perLanguage * initialLanguages.length);
      expect(labels.slice(0, perLanguage)).toEqual(
        Array(perLanguage).fill(endonym(initialLanguages[0].tag)),
      );
      expect(new Set(labels)).toEqual(
        new Set(initialLanguages.map((language) => endonym(language.tag))),
      );
    },
  );

  it("uses the singular for one field in the English counts", () => {
    directHooks.values = [];
    directHooks.refs = [];
    try {
      const { copy } = profileView(
        props({ locale: "en", state: state({ step: "profile", profile }) }),
      );
      const unreviewed = copy.unreviewedTranslations as (
        count: number,
      ) => string;
      const complete = copy.translationComplete as (
        applied: number,
        skipped: number,
      ) => string;
      expect(unreviewed(1)).toMatch(/\b1 field\b(?!s)/);
      expect(unreviewed(2)).toMatch(/\b2 fields\b/);
      expect(unreviewed(0)).toMatch(/\b0 fields\b/);
      expect(complete(1, 1)).toMatch(/\b1 field\b(?!s).*\b1 field\b(?!s)/);
      expect(complete(2, 0)).toMatch(/\b2 fields\b/);
      expect(complete(2, 0)).not.toMatch(/\b0 fields\b/);
    } finally {
      directHooks.values = null;
      directHooks.refs = null;
      directHooks.effects = null;
    }
  });

  it("groups unreviewed languages for the same field while counting each one", async () => {
    directHooks.values = [];
    directHooks.refs = [];
    try {
      const input = props({
        state: siteState(["zh-TW", "en", "zh-CN"]),
        analysisSelection: confirmedModels,
        onTranslateProfile: vi.fn(async (items) => translationResponse(items)),
      });
      input.onAction = vi.fn((action) => {
        input.state = guidedOnboardingReducer(input.state, action);
      });
      await profileView(input).translation.run([
        {
          field: "greeting",
          source_locale: "zh-TW",
          target_locale: "en",
          text: input.state.profile.greeting["zh-TW"],
        },
        {
          field: "greeting",
          source_locale: "zh-TW",
          target_locale: "zh-CN",
          text: input.state.profile.greeting["zh-TW"],
        },
      ]);
      input.onAction({ type: "CONFIRM_PROFILE" });
      const markup = renderToStaticMarkup(profileView(input).body);
      expect(markup).toContain(
        "Automatically filled fields not reviewed yet: 2 fields.",
      );
      expect(markup).toContain(
        "<ul><li>Greeting (English, 简体中文)</li></ul>",
      );
    } finally {
      directHooks.values = null;
      directHooks.refs = null;
      directHooks.effects = null;
    }
  });

  it.each(initialLanguages)(
    "uses endonyms and site order with admin $tag",
    ({ tag }) => {
      const markup = renderToStaticMarkup(
        <GuidedOnboardingView
          {...props({
            locale: tag,
            state: state({ step: "profile", profile }),
          })}
        />,
      );
      const expected = initialLanguages.map((language) => language.tag);
      for (const field of PROFILE_FIELDS) {
        const ids = [
          ...markup.matchAll(
            new RegExp(
              `<textarea[^>]*id="guided-profile-${field}-([^"]+)"`,
              "g",
            ),
          ),
        ].map((match) => match[1]);
        expect(ids).toEqual(expected);
        for (const language of initialLanguages) {
          expect(markup).toContain(
            `<label for="guided-profile-${field}-${language.tag}">${endonym(language.tag)}</label>`,
          );
          expect(markup).toMatch(
            new RegExp(
              `id="guided-profile-${field}-${language.tag}"[^>]*lang="${language.tag}"`,
            ),
          );
        }
      }
      const contributions = renderToStaticMarkup(
        <GuidedOnboardingView
          {...props({
            locale: tag,
            state: state({
              step: "contributions",
              repositories: [repository()],
            }),
          })}
        />,
      );
      for (const language of initialLanguages)
        expect(contributions).toContain(`(${endonym(language.tag)})`);
      expect(contributions).not.toContain("Traditional Chinese)");
    },
  );

  it.each(initialLanguages)(
    "offers the fill-empty action once, without repeating it as a hint, and blocks incomplete confirmation in $tag",
    ({ tag }) => {
      const partial = {
        ...profile,
        greeting: { ...profile.greeting, [tag]: "" },
      };
      const markup = renderToStaticMarkup(
        <GuidedOnboardingView
          {...props({
            locale: tag,
            state: state({ step: "profile", profile: partial }),
            analysisSelection: confirmedModels,
            onTranslateProfile: vi.fn(),
          })}
        />,
      );
      const action = tag === "en" ? "Fill empty fields" : "補齊空白欄位";
      expect(markup).toContain(action);
      expect(markup).toMatch(
        /disabled=""[^>]*>[^<]*(?:Confirm and see my card|確認資料，看名片)/,
      );
      const field = markup.match(
        new RegExp(`<textarea[^>]*id="guided-profile-greeting-${tag}"[^>]*>`),
      )?.[0];
      expect(field).toContain('required=""');
      expect(field).not.toContain("aria-invalid");
      expect(markup).not.toContain(
        `id="guided-profile-greeting-${tag}-required"`,
      );
      const reason = markup.match(
        /id="guided-profile-confirm-reason"[^>]*>([^<]+)/,
      )?.[1];
      expect(reason).toBeTruthy();
      expect(reason).not.toContain(action);
    },
  );

  it.each(initialLanguages)(
    "does not require the bio and lets the profile be confirmed without it in $tag",
    ({ tag }) => {
      const markup = renderToStaticMarkup(
        <GuidedOnboardingView
          {...props({
            locale: tag,
            state: state({
              step: "profile",
              profile: { ...profile, bio: { ...profile.bio, [tag]: "" } },
            }),
            analysisSelection: confirmedModels,
            onTranslateProfile: vi.fn(),
          })}
        />,
      );
      const field = markup.match(
        new RegExp(`<textarea[^>]*id="guided-profile-bio-${tag}"[^>]*>`),
      )?.[0];
      expect(field).toBeTruthy();
      expect(field).not.toContain("required");
      expect(markup).not.toContain('id="guided-profile-confirm-reason"');
      expect(markup).toContain(
        tag === "en" ? "Bio (optional)" : "簡介（選填）",
      );
    },
  );

  it.each(initialLanguages)(
    "has visible model and no-work reasons and sends no blocked requests in $tag",
    ({ tag }) => {
      directHooks.values = [];
      directHooks.refs = [];
      try {
        const onTranslateProfile = vi.fn(
          async (items: ProfileTranslationItem[]) => translationResponse(items),
        );
        const input = props({
          locale: tag,
          onTranslateProfile,
          state: state({ step: "profile", profile }),
        });
        for (const analysisSelection of [null, confirmedModels]) {
          input.analysisSelection = analysisSelection;
          const view = profileView(input);
          const button = view.nodes.find(
            (node) =>
              node.type === "button" &&
              node.props.children === view.copy.translateEmpty,
          )!;
          expect(button.props["aria-disabled"]).toBe(true);
          (button.props.onClick as () => void)();
          const reason = view.nodes.find(
            (node) => node.props.id === "guided-profile-translate-reason",
          )!;
          expect(reason.props.children).toBe(
            analysisSelection
              ? view.copy.nothingToTranslate
              : tag === "en"
                ? "Chat model not selected"
                : "尚未選擇回答模型",
          );
          expect(button.props["aria-describedby"]).toBe(
            "guided-profile-translate-reason",
          );
        }
        expect(onTranslateProfile).not.toHaveBeenCalled();
      } finally {
        directHooks.values = null;
        directHooks.refs = null;
        directHooks.effects = null;
      }
    },
  );

  it.each(initialLanguages)(
    "keeps every translation action, marker, status and review count localized in $tag",
    async ({ tag }) => {
      directHooks.values = [];
      directHooks.refs = [];
      try {
        const input = props({
          locale: tag,
          analysisSelection: confirmedModels,
          onTranslateProfile: async (items) => translationResponse(items),
          state: state({
            step: "profile",
            profile: { ...profile, bio: { ...profile.bio, [tag]: "" } },
            repositories: [
              repository({
                confirmedContribution: {
                  ...proposal,
                  evidence_class: "OWNER_ASSERTION",
                },
              }),
            ],
          }),
        });
        input.onAction = vi.fn((action) => {
          input.state = guidedOnboardingReducer(input.state, action);
        });
        let view = profileView(input);
        const fill = view.nodes.find(
          (node) =>
            node.type === "button" &&
            node.props.children === view.copy.translateEmpty,
        )!;
        (fill.props.onClick as () => void)();
        // The fake provider resolves before the next render, as a real request would.
        await Promise.resolve();
        await Promise.resolve();
        view = profileView(input);
        expect(input.state.profile.bio[tag]).toBe("Translated bio");
        const markup = renderToStaticMarkup(view.body);
        for (const key of [
          "translationUnreviewed",
          "markTranslationReviewed",
          "restoreTranslation",
        ])
          expect(markup).toContain(view.copy[key]);
        // The button names both languages instead of "the other column".
        const other = initialLanguages.find(
          (language) => language.tag !== tag,
        )!;
        expect(markup).toContain(
          translateActionLabel(tag, endonym(other.tag), endonym(tag)),
        );
        expect(markup).toContain('aria-live="polite"');
        expect(markup).toContain(
          (
            view.copy.translationComplete as (
              applied: number,
              skipped: number,
            ) => string
          )(1, 0),
        );
        const review = view.translation.review("bio", tag)!;
        expect(review.previousText).toBe("");
        expect(view.translation.unreviewedCount).toBe(1);
        const sent = (input.onAction as ReturnType<typeof vi.fn>).mock
          .calls[0][0];
        expect(Object.keys(sent.profile).sort()).toEqual(
          Object.keys(profile).sort(),
        );
        for (const field of PROFILE_FIELDS)
          expect(Object.keys(sent.profile[field]).sort()).toEqual(
            initialLanguages.map((language) => language.tag).sort(),
          );

        (
          view.nodes.find(
            (node) =>
              node.type === "button" &&
              node.props.children === view.copy.markTranslationReviewed,
          )!.props.onClick as () => void
        )();
        view = profileView(input);
        expect(renderToStaticMarkup(view.body)).not.toContain(
          view.copy.translationUnreviewed,
        );
        expect(renderToStaticMarkup(view.body)).toContain(
          view.copy.translationReviewed,
        );
        (
          view.nodes.find(
            (node) =>
              node.type === "button" &&
              node.props.children === view.copy.restoreTranslation,
          )!.props.onClick as () => void
        )();
        view = profileView(input);
        expect(input.state.profile.bio[tag]).toBe("");
        expect(renderToStaticMarkup(view.body)).toContain(
          view.copy.translationRestored,
        );

        const items = [
          {
            field: "bio",
            source_locale: initialLanguages.find(
              (language) => language.tag !== tag,
            )!.tag,
            target_locale: tag,
            text: profile.bio[
              initialLanguages.find((language) => language.tag !== tag)!.tag
            ],
          },
        ] as ProfileTranslationItem[];
        await view.translation.run(items);
        view = profileView(input);
        view.translation.edit("bio", tag, "Owner edit");
        view = profileView(input);
        expect(renderToStaticMarkup(view.body)).not.toContain(
          view.copy.translationUnreviewed,
        );
        await view.translation.run([
          {
            ...items[0],
            field: "greeting",
            text: profile.greeting[items[0].source_locale],
          },
        ]);
        view = profileView(input);
        expect(view.translation.unreviewedCount).toBe(1);
        const profileMarkup = renderToStaticMarkup(view.body);
        expect(profileMarkup).toContain(
          (view.copy.unreviewedTranslations as (count: number) => string)(1),
        );
        expect(profileMarkup).toContain(
          `<ul><li>${view.copy.greetingLabel} (${endonym(tag)})</li></ul>`,
        );
        const createDraft = view.nodes.find(
          (node) =>
            node.type === "button" &&
            node.props.children === view.copy.confirmProfile,
        )!;
        expect(createDraft.props.disabled).toBe(false);
        (createDraft.props.onClick as () => void)();
        expect(input.onCreateDraft).toHaveBeenCalledOnce();
      } finally {
        directHooks.values = null;
        directHooks.refs = null;
        directHooks.effects = null;
      }
    },
  );

  it.each(initialLanguages)(
    "asks the existing confirm dialog before replacing text and cancel keeps it in $tag",
    ({ tag }) => {
      directHooks.values = [];
      directHooks.refs = [];
      try {
        const input = props({
          locale: tag,
          analysisSelection: confirmedModels,
          onTranslateProfile: vi.fn(),
          state: state({ step: "profile", profile }),
        });
        const view = profileView(input);
        const action = view.nodes.find((node) => node.type === ConfirmButton)!;
        const confirmProps = action.props as unknown as Parameters<
          typeof ConfirmButton
        >[0];
        const confirmCursor = directHooks.cursor;
        const renderConfirm = () => {
          directHooks.cursor = confirmCursor;
          return ConfirmButton(confirmProps);
        };
        let confirmation = renderConfirm();
        (
          elements(confirmation).find((node) => node.type === "button")!.props
            .onClick as () => void
        )();
        confirmation = renderConfirm();
        const dialog = elements(confirmation).find(
          (node) =>
            typeof node.type === "function" &&
            node.type.name === "ConfirmDialogView",
        )!;
        expect(dialog).toBeDefined();
        expect(dialog.props.locale).toBe(tag);
        expect(dialog.props.description).toBe(view.copy.retranslateDescription);
        (dialog.props.onClose as (accepted: boolean) => void)(false);
        expect(input.onTranslateProfile).not.toHaveBeenCalled();
        expect(input.state.profile).toEqual(profile);
      } finally {
        directHooks.values = null;
        directHooks.refs = null;
        directHooks.effects = null;
      }
    },
  );

  it.each(initialLanguages)(
    "uses the existing error copy in a polite region without moving focus in $tag",
    async ({ tag }) => {
      directHooks.values = [];
      directHooks.refs = [];
      try {
        const input = props({
          locale: tag,
          analysisSelection: confirmedModels,
          onTranslateProfile: async () => {
            throw new Error("PROVIDER_TIMEOUT");
          },
          state: state({ step: "profile", profile }),
        });
        let view = profileView(input);
        await view.translation.run([
          {
            field: "headline",
            source_locale: initialLanguages.find(
              (language) => language.tag !== tag,
            )!.tag,
            target_locale: tag,
            text: profile.headline[
              initialLanguages.find((language) => language.tag !== tag)!.tag
            ],
          },
        ]);
        view = profileView(input);
        const status = view.nodes.find(
          (node) => node.props["aria-live"] === "polite",
        )!;
        expect(status.props.children).toBe(
          tag === "en"
            ? "The model operation timed out and no partial result was saved. Your input is preserved; retry explicitly or continue manually."
            : "模型操作逾時且未儲存部分結果。你的輸入已保留，可明確重試或改為手動填寫。",
        );
        // The failed column repeats the message beside its own button; the
        // other columns stay quiet.
        const columnNote = view.nodes.find(
          (node) =>
            node.props.id === `guided-profile-headline-${tag}-translate-reason`,
        )!;
        expect(columnNote.props.children).toBe(status.props.children);
        expect(
          view.nodes.find(
            (node) =>
              node.props.id === `guided-profile-bio-${tag}-translate-reason`,
          ),
        ).toBeUndefined();
        expect(input.onAction).not.toHaveBeenCalled();
        expect(input.state.profile).toEqual(profile);
      } finally {
        directHooks.values = null;
        directHooks.refs = null;
        directHooks.effects = null;
      }
    },
  );
});

it.each(["zh-TW", "en"] as const)(
  "shows size beside the language and in details without changing checkbox text in %s",
  (locale) => {
    for (const size of [0, 1536, null, undefined]) {
      const input = props({
        locale,
        state: state({
          step: "repositories",
          selectionConfirmed: false,
          repositories: [
            repository({ metadata: { ...metadata, size_kb: size } }),
          ],
        }),
      });
      const markup = renderToStaticMarkup(<GuidedOnboardingView {...input} />);
      const row = markup.match(
        /<li class="guided-onboarding__repository"[^>]*>(.*?)<\/li>/s,
      )?.[1];
      const label = row?.match(/<label\b[^>]*>(.*?)<\/label>/s)?.[1];
      expect(label).toContain(
        `<span class="visually-hidden">${metadata.slug}</span>`,
      );
      expect(label).not.toContain("KB");
      expect(label).not.toContain("MB");
      if (size != null) {
        const formatted = size === 0 ? "0 KB" : "1.5 MB";
        expect(row).toContain(
          `<span class="px-badge">TypeScript</span><span class="px-badge">${formatted}</span>`,
        );
        expect(row).toContain(
          `<dt>${locale === "zh-TW" ? "大小" : "Size"}</dt><dd>${formatted}</dd>`,
        );
      } else {
        expect(row).not.toContain(
          `<dt>${locale === "zh-TW" ? "大小" : "Size"}</dt>`,
        );
        expect(row?.match(/class="px-badge"/g)).toHaveLength(1);
      }
    }
  },
);

const profile: GuidedProfile = {
  displayName: "Ada Lovelace",
  githubLogin: "octocat",
  aliasesText: "",
  headline: {
    "zh-TW": "證據導向的建造者",
    en: "Evidence-led builder",
  } as LocalizedText,
  bio: {
    "zh-TW": "用清楚的證據分享作品。",
    en: "Sharing work with clear evidence.",
  } as LocalizedText,
  greeting: {
    "zh-TW": "歡迎探索我的作品。",
    en: "Welcome to my projects.",
  } as LocalizedText,
};

const proposal: ContributionProposal = {
  role: { "zh-TW": "共同維護者", en: "Co-maintainer" } as LocalizedText,
  summary: {
    "zh-TW": "維護公開 parser",
    en: "Maintained the public parser",
  } as LocalizedText,
  claims: [
    {
      id: "parser-work",
      kind: "responsibility",
      statement: {
        "zh-TW": "維護 parser",
        en: "Maintained the parser",
      } as LocalizedText,
    },
  ],
};

const analysis: RepositoryAnalysis = {
  repository: {
    slug: metadata.slug,
    commit_sha: "a".repeat(40),
    default_branch: "main",
    html_url: metadata.html_url,
  },
  facts: [
    {
      evidence_class: "REPOSITORY_FACT",
      evidence_id: "E_fact_1",
      path: "src/parser.ts",
      start_line: 4,
      end_line: 12,
      url: `https://github.com/octocat/demo/blob/${"a".repeat(40)}/src/parser.ts#L4-L12`,
    },
  ],
  inferences: [
    {
      evidence_class: "MODEL_INFERENCE",
      title: {
        "zh-TW": "可重用的解析器",
        en: "Reusable parser",
      } as LocalizedText,
      statement: {
        "zh-TW": "這個 repository 可能提供可重用的 parser。",
        en: "The repository may provide a reusable parser.",
      } as LocalizedText,
      supporting_evidence_ids: ["E_fact_1"],
    },
  ],
  skipped_summary: { count: 1, reasons: ["binary"] },
};

function repository(
  overrides: Partial<GuidedRepository> = {},
): GuidedRepository {
  return {
    metadata,
    ref: null,
    include: [],
    exclude: [],
    selected: true,
    confirmedSelectionFingerprint: JSON.stringify([null, [], []]),
    analysisStatus: "complete",
    analysis,
    ownerStatement: "I maintained the parser with another contributor.",
    proposal,
    proposalSource: "model",
    previousContribution: null,
    confirmedContribution: null,
    ...overrides,
  };
}

function state(
  overrides: Partial<GuidedOnboardingState> = {},
): GuidedOnboardingState {
  return {
    ...initialGuidedOnboardingState(),
    repositories: [repository()],
    selectionConfirmed: true,
    ...overrides,
  };
}

function props(
  overrides: Partial<GuidedOnboardingViewProps> = {},
): GuidedOnboardingViewProps {
  return {
    locale: "en",
    state: initialGuidedOnboardingState(),
    busy: false,
    errorCode: "",
    draft: "",
    validation: null,
    onOpenPublication: vi.fn(),
    analysisSelection: null,
    analysisSelectionPending: false,
    onAction: vi.fn(),
    onDiscover: vi.fn(),
    onResolve: vi.fn(),
    onAnalyze: vi.fn(),
    onRefreshAnalysisSelection: vi.fn(),
    onSuggestContribution: vi.fn(),
    onCreateDraft: vi.fn(),
    onCopyDraft: vi.fn(),
    onDownloadDraft: vi.fn(),
    ...overrides,
  };
}

const confirmedModels: AnalysisSelectionView = {
  selection: {
    chat_profile_id: "private-chat-profile",
    embedding_profile_id: "private-search-profile",
    generation: 1,
    updated_at: "1970-01-01T00:00:00Z",
  },
  eligible: true,
  reason: "READY",
  chat: {
    profile_id: "private-chat-profile",
    model_id: "confirmed-chat-model",
    status: "ready",
    connection_revision: 3,
    tested: true,
  },
  embedding: {
    profile_id: "private-search-profile",
    model_id: "confirmed-search-model",
    status: "ready",
    connection_revision: 5,
    tested: true,
  },
};

function recoveredBatch(overrides: Partial<BatchAnalysisPanelProps> = {}) {
  return (
    <BatchAnalysisPanel
      locale="en"
      preflight={{ status: "idle" }}
      job={{ id: "recovered-batch", status: "running", items: [] }}
      recovery={false}
      progress={null}
      stream={{
        connection: "connected",
        reconnectAttempts: 0,
        lastEventId: null,
      }}
      actions={{ pending: null, error: null }}
      onPause={vi.fn()}
      onResume={vi.fn()}
      onCancel={vi.fn()}
      onRetry={vi.fn()}
      onReanalyze={vi.fn()}
      onDismissRecovery={vi.fn()}
      onReconcile={vi.fn()}
      onRetryPreflight={vi.fn()}
      {...overrides}
    />
  );
}

it("sweeps admin chrome in every guided step and preserves sourced text", () => {
  const owner = "擁有者體驗";
  const model = "模型資料庫";
  const name = "開源專案";
  const repo = repository({
    metadata: { ...metadata, name, description: name },
    ownerStatement: owner,
    proposal: {
      role: { "zh-TW": model, "zh-CN": model, en: model },
      summary: { "zh-TW": model, "zh-CN": model, en: model },
      claims: [],
    },
    analysis: {
      ...analysis,
      inferences: analysis.inferences.map((item) => ({
        ...item,
        title: { "zh-TW": model, en: model },
        statement: { "zh-TW": model, en: model },
      })),
    },
  });
  expectAdminChrome(
    (locale) =>
      [
        "intro",
        "models",
        "repositories",
        "analysis",
        "contributions",
        "profile",
        "draft",
      ]
        .map((step) =>
          renderToStaticMarkup(
            <GuidedOnboardingView
              {...props({
                locale,
                state: state({
                  step: step as GuidedOnboardingState["step"],
                  repositories: [repo],
                  profile: {
                    ...initialGuidedOnboardingState().profile,
                    greeting: { "zh-TW": owner, en: owner } as LocalizedText,
                  },
                }),
              })}
            />,
          ),
        )
        .join(""),
    [owner, model, name],
  );
});

describe.each(LANGUAGES)("AC-108 batch recovery in $tag", ({ tag, chrome }) => {
  it.each([
    "intro",
    "models",
    "repositories",
    "analysis",
    "contributions",
    "profile",
    "draft",
  ] as const)("keeps one usable batch panel at the %s step", (step) => {
    const cancel =
      chrome === "en" ? "Cancel analysis" : chromeText(tag, "取消分析");
    for (const status of [
      "queued",
      "running",
      "paused",
      "cancelling",
    ] as const) {
      const markup = renderToStaticMarkup(
        <GuidedOnboardingView
          {...props({
            locale: tag,
            state: state({ step }),
            batchAnalysisActive: true,
            batchAnalysisView: recoveredBatch({
              locale: tag,
              job: { id: "restored-work", status, items: [] },
            }),
          })}
        />,
      );
      expect(markup.match(/id="batch-analysis-heading"/g)).toHaveLength(1);
      const cancelButton = markup.match(
        new RegExp(`<button[^>]*>${cancel}</button>`),
      )?.[0];
      if (status === "cancelling") {
        expect(cancelButton).toBeUndefined();
        expect(markup).toMatch(
          /<p[^>]*aria-live="polite"[^>]*data-batch-status="cancelling"[^>]*role="status"/,
        );
        expect(markup).toContain(chrome === "en" ? "Cancelling" : "取消中");
      } else {
        expect(cancelButton).toBeDefined();
        expect(cancelButton!.includes("disabled")).toBe(false);
      }
      if (step !== "intro") {
        expect(markup).toMatch(
          /<button[^>]*disabled[^>]*>(Back|返回)<\/button>/,
        );
        expect(markup).toMatch(
          new RegExp(
            `<button[^>]*disabled[^>]*>(Start over|${chromeText(tag, "重新開始")})</button>`,
          ),
        );
        expect(
          markup.indexOf('id="guided-navigation-batch-reason"'),
        ).toBeLessThan(markup.indexOf('id="batch-analysis-heading"'));
      }
    }
  });

  it.each([
    "cancelled",
    "completed",
    "completed_with_errors",
    "failed",
  ] as const)(
    "unlocks navigation after the %s snapshot without a stale cancellation panel",
    (status) => {
      for (const step of [
        "models",
        "repositories",
        "analysis",
        "contributions",
        "profile",
        "draft",
      ] as const) {
        const markup = renderToStaticMarkup(
          <GuidedOnboardingView
            {...props({
              locale: tag,
              state: state({ step }),
              batchAnalysisActive: false,
              batchAnalysisTerminal: true,
              batchAnalysisView: recoveredBatch({
                locale: tag,
                job: { id: "finished-work", status, items: [] },
              }),
            })}
          />,
        );
        expect(markup).not.toContain('id="guided-navigation-batch-reason"');
        expect(markup).not.toMatch(
          /<button[^>]*disabled[^>]*>(Back|返回|Start over|重新開始)<\/button>/,
        );
        expect(markup.includes('id="batch-analysis-heading"')).toBe(
          step === "analysis",
        );
      }
    },
  );

  it("keeps cancellation failures visible and safe beside the locked navigation", () => {
    const markup = renderToStaticMarkup(
      <GuidedOnboardingView
        {...props({
          locale: tag,
          state: state({ step: "profile" }),
          batchAnalysisActive: true,
          batchAnalysisView: recoveredBatch({
            locale: tag,
            actions: {
              pending: null,
              error: { scope: "batch_action", code: "PRIVATE_ERROR_CANARY" },
            },
          }),
        })}
      />,
    );
    expect(markup.match(/role="alert"/g)).toHaveLength(1);
    expect(markup).toContain(
      chrome === "en"
        ? "Check the current status and try again."
        : chromeText(tag, "請確認目前狀態後再試。"),
    );
    expect(markup).not.toContain("PRIVATE_ERROR_CANARY");
    expect(markup).not.toMatch(
      new RegExp(
        `<button[^>]*disabled[^>]*>(Cancel analysis|${chromeText(tag, "取消分析")})</button>`,
      ),
    );
    expect(markup).toMatch(/<button[^>]*disabled[^>]*>(Back|返回)<\/button>/);
  });
});

it.each(["guided", "advanced"] as const)(
  "mounts one active panel in %s mode and ignores preflight-only work",
  (mode) => {
    for (const active of [false, true]) {
      const markup = renderToStaticMarkup(
        <GuidedOnboardingView
          {...props({
            state: state({
              mode,
              step: mode === "advanced" ? "analysis" : "profile",
            }),
            batchAnalysisActive: active,
            batchAnalysisView: recoveredBatch(
              active ? {} : { job: null, preflight: { status: "loading" } },
            ),
          })}
        />,
      );
      expect(markup.match(/id="batch-analysis-heading"/g) ?? []).toHaveLength(
        active ? 1 : 0,
      );
    }
  },
);

describe("GuidedOnboardingView", () => {
  it("starts the account search when Enter submits the account form", () => {
    const markup = renderToStaticMarkup(
      <GuidedOnboardingView
        {...props({
          locale: "en",
          state: state({ step: "repositories", githubAccount: "octocat" }),
        })}
      />,
    );
    expect(markup).toMatch(
      /<form>(?:(?!<\/form>)[\s\S])*id="guided-github-account"(?:(?!<\/form>)[\s\S])*<button[^>]*type="submit"/,
    );
  });

  it.each(["zh-TW", "en"] as const)(
    "shows invalid account guidance at the repository step in %s",
    (locale) => {
      const input = props({
        locale,
        state: state({
          step: "repositories",
          githubAccount: "https://example.com/account",
          selectionConfirmed: false,
        }),
      });
      const markup = renderToStaticMarkup(<GuidedOnboardingView {...input} />);
      const account = markup.match(
        /<input[^>]*id="guided-github-account"[^>]*>/,
      )![0];
      expect(account).toContain('aria-invalid="true"');
      expect(account).toContain(
        'aria-describedby="guided-account-help guided-account-error"',
      );
      expect(markup).toMatch(/id="guided-account-error" role="alert">[^<]+/);
      expect(markup).toContain(
        locale === "zh-TW"
          ? "請填 GitHub 帳號或 github.com 的個人頁網址。"
          : "Enter a GitHub username or a github.com profile URL.",
      );
      expect(input.onDiscover).not.toHaveBeenCalled();
    },
  );
  it.each(["zh-TW", "en"] as const)(
    "offers one explicit update for new analysis without replacing confirmed text in %s",
    (locale) => {
      const html = renderToStaticMarkup(
        <GuidedOnboardingView
          {...props({
            locale,
            state: state({
              step: "contributions",
              repositories: [
                repository({
                  newAnalysisAvailable: true,
                  confirmedContribution: {
                    ...proposal,
                    evidence_class: "OWNER_ASSERTION",
                  },
                }),
              ],
            }),
          })}
        />,
      );
      expect(html).toContain(
        locale === "zh-TW" ? "有新的分析可用" : "New analysis is available",
      );
      expect(html).toContain(
        locale === "zh-TW"
          ? "更新建議並重新確認"
          : "Update suggestion and review again",
      );
      expect(html).toContain(proposal.summary.en);
      expect(html).toContain('data-confirmed="true"');
    },
  );
  it.each(["zh-TW", "en"] as const)(
    "keeps failed projects and their own retry in results in %s",
    (locale) => {
      const failed = Object.assign(
        repository({
          metadata: { ...metadata, slug: "octocat/failed", name: "failed" },
          analysisStatus: "unavailable",
          analysis: null,
        }),
        { analysisErrorCode: "PROVIDER_CONTEXT_OVERFLOW" },
      );
      const html = renderToStaticMarkup(
        <GuidedOnboardingView
          {...props({
            locale,
            state: state({
              step: "analysis",
              repositories: [repository(), failed],
            }),
            batchAnalysisView: <section>Batch diagnostics</section>,
            batchAnalysisTerminal: true,
          })}
        />,
      );
      expect(html).toContain('data-analysis-result="octocat/demo"');
      expect(html).toContain('data-analysis-result="octocat/failed"');
      expect(html).toContain(
        locale === "zh-TW" ? "專案內容超過" : "project content exceeds",
      );
      const failedCard = html
        .split('data-analysis-result="octocat/failed"')[1]
        .split("</li>")[0];
      expect(failedCard).toMatch(
        new RegExp(
          `<button(?![^>]*disabled)[^>]*>${locale === "zh-TW" ? "重新分析" : "Analyze again"}</button>`,
        ),
      );
      expect(html.match(/data-analysis-result=/g)).toHaveLength(2);
    },
  );

  it.each(["zh-TW", "en"] as const)(
    "announces a rejected retry only on its project card in %s",
    (locale) => {
      const error = {
        scope: "batch_action" as const,
        code: "ANALYSIS_BATCH_ACTIVE",
      };
      const actions = {
        pending: null,
        error: { ...error, slug: metadata.slug },
      };
      const diagnostics = renderToStaticMarkup(
        recoveredBatch({ locale, actions: { pending: null, error } }),
      );
      const message = diagnostics.match(/role="alert"><p>([^<]+)<\/p>/)?.[1];
      expect(message).toBeTruthy();
      const html = renderToStaticMarkup(
        <GuidedOnboardingView
          {...props({
            locale,
            state: state({
              step: "analysis",
              repositories: [
                repository({ analysisStatus: "unavailable", analysis: null }),
              ],
            }),
            batchActions: actions,
            batchAnalysisView: recoveredBatch({ locale, actions }),
            batchAnalysisTerminal: true,
          })}
        />,
      );
      const card = html.match(
        /data-analysis-result="octocat\/demo"[^>]*>(.*?)<\/li>/,
      )?.[1];
      expect(card).toContain(
        `<p data-analysis-status="true" tabindex="-1" role="alert">${message}</p>`,
      );
      expect(html.match(/role="alert"/g)).toHaveLength(1);
    },
  );

  it.each(["zh-TW", "en"] as const)(
    "blocks other suggestions while one project runs in %s",
    (locale) => {
      const extra = { contributionPendingSlug: "octocat/demo" };
      const html = renderToStaticMarkup(
        <GuidedOnboardingView
          {...props({
            locale,
            state: state({
              step: "contributions",
              repositories: [
                repository(),
                repository({
                  metadata: {
                    ...metadata,
                    slug: "octocat/other",
                    name: "other",
                  },
                }),
              ],
            }),
            busy: false,
          })}
          {...extra}
        />,
      );
      expect(html).toContain(
        locale === "zh-TW"
          ? "請等候這個專案的建議完成"
          : "Wait for this project’s suggestion to finish",
      );
      const buttons = [
        ...html.matchAll(/<button([^>]*)>([^<]*)<\/button>/g),
      ].filter((match) =>
        match[2].includes(
          locale === "zh-TW"
            ? "產生可編輯建議"
            : "Generate editable suggestion",
        ),
      );
      expect(buttons).toHaveLength(1);
      expect(buttons[0][1]).toContain("disabled");
    },
  );
  it.each(LANGUAGES.map(({ tag }) => tag))(
    "leads draft completion with a non-clickable local card and one next action in %s",
    (locale) => {
      const markup = renderToStaticMarkup(
        <GuidedOnboardingView
          {...props({
            locale,
            state: state({
              step: "draft",
              locales: { default: locale, supported: [locale] },
            }),
            cardPreview: {
              cards: { [`light-${locale}`]: { png_base64: "fixture" } },
            },
          })}
        />,
      );
      const card = markup.match(
        /<div class="publication-draft-card">([\s\S]*?)<\/div>/,
      )![1];
      expect(card).toContain(`aria-label="${localPreviewLabel(locale)}"`);
      expect(card).toContain('role="img"');
      expect(card).not.toContain("<a");
      const footer = markup.slice(
        markup.indexOf('<footer class="p4-w2__confirm p4-w2__draft-confirm"'),
      );
      expect(footer.match(/px-button--primary/g)).toHaveLength(1);
      expect(markup).toMatch(
        /<details[^>]*><summary>[\s\S]*?<pre class="p7-draft-yaml px-field"/,
      );
    },
  );

  it.each(["zh-TW", "en"] as const)(
    "keeps draft validation beside compact guidance before the YAML in %s",
    (locale) => {
      const html = renderToStaticMarkup(
        <GuidedOnboardingView
          {...props({
            locale,
            state: state({ step: "draft" }),
            validation: { valid: true, errors: [], warnings: [] },
          })}
        />,
      );
      expect(html).toContain(
        '<h2 class="visually-hidden" id="guided-draft-heading">',
      );
      const tools = html.match(
        /<div class="p4-w2__tools">([\s\S]*?)<\/details><\/div><div class="publication-draft-card"/,
      )![1];
      expect(tools).toMatch(
        /<span class="px-badge" role="status">[^<]+: 0 · [^<]+: 0<\/span>/,
      );
      expect(tools).toContain(
        `<summary>ⓘ <span class="visually-hidden">${locale === "en" ? "Field guidance" : "填寫說明"}</span></summary>`,
      );
      const help = tools.slice(tools.indexOf('<details class="p4-w2__info'));
      expect(html.indexOf('class="publication-draft-card"')).toBeLessThan(
        html.indexOf('class="p7-draft-yaml px-field"'),
      );
      expect(html).toMatch(
        /<details class="p4-w2__info px-info"><summary>[\s\S]*?<pre class="p7-draft-yaml px-field"/,
      );
      expect(help).not.toContain(' open=""');
      expect(help).toContain(
        locale === "en" ? "The draft stays on your host" : "草稿保存在你的主機",
      );
      expect(help).toContain(
        locale === "en"
          ? "Content is ready. Open Preview &amp; share to prepare the NPC."
          : "內容已完成，可前往「預覽與分享」準備 NPC。",
      );
      expect(help).toContain(
        locale === "en" ? "not a deployed website" : "不是已上線網站",
      );
    },
  );

  it.each(["zh-TW", "en"] as const)(
    "renders the exact escaped draft with bounded keyboard scrolling and validation counts in %s",
    (locale) => {
      const draft = `name: '<img src=x onerror=alert(1)>'\nlong: ${"x".repeat(300)}\n`;
      const input = props({
        locale,
        state: state({ step: "draft" }),
        draft,
        validation: {
          valid: false,
          errors: [{ path: "profile", message: "Invalid profile" }],
          warnings: [{ path: "repositories", message: "Review repository" }],
        },
      });
      const html = renderToStaticMarkup(<GuidedOnboardingView {...input} />);
      const preview = html.match(/<pre([^>]*)>([\s\S]*?)<\/pre>/)!;
      expect(preview[1]).toContain('class="p7-draft-yaml px-field"');
      expect(preview[1]).toContain('role="region"');
      expect(preview[1]).toContain('tabindex="0"');
      expect(preview[1]).toContain("aria-label=");
      expect(preview[2]).toBe(
        draft
          .replaceAll("&", "&amp;")
          .replaceAll("<", "&lt;")
          .replaceAll(">", "&gt;")
          .replaceAll("'", "&#x27;"),
      );
      expect(html).toContain(
        `<span class="px-badge" role="alert">${locale === "en" ? "Errors" : "錯誤"}: 1 · ${locale === "en" ? "Warnings" : "警告"}: 1</span>`,
      );
      expect(html).toContain('role="alert"><h3>');
      expect(html).toContain("Invalid profile");
      expect(html).toContain("Review repository");
      expect(html).not.toContain("<img src=x");
    },
  );

  it("forwards publication navigation and keeps copy/download callbacks independent", () => {
    directHooks.values = [];
    try {
      const input = props({ state: state({ step: "draft" }) });
      const step = elements(GuidedOnboardingView(input)).find(
        (node) =>
          typeof node.type === "function" && node.type.name === "DraftStep",
      )!;
      const tree = (step.type as (props: Record<string, unknown>) => ReactNode)(
        step.props,
      );
      const primary = elements(tree).find(
        (node) =>
          node.type === "button" &&
          node.props.className === "px-button px-button--primary",
      )!;
      (primary.props.onClick as () => void)();
      expect(input.onOpenPublication).toHaveBeenCalledOnce();
      expect(input.onCopyDraft).not.toHaveBeenCalled();
      expect(input.onDownloadDraft).not.toHaveBeenCalled();
    } finally {
      directHooks.values = null;
    }
  });

  it.each(["zh-TW", "en"] as const)(
    "focuses mount and async draft restoration without scrolling, but scrolls user step changes in %s",
    (locale) => {
      directHooks.values = [];
      directHooks.refs = [];
      directHooks.effects = [];
      const heading = { focus: vi.fn(), scrollIntoView: vi.fn() };
      const input = props({
        locale,
        state: state({ step: "intro" }),
      });
      const view = () => {
        directHooks.cursor = 0;
        directHooks.refCursor = 0;
        directHooks.effects = [];
        const tree = GuidedOnboardingView(input);
        const title = elements(tree).find(
          (node) => node.props.id === "guided-onboarding-heading",
        )!;
        (title.props.ref as { current: unknown }).current = heading;
        return { effects: directHooks.effects, section: tree };
      };
      try {
        const mountEffects = view().effects;
        mountEffects.forEach((effect) => effect());
        expect(heading.focus).toHaveBeenCalledWith({ preventScroll: true });
        expect(heading.scrollIntoView).not.toHaveBeenCalled();
        // React StrictMode replays mount effects without changing the step.
        mountEffects.forEach((effect) => effect());
        expect(heading.scrollIntoView).not.toHaveBeenCalled();
        input.state = { ...input.state, step: "profile", route: "manual" };
        const restored = view();
        restored.effects.forEach((effect) => effect());
        expect(heading.scrollIntoView).not.toHaveBeenCalled();
        const interaction =
          locale === "en" ? "onKeyDownCapture" : "onClickCapture";
        (restored.section.props[interaction] as () => void)();
        input.state = { ...input.state, step: "draft" };
        view().effects.forEach((effect) => effect());
        expect(heading.scrollIntoView).toHaveBeenCalledExactlyOnceWith({
          block: "start",
          behavior: "instant",
        });
        view().effects.forEach((effect) => effect());
        expect(heading.scrollIntoView).toHaveBeenCalledTimes(1);
      } finally {
        directHooks.values = null;
        directHooks.refs = null;
        directHooks.effects = null;
      }
    },
  );

  it.each(["zh-TW", "en"] as const)(
    "renders specific analysis and GitHub timeout errors in %s",
    (locale) => {
      const messages = [
        [
          "ANALYSIS_TIMEOUT",
          locale === "zh-TW"
            ? "這個專案已達分析時間上限。請重試，或繼續手動填寫。"
            : "This project reached its analysis time limit. Retry or continue filling in the details yourself.",
        ],
        [
          "GITHUB_TIMEOUT",
          locale === "zh-TW"
            ? "等了太久，GitHub 還沒有傳回專案資料。請重試，或繼續手動填寫。"
            : "GitHub took too long to send the project data. Retry or continue filling in the details yourself.",
        ],
        [
          "CANCELLED",
          locale === "zh-TW"
            ? "操作已取消，可重新開始或繼續手動填寫。"
            : "The operation was cancelled; start again or continue manually.",
        ],
      ];
      for (const [errorCode, message] of messages) {
        const markup = renderToStaticMarkup(
          <GuidedOnboardingView
            {...props({
              locale,
              state: { ...initialGuidedOnboardingState(), step: "analysis" },
              errorCode,
            })}
          />,
        );
        expect(markup).toContain('role="alert"');
        expect(markup).toContain(message);
      }
    },
  );

  it.each(["zh-TW", "en"] as const)(
    "disables archived selection with its accessible name and visible label in %s",
    (locale) => {
      const archived = repository({
        selected: false,
        metadata: { ...metadata, is_archived: true },
      });
      const input = props({
        locale,
        state: state({
          step: "repositories",
          selectionConfirmed: false,
          repositories: [archived],
        }),
      });
      const markup = renderToStaticMarkup(<GuidedOnboardingView {...input} />);
      expect(markup).toMatch(
        /<input[^>]*disabled=""[^>]*type="checkbox"|<input[^>]*type="checkbox"[^>]*disabled=""/,
      );
      expect(markup).toContain(`<strong>${metadata.name}</strong>`);
      expect(markup).toContain(`<code>${metadata.slug}</code>`);
      expect(markup).toMatch(/<label[^>]*for="guided-repository-[^"]+"/);
      expect(markup).toContain(locale === "zh-TW" ? "已封存" : "archived");
      expect(
        guidedOnboardingReducer(input.state, {
          type: "TOGGLE_REPOSITORY",
          slug: metadata.slug,
        }),
      ).toEqual(input.state);
      directHooks.values = [];
      try {
        const tree = GuidedOnboardingView(input);
        const step = elements(tree).find(
          (node) =>
            typeof node.type === "function" &&
            node.props.onDiscover === input.onDiscover,
        )!;
        const stepTree = (step.type as (value: typeof step.props) => ReactNode)(
          step.props,
        );
        const row = elements(stepTree).find(
          (node) => node.props.repository === archived,
        )!;
        const rowTree = (row.type as (value: typeof row.props) => ReactNode)(
          row.props,
        );
        const checkbox = elements(rowTree).find(
          (node) => node.props.id && node.props.onChange,
        )!;
        expect(checkbox.props.disabled).toBe(true);
        (checkbox.props.onChange as () => void)();
        expect(input.onAction).not.toHaveBeenCalled();
      } finally {
        directHooks.values = null;
      }
    },
  );

  it.each(["zh-TW", "en"] as const)(
    "shows confirmed tested model ids from the current selection in %s",
    (locale) => {
      const input = props({
        locale,
        state: state({ step: "analysis" }),
        analysisSelection: confirmedModels,
      });
      const markup = renderToStaticMarkup(<GuidedOnboardingView {...input} />);
      expect(markup).toContain(
        locale === "zh-TW" ? "分析與回答模型" : "Analysis and chat",
      );
      expect(markup).toContain(
        locale === "zh-TW" ? "找專案內容的模型" : "Content finder",
      );
      expect(markup).toContain(
        `<span>confirmed-chat-model</span><span class="px-badge">${locale === "zh-TW" ? "已測試" : "Tested"}</span>`,
      );
      expect(markup).toContain(
        `<span>confirmed-search-model</span><span class="px-badge">${locale === "zh-TW" ? "已測試" : "Tested"}</span>`,
      );
      expect(markup).not.toContain("1970");
      expect(markup).not.toContain("private-chat-profile");
      expect(markup).not.toContain("private-search-profile");
      const refreshed = renderToStaticMarkup(
        <GuidedOnboardingView
          {...input}
          analysisSelection={{
            ...confirmedModels,
            chat: { ...confirmedModels.chat, model_id: "new-confirmed-chat" },
          }}
        />,
      );
      expect(refreshed).toContain("new-confirmed-chat");
      expect(refreshed).not.toContain("confirmed-chat-model");
    },
  );

  it("shows the model name without its digest on the analysis step", () => {
    const digest = "0123456789abcdef0123456789abcdef01234567";
    const markup = renderToStaticMarkup(
      <GuidedOnboardingView
        {...props({
          locale: "en",
          state: state({ step: "analysis" }),
          analysisSelection: {
            ...confirmedModels,
            embedding: {
              ...confirmedModels.embedding,
              model_id: `built-in-search:${digest}`,
            },
          },
        })}
      />,
    );
    expect(markup).toContain("<span>built-in-search</span>");
    expect(markup).not.toContain(digest);
  });

  it.each(["zh-TW", "en"] as const)(
    "shows not selected for generation zero or an empty selection in %s",
    (locale) => {
      for (const selection of [
        { ...confirmedModels.selection, generation: 0 },
        {
          ...confirmedModels.selection,
          chat_profile_id: null,
          embedding_profile_id: null,
        },
      ]) {
        const markup = renderToStaticMarkup(
          <GuidedOnboardingView
            {...props({
              locale,
              state: state({ step: "analysis" }),
              analysisSelection: {
                ...confirmedModels,
                selection,
                eligible: false,
                reason: "CHAT_MODEL_NOT_SELECTED",
              },
            })}
          />,
        );
        expect(markup).toContain(
          locale === "zh-TW" ? "尚未選擇" : "Not selected",
        );
        expect(markup).not.toContain("1970");
        expect(markup).not.toContain("confirmed-chat-model");
      }
    },
  );

  it("rechecks the shared analysis selection", () => {
    directHooks.values = [];
    try {
      const input = props({ state: state({ step: "analysis" }) });
      const tree = GuidedOnboardingView(input);
      const step = elements(tree).find(
        (node) =>
          typeof node.type === "function" &&
          node.props.onRefreshAnalysisSelection ===
            input.onRefreshAnalysisSelection,
      )!;
      const stepTree = (step.type as (value: typeof step.props) => ReactNode)(
        step.props,
      );
      const panel = elements(stepTree).find(
        (node) =>
          typeof node.type === "function" &&
          node.props.onRefresh === input.onRefreshAnalysisSelection,
      )!;
      const panelTree = (
        panel.type as (value: typeof panel.props) => ReactNode
      )(panel.props);
      const button = elements(panelTree).find(
        (node) => node.type === "button",
      )!;
      (button.props.onClick as () => void)();
      expect(input.onRefreshAnalysisSelection).toHaveBeenCalledOnce();
    } finally {
      directHooks.values = null;
    }
  });
  it("renders the unnumbered welcome outcome and advanced path", () => {
    const markup = renderToStaticMarkup(<GuidedOnboardingView {...props()} />);

    expect(markup).toContain("Guided portfolio setup");
    expect(markup).toContain("Let RepoNPC understand your work");
    expect(markup).not.toContain('aria-label="Guided setup progress"');
    expect(markup).toContain("Make my GitHub card");
    expect(markup).toContain("Draft without AI first");
    expect(markup).toMatch(/<button[^>]*>[^<]*settings file[^<]*<\/button>/i);
    expect(markup).not.toContain("raw YAML");
    expect(markup).toContain('data-step="intro"');
  });

  it("renders keyboard-operable repository checkboxes and visible disabled reasons", () => {
    const freshMarkup = renderToStaticMarkup(
      <GuidedOnboardingView
        {...props({
          state: state({
            step: "repositories",
            selectionConfirmed: false,
            repositories: [
              repository({
                analysisStatus: "idle",
                analysis: null,
                confirmedSelectionFingerprint: null,
              }),
            ],
          }),
        })}
      />,
    );

    expect(freshMarkup).toContain('type="checkbox"');
    expect(freshMarkup).toContain("octocat/demo");
    expect(freshMarkup).toContain("Analyze this project");
    expect(freshMarkup).toContain(
      "RepoNPC will read these public projects from GitHub and send them to your chosen AI. Cloud AI providers may charge fees.",
    );
    expect(freshMarkup).toContain("1 selected of 1");
    expect(freshMarkup).toContain("Use the keyboard to choose");

    const unchangedMarkup = renderToStaticMarkup(
      <GuidedOnboardingView
        {...props({
          state: state({ step: "repositories", selectionConfirmed: false }),
        })}
      />,
    );
    expect(unchangedMarkup).toContain(">Continue</button>");
    expect(unchangedMarkup).not.toContain("Cloud AI providers may charge fees");

    const emptySelection = renderToStaticMarkup(
      <GuidedOnboardingView
        {...props({
          state: state({
            step: "repositories",
            selectionConfirmed: false,
            repositories: [repository({ selected: false })],
          }),
        })}
      />,
    );
    expect(emptySelection).toContain(
      "Select at least one project before continuing.",
    );
  });

  it("offers local search and bounded pagination feedback", () => {
    const moreMarkup = renderToStaticMarkup(
      <GuidedOnboardingView
        {...props({
          state: state({
            step: "repositories",
            selectionConfirmed: false,
            discoveryPage: 1,
            discoveryHasMore: true,
          }),
        })}
      />,
    );
    expect(moreMarkup).toContain('id="guided-repository-search"');
    expect(moreMarkup).toContain("Load next page");

    const finishedMarkup = renderToStaticMarkup(
      <GuidedOnboardingView
        {...props({
          state: state({
            step: "repositories",
            selectionConfirmed: false,
            discoveryPage: 5,
            discoveryHasMore: true,
          }),
        })}
      />,
    );
    expect(finishedMarkup).toContain(
      "Discovery reached five pages or GitHub has no more public projects.",
    );
  });

  it("keeps cited repository sources distinct from model highlights", () => {
    const markup = renderToStaticMarkup(
      <GuidedOnboardingView
        {...props({ state: state({ step: "analysis" }) })}
      />,
    );

    expect(markup).toContain('data-evidence-class="REPOSITORY_FACT"');
    expect(markup).toContain('data-evidence-class="MODEL_INFERENCE"');
    expect(markup).toContain("Reusable parser");
    expect(markup).toContain("Highlights");
    expect(markup).not.toContain("E_fact_1");
    expect(markup).toContain("The repository may provide a reusable parser.");
  });

  it.each(["en", "zh-TW"] as const)(
    "renders localized flat highlights, linked sources and final actions in %s",
    (locale) => {
      const extraFact = {
        ...analysis.facts[0],
        evidence_id: "extra-source",
        path: "docs/guide.md",
        start_line: null,
        end_line: null,
        url: `https://github.com/octocat/demo/blob/${"a".repeat(40)}/docs/guide.md`,
      };
      const uncitedFact = {
        ...extraFact,
        evidence_id: "unreferenced",
        path: "docs/notes.md",
        url: "https://github.com/octocat/demo/blob/main/docs/notes.md",
      };
      const firstInference = {
        ...analysis.inferences[0],
        supporting_evidence_ids: [extraFact.evidence_id, "E_fact_1"],
      };
      const secondInference = {
        ...analysis.inferences[0],
        title: {
          en: "Second highlight",
          "zh-TW": "另一個重點",
        } as LocalizedText,
        statement: {
          en:
            "Second interpretation. ".repeat(30) +
            "<script>untrusted()</script>",
          "zh-TW":
            "另一段完整的解讀內容。".repeat(40) +
            "<script>untrusted()</script>",
        } as LocalizedText,
        supporting_evidence_ids: ["missing"],
      };
      const input = props({
        locale,
        state: state({
          step: "analysis",
          repositories: [
            repository({
              analysis: {
                ...analysis,
                facts: [...analysis.facts, extraFact, uncitedFact],
                inferences: [firstInference, secondInference],
              },
            }),
          ],
        }),
      });
      const markup = renderToStaticMarkup(<GuidedOnboardingView {...input} />);
      const rows = markup.split('class="guided-analysis__highlight"').slice(1);
      expect(rows).toHaveLength(2);
      for (const link of rows.join("").matchAll(/href="([^"]+)"/g)) {
        expect(link[1]).toMatch(/^https:\/\/github\.com\//);
      }
      expect(rows[0]).toContain("src/parser.ts:4-12");
      expect(rows[0]).toContain(`>${firstInference.title[locale]}</button>`);
      expect(rows[0]).toContain('aria-expanded="false"');
      expect(rows[0]).toMatch(
        /aria-controls="([^"]+)"[\s\S]*id="\1" hidden=""/,
      );
      expect(rows[0]).toContain(
        '<span class="guided-analysis__more">+1</span>',
      );
      const chip = rows[0].match(
        /class="guided-analysis__source-chip"[\s\S]*?<a href="([^"]+)"/,
      );
      expect(chip?.[1]).toBe(extraFact.url);
      expect(rows[0]).toContain(`href="${analysis.facts[0].url}"`);
      expect(rows[0]).toContain('target="_blank" rel="noopener noreferrer"');
      expect(rows[0]).not.toContain("docs/notes.md");
      expect(rows[1]).toContain(`>${secondInference.title[locale]}</button>`);
      expect(rows[1]).not.toContain("src/parser.ts");
      expect(rows[1]).not.toContain('class="guided-analysis__source-chip"');
      const missingNote =
        locale === "en"
          ? "Some sources are not in this result; do not treat them as verified."
          : "部分出處不在這次結果中，請勿視為已核對。";
      expect(rows[1]).toContain(missingNote);
      expect(rows[0]).not.toContain(missingNote);
      expect(markup).toContain(locale === "en" ? "Highlights" : "專案重點");
      const note =
        locale === "en"
          ? "AI summary, for your reference"
          : "AI 整理，僅供你參考";
      expect(markup).toContain(`<p>${note}</p>`);
      expect(markup).toContain(
        `aria-label="${locale === "en" ? "Privacy details" : "隱私說明"}"`,
      );
      expect(markup).not.toContain(`aria-label="${note}"`);
      expect(markup).toMatch(
        /<button class="guided-analysis__info"[^>]*aria-expanded="false"/,
      );
      for (const removed of [
        "AI 整理・尚未確認",
        "AI interpretation · unconfirmed",
        "閱讀完整解讀",
        "Read the full interpretation",
        "其他可核對的專案內容",
        "Other verifiable project content",
        "技術識別資訊",
        "Technical identifiers",
        "guided-onboarding__interpretation",
        "guided-onboarding__sources",
        "<pre",
        "E_fact_1",
        "docs/notes.md",
      ]) {
        expect(markup).not.toContain(removed);
      }
      expect(markup).toContain("&lt;script&gt;untrusted()&lt;/script&gt;");
      expect(markup).not.toContain("<script>");
      expect(markup).not.toMatch(/<details[^>]*open/);
      expect(markup).toContain(
        '<code class="guided-analysis__chip">aaaaaaa</code>',
      );
      expect(markup).toContain(
        '<span class="guided-analysis__chip">TypeScript</span>',
      );
      expect(markup).not.toContain('data-evidence-class="OWNER_ASSERTION"');
      const actions = markup.slice(
        markup.indexOf('class="guided-analysis__actions"'),
      );
      expect(
        markup.indexOf('class="guided-analysis__actions"'),
      ).toBeGreaterThan(
        markup.lastIndexOf('class="guided-analysis__highlight"'),
      );
      const next =
        locale === "en" ? "Describe my contribution" : "描述我的貢獻";
      const retry = locale === "en" ? "Analyze again" : "重新分析";
      expect(actions).toContain(`>${next}</button>`);
      // Re-analysis belongs to its project's row, never to the pinned bar.
      expect(actions).not.toContain(retry);
      const row = markup.slice(
        markup.indexOf("data-analysis-result"),
        markup.indexOf('class="guided-analysis__actions"'),
      );
      expect(row).toContain(`>${retry}</button>`);
      expect(markup.split(`>${retry}</button>`)).toHaveLength(2);
      expect(input.onAction).not.toHaveBeenCalled();
      expect(input.onAnalyze).not.toHaveBeenCalled();
    },
  );

  it.each(["en", "zh-TW"] as const)(
    "expands only the statement and all source links in %s",
    (locale) => {
      const facts = [
        ...analysis.facts,
        {
          ...analysis.facts[0],
          evidence_id: "E_docs",
          path: "docs/guide.md",
          url: "https://github.com/octocat/demo/blob/main/docs/guide.md",
        },
      ];
      directHooks.values = [];
      try {
        const render = () => {
          directHooks.cursor = 0;
          return AnalysisHighlight({
            inference: {
              ...analysis.inferences[0],
              supporting_evidence_ids: facts.map((fact) => fact.evidence_id),
            },
            locale,
            facts,
          });
        };
        const collapsed = render();
        const toggle = elements(collapsed).find(
          (node) => node.type === "button",
        )!;
        expect(toggle.props["aria-expanded"]).toBe(false);
        expect(renderToStaticMarkup(collapsed)).toContain(
          'id="highlight-body" hidden=""',
        );
        (toggle.props.onClick as () => void)();
        const expanded = render();
        const markup = renderToStaticMarkup(expanded);
        expect(markup).toContain(
          'aria-expanded="true" aria-controls="highlight-body"',
        );
        expect(markup).not.toContain('hidden=""');
        const body = elements(expanded).find(
          (node) => node.props.id === "highlight-body",
        )!;
        expect(
          Children.toArray(body.props.children as ReactNode)
            .filter(isValidElement)
            .map((node) => node.type),
        ).toEqual(["p", "ul"]);
        expect(markup).toContain(analysis.inferences[0].statement[locale]);
        expect(markup).toContain(`href="${analysis.facts[0].url}"`);
        expect(markup.split(`href="${analysis.facts[0].url}"`)).toHaveLength(2);
        expect(markup).not.toContain('class="guided-analysis__source-chip"');
        expect(markup).toContain(
          '<span class="guided-analysis__more" aria-hidden="true">+1</span>',
        );
        expect(markup.split(`href="${facts[1].url}"`)).toHaveLength(2);
        (
          elements(expanded).find((node) => node.type === "button")!.props
            .onClick as () => void
        )();
        expect(renderToStaticMarkup(render())).toContain(
          'aria-expanded="false"',
        );
      } finally {
        directHooks.values = null;
      }
    },
  );

  it.each(["en", "zh-TW"] as const)(
    "keeps an empty completed result usable without uncited content in %s",
    (locale) => {
      for (const facts of [analysis.facts, []]) {
        const markup = renderToStaticMarkup(
          <GuidedOnboardingView
            {...props({
              locale,
              state: state({
                step: "analysis",
                repositories: [
                  repository({
                    analysis: { ...analysis, facts, inferences: [] },
                    metadata: { ...metadata, primary_language: null },
                  }),
                ],
              }),
            })}
          />,
        );
        expect(markup).toContain(
          locale === "en" ? "No AI inferences." : "沒有 AI 推論。",
        );
        expect(markup).toMatch(
          locale === "en"
            ? /<button[^>]*>Describe my contribution<\/button>/
            : /<button[^>]*>描述我的貢獻<\/button>/,
        );
        expect(markup).not.toContain("Other verifiable project content");
        expect(markup).not.toContain("其他可核對的專案內容");
        expect(markup).not.toContain("src/parser.ts");
        expect(markup).not.toContain("TypeScript");
        expect(markup).not.toContain('class="guided-analysis__source-chip"');
      }
    },
  );

  it.each(["en", "zh-TW"] as const)(
    "requires destructive start-over confirmation and preserves disabled guards in %s",
    (locale) => {
      directHooks.values = [];
      try {
        for (const blocked of [
          { busy: false, batchAnalysisActive: false },
          { busy: true, batchAnalysisActive: false },
          { busy: false, batchAnalysisActive: true },
        ]) {
          const input = props({
            locale,
            state: state({ step: "analysis" }),
            ...blocked,
          });
          const tree = GuidedOnboardingView(input);
          const confirm = elements(tree).find(
            (node) => node.type === ConfirmButton,
          )!;
          expect(confirm.props.locale).toBe(locale);
          expect(confirm.props.title).toBe(
            locale === "en" ? "Start over?" : "重新開始？",
          );
          expect(confirm.props.description).toBe(
            locale === "en"
              ? "This clears the unsaved guided setup."
              : "這會清除目前尚未儲存的引導內容。",
          );
          expect(confirm.props.destructive).toBe(true);
          expect(confirm.props.confirmLabel).toBe(
            locale === "en" ? "Start over" : "重新開始",
          );
          expect(confirm.props.disabled).toBe(
            blocked.busy || blocked.batchAnalysisActive,
          );
          expect(confirm.props["aria-describedby"]).toBe(
            blocked.batchAnalysisActive
              ? "guided-navigation-batch-reason"
              : undefined,
          );
          expect(input.onAction).not.toHaveBeenCalled();
          (confirm.props.onConfirm as () => void)();
          expect(input.onAction).toHaveBeenCalledTimes(
            blocked.busy || blocked.batchAnalysisActive ? 0 : 1,
          );
          if (!blocked.busy && !blocked.batchAnalysisActive)
            expect(input.onAction).toHaveBeenCalledWith({ type: "RESET" });
        }
      } finally {
        directHooks.values = null;
      }
    },
  );

  it.each(["en", "zh-TW"] as const)(
    "uses a React Aria privacy popover and keeps moved action callbacks in %s",
    (locale) => {
      directHooks.values = [];
      try {
        const input = props({ locale, state: state({ step: "analysis" }) });
        const step = elements(GuidedOnboardingView(input)).find(
          (node) =>
            typeof node.type === "function" &&
            node.type.name === "AnalysisStep",
        )!;
        const stepTree = (step.type as (props: unknown) => ReactNode)(
          step.props,
        );
        const group = elements(stepTree).find(
          (node) =>
            typeof node.type === "function" &&
            node.type.name === "EvidenceGroups",
        )!;
        const groupTree = (group.type as (props: unknown) => ReactNode)(
          group.props,
        );
        const nodes = elements(groupTree);
        expect(
          nodes.filter((node) => node.type === DialogTrigger),
        ).toHaveLength(1);
        expect(nodes.filter((node) => node.type === Popover)).toHaveLength(1);
        const dialog = nodes.find((node) => node.type === Dialog)!;
        expect(dialog.props.lang).toBe(locale);
        expect(dialog.props["aria-label"]).toBe(
          locale === "en" ? "Privacy details" : "隱私說明",
        );
        expect(renderToStaticMarkup(dialog.props.children as ReactNode)).toBe(
          locale === "en"
            ? "<p>Never public, never added to your portfolio automatically.</p>"
            : "<p>不會公開，也不會自動寫進作品集。</p>",
        );
        const footer = elements(stepTree).find(
          (node) => node.props.className === "guided-analysis__actions",
        )!;
        const buttons = elements(footer).filter(
          (node) => node.type === "button",
        );
        // The pinned bar keeps only step-level actions; each project's own
        // analyze button sits on that project's row.
        expect(buttons).toHaveLength(1);
        const project = elements(stepTree).find(
          (node) => node.props["data-analysis-result"] === metadata.slug,
        )!;
        const analyze = elements(project).filter(
          (node) => node.type === "button",
        );
        expect(analyze).toHaveLength(1);
        expect(input.onAnalyze).not.toHaveBeenCalled();
        expect(input.onAction).not.toHaveBeenCalled();
        (buttons[0].props.onClick as () => void)();
        expect(input.onAction).toHaveBeenCalledExactlyOnceWith({
          type: "CONTINUE_TO_CONTRIBUTIONS",
        });
        const focus = vi.fn();
        (analyze[0].props.onClick as (event: unknown) => void)({
          currentTarget: {
            closest: () => ({ querySelector: () => ({ focus }) }),
          },
        });
        expect(focus).toHaveBeenCalledWith({ preventScroll: true });
        expect(input.onAnalyze).toHaveBeenCalledExactlyOnceWith(metadata.slug);
      } finally {
        directHooks.values = null;
      }
    },
  );

  it.each(["zh-TW", "en"] as const)(
    "shows the analysis selection reason without exposing connection details in %s",
    (locale) => {
      const markup = renderToStaticMarkup(
        <GuidedOnboardingView
          {...props({
            locale,
            state: state({ step: "analysis" }),
            analysisSelection: {
              ...confirmedModels,
              eligible: false,
              reason: "CHAT_MODEL_NOT_READY",
              chat: { ...confirmedModels.chat, tested: false },
            },
          })}
        />,
      );

      expect(markup).toContain(
        locale === "zh-TW" ? "分析模型" : "Analysis models",
      );
      expect(markup).toContain(
        locale === "zh-TW"
          ? "回答模型尚未通過測試"
          : "Chat model has not passed testing",
      );
      expect(markup).toContain(
        locale === "zh-TW" ? "檢查模型狀態" : "Check model status",
      );
      expect(markup).not.toContain("1970");
      expect(markup).not.toContain("<time");
      expect(markup).not.toContain("connection_id");
      expect(markup).not.toContain("private-chat-profile");
      expect(markup).not.toContain("api_key");
      expect(markup).not.toContain("base_url");
    },
  );

  it("allows an unavailable analysis to continue to manual contribution", () => {
    const markup = renderToStaticMarkup(
      <GuidedOnboardingView
        {...props({
          state: state({
            step: "analysis",
            repositories: [
              repository({ analysisStatus: "unavailable", analysis: null }),
            ],
          }),
        })}
      />,
    );

    expect(markup).toContain("Describe my contribution");
    expect(markup).not.toContain(
      "Complete analysis for every selected project before continuing.",
    );
  });

  it.each(LANGUAGES)(
    "points an idle project to its visible analysis action in $tag",
    ({ tag, chrome }) => {
      const idle = state({
        step: "analysis",
        repositories: [repository({ analysisStatus: "idle", analysis: null })],
      });
      const label =
        chrome === "zh-TW" ? chromeText(tag, "分析專案") : "Analyze project";
      const message =
        chrome === "zh-TW"
          ? chromeText(tag, "這個專案還沒分析。按「分析專案」開始。")
          : "This project hasn’t been analyzed yet. Select “Analyze project” to start.";
      const required =
        chrome === "zh-TW"
          ? chromeText(tag, "請先確認專案選取。")
          : "Confirm your project selection first.";
      const render = (overrides: Partial<GuidedOnboardingViewProps>) =>
        renderToStaticMarkup(
          <GuidedOnboardingView
            {...props({
              locale: tag,
              state: idle,
              ...overrides,
            })}
          />,
        );

      for (const markup of [
        render({}),
        render({
          batchAnalysisView: <section>Analysis results</section>,
          batchAnalysisTerminal: true,
        }),
      ]) {
        expect(markup).toContain(`>${label}</button>`);
        expect(markup).toMatch(
          new RegExp(`<p data-analysis-status="[^"]*"[^>]*>${message}</p>`),
        );
        expect(markup).not.toContain(required);
      }

      const active = render({
        batchAnalysisView: <section>Analysis progress</section>,
      });
      expect(active).toContain("Analysis progress");
      expect(active).not.toContain('data-analysis-result="octocat/demo"');
      expect(active).not.toContain(`>${label}</button>`);
      expect(active).not.toContain(required);

      const unconfirmed = render({
        state: { ...idle, selectionConfirmed: false },
      });
      expect(unconfirmed).toContain(required);
      expect(unconfirmed).not.toContain(message);
      expect(unconfirmed).toMatch(
        new RegExp(`<button[^>]*disabled[^>]*>${label}</button>`),
      );
    },
  );

  it("uses the durable batch seam in place of serial analysis and gates continuation on terminal state", () => {
    const activeMarkup = renderToStaticMarkup(
      <GuidedOnboardingView
        {...props({
          state: state({ step: "analysis" }),
          batchAnalysisView: (
            <section id="batch-analysis-fixture">
              Batch progress fixture
            </section>
          ),
          batchCanCreate: true,
          onCreateBatch: vi.fn(),
        })}
      />,
    );

    expect(activeMarkup).toContain('id="batch-analysis-fixture"');
    expect(activeMarkup).not.toContain("Start analysis");
    expect(activeMarkup).not.toContain("Model connection");
    expect(activeMarkup).not.toContain('data-analysis-result="octocat/demo"');
    expect(activeMarkup).not.toContain('class="guided-analysis__actions"');
    expect(activeMarkup).not.toContain("Describe my contribution");
    expect(activeMarkup).not.toContain("Wait for the current analysis");
    expect(activeMarkup).toMatch(/<button[^>]*disabled[^>]*>Back<\/button>/);
    expect(activeMarkup).toMatch(
      /<button[^>]*disabled[^>]*>Start over<\/button>/,
    );
    expect(activeMarkup).toContain('id="guided-navigation-batch-reason"');
    expect(activeMarkup).toContain("cancel it below");
    expect(activeMarkup).toContain(
      'aria-describedby="guided-navigation-batch-reason"',
    );

    const terminalMarkup = renderToStaticMarkup(
      <GuidedOnboardingView
        {...props({
          state: state({ step: "analysis" }),
          batchAnalysisView: <section>Batch complete</section>,
          batchAnalysisTerminal: true,
          onCreateBatch: vi.fn(),
        })}
      />,
    );
    expect(terminalMarkup).toMatch(
      /<button[^>]*px-button--primary[^>]*>Describe my contribution<\/button>/,
    );
    expect(terminalMarkup).not.toMatch(
      /<button[^>]*disabled[^>]*>Describe my contribution<\/button>/,
    );
    expect(terminalMarkup).toMatch(
      /<button(?![^>]*disabled)[^>]*px-button--secondary[^>]*>Check for updates and analyze again<\/button>/,
    );
    expect(terminalMarkup).not.toContain("Run the checks again");
    expect(terminalMarkup).toMatch(/<button[^>]*>Back<\/button>/);
    expect(terminalMarkup).toContain('data-analysis-result="octocat/demo"');
    expect(terminalMarkup).toContain("src/parser.ts");
    expect(terminalMarkup).toContain(`href="${analysis.facts[0].url}"`);
    expect(terminalMarkup).toContain("Reusable parser");
    expect(terminalMarkup).not.toContain("<pre");
    expect(
      terminalMarkup.indexOf('data-analysis-result="octocat/demo"'),
    ).toBeLessThan(terminalMarkup.indexOf("Batch complete"));
    expect(
      terminalMarkup.indexOf('class="guided-analysis__actions"'),
    ).toBeGreaterThan(
      terminalMarkup.indexOf('data-analysis-result="octocat/demo"'),
    );
  });

  it("renders explicit proposal edit, accept, and reject controls", () => {
    const markup = renderToStaticMarkup(
      <GuidedOnboardingView
        {...props({ state: state({ step: "contributions" }) })}
      />,
    );

    expect(markup).toContain("Your original contribution description");
    expect(markup).toContain('data-evidence-class="OWNER_ASSERTION"');
    expect(markup).toContain(
      "Personal contribution awaiting your confirmation",
    );
    expect(markup).toContain('id="guided-role-octocat-demo-zh-TW"');
    expect(markup).toContain('id="guided-role-octocat-demo-en"');
    expect(markup).toContain('id="guided-summary-octocat-demo-zh-TW"');
    expect(markup).toContain('id="guided-summary-octocat-demo-en"');
    expect(markup).toContain("Confirm contribution");
    expect(markup).not.toContain(">Save edits and accept<");
    expect(markup).toContain("Reject and rewrite");
    expect(markup).toContain(
      "Only explicit confirmation makes this your confirmed contribution",
    );
    expect(
      markup.split("Describe your work and boundaries in your own words."),
    ).toHaveLength(2);
    expect(markup).toMatch(
      /<\/section><\/section><footer class="p4-w2__confirm">/,
    );
    expect(markup).toContain('class="p4-w2__fields"');
    expect(markup).toContain(
      '<span aria-hidden="true" class="p4-w2__actions-icon">⋯</span><span class="p4-w2__actions-text">Other actions</span></summary>',
    );
  });

  it.each(LANGUAGES)(
    "offers every project action and the normal batch start as soon as the batch finishes in $tag",
    ({ tag, chrome }) => {
      const projects = Array.from({ length: 5 }, (_, index) =>
        repository({
          metadata: { ...metadata, slug: `octocat/project-${index}` },
        }),
      );
      const onCreateBatch = vi.fn();
      const render = (terminal: boolean) =>
        renderToStaticMarkup(
          <GuidedOnboardingView
            {...props({
              locale: tag,
              state: state({
                step: "analysis",
                repositories: terminal
                  ? projects
                  : projects.map((project) => ({
                      ...project,
                      analysisStatus: "running",
                    })),
              }),
              batchAnalysisView: <section>Batch status</section>,
              batchAnalysisTerminal: terminal,
              batchAnalysisActive: !terminal,
              batchCanCreate: false,
              onCreateBatch,
            })}
          />,
        );
      const label =
        chrome === "zh-TW"
          ? chromeText(tag, "檢查更新並再分析")
          : "Check for updates and analyze again";
      const retry =
        chrome === "zh-TW" ? chromeText(tag, "重新分析") : "Analyze again";
      const active = render(false);
      expect(active).not.toContain(`>${label}</button>`);
      expect(active).not.toContain('data-analysis-result="octocat/project-0"');
      expect(active).not.toContain(`>${retry}</button>`);
      const markup = render(true);
      expect(markup).toMatch(new RegExp(`<button[^>]*>${label}</button>`));
      expect(markup).not.toMatch(
        new RegExp(`<button[^>]*disabled[^>]*>${label}</button>`),
      );
      expect(markup.indexOf(label)).toBeGreaterThan(
        markup.indexOf('class="guided-analysis__actions"'),
      );
      expect(markup).not.toContain(
        chrome === "zh-TW"
          ? chromeText(tag, "開始分析前，請先完成檢查。")
          : "Finish the checks before starting analysis.",
      );
      const cards = markup.split("data-analysis-result=").slice(1);
      expect(cards).toHaveLength(projects.length);
      for (const card of cards) {
        expect(card.split("</li>")[0]).toMatch(
          new RegExp(`<button(?![^>]*disabled)[^>]*>${retry}</button>`),
        );
      }
      expect(onCreateBatch).not.toHaveBeenCalled();
    },
  );

  it.each(["zh-TW", "zh-CN", "en"] as const)(
    "announces a single busy notice while a project is analyzing in %s",
    (locale) => {
      const projects = Array.from({ length: 5 }, (_, index) =>
        repository({
          metadata: { ...metadata, slug: `octocat/project-${index}` },
          analysisStatus: index === 0 ? "running" : "complete",
        }),
      );
      const markup = renderToStaticMarkup(
        <GuidedOnboardingView
          {...props({
            locale,
            busy: true,
            state: state({ step: "analysis", repositories: projects }),
            onCreateBatch: vi.fn(),
          })}
        />,
      );
      const notice =
        locale === "en"
          ? "An operation is in progress; wait a moment."
          : chromeText(locale, "目前操作進行中，請稍候。");
      expect(markup.split(notice)).toHaveLength(2);
      expect(markup).toContain(
        `id="guided-onboarding-busy" role="status">${notice}</p>`,
      );
      expect(
        markup.match(
          /<button[^>]*aria-describedby="guided-onboarding-busy"[^>]*disabled/g,
        ),
      ).toHaveLength(7);
    },
  );

  it.each(LANGUAGES)(
    "describes failed, blocked, expired and active batch controls in $tag",
    ({ tag, chrome }) => {
      const cases = [
        [
          {
            status: "failed",
            error: { scope: "preflight", code: "GITHUB_ERROR" },
          },
          false,
          chrome === "zh-TW"
            ? "分析前檢查未完成，請重新檢查。"
            : "The checks before analysis didn’t finish. Run them again.",
        ],
        [
          {
            status: "failed",
            error: { scope: "preflight", code: "ANALYSIS_PLAN_STALE" },
          },
          false,
          chrome === "zh-TW"
            ? "上次檢查已過期。開始分析時會自動重新檢查。"
            : "The last check expired. It runs again automatically when you start analysis.",
        ],
        [
          {
            status: "blocked",
            blockers: [{ kind: "provider_unavailable", slug: "provider" }],
          },
          false,
          chrome === "zh-TW"
            ? "請先處理分析前檢查列出的問題。"
            : "Fix the problems listed in the checks before starting analysis.",
        ],
        [
          { status: "loading" },
          false,
          chrome === "zh-TW"
            ? "正在檢查分析條件，請稍候。"
            : "Checking analysis conditions; please wait.",
        ],
      ] as const;
      for (const [preflight, active, reason] of cases) {
        const markup = renderToStaticMarkup(
          <GuidedOnboardingView
            {...props({
              locale: tag,
              state: state({ step: "analysis" }),
              batchAnalysisView: <section>Batch fixture</section>,
              batchAnalysisTerminal: false,
              batchAnalysisActive: active,
              batchPreflight:
                preflight as GuidedOnboardingViewProps["batchPreflight"],
              onCreateBatch: vi.fn(),
            })}
          />,
        );
        const button = markup.match(
          /<button[^>]*aria-describedby="guided-batch-create-reason"[^>]*>/,
        )?.[0];
        expect(button).toBeDefined();
        if (preflight.status === "loading")
          expect(button).toContain("disabled");
        else expect(button).not.toContain("disabled");
        expect(markup).toContain(chromeText(tag, reason));
        if (!active) {
          const analyzeAgain =
            chrome === "zh-TW" ? chromeText(tag, "重新分析") : "Analyze again";
          expect(markup).toMatch(
            new RegExp(
              `<button(?![^>]*disabled)[^>]*>${analyzeAgain}</button>`,
            ),
          );
        }
      }
    },
  );

  it.each(["zh-TW", "en"] as const)(
    "renders editable project description and tags in %s",
    (locale) => {
      const markup = renderToStaticMarkup(
        <GuidedOnboardingView
          {...props({
            locale,
            state: state({
              step: "contributions",
              repositories: [
                repository({
                  proposal: { ...proposal, tags: ["Python", "recipes"] },
                }),
              ],
            }),
          })}
        />,
      );
      expect(markup).toContain(
        locale === "en" ? "Project description" : "專案描述",
      );
      expect(markup).toContain('id="guided-tags-octocat-demo"');
      expect(markup).toContain("Python\nrecipes</textarea>");
    },
  );

  it.each(["zh-TW", "en"] as const)(
    "explains the recruiter tags without a description-audience line in %s",
    (locale) => {
      const markup = renderToStaticMarkup(
        <GuidedOnboardingView
          {...props({ locale, state: state({ step: "contributions" }) })}
        />,
      );
      expect(markup).not.toContain(
        locale === "en"
          ? "This is for people who do not know programming"
          : "這段話寫給不懂程式的人看",
      );
      expect(markup).not.toContain("guided-summary-help-");
      expect(markup).toContain(
        locale === "en"
          ? "Enter one tag per line. Mark it as a technology or a purpose."
          : "每行填一個標籤。請標明是技術或用途。",
      );
      expect(markup).toContain(
        'aria-describedby="guided-tags-help-octocat-demo"',
      );
    },
  );

  it.each(["zh-TW", "en"] as const)(
    "explains invalid tags without a misleading language error in %s",
    (locale) => {
      const markup = renderToStaticMarkup(
        <GuidedOnboardingView
          {...props({
            locale,
            state: state({
              step: "contributions",
              repositories: [
                repository({
                  proposal: { ...proposal, tags: ["x".repeat(65)] },
                }),
              ],
            }),
          })}
        />,
      );
      expect(markup).toContain('aria-invalid="true"');
      expect(markup).toContain(
        locale === "en"
          ? "Each tag can have up to 64 characters."
          : "每個標籤最多 64 個字。",
      );
      expect(markup).not.toContain(
        locale === "en"
          ? "Complete the role, summary, and contribution descriptions in every site language before accepting."
          : "接受前請填齊每種網站語言的角色、摘要與貢獻描述。",
      );
    },
  );

  it.each(["zh-TW", "en"] as const)(
    "does not describe confirmed contribution as awaiting confirmation in %s",
    (locale) => {
      const markup = renderToStaticMarkup(
        <GuidedOnboardingView
          {...props({
            locale,
            state: state({
              step: "contributions",
              repositories: [
                repository({
                  confirmedContribution: {
                    ...proposal,
                    evidence_class: "OWNER_ASSERTION",
                  },
                }),
              ],
            }),
          })}
        />,
      );
      expect(markup).not.toContain(
        locale === "en"
          ? "Personal contribution awaiting your confirmation"
          : "待你確認的個人貢獻",
      );
      expect(markup).not.toContain(
        locale === "en"
          ? "These are proposals only and are not in YAML yet."
          : "這些內容仍是草稿，尚未進入 YAML。",
      );
      expect(markup).toContain(
        locale === "en" ? "Edit confirmed content" : "編輯已確認內容",
      );
      const project = markup.match(
        /<details class="p5-contributions__project px-panel"[^>]*>([\s\S]*?)<\/summary>/,
      )![0];
      expect(project).not.toContain('open=""');
      expect(project).toContain(proposal.summary[locale]);
      expect(markup).toContain(proposal.summary.en);
      expect(markup).toContain(proposal.summary["zh-TW"]);
    },
  );

  it("keeps contribution entry usable after unavailable analysis", () => {
    const markup = renderToStaticMarkup(
      <GuidedOnboardingView
        {...props({
          state: state({
            step: "contributions",
            repositories: [
              repository({
                analysisStatus: "unavailable",
                analysis: null,
                proposal: null,
              }),
            ],
          }),
        })}
      />,
    );
    expect(markup).toContain("Enter contribution manually");
    expect(markup).toContain(
      "Select Generate editable suggestion, or Enter contribution manually",
    );
    expect(markup).not.toContain("or reject it and write");
    expect(markup).not.toContain(
      "Complete analysis for every selected project",
    );

    const incompleteMarkup = renderToStaticMarkup(
      <GuidedOnboardingView
        {...props({
          state: state({
            step: "contributions",
            repositories: [
              repository({
                analysisStatus: "unavailable",
                analysis: null,
                proposal: {
                  role: { "zh-TW": "", en: "" } as LocalizedText,
                  summary: { "zh-TW": "", en: "" } as LocalizedText,
                  claims: [],
                },
              }),
            ],
          }),
        })}
      />,
    );
    expect(incompleteMarkup).toContain(
      "Still missing: Role (繁體中文, English), Project description (繁體中文, English).",
    );
  });

  it.each(["zh-TW", "en"] as const)(
    "offers one shared contribution description only for several projects in %s",
    (locale) => {
      const second = repository({
        metadata: { ...metadata, slug: "octocat/second", name: "second" },
        ownerStatement: "",
      });
      const render = (repositories: GuidedRepository[]) =>
        renderToStaticMarkup(
          <GuidedOnboardingView
            {...props({
              locale,
              state: state({ step: "contributions", repositories }),
            })}
          />,
        );
      const several = render([repository(), second]);
      expect(several).toContain('id="guided-default-statement"');
      expect(several).toContain(
        locale === "zh-TW"
          ? "套用到尚未填寫的專案"
          : "Apply to projects still empty",
      );
      // No text yet: the apply button is disabled and says why.
      expect(several).toMatch(
        /<button[^>]*disabled=""[^>]*aria-describedby="guided-default-statement-reason"|<button[^>]*aria-describedby="guided-default-statement-reason"[^>]*disabled=""/,
      );
      expect(
        render([repository({ ownerStatement: "" }), repository()]),
      ).toContain('id="guided-default-statement"');
      expect(render([repository()])).not.toContain(
        'id="guided-default-statement"',
      );
      expect(render([repository(), repository()])).toContain(
        locale === "zh-TW"
          ? "每個專案都已經有貢獻說明。"
          : "Every project already has a contribution description.",
      );
    },
  );

  it("shows the saved shared statement, enables applying it and reports every edit", () => {
    directHooks.values = [];
    directHooks.refs = [];
    try {
      const input = props({
        state: state({
          step: "contributions",
          sharedStatement: "Shared by me",
          repositories: [repository(), repository({ ownerStatement: "" })],
        }),
      });
      directHooks.cursor = directHooks.refCursor = 0;
      directHooks.effects = [];
      const step = elements(GuidedOnboardingView(input)).find(
        (node) =>
          typeof node.type === "function" &&
          node.type.name === "ContributionsStep",
      )!;
      const tools = elements(
        (step.type as (value: unknown) => ReactNode)(step.props),
      ).find(
        (node) =>
          typeof node.type === "function" &&
          node.type.name === "SharedContributionTools",
      )!;
      const rendered = elements(
        (tools.type as (value: unknown) => ReactNode)(tools.props),
      );
      const field = rendered.find(
        (node) => node.props.id === "guided-default-statement",
      )!;
      expect(field.props.value).toBe("Shared by me");
      const apply = rendered.find(
        (node) =>
          node.type === "button" &&
          node.props.children === "Apply to projects still empty",
      )!;
      expect(apply.props.disabled).toBe(false);
      (field.props.onChange as (event: unknown) => void)({
        target: { value: "Edited text" },
      });
      expect(input.onAction).toHaveBeenCalledWith({
        type: "SET_SHARED_STATEMENT",
        statement: "Edited text",
      });
      (apply.props.onClick as () => void)();
      expect(input.onAction).toHaveBeenCalledWith({
        type: "APPLY_DEFAULT_OWNER_STATEMENT",
        statement: "Shared by me",
      });
    } finally {
      directHooks.values = null;
      directHooks.refs = null;
      directHooks.effects = null;
    }
  });

  it("offers one shared role name per site language beside generate-all", () => {
    directHooks.values = [];
    directHooks.refs = [];
    try {
      const input = props({
        state: state({
          step: "contributions",
          sharedRole: { en: "AI-assisted developer" },
          repositories: [repository(), repository({ ownerStatement: "" })],
        }),
        onSuggestAllContributions: vi.fn(),
      });
      const supported = input.state.locales.supported;
      const fields = (value: GuidedOnboardingViewProps) => {
        directHooks.cursor = directHooks.refCursor = 0;
        directHooks.effects = [];
        const step = elements(GuidedOnboardingView(value)).find(
          (node) =>
            typeof node.type === "function" &&
            node.type.name === "ContributionsStep",
        )!;
        const tools = elements(
          (step.type as (value: unknown) => ReactNode)(step.props),
        ).find(
          (node) =>
            typeof node.type === "function" &&
            node.type.name === "SharedContributionTools",
        )!;
        return elements(
          (tools.type as (value: unknown) => ReactNode)(tools.props),
        ).filter((node) =>
          String(node.props.id).startsWith("guided-shared-role-"),
        );
      };
      const rendered = fields(input);
      const inputs = rendered.filter((node) => node.type === "input");
      expect(supported.length).toBeGreaterThan(1);
      expect(inputs.map((node) => node.props.id)).toEqual(
        supported.map((tag) => `guided-shared-role-${tag}`),
      );
      expect(inputs.map((node) => node.props.value)).toEqual(
        supported.map((tag) => (tag === "en" ? "AI-assisted developer" : "")),
      );
      for (const node of inputs)
        expect(node.props["aria-describedby"]).toBe("guided-shared-role-help");
      expect(
        rendered.some((node) => node.props.id === "guided-shared-role-help"),
      ).toBe(true);
      (inputs[0].props.onChange as (event: unknown) => void)({
        target: { value: "Maintainer" },
      });
      expect(input.onAction).toHaveBeenCalledWith({
        type: "SET_SHARED_ROLE",
        locale: supported[0],
        role: "Maintainer",
      });
      expect(
        fields({ ...input, onSuggestAllContributions: undefined }),
      ).toEqual([]);
    } finally {
      directHooks.values = null;
      directHooks.refs = null;
      directHooks.effects = null;
    }
  });

  it.each(["zh-TW", "en"] as const)(
    "offers generate-all with its reason and progress in %s",
    (locale) => {
      const render = (
        repositories: GuidedRepository[],
        extra: Partial<GuidedOnboardingViewProps> = {},
      ) =>
        renderToStaticMarkup(
          <GuidedOnboardingView
            {...props({
              locale,
              state: state({ step: "contributions", repositories }),
              onSuggestAllContributions: vi.fn(),
              analysisSelection: confirmedModels,
              onTranslateProfile: vi.fn(),
              ...extra,
            })}
          />,
        );
      const second = (overrides: Partial<GuidedRepository> = {}) =>
        repository({
          metadata: { ...metadata, slug: "octocat/second", name: "second" },
          ...overrides,
        });
      const label =
        locale === "zh-TW" ? "一次產生全部建議" : "Generate all suggestions";
      const none =
        locale === "zh-TW"
          ? "沒有需要產生建議的專案"
          : "No project needs a suggestion";
      // Both already have a suggestion: nothing to generate, with the reason.
      const done = render([repository(), second()]);
      expect(done).toContain(label);
      expect(done).toContain(none);
      // A statement without a suggestion is a target; no reason is shown.
      const ready = render([
        repository(),
        second({ proposal: null, proposalSource: undefined }),
      ]);
      expect(ready).toContain(label);
      expect(ready).not.toContain(none);
      // An empty statement is not a target.
      expect(
        render([
          repository(),
          second({
            ownerStatement: "",
            proposal: null,
            proposalSource: undefined,
          }),
        ]),
      ).toContain(none);
      // While running, the button shows which project it is on.
      expect(
        render(
          [repository(), second({ proposal: null, proposalSource: undefined })],
          { contributionBatch: { done: 1, total: 3 } },
        ),
      ).toContain(locale === "zh-TW" ? "產生建議中 2/3…" : "suggestions 2/3…");
      expect(
        render(
          [repository(), second({ proposal: null, proposalSource: undefined })],
          { contributionBatch: { done: 1, total: 3, retry: 1 } },
        ),
      ).toContain(
        locale === "zh-TW"
          ? "產生建議中 2/3…（第 1 次重試）"
          : "Generating suggestions 2/3… (retry 1 of 2)",
      );
      // No handler, no button.
      expect(
        render([repository(), second()], {
          onSuggestAllContributions: undefined,
        }),
      ).not.toContain(label);
      // No usable model: the button is disabled with the model reason.
      const noModel = render(
        [repository(), second({ proposal: null, proposalSource: undefined })],
        { analysisSelection: null },
      );
      expect(noModel).toMatch(
        /<button[^>]*disabled=""[^>]*>[^<]*(?:一次產生全部建議|Generate all suggestions)</,
      );
      expect(noModel).toContain(
        locale === "zh-TW" ? "尚未選擇回答模型" : "Chat model not selected",
      );
    },
  );

  it("describes the failed project's action and announces only its card", () => {
    const first = repository({ proposal: null });
    const second = repository({
      metadata: { ...metadata, slug: "octocat/second", name: "second" },
      proposal: null,
    });
    const failure = {
      slug: second.metadata.slug,
      code: "PROVIDER_ERROR",
      stage: "project",
      failure_kind: "tag_rules",
      reason: "PROVIDER_OUTPUT_SCHEMA_INVALID",
      chat_profile_id: "fixture-profile",
    };
    const input = props({
      state: state({ step: "contributions", repositories: [first, second] }),
      contributionFeedback: {
        failures: new Map([[failure.slug, failure]]),
        alertSlug: failure.slug,
        batchStop: { slug: failure.slug, unattempted: 0 },
      },
      contributionModelLabel: (profileId) =>
        profileId === "fixture-profile"
          ? "Analysis and answer service: Example · model"
          : undefined,
    });
    const html = renderToStaticMarkup(<GuidedOnboardingView {...input} />);
    expect(html.match(/role="alert"/g)).toHaveLength(1);
    expect(html).toMatch(
      /aria-describedby="guided-suggest-failure-octocat-second"[^>]*>Generate editable suggestion/,
    );
    expect(html).toContain(
      'id="guided-suggest-failure-octocat-second" role="alert"',
    );
    expect(html).toContain(
      "Project second. The service returned a project description or tags",
    );
    expect(html).toContain("Analysis and answer service: Example · model");
    expect(html).not.toContain("fixture-profile");
    expect(html).toContain(
      "Could not generate a suggestion for second. No other projects remain.",
    );
  });

  it("renders all bilingual basic profile fields and blocks incomplete confirmation visibly", () => {
    const empty = renderToStaticMarkup(
      <GuidedOnboardingView
        {...props({
          state: state({
            step: "profile",
            profile: initialGuidedOnboardingState().profile,
          }),
        })}
      />,
    );
    expect(empty).toContain('id="guided-profile-display-name"');
    expect(empty).toContain('id="guided-profile-github-login"');
    expect(empty).toContain('id="guided-profile-aliases"');
    expect(empty).toContain('id="guided-profile-headline-zh-TW"');
    expect(empty).toContain('id="guided-profile-headline-en"');
    expect(empty).toContain('id="guided-profile-bio-zh-TW"');
    expect(empty).toContain('id="guided-profile-bio-en"');
    expect(empty).toContain('id="guided-profile-greeting-zh-TW"');
    expect(empty).toContain('id="guided-profile-greeting-en"');
    expect(empty).toContain('href="#guided-profile-headline-en"');
    expect(empty).toContain('class="ux-missing-fields"');
    expect(empty).toContain(
      "Complete every required profile field in every site language before continuing.",
    );

    const complete = renderToStaticMarkup(
      <GuidedOnboardingView
        {...props({ state: state({ step: "profile", profile }) })}
      />,
    );
    expect(complete).toContain("Confirm and see my card");
    expect(complete).not.toContain('class="ux-missing-fields"');
    expect(complete).not.toContain(
      "Complete every bilingual profile field before continuing.",
    );
  });

  it("renders profile confirm and draft-ready actions without owning persistence", () => {
    const profileMarkup = renderToStaticMarkup(
      <GuidedOnboardingView
        {...props({
          state: state({
            step: "profile",
            profile,
            repositories: [
              repository({
                confirmedContribution: {
                  ...proposal,
                  evidence_class: "OWNER_ASSERTION",
                },
              }),
            ],
          }),
        })}
      />,
    );
    expect(profileMarkup).toContain(">Confirm and see my card</button>");

    const profileMarkupZh = renderToStaticMarkup(
      <GuidedOnboardingView
        {...props({
          locale: "zh-TW",
          state: state({
            step: "profile",
            profile,
            repositories: [
              repository({
                confirmedContribution: {
                  ...proposal,
                  evidence_class: "OWNER_ASSERTION",
                },
              }),
            ],
          }),
        })}
      />,
    );
    expect(profileMarkupZh).toContain(">確認資料，看名片</button>");

    const draftMarkup = renderToStaticMarkup(
      <GuidedOnboardingView
        {...props({
          state: state({
            step: "draft",
            profile,
            profileConfirmed: true,
            repositories: [
              repository({
                confirmedContribution: {
                  ...proposal,
                  evidence_class: "OWNER_ASSERTION",
                },
              }),
            ],
          }),
        })}
      />,
    );
    expect(draftMarkup).toContain("Review confirmed content");
    expect(draftMarkup).toContain("Confirmed");
    expect(draftMarkup).toContain("共同維護者");
    expect(draftMarkup).toContain("Co-maintainer");
    expect(draftMarkup).toContain("維護 parser");
    expect(draftMarkup).toContain("Maintained the parser");
    expect(draftMarkup).toContain(">Preview &amp; share</button>");
    expect(draftMarkup).toContain(">Edit content</button>");
    expect(draftMarkup).toContain("Copy YAML");
    expect(draftMarkup).toContain("Back up settings (YAML)");
  });

  it("keeps the bilingual surface and safe operation error visible", () => {
    const markup = renderToStaticMarkup(
      <GuidedOnboardingView
        {...props({ locale: "zh-TW", errorCode: "RATE_LIMITED" })}
      />,
    );

    expect(markup).toContain("引導式作品集設定");
    expect(markup).toContain("製作 GitHub 名片");
    expect(markup).toContain('role="alert"');
    expect(markup).toContain("引導設定錯誤");
  });
});

it.each(["zh-TW", "en"] as const)(
  "labels manual contributions and selection in %s",
  (locale) => {
    const copy =
      locale === "zh-TW"
        ? ["手動填寫的貢獻", "確認專案並填寫貢獻"]
        : [
            "Manually entered contribution",
            "Confirm projects and enter contributions",
          ];
    const markup = renderToStaticMarkup(
      <GuidedOnboardingView
        {...props({
          locale,
          state: state({
            step: "contributions",
            route: "manual",
            repositories: [repository({ proposalSource: "manual" })],
          }),
        })}
      />,
    );
    expect(markup).toContain(copy[0]);
    expect(markup).not.toContain(
      locale === "zh-TW"
        ? "AI 建議（尚未確認）"
        : "AI suggestion (unconfirmed)",
    );
    const selection = renderToStaticMarkup(
      <GuidedOnboardingView
        {...props({
          locale,
          state: state({ step: "repositories", route: "manual" }),
        })}
      />,
    );
    expect(selection).toContain(copy[1]);
  },
);

it.each([
  [
    "zh-TW",
    "選幾個公開的 GitHub 專案，確認系統找到的內容，再寫下你做了什麼。完成後會得到一張名片，放在你的 GitHub 個人頁。訪客點名片，就能看你的作品和你核准的問答。想讓訪客直接打字聊天，之後可以另外開啟，你的電腦需要開著。",
  ],
  [
    "zh-CN",
    "选几个公开的 GitHub 项目，确认系统找到的内容，再写下你做了什么。完成后会得到一张名片，放在你的 GitHub 个人页。访客点名片，就能看你的作品和你核准的问答。想让访客直接打字聊天，之后可以另外打开，你的电脑需要开着。",
  ],
  [
    "en",
    "Choose a few public GitHub projects, check what RepoNPC found in them, and write what you did. When you finish, you get a card for your GitHub profile. Visitors select the card to see your work and the questions and answers you approved. If you want visitors to type live chat questions, you can turn that on separately later while your computer stays on.",
  ],
] as const)(
  "shows the approved welcome outcome through the existing admin chrome in %s",
  (locale, text) => {
    const markup = renderToStaticMarkup(
      <GuidedOnboardingView {...props({ locale })} />,
    );
    expect(markup).toContain(`<p>${text}</p>`);
    expect(markup).not.toContain("點開就能聊");
    expect(markup).not.toContain("click it to chat");
    if (locale === "zh-TW") {
      expect(markup).toContain("一張放在 GitHub 個人頁的名片");
      expect(markup).toContain("一個公開網站，有你的作品和你核准的問答");
      expect(markup).toContain("你的貢獻只寫你確認過的內容");
    } else if (locale === "en") {
      expect(markup).toContain("A card for your GitHub profile");
      expect(markup).toContain(
        "A public website with your work and the questions and answers you approved",
      );
      expect(markup).toContain(
        "Your contribution includes only what you confirmed",
      );
    }
  },
);

it.each(["zh-TW", "en"] as const)(
  "explains both welcome routes beside their accessible controls in %s",
  (locale) => {
    const input = props({ locale });
    const markup = renderToStaticMarkup(<GuidedOnboardingView {...input} />);
    expect(markup).toContain('aria-describedby="guided-start-ai-help"');
    expect(markup).toContain('aria-describedby="guided-start-manual-help"');
    const ai = markup.match(/<p id="guided-start-ai-help">([^<]+)<\/p>/)?.[1];
    const manual = markup.match(
      /<p id="guided-start-manual-help">([^<]+)<\/p>/,
    )?.[1];
    expect(ai).toContain(
      locale === "zh-TW" ? "第一步是準備 AI" : "Step 1 prepares AI",
    );
    expect(ai).toContain(
      locale === "zh-TW"
        ? "告訴你大小，你同意才下載"
        : "shows its size and waits for your consent",
    );
    expect(ai).toContain(
      locale === "zh-TW"
        ? "內容不會自動公開"
        : "Nothing is published automatically",
    );
    expect(manual).toContain(
      locale === "zh-TW"
        ? "不用 AI 也能撰寫、預覽和備份草稿"
        : "write, preview, and back up a draft without AI",
    );
    expect(manual).toContain(
      locale === "zh-TW" ? "還是需要準備 AI" : "Preparing AI is still required",
    );
    expect(markup).not.toMatch(
      /<details[^>]*>[\s\S]*id="guided-start-manual-help"/,
    );
    expect(input.onAction).not.toHaveBeenCalled();
    expect(input.onAnalyze).not.toHaveBeenCalled();
  },
);

it.each(["zh-TW", "en"] as const)(
  "shows SiteLanguages in RepositoriesStep and ProfileStep: names the languages in one closed line in both steps in %s",
  (locale) => {
    const repoMarkup = renderToStaticMarkup(
      <GuidedOnboardingView
        {...props({
          locale,
          state: state({ step: "repositories", selectionConfirmed: false }),
        })}
      />,
    );
    const expectedSummary =
      locale === "zh-TW"
        ? "網站語言：繁體中文、English"
        : "Site languages: 繁體中文, English";
    const listIndex = repoMarkup.indexOf('id="guided-repository-list-heading"');
    const langIndex = repoMarkup.indexOf('class="site-languages"');
    const confirmIndex = repoMarkup.indexOf('class="p4-w1-confirm"');
    expect(listIndex).toBeGreaterThan(-1);
    // Above the list: below it, a long list and the pinned bar hide it.
    expect(langIndex).toBeGreaterThan(-1);
    expect(listIndex).toBeGreaterThan(langIndex);
    expect(confirmIndex).toBeGreaterThan(listIndex);
    expect(repoMarkup).toContain(
      `<details class="p4-w1-sources"><summary>${expectedSummary}</summary><fieldset class="site-languages"`,
    );
    expect(repoMarkup).toContain(
      locale === "zh-TW"
        ? "只勾選你能檢查的語言"
        : "Only tick the languages you can check",
    );
    const lockedRepoMarkup = renderToStaticMarkup(
      <GuidedOnboardingView
        {...props({
          locale,
          state: state({ step: "repositories", selectionConfirmed: true }),
        })}
      />,
    );
    expect(lockedRepoMarkup).toMatch(
      /<fieldset class="site-languages" disabled=""/,
    );

    const profileMarkup = renderToStaticMarkup(
      <GuidedOnboardingView
        {...props({
          locale,
          state: state({ step: "profile" }),
        })}
      />,
    );
    expect(profileMarkup).toContain(
      `<details class="p4-w2__info"><summary>${expectedSummary}</summary><fieldset class="site-languages"`,
    );
  },
);

it.each(["zh-TW", "en"] as const)(
  "renders draft recovery in the focused error summary without replacing content in %s",
  (locale) => {
    const current = state({ step: "profile", profile });
    for (const errorCode of [
      "SERVICE_NOT_READY",
      "VALIDATION_ERROR",
      "REQUEST_FAILED",
      "untrusted-error-canary",
    ]) {
      const markup = renderToStaticMarkup(
        <GuidedOnboardingView
          {...props({ locale, state: current, errorCode })}
        />,
      );
      expect(markup).toContain('role="alert" tabindex="-1"');
      expect(markup).toContain(profile.displayName);
      expect(markup).toContain(
        locale === "zh-TW" ? "輸入仍保留" : "input is kept",
      );
      expect(markup).not.toContain("untrusted-error-canary");
      if (
        errorCode === "SERVICE_NOT_READY" ||
        errorCode === "untrusted-error-canary"
      ) {
        expect(markup).toContain(locale === "zh-TW" ? "維護" : "Maintenance");
        expect(markup).not.toContain(locale === "zh-TW" ? "回報" : "report");
      }
      expect(markup).not.toContain("https://github.com/username");
    }
    expect(current.step).toBe("profile");
  },
);

it.each([
  "models",
  "repositories",
  "analysis",
  "contributions",
  "profile",
] as const)("leaves the %s stepper to the workspace shell", (step) => {
  const markup = renderToStaticMarkup(
    <GuidedOnboardingView {...props({ state: state({ step }) })} />,
  );
  expect(markup).not.toContain('class="onboarding-stepper');
  expect(markup).toContain('id="guided-onboarding-heading"');
  expect(markup).toContain("admin-status-overview");
});

it.each(["zh-TW", "en"] as const)(
  "warns only for exactly zero KB and keeps the project selectable in %s",
  (locale) => {
    for (const size of [0, 1, null, undefined]) {
      const markup = renderToStaticMarkup(
        <GuidedOnboardingView
          {...props({
            locale,
            state: state({
              step: "repositories",
              selectionConfirmed: false,
              repositories: [
                repository({ metadata: { ...metadata, size_kb: size } }),
              ],
            }),
          })}
        />,
      );
      const row = markup.match(
        /<li class="guided-onboarding__repository"[^>]*>(.*?)<\/li>/s,
      )?.[1];
      const checkbox = row?.match(/<input\b[^>]*type="checkbox"[^>]*>/)?.[0];
      expect(checkbox).toBeDefined();
      expect(checkbox).not.toContain("disabled");
      if (size === 0) {
        expect(row?.split("<details")[0]).toContain(
          messages[locale].emptyRepositoryHint,
        );
        expect(checkbox).toContain(
          'aria-describedby="guided-empty-octocat-demo"',
        );
        expect(row).toContain('id="guided-empty-octocat-demo"');
      } else {
        expect(row).not.toContain(messages[locale].emptyRepositoryHint);
        expect(checkbox).not.toContain("guided-empty-");
      }
    }
  },
);

it.each(["zh-TW", "en"] as const)(
  "keeps every typed tag character and proposal origin in %s until blur",
  (locale) => {
    directHooks.values = [];
    try {
      for (const source of ["manual", "model"] as const) {
        let current = state({
          step: "contributions",
          repositories: [
            repository({
              proposalSource: source,
              proposal: { ...proposal, tags: [] },
            }),
          ],
        });
        const onAction = (
          action: Parameters<typeof guidedOnboardingReducer>[1],
        ) => {
          current = guidedOnboardingReducer(current, action);
        };
        const render = () => {
          directHooks.cursor = 0;
          const tree = GuidedOnboardingView(
            props({ locale, state: current, onAction }),
          );
          const step = elements(tree).find(
            (node) =>
              typeof node.type === "function" &&
              node.type.name === "ContributionsStep",
          )!;
          const stepTree = (
            step.type as (input: Record<string, unknown>) => ReactElement
          )(step.props);
          const editor = elements(stepTree).find(
            (node) =>
              typeof node.type === "function" &&
              node.type.name === "ContributionEditor",
          )!;
          return (
            editor.type as (input: Record<string, unknown>) => ReactElement
          )(editor.props);
        };
        const input = () =>
          elements(render()).find(
            (node) => node.props.id === "guided-tags-octocat-demo",
          )!;
        let typed = "";
        for (const character of "  用途：AI 任務分工  \n\n Technology: task planning ") {
          typed += character;
          (input().props.onChange as (event: unknown) => void)({
            target: { value: typed },
          });
          expect(input().props.value).toBe(typed);
          expect(current.repositories[0].proposalSource).toBe(source);
        }
        (input().props.onBlur as (event: unknown) => void)({
          target: { value: typed },
        });
        expect(input().props.value).toBe(
          "用途：AI 任務分工\nTechnology: task planning",
        );
        expect(current.repositories[0].proposal?.tags).toEqual([
          "用途：AI 任務分工",
          "Technology: task planning",
        ]);
        expect(current.repositories[0].confirmedContribution).toBeNull();
        const confirm = elements(render()).find(
          (node) =>
            node.type === "button" &&
            node.props.className === "ux-primary px-button px-button--primary",
        )!;
        expect(confirm).toBeDefined();
        (confirm.props.onClick as () => void)();
        expect(current.repositories[0].confirmedContribution?.tags).toEqual([
          "用途：AI 任務分工",
          "Technology: task planning",
        ]);
      }
    } finally {
      directHooks.values = null;
    }
  },
);

it.each(["zh-TW", "en"] as const)(
  "keeps the tags when the role or the summary is edited in %s",
  (locale) => {
    directHooks.values = [];
    try {
      let current = state({
        step: "contributions",
        repositories: [
          repository({
            proposalSource: "model",
            proposal: { ...proposal, tags: ["Python", "recipes"] },
          }),
        ],
      });
      const onAction = (
        action: Parameters<typeof guidedOnboardingReducer>[1],
      ) => {
        current = guidedOnboardingReducer(current, action);
      };
      const render = () => {
        directHooks.cursor = 0;
        const tree = GuidedOnboardingView(
          props({ locale, state: current, onAction }),
        );
        const step = elements(tree).find(
          (node) =>
            typeof node.type === "function" &&
            node.type.name === "ContributionsStep",
        )!;
        const stepTree = (
          step.type as (input: Record<string, unknown>) => ReactElement
        )(step.props);
        const editor = elements(stepTree).find(
          (node) =>
            typeof node.type === "function" &&
            node.type.name === "ContributionEditor",
        )!;
        return (
          editor.type as (input: Record<string, unknown>) => ReactElement
        )(editor.props);
      };
      for (const field of ["role", "summary"]) {
        const input = elements(render()).find(
          (node) => node.props.id === `guided-${field}-octocat-demo-en`,
        )!;
        (input.props.onChange as (event: unknown) => void)({
          target: { value: `Edited ${field}` },
        });
        expect(current.repositories[0].proposal?.tags).toEqual([
          "Python",
          "recipes",
        ]);
        expect(
          current.repositories[0].proposal?.[field as "role" | "summary"].en,
        ).toBe(`Edited ${field}`);
      }
    } finally {
      directHooks.values = null;
    }
  },
);

it.each(["include", "exclude"] as const)(
  "retains every typed %s pattern character until blur",
  (field) => {
    directHooks.values = [];
    try {
      let current = state({ step: "repositories", selectionConfirmed: false });
      const renderInput = () => {
        directHooks.cursor = 0;
        const tree = GuidedOnboardingView(
          props({
            state: current,
            onAction: (action) => {
              current = guidedOnboardingReducer(current, action);
            },
          }),
        );
        const step = elements(tree).find(
          (node) =>
            typeof node.type === "function" &&
            node.type.name === "RepositoriesStep",
        )!;
        const stepTree = (
          step.type as (input: Record<string, unknown>) => ReactElement
        )(step.props);
        const row = elements(stepTree).find(
          (node) =>
            typeof node.type === "function" &&
            node.type.name === "RepositoryRow",
        )!;
        const rendered = (
          row.type as (input: Record<string, unknown>) => ReactElement
        )(row.props);
        return elements(rendered).find(
          (node) => node.props.id === `guided-${field}-octocat-demo`,
        )!;
      };
      let typed = "";
      for (const character of " src/my folder/**, , docs/** ") {
        typed += character;
        (renderInput().props.onChange as (event: unknown) => void)({
          target: { value: typed },
        });
        expect(renderInput().props.value).toBe(typed);
      }
      (renderInput().props.onBlur as (event: unknown) => void)({
        target: { value: typed },
      });
      expect(current.repositories[0][field]).toEqual([
        "src/my folder/**",
        "docs/**",
      ]);
    } finally {
      directHooks.values = null;
    }
  },
);

describe("analysis run time line and cleanup placement", () => {
  it.each([
    ["en", "Reused earlier result: "],
    ["zh-TW", "沿用舊結果："],
  ] as const)(
    "shows the run time under a finished card in %s",
    (locale, label) => {
      const slug = metadata.slug;
      const markup = renderToStaticMarkup(
        <GuidedOnboardingView
          {...props({
            locale,
            state: state({ step: "analysis" }),
            analysisRunTimes: new Map([
              [slug, { kind: "reused", at: "2026-11-29T15:53:00Z" }],
            ]),
          })}
        />,
      );
      expect(markup).toContain(label);
      expect(markup).toContain('dateTime="2026-11-29T15:53:00Z"');
    },
  );

  it("hides the run time while the card is still running", () => {
    const slug = metadata.slug;
    const markup = renderToStaticMarkup(
      <GuidedOnboardingView
        {...props({
          state: state({
            step: "analysis",
            repositories: [repository({ analysisStatus: "running" })],
          }),
          analysisRunTimes: new Map([
            [slug, { kind: "earlier", at: "2026-11-29T15:49:00Z" }],
          ]),
        })}
      />,
    );
    expect(markup).not.toContain('dateTime="2026-11-29T15:49:00Z"');
  });

  it("renders the cleanup button once, inside the closed Details disclosure", () => {
    const markup = renderToStaticMarkup(
      <GuidedOnboardingView
        {...props({
          state: state({ step: "analysis" }),
          analysisCleanup: <span>Clear marker</span>,
        })}
      />,
    );
    expect(markup.split("Clear marker")).toHaveLength(2);
    const cleanupAt = markup.indexOf("Clear marker");
    const before = markup.slice(0, cleanupAt);
    expect(before.split("<details").length - 1).toBeGreaterThan(
      before.split("</details>").length - 1,
    );
    expect(before).toContain(
      '<details class="p4-w1-diagnostics"><summary>Details</summary>',
    );
    expect(markup).toContain(
      "Only removes replaced records from the list. It does not change whether earlier results are reused.",
    );
  });
});

describe("raw YAML protection on profile confirmation", () => {
  it.each(["zh-TW", "en"] as const)(
    "disables profile draft confirmation with the raw YAML warning when unmapped edits exist in %s",
    (locale) => {
      const base = state({
        step: "profile",
        profile,
        repositories: [
          repository({
            confirmedContribution: {
              ...proposal,
              evidence_class: "OWNER_ASSERTION",
            },
          }),
        ],
      });
      const confirmLabel =
        locale === "zh-TW" ? "確認資料，看名片" : "Confirm and see my card";
      const enabledMarkup = renderToStaticMarkup(
        <GuidedOnboardingView
          {...props({
            locale,
            state: { ...base, rawYamlHasUnmappedChanges: false },
          })}
        />,
      );
      expect(enabledMarkup).not.toContain('id="guided-profile-confirm-reason"');

      const blockedMarkup = renderToStaticMarkup(
        <GuidedOnboardingView
          {...props({
            locale,
            state: { ...base, rawYamlHasUnmappedChanges: true },
          })}
        />,
      );
      expect(blockedMarkup).toContain('id="guided-profile-confirm-reason"');
      expect(blockedMarkup).toContain(
        locale === "zh-TW"
          ? "設定檔有手動修改，這裡的表單無法顯示"
          : "The settings file has manual edits that this form cannot display",
      );
      expect(blockedMarkup).toMatch(
        new RegExp(
          `<button[^>]*disabled=""[^>]*>${confirmLabel}</button>|<button[^>]*>${confirmLabel}</button>`,
        ),
      );
      const confirmButton = blockedMarkup.match(
        new RegExp(`<button[^>]*>${confirmLabel}</button>`),
      )?.[0];
      expect(confirmButton).toContain('disabled=""');
    },
  );
});
