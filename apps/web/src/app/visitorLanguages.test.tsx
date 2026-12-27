import type { ReactElement, ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  LANGUAGES,
  chromeLocale,
  endonym,
  type LanguageTag,
} from "../i18n/languages";
import { messageLocale, messages } from "../i18n/messages";
import { VisitorApp } from "./VisitorApp";
import { VisitorPage } from "./VisitorPage";
import { VisitorConversation } from "./VisitorConversation";
import { languageProfile, siteSets } from "./siteLanguages.test-cases";
import type { SceneTokens } from "./publicTypes";

const hooks = vi.hoisted(() => ({
  values: [] as unknown[],
  cursor: 0,
  effects: [] as (() => unknown)[],
}));
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useId: () => `language-test-${hooks.cursor++}`,
  useState: (initial: unknown) => {
    const index = hooks.cursor++;
    if (!(index in hooks.values))
      hooks.values[index] = typeof initial === "function" ? initial() : initial;
    return [
      hooks.values[index],
      (next: unknown) => {
        hooks.values[index] =
          typeof next === "function" ? next(hooks.values[index]) : next;
      },
    ];
  },
  useRef: (initial: unknown) => {
    const index = hooks.cursor++;
    if (!(index in hooks.values)) hooks.values[index] = { current: initial };
    return hooks.values[index];
  },
  useCallback: (callback: unknown) => callback,
  useEffect: (effect: () => unknown, dependencies?: unknown[]) => {
    const index = hooks.cursor++;
    const previous = hooks.values[index] as unknown[] | undefined;
    if (
      !dependencies ||
      !previous ||
      dependencies.some(
        (value, position) => !Object.is(value, previous[position]),
      )
    ) {
      hooks.effects.push(() => {
        hooks.values[index] = dependencies;
        return effect();
      });
    }
  },
}));

const data = vi.hoisted(() => ({
  profile: vi.fn(),
  faq: vi.fn(),
  status: vi.fn(),
}));
vi.mock("./visitorData", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./visitorData")>()),
  fetchPublicProfile: data.profile,
  fetchPublicFaq: data.faq,
  fetchPublicStatus: data.status,
  isStaticExport: () =>
    document.documentElement.dataset.staticExport === "true",
}));

const stored = new Map<string, string>();
const storage = { getItem: vi.fn(), setItem: vi.fn() };
const cleanups: (() => void)[] = [];
beforeEach(() => {
  hooks.values = [];
  hooks.effects = [];
  stored.clear();
  data.profile.mockReset();
  data.faq.mockReset();
  data.status.mockReset().mockResolvedValue({ chat_available: true });
  storage.getItem
    .mockReset()
    .mockImplementation((key: string) => stored.get(key) ?? null);
  storage.setItem
    .mockReset()
    .mockImplementation((key: string, value: string) => stored.set(key, value));
  vi.stubGlobal("document", { documentElement: { lang: "en", dataset: {} } });
  vi.stubGlobal("window", {
    localStorage: storage,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    setTimeout: vi.fn(() => 1),
    clearTimeout: vi.fn(),
    matchMedia: () => ({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }),
  });
});
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
  vi.unstubAllGlobals();
});

type PageProps = Parameters<typeof VisitorPage>[0];
function render(): PageProps {
  hooks.cursor = 0;
  hooks.effects = [];
  const props = VisitorApp().props as PageProps;
  for (const effect of hooks.effects.splice(0)) {
    const cleanup = effect();
    if (typeof cleanup === "function") cleanups.push(cleanup as () => void);
  }
  return props;
}

function elements(
  node: ReactNode,
  type: string,
): ReactElement<Record<string, unknown>>[] {
  if (Array.isArray(node))
    return node.flatMap((child) => elements(child, type));
  if (!node || typeof node !== "object" || !("props" in node)) return [];
  const element = node as ReactElement<Record<string, unknown>>;
  return [
    ...(element.type === type ? [element] : []),
    ...elements(element.props.children as ReactNode, type),
  ];
}

function page(props: PageProps) {
  return VisitorPage(props);
}

async function loaded(tag: LanguageTag) {
  await vi.waitFor(() => {
    const props = render();
    expect(props.profile?.locale).toBe(tag);
    expect(props.locale).toBe(tag);
    expect(document.documentElement.lang).toBe(tag);
  });
}

describe.each(siteSets.map((supported) => ({ supported })))(
  "visitor site $supported",
  ({ supported }) => {
    it.each(["empty", "stored", "invalid", "throws", "write throws"])(
      "discovers, toggles and remounts accessibly when storage is %s",
      async (mode) => {
        const fallback = supported[0]!;
        const browserChoice = supported.at(-1)!;
        vi.stubGlobal("navigator", {
          languages: ["x-not-registered", `${browserChoice}-x-browser`],
        });
        document.documentElement.lang = fallback;
        if (mode === "stored") stored.set("reponpc.locale", fallback);
        if (mode === "invalid")
          stored.set(
            "reponpc.locale",
            LANGUAGES.find(({ tag }) => !supported.includes(tag))?.tag ??
              "__proto__",
          );
        if (mode === "throws")
          Object.defineProperty(window, "localStorage", {
            get() {
              throw new Error("disabled");
            },
          });
        if (mode === "write throws")
          storage.setItem.mockImplementation(() => {
            throw new Error("full");
          });
        data.profile.mockImplementation(async (tag?: LanguageTag) =>
          languageProfile(tag ?? fallback, supported),
        );
        data.faq.mockImplementation(async (tag: LanguageTag) => ({
          bundle_id: "fixture-bundle",
          locale: tag,
          entries: [],
        }));
        const initial = mode === "stored" ? fallback : browserChoice;
        render();
        await loaded(initial);
        expect(data.profile.mock.calls.map(([tag]) => tag)).toEqual(
          initial === fallback ? [undefined] : [undefined, initial],
        );
        expect(data.faq.mock.calls[0]?.[0]).toBe(initial);
        expect(storage.setItem).not.toHaveBeenCalled();

        const tree = page(render());
        const nav = elements(tree, "nav").find(
          (element) => element.props.className === "visitor-language-switcher",
        );
        if (supported.length === 1) expect(nav).toBeUndefined();
        else {
          expect(nav?.props["aria-label"]).toBe(
            messages[initial].languageLabel,
          );
          const buttons = elements(nav, "button");
          expect(buttons.map((button) => button.props.children)).toEqual(
            supported.map(endonym),
          );
          expect(buttons.map((button) => button.props.lang)).toEqual(supported);
          for (const [index, button] of buttons.entries()) {
            expect(button.props.type).toBe("button");
            expect(button.props["aria-pressed"]).toBe(
              supported[index] === initial,
            );
            expect(button.props.disabled).toBeUndefined();
            (button.props.onClick as () => void)();
            await loaded(supported[index]!);
            expect(data.faq.mock.lastCall?.[0]).toBe(supported[index]);
          }
        }
        render().onLocaleChange(browserChoice);
        await loaded(browserChoice);
        if (mode !== "throws" && mode !== "write throws") {
          expect(storage.setItem).toHaveBeenLastCalledWith(
            "reponpc.locale",
            browserChoice,
          );
          expect(stored.get("reponpc.locale")).toBe(browserChoice);
        }

        const html = renderToStaticMarkup(<VisitorPage {...render()} />);
        expect(html).toContain(`lang="${messageLocale(browserChoice)}"`);
        expect(html).toContain(
          `<section class="visitor-profile-card" lang="${browserChoice}">`,
        );
        expect(html).toContain(
          `<li class="visitor-project-card" lang="${browserChoice}">`,
        );
        expect(html).toContain(messages[browserChoice].send);
        expect(html).toContain(`${browserChoice} biography`);

        for (const cleanup of cleanups.splice(0)) cleanup();
        hooks.values = [];
        data.profile.mockClear();
        vi.stubGlobal("navigator", { languages: [fallback] });
        render();
        const persisted = mode !== "throws" && mode !== "write throws";
        await loaded(persisted ? browserChoice : fallback);
        expect(data.profile.mock.calls[0]?.[0]).toBeUndefined();
      },
    );

    it("falls back to the site default when browser and storage do not match", async () => {
      vi.stubGlobal("navigator", { languages: ["x-not-registered"] });
      stored.set("reponpc.locale", "invalid");
      data.profile.mockImplementation(async (tag?: LanguageTag) =>
        languageProfile(tag ?? supported[0]!, supported),
      );
      data.faq.mockResolvedValue(null);
      render();
      await loaded(supported[0]!);
      expect(data.profile).toHaveBeenCalledTimes(1);
    });
  },
);

describe("visitor content languages", () => {
  it.each(LANGUAGES)(
    "uses registry chrome for scheme labels and preview samples in $tag",
    async ({ tag }) => {
      vi.stubGlobal("navigator", { languages: [tag] });
      const profile = languageProfile(
        tag,
        LANGUAGES.map((language) => language.tag),
      );
      const tokens: SceneTokens = {
        background: "#111111",
        surface: "#111111",
        surface_alt: "#111111",
        ink: "#111111",
        muted_ink: "#111111",
        accent: "#111111",
        accent_ink: "#111111",
        border: "#111111",
        stage: "#111111",
        focus: "#111111",
        sky: "#111111",
        horizon: "#111111",
        hill_far: "#111111",
        hill_near: "#111111",
        grass: "#111111",
        ground: "#111111",
        wood: "#111111",
        celestial: "#111111",
      };
      const themes = { light: tokens, dark: tokens };
      const npc_plate = { light: false, dark: false };
      const label = Object.fromEntries(
        LANGUAGES.map((language) => [
          chromeLocale(language.tag),
          `${chromeLocale(language.tag)} scheme`,
        ]),
      ) as Record<ReturnType<typeof chromeLocale>, string>;
      profile.character.scene = {
        revision: 0,
        scheme: { id: "fixture_scheme", version: 1 },
        color_mode: "system",
        visitor_mode_toggle: true,
        visitor_scheme_choice: true,
        themes,
        npc_plate,
        schemes: [
          { id: "fixture_scheme", version: 1, label, themes, npc_plate },
        ],
        background_url: null,
        background_scaling: "smooth",
        background_focus: { x: 50, y: 50 },
        background_dim: "none",
      };
      data.profile.mockResolvedValue(profile);
      data.faq.mockResolvedValue(null);
      render();
      await loaded(tag);
      const trigger = elements(page(render()), "button").find((element) =>
        String(element.props.className).includes("visitor-appearance-trigger"),
      );
      expect(trigger?.props["aria-label"]).toBe(messages[tag].appearance);
      (trigger!.props.onClick as () => void)();
      const html = renderToStaticMarkup(page(render()));
      expect(html).toContain(
        `<span lang="${messageLocale(tag)}">${label[chromeLocale(tag)]}</span>`,
      );
      const sample = renderToStaticMarkup(
        <VisitorPage
          {...render()}
          profile={null}
          sceneOverride={null}
          sampleContent
          sampleConversation
        />,
      );
      expect(sample).toMatch(
        new RegExp(
          `<h1 id="[^"]+-dialogue-title" lang="${chromeLocale(tag)}">`,
        ),
      );
      expect(sample).toContain(`<p lang="${chromeLocale(tag)}">`);
    },
  );

  it("renders Simplified Chinese colour scheme names in zh-CN while keeping zh-TW and en labels", async () => {
    const tokens: SceneTokens = {
      background: "#111111",
      surface: "#111111",
      surface_alt: "#111111",
      ink: "#111111",
      muted_ink: "#111111",
      accent: "#111111",
      accent_ink: "#111111",
      border: "#111111",
      stage: "#111111",
      focus: "#111111",
      sky: "#111111",
      horizon: "#111111",
      hill_far: "#111111",
      hill_near: "#111111",
      grass: "#111111",
      ground: "#111111",
      wood: "#111111",
      celestial: "#111111",
    };
    const themes = { light: tokens, dark: tokens };
    const npc_plate = { light: false, dark: false };
    const schemeProfile = (tag: LanguageTag) => {
      const profile = languageProfile(tag, ["zh-TW", "zh-CN", "en"]);
      profile.character.scene = {
        revision: 0,
        scheme: { id: "fixture_a", version: 1 },
        color_mode: "system",
        visitor_mode_toggle: true,
        visitor_scheme_choice: true,
        themes,
        npc_plate,
        schemes: [
          {
            id: "fixture_a",
            version: 1,
            label: { "zh-TW": "草原", en: "Meadow" },
            themes,
            npc_plate,
          },
          {
            id: "fixture_b",
            version: 2,
            label: { "zh-TW": "黃昏", en: "Sunset" },
            themes,
            npc_plate,
          },
          {
            id: "fixture_c",
            version: 1,
            label: { "zh-TW": "海岸", en: "Coast" },
            themes,
            npc_plate,
          },
          {
            id: "fixture_d",
            version: 1,
            label: { "zh-TW": "櫻花", en: "Sakura" },
            themes,
            npc_plate,
          },
        ],
        background_url: null,
        background_scaling: "smooth",
        background_focus: { x: 50, y: 50 },
        background_dim: "none",
      };
      return profile;
    };
    vi.stubGlobal("navigator", { languages: ["zh-CN"] });
    data.profile.mockImplementation(async (tag?: LanguageTag) =>
      schemeProfile(tag ?? "zh-CN"),
    );
    data.faq.mockResolvedValue(null);
    render();
    await loaded("zh-CN");
    const trigger = elements(page(render()), "button").find((element) =>
      String(element.props.className).includes("visitor-appearance-trigger"),
    );
    (trigger!.props.onClick as () => void)();
    const zhCnHtml = renderToStaticMarkup(page(render()));
    expect(zhCnHtml).toContain('<span lang="zh-CN">草原</span>');
    expect(zhCnHtml).toContain('<span lang="zh-CN">黄昏</span>');
    expect(zhCnHtml).toContain('<span lang="zh-CN">海岸</span>');
    expect(zhCnHtml).toContain('<span lang="zh-CN">樱花</span>');
    expect(zhCnHtml).not.toContain("黃昏");
    expect(zhCnHtml).not.toContain("櫻花");
  });

  it.each(LANGUAGES)(
    "sends the selected $tag from the app to live chat",
    async ({ tag }) => {
      vi.stubGlobal("navigator", { languages: [tag] });
      data.profile.mockResolvedValue(languageProfile(tag, [tag]));
      data.faq.mockResolvedValue(null);
      const send = vi.fn<typeof fetch>(
        async () =>
          new Response(
            'event: complete\ndata: {"insufficient_evidence":true}\n\n',
          ),
      );
      vi.stubGlobal("fetch", send);
      render();
      await loaded(tag);
      render().onQuestionChange("A portfolio question?");
      render().onSubmit();
      await vi.waitFor(() => expect(render().pending).toBe(false));
      expect(send).toHaveBeenCalledTimes(1);
      expect(send.mock.calls[0]?.[0]).toBe("/api/public/chat/stream");
      expect(
        JSON.parse((send.mock.calls[0]?.[1] as RequestInit).body as string)
          .locale,
      ).toBe(tag);
      expect(render().turns.every((turn) => turn.locale === tag)).toBe(true);
    },
  );

  it.each(LANGUAGES)(
    "uses approved FAQ content, chrome non-answers and empty/error states in $tag",
    async ({ tag }) => {
      vi.stubGlobal("navigator", { languages: [tag] });
      data.profile.mockResolvedValue(languageProfile(tag, [tag]));
      data.status.mockResolvedValue({ chat_available: false });
      const question = `${tag} approved question`;
      data.faq.mockResolvedValue({
        bundle_id: "fixture-bundle",
        locale: tag,
        entries: [
          {
            question,
            variants: [],
            answer_markdown: `${tag} published answer`,
            citations: [],
          },
        ],
      });
      render();
      await loaded(tag);
      await vi.waitFor(() => expect(render().offlineFaqAvailable).toBe(true));
      render().onSelectSuggestion(question);
      expect(render().turns.at(-1)?.locale).toBe(tag);
      const answered = renderToStaticMarkup(<VisitorPage {...render()} />);
      expect(answered).toContain(
        `<p lang="${tag}">${tag} published answer</p>`,
      );
      render().onQuestionChange("Unapproved question");
      render().onSubmit();
      const noMatch = renderToStaticMarkup(<VisitorPage {...render()} />);
      expect(noMatch).toContain(
        `<p lang="${messageLocale(tag)}">${messages[tag].offlineFaqNoMatch}</p>`,
      );
      const unavailable = renderToStaticMarkup(
        <VisitorPage {...render()} profile={null} profileError />,
      );
      expect(unavailable).toContain(messages[tag].profileUnavailable);
      expect(unavailable).toContain(messages[tag].retryProfile);
      expect(unavailable).not.toContain(messages[tag].profileLoading);
      expect(unavailable).not.toContain(messages[tag].noProjects);
      expect(unavailable).not.toContain("visitor-language-switcher");
      // Nothing can be asked without a portfolio: one message, no contradictions.
      expect(unavailable).not.toContain(messages[tag].dialogueFaq);
      expect(unavailable).not.toContain(messages[tag].statusUnavailable);
      expect(unavailable).not.toContain(messages[tag].visitorWelcomeText);
      expect(unavailable).not.toContain("visitor-suggestions");
      expect(unavailable).not.toContain("<textarea");
      expect(unavailable).not.toContain("visitor-stage__character");
    },
  );

  it.each(LANGUAGES)(
    "preserves $tag content while chrome follows a different selection",
    ({ tag }) => {
      const selected = LANGUAGES.find((entry) => entry.tag !== tag)!.tag;
      hooks.cursor = 0;
      const markup = renderToStaticMarkup(
        <VisitorConversation
          chatAvailable
          locale={selected}
          pending={false}
          onRetry={vi.fn()}
          turns={[
            {
              id: "answer",
              role: "assistant",
              locale: tag,
              content: `${tag} answer`,
              suggestedQuestions: [`${tag} question`],
            },
            {
              id: "error",
              role: "assistant",
              locale: tag,
              content: "ignored",
              contentKey: "genericError",
            },
          ]}
        />,
      );
      expect(markup).toContain(`<p lang="${tag}">${tag} answer</p>`);
      expect(markup).toContain(
        `<button class="px-chip" data-suggestion-action="ask" lang="${tag}" type="button">${tag} question</button>`,
      );
      expect(markup).toContain(
        `<p lang="${messageLocale(selected)}">${messages[selected].genericError}</p>`,
      );
    },
  );

  it("keeps the verified static avatar across a pending or failed language change and updates on retry", async () => {
    document.documentElement.dataset.staticExport = "true";
    vi.stubGlobal("navigator", { languages: ["en"] });
    const profile = (tag: LanguageTag, hash: string) => {
      const value = languageProfile(tag, ["en", "zh-TW"]);
      value.character.asset_url = `./character.png?v=${hash.repeat(64)}`;
      return value;
    };
    const original = profile("en", "a");
    const replacement = profile("zh-TW", "b");
    let failSwitch!: (error: Error) => void;
    data.profile
      .mockResolvedValueOnce(original)
      .mockImplementationOnce(
        () =>
          new Promise((_, reject) => {
            failSwitch = reject;
          }),
      )
      .mockResolvedValueOnce(replacement);
    data.status.mockResolvedValue({ chat_available: false });
    data.faq.mockResolvedValue({
      bundle_id: "fixture-bundle",
      locale: "en",
      entries: [
        {
          question: "Example?",
          variants: [],
          answer_markdown: "An answer.",
          citations: [],
        },
      ],
    });
    render();
    await loaded("en");
    await vi.waitFor(() => expect(render().offlineFaqAvailable).toBe(true));
    render().onSelectSuggestion("Example?");
    const checkAvatar = (url: string) => {
      const html = renderToStaticMarkup(<VisitorPage {...render()} />);
      expect(html).toContain("An answer.");
      expect(html).toContain(`src="${url}"`);
      expect(html).not.toContain('src="./character.png"');
      expect(html).not.toContain('src="/api/public/character.png');
    };
    render().onLocaleChange("zh-TW");
    render();
    expect(render().profile).toBeNull();
    checkAvatar(original.character.asset_url);
    failSwitch(new Error("unavailable"));
    await vi.waitFor(() => expect(render().profileError).toBe(true));
    checkAvatar(original.character.asset_url);
    render().onRetryProfile();
    await loaded("zh-TW");
    checkAvatar(replacement.character.asset_url);
  });

  it("keeps the language switcher mounted and restores focus to the chosen language button after switching", async () => {
    const supported: LanguageTag[] = ["zh-TW", "en"];
    let resolveNextProfile!: (
      value: ReturnType<typeof languageProfile>,
    ) => void;
    data.profile
      .mockResolvedValueOnce(languageProfile("zh-TW", supported))
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveNextProfile = resolve;
          }),
      );
    data.faq.mockResolvedValue(null);
    vi.stubGlobal("navigator", { languages: ["zh-TW"] });

    render();
    await loaded("zh-TW");

    // Start switching from zh-TW to en while the en profile is still loading.
    const initialTree = page(render());
    const nav = elements(initialTree, "nav").find(
      (element) => element.props.className === "visitor-language-switcher",
    );
    const englishButton = elements(nav, "button").find(
      (button) => button.props["data-locale-tag"] === "en",
    );
    expect(englishButton).toBeDefined();

    // Trigger locale switch via onLocaleChange; while loading, availableLocales stays populated.
    render().onLocaleChange("en");
    render();
    const loadingProps = render();
    expect(loadingProps.profile).toBeNull();
    expect(loadingProps.availableLocales?.map(({ tag }) => tag)).toEqual(
      supported,
    );
    const loadingHtml = renderToStaticMarkup(<VisitorPage {...loadingProps} />);
    expect(loadingHtml).toContain('class="visitor-language-switcher"');
    expect(loadingHtml).toContain('data-locale-tag="en"');

    // Finish loading the English profile.
    resolveNextProfile(languageProfile("en", supported));
    await loaded("en");
  });

  it("keeps all language buttons, defers preference storage, and recovers after a 503 locale switch", async () => {
    const supported: LanguageTag[] = ["zh-TW", "zh-CN", "en"];
    vi.stubGlobal("navigator", { languages: ["zh-TW"] });
    let failEnglish = true;
    data.profile.mockImplementation(async (tag?: LanguageTag) => {
      if (tag === "en" && failEnglish) throw new Error("profile unavailable");
      return languageProfile(tag ?? "zh-TW", supported);
    });
    data.faq.mockResolvedValue(null);

    render();
    await loaded("zh-TW");
    expect(storage.setItem).not.toHaveBeenCalled();

    // Switch to English -> 503 failure.
    render().onLocaleChange("en");
    await vi.waitFor(() => {
      const props = render();
      expect(props.profileError).toBe(true);
      expect(props.locale).toBe("en");
    });

    // Preference must NOT be stored for the failed locale.
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(stored.get("reponpc.locale")).toBeUndefined();

    // All three language buttons stay available so the visitor can switch back.
    const failedProps = render();
    expect(failedProps.availableLocales?.map(({ tag }) => tag)).toEqual(
      supported,
    );
    const failedHtml = renderToStaticMarkup(<VisitorPage {...failedProps} />);
    expect(failedHtml).toContain('data-locale-tag="zh-TW"');
    expect(failedHtml).toContain('data-locale-tag="zh-CN"');
    expect(failedHtml).toContain('data-locale-tag="en"');
    // Projects dialog shows error + retry without mixing loading or empty project state.
    const dialogMarkup =
      failedHtml.match(/<dialog[\s\S]*?<\/dialog>/)?.[0] ?? "";
    expect(dialogMarkup).toContain(messages.en.profileUnavailable);
    expect(dialogMarkup).toContain(messages.en.retryProfile);
    expect(dialogMarkup).not.toContain(messages.en.profileLoading);
    expect(dialogMarkup).not.toContain(messages.en.noProjects);

    // Switch back to Traditional Chinese -> succeeds and persists zh-TW.
    render().onLocaleChange("zh-TW");
    await loaded("zh-TW");
    expect(render().profileError).toBe(false);
    expect(stored.get("reponpc.locale")).toBe("zh-TW");

    // Retrying English after recovery succeeds and persists en.
    failEnglish = false;
    render().onLocaleChange("en");
    await loaded("en");
    expect(stored.get("reponpc.locale")).toBe("en");
  });

  it("respects user-moved focus when a slow locale switch finishes", async () => {
    const supported: LanguageTag[] = ["zh-TW", "en"];
    let resolveEnglish!: (value: ReturnType<typeof languageProfile>) => void;
    data.profile
      .mockResolvedValueOnce(languageProfile("zh-TW", supported))
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveEnglish = resolve;
          }),
      );
    data.faq.mockResolvedValue(null);
    vi.stubGlobal("navigator", { languages: ["zh-TW"] });

    const body = {} as HTMLElement;
    const html = { lang: "zh-TW", dataset: {} } as unknown as HTMLElement;
    const focusEn = vi.fn();
    const focusZhTw = vi.fn();
    const enButton = { focus: focusEn, isConnected: true };
    const zhTwButton = { focus: focusZhTw, isConnected: true };
    const appearanceButton = { focus: vi.fn(), isConnected: true };
    const docListeners = new Map<string, Set<(event: FocusEvent) => void>>();
    const doc = {
      documentElement: html,
      body,
      activeElement: enButton as unknown as Element,
      addEventListener: (
        type: string,
        listener: (event: FocusEvent) => void,
      ) => {
        if (!docListeners.has(type)) docListeners.set(type, new Set());
        docListeners.get(type)!.add(listener);
      },
      removeEventListener: (
        type: string,
        listener: (event: FocusEvent) => void,
      ) => {
        docListeners.get(type)?.delete(listener);
      },
    };
    vi.stubGlobal("document", doc);

    render();
    await loaded("zh-TW");

    // Mount VisitorPage to exercise its locale focus effects with controlled refs.
    const pageHooksStart = hooks.cursor;
    const pageProps = render();
    const tree = page(pageProps);
    const nav = elements(tree, "nav").find(
      (element) => element.props.className === "visitor-language-switcher",
    );
    const navRef = nav?.props.ref as {
      current: { querySelector: (selector: string) => unknown } | null;
    };
    navRef.current = {
      querySelector: (selector: string) =>
        selector === 'button[data-locale-tag="en"]'
          ? enButton
          : selector === 'button[data-locale-tag="zh-TW"]'
            ? zhTwButton
            : null,
    };
    const englishBtn = elements(nav, "button").find(
      (button) => button.props["data-locale-tag"] === "en",
    );
    const zhTwBtn = elements(nav, "button").find(
      (button) => button.props["data-locale-tag"] === "zh-TW",
    );
    (englishBtn!.props.onClick as () => void)();

    // Re-run VisitorPage while loading, then simulate user moving focus to Appearance button.
    const runPage = (props: PageProps) => {
      hooks.cursor = pageHooksStart;
      hooks.effects = [];
      const rendered = VisitorPage(props);
      for (const effect of hooks.effects.splice(0)) {
        const cleanup = effect();
        if (typeof cleanup === "function") cleanups.push(cleanup as () => void);
      }
      return rendered;
    };
    runPage(render());
    doc.activeElement = appearanceButton as unknown as Element;
    for (const listener of docListeners.get("focusin") ?? []) {
      listener({ target: appearanceButton } as unknown as FocusEvent);
    }

    // Slow English profile finishes: focus must NOT be pulled back to the language button.
    resolveEnglish(languageProfile("en", supported));
    await loaded("en");
    runPage(render());
    expect(focusEn).not.toHaveBeenCalled();

    // If focus was genuinely lost (dropped to body) during a switch, focus IS recovered to the target language button.
    data.profile.mockResolvedValueOnce(languageProfile("zh-TW", supported));
    (zhTwBtn!.props.onClick as () => void)();
    doc.activeElement = body;
    runPage(render());
    expect(focusZhTw).toHaveBeenCalledTimes(1);
  });

  it.each([
    { source: "stored", failedLocale: "en" as LanguageTag },
    { source: "browser", failedLocale: "en" as LanguageTag },
    { source: "browser", failedLocale: "zh-CN" as LanguageTag },
  ])(
    "keeps aria-pressed, error locale, retry, switch-back and deferred storage consistent on initial $source $failedLocale 503 after zh-TW default",
    async ({ source, failedLocale }) => {
      const supported: LanguageTag[] = ["zh-TW", "zh-CN", "en"];
      document.documentElement.lang = "zh-TW";
      if (source === "stored") {
        stored.set("reponpc.locale", failedLocale);
        vi.stubGlobal("navigator", { languages: ["zh-TW"] });
      } else {
        vi.stubGlobal("navigator", { languages: [`${failedLocale}-x-pref`] });
      }

      let failTarget = true;
      data.profile.mockImplementation(async (tag?: LanguageTag) => {
        if (tag === failedLocale && failTarget)
          throw new Error("profile unavailable");
        return languageProfile(tag ?? "zh-TW", supported);
      });
      data.faq.mockResolvedValue(null);

      render();
      await vi.waitFor(() => {
        const props = render();
        expect(props.profileError).toBe(true);
        expect(props.locale).toBe(failedLocale);
      });

      // Switcher aria-pressed, document lang, and error copy all align with the failed locale.
      expect(document.documentElement.lang).toBe(failedLocale);
      expect(storage.setItem).not.toHaveBeenCalled();
      const failedProps = render();
      expect(failedProps.availableLocales?.map(({ tag }) => tag)).toEqual(
        supported,
      );
      const nav = elements(page(failedProps), "nav").find(
        (element) => element.props.className === "visitor-language-switcher",
      );
      const buttons = elements(nav, "button");
      expect(
        buttons.map((button) => [
          button.props["data-locale-tag"],
          button.props["aria-pressed"],
        ]),
      ).toEqual(supported.map((tag) => [tag, tag === failedLocale]));

      const failedHtml = renderToStaticMarkup(<VisitorPage {...failedProps} />);
      expect(failedHtml).toContain(messages[failedLocale].profileUnavailable);
      expect(failedHtml).toContain(messages[failedLocale].retryProfile);
      expect(failedHtml).toContain(messages[failedLocale].dialogueUnavailable);

      // Retrying directly re-requests the failed locale without prematurely writing storage.
      data.profile.mockClear();
      failedProps.onRetryProfile();
      render();
      await vi.waitFor(() => {
        const props = render();
        expect(data.profile).toHaveBeenCalledTimes(1);
        expect(data.profile.mock.calls[0]?.[0]).toBe(failedLocale);
        expect(props.profileError).toBe(true);
      });
      expect(render().locale).toBe(failedLocale);
      expect(storage.setItem).not.toHaveBeenCalled();

      // Switching back to default zh-TW waits for success before storing preference.
      let resolveZhTw!: (value: ReturnType<typeof languageProfile>) => void;
      data.profile.mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveZhTw = resolve;
          }),
      );
      render().onLocaleChange("zh-TW");
      render();
      expect(storage.setItem).not.toHaveBeenCalled();
      resolveZhTw(languageProfile("zh-TW", supported));
      await loaded("zh-TW");
      expect(render().profileError).toBe(false);
      expect(stored.get("reponpc.locale")).toBe("zh-TW");

      // Also verify initial-load retry recovery does not persist auto-detected browser preference.
      for (const cleanup of cleanups.splice(0)) cleanup();
      hooks.values = [];
      stored.clear();
      storage.setItem.mockClear();
      data.profile.mockReset();
      document.documentElement.lang = "zh-TW";
      if (source === "stored") stored.set("reponpc.locale", failedLocale);
      failTarget = true;
      data.profile.mockImplementation(async (tag?: LanguageTag) => {
        if (tag === failedLocale && failTarget)
          throw new Error("profile unavailable");
        return languageProfile(tag ?? "zh-TW", supported);
      });
      render();
      await vi.waitFor(() => expect(render().profileError).toBe(true));
      failTarget = false;
      data.profile.mockClear();
      render().onRetryProfile();
      await loaded(failedLocale);
      expect(data.profile.mock.calls.map(([tag]) => tag)).toEqual([
        failedLocale,
      ]);
      expect(storage.setItem).not.toHaveBeenCalled();
    },
  );

  it("remembers preference without clearing, refetching, or disrupting conversation when clicking the already-loaded language", async () => {
    const supported: LanguageTag[] = ["zh-TW", "zh-CN", "en"];
    document.documentElement.lang = "zh-TW";
    vi.stubGlobal("navigator", { languages: ["en-US"] });
    data.profile.mockImplementation(async (tag?: LanguageTag) =>
      languageProfile(tag ?? "zh-TW", supported),
    );
    data.faq.mockResolvedValue({
      bundle_id: "fixture-bundle",
      locale: "en",
      entries: [
        {
          question: "Approved question?",
          variants: [],
          answer_markdown: "Approved answer",
          citations: [],
        },
      ],
    });

    render();
    await loaded("en");
    await vi.waitFor(() =>
      expect(render().canAskSuggestion("Approved question?")).toBe(true),
    );
    expect(storage.setItem).not.toHaveBeenCalled();

    // Build active conversation turns and an unsent draft.
    render().onSelectSuggestion("Approved question?");
    render().onQuestionChange("Unsent draft question");
    expect(render().turns).toHaveLength(2);
    expect(render().question).toBe("Unsent draft question");

    const profileCallsBefore = data.profile.mock.calls.length;
    const faqCallsBefore = data.faq.mock.calls.length;

    // Clicking the already-loaded current language only stores preference.
    render().onLocaleChange("en");
    const afterProps = render();
    expect(storage.setItem).toHaveBeenCalledTimes(1);
    expect(storage.setItem).toHaveBeenLastCalledWith("reponpc.locale", "en");
    expect(data.profile.mock.calls.length).toBe(profileCallsBefore);
    expect(data.faq.mock.calls.length).toBe(faqCallsBefore);
    expect(afterProps.profile?.locale).toBe("en");
    expect(afterProps.profileError).toBe(false);
    expect(afterProps.turns).toHaveLength(2);
    expect(afterProps.question).toBe("Unsent draft question");
  });

  it("does not steal focus on slow profile failures and ignores stale or unmounted rejections", async () => {
    const supported: LanguageTag[] = ["zh-TW", "en"];
    const body = {} as HTMLElement;
    const html = { lang: "zh-TW", dataset: {} } as unknown as HTMLElement;
    const appearanceControl = { isConnected: true } as unknown as Element;
    const doc = {
      documentElement: html,
      body,
      activeElement: appearanceControl,
    };
    vi.stubGlobal("document", doc);
    vi.stubGlobal("navigator", { languages: ["zh-TW"] });

    let rejectFirstProfile!: (error: Error) => void;
    data.profile.mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          rejectFirstProfile = reject;
        }),
    );
    data.faq.mockResolvedValue(null);

    const focusProfileError = vi.fn();
    const initialProps = render();
    initialProps.profileErrorRef!.current = {
      focus: focusProfileError,
      isConnected: true,
    } as unknown as HTMLParagraphElement;

    // Slow profile fails while user has focus in the Appearance panel -> never steal focus.
    rejectFirstProfile(new Error("profile unavailable"));
    await vi.waitFor(() => expect(render().profileError).toBe(true));
    expect(focusProfileError).not.toHaveBeenCalled();
    expect(window.setTimeout).not.toHaveBeenCalled();

    // Superseded request rejecting late must be ignored, while newer request succeeds cleanly.
    let rejectSupersededProfile!: (error: Error) => void;
    let resolveCurrentProfile!: (
      value: ReturnType<typeof languageProfile>,
    ) => void;
    data.profile
      .mockImplementationOnce(
        () =>
          new Promise((_, reject) => {
            rejectSupersededProfile = reject;
          }),
      )
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveCurrentProfile = resolve;
          }),
      );
    render().onRetryProfile();
    render();
    render().onLocaleChange("en");
    render();
    doc.activeElement = body;
    rejectSupersededProfile(new Error("stale failure"));
    await Promise.resolve();
    render();
    expect(render().profileError).toBe(false);
    expect(focusProfileError).not.toHaveBeenCalled();
    resolveCurrentProfile(languageProfile("en", supported));
    await loaded("en");

    // Current profile failure with focus lost restores focus once.
    data.profile.mockRejectedValueOnce(new Error("profile unavailable"));
    doc.activeElement = body;
    render().onLocaleChange("zh-TW");
    await vi.waitFor(() => expect(render().profileError).toBe(true));
    expect(focusProfileError).toHaveBeenCalledTimes(1);

    // Unmounting while a slow profile request is pending suppresses late rejections and focus.
    let rejectAfterUnmountProfile!: (error: Error) => void;
    data.profile.mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          rejectAfterUnmountProfile = reject;
        }),
    );
    render().onLocaleChange("en");
    render();
    for (const cleanup of cleanups.splice(0)) cleanup();
    rejectAfterUnmountProfile(new Error("after unmount"));
    await Promise.resolve();
    expect(focusProfileError).toHaveBeenCalledTimes(1);
  });

  it("keeps touch-expanded citations from auto-scrolling away on 375x667 without keyboard focus", async () => {
    const supported: LanguageTag[] = ["zh-TW", "en"];
    vi.stubGlobal("navigator", { languages: ["en"] });
    data.profile.mockResolvedValue(languageProfile("en", supported));
    data.faq.mockResolvedValue({
      bundle_id: "fixture-bundle",
      locale: "en",
      entries: [
        {
          question: "Approved?",
          variants: [],
          answer_markdown: "Approved answer [S1]",
          citations: [
            {
              id: "S1",
              evidence_class: "REPOSITORY_FACT",
              repository: "owner/repo",
              commit_sha: "a".repeat(40),
              path: "README.md",
              start_line: 1,
              end_line: 3,
              title: "README",
              excerpt: "Summary",
              url: "https://github.com/owner/repo/blob/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/README.md#L1-L3",
            },
          ],
        },
      ],
    });

    const resizeCallbacks: (() => void)[] = [];
    class FakeResizeObserver {
      private callback: () => void;
      constructor(callback: () => void) {
        this.callback = callback;
        resizeCallbacks.push(callback);
      }
      observe() {}
      disconnect() {}
    }
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);

    const body = {} as HTMLElement;
    const html = { lang: "en", dataset: {} } as unknown as HTMLElement;
    vi.stubGlobal("document", {
      documentElement: html,
      body,
      activeElement: body as Element,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });

    render();
    await loaded("en");
    await vi.waitFor(() =>
      expect(render().canAskSuggestion("Approved?")).toBe(true),
    );
    render().onSelectSuggestion("Approved?");

    const pageHooksStart = hooks.cursor;
    const toggleListeners: ((event: Event) => void)[] = [];
    const openDetails: Element[] = [];
    const layout = {
      scrollTop: 0,
      scrollHeight: 700,
      clientWidth: 375,
      clientHeight: 607,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    };
    const scroll = {
      scrollTop: 0,
      scrollHeight: 500,
      clientWidth: 351,
      clientHeight: 500,
      closest: (selector: string) =>
        selector === ".visitor-layout" ? layout : null,
      contains: () => false,
      querySelectorAll: (selector: string) =>
        selector === "details.citations[open]" ? openDetails : [],
      addEventListener: (
        type: string,
        listener: (event: Event) => void,
        capture?: boolean,
      ) => {
        if (type === "toggle" && capture) toggleListeners.push(listener);
      },
      removeEventListener: vi.fn(),
    };

    const runPage = (props: PageProps) => {
      hooks.cursor = pageHooksStart;
      hooks.effects = [];
      const tree = VisitorPage(props);
      const scrollEl = elements(tree, "div").find(
        (element) => element.props.className === "visitor-log__scroll",
      );
      const scrollRef = scrollEl?.props.ref as { current: unknown };
      scrollRef.current = scroll;
      for (const effect of hooks.effects.splice(0)) {
        const cleanup = effect();
        if (typeof cleanup === "function") cleanups.push(cleanup as () => void);
      }
      return tree;
    };

    runPage(render());
    // Initial answer scrolls to bottom.
    expect(layout.scrollTop).toBe(700);

    // Case 1: Touch tap expands <details class="citations"> without moving focus; ResizeObserver runs before toggle.
    const citationDetails = {
      open: true,
      matches: (selector: string) => selector === "details.citations",
    } as unknown as Element & { open: boolean };
    openDetails.push(citationDetails);
    scroll.clientHeight = 760;
    scroll.scrollHeight = 760;
    layout.scrollHeight = 960;
    for (const notify of resizeCallbacks) notify();
    expect(layout.scrollTop).toBe(700);
    // Subsequent viewport height resize (e.g. mobile address bar) still does not auto-scroll away.
    layout.clientHeight = 640;
    for (const notify of resizeCallbacks) notify();
    expect(layout.scrollTop).toBe(700);

    // Case 2: Closing and re-opening via toggle event BEFORE ResizeObserver also pauses auto-follow.
    citationDetails.open = false;
    openDetails.length = 0;
    for (const listener of toggleListeners)
      listener({ target: citationDetails } as unknown as Event);
    // New turn restores auto-follow and scrolls to bottom.
    render().onSelectSuggestion("Approved?");
    layout.scrollHeight = 1100;
    runPage(render());
    expect(layout.scrollTop).toBe(1100);

    citationDetails.open = true;
    openDetails.push(citationDetails);
    for (const listener of toggleListeners)
      listener({ target: citationDetails } as unknown as Event);
    layout.scrollHeight = 1360;
    scroll.clientHeight = 1020;
    for (const notify of resizeCallbacks) notify();
    expect(layout.scrollTop).toBe(1100);
  });
});
