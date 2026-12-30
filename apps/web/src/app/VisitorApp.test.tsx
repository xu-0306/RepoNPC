import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VisitorApp } from "./VisitorApp";
import { VisitorPage } from "./VisitorPage";
import { followsNewestEntry } from "./visitorFocus";
import { VisitorConversation } from "./VisitorConversation";
import { messages } from "../i18n/messages";
import type { LanguageTag } from "../i18n/languages";
import { availableLocales, legacyTags } from "./siteLanguages.test-cases";
import type { PublicFaq, PublicProfile } from "./publicTypes";

// Follow the existing Node hook harness: exercise real handlers, SSE and page
// rendering while keeping browser effects separate from explicit test actions.
const hooks = vi.hoisted(() => ({
  values: [] as unknown[],
  cursor: 0,
  effects: [] as (() => unknown)[],
}));
vi.mock("react", async (importOriginal) => {
  const react = await importOriginal<typeof import("react")>();
  return {
    ...react,
    useEffect: (effect: () => unknown) => hooks.effects.push(effect),
    useCallback: (callback: unknown) => callback,
    useState: (initial: unknown) => {
      const index = hooks.cursor++;
      if (!(index in hooks.values))
        hooks.values[index] =
          typeof initial === "function" ? initial() : initial;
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
  };
});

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
  isStaticExport: () => false,
}));

const frame = (name: string, payload: object) =>
  `event: ${name}\ndata: ${JSON.stringify(payload)}\n\n`;
const reply = (
  text: string,
  insufficient: boolean,
  suggestions: string[] = [],
  kind?: unknown,
  answerLanguage?: LanguageTag,
) =>
  new Response(
    frame("metadata", {}) +
      frame("token", { delta: text }) +
      frame("complete", {
        insufficient_evidence: insufficient,
        suggested_questions: suggestions,
        no_match_kind: kind,
        answer_language: answerLanguage,
      }),
  );

const cleanups: (() => void)[] = [];
beforeEach(() => {
  hooks.values = [];
  hooks.cursor = 0;
  hooks.effects = [];
  vi.stubGlobal("window", {
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    matchMedia: () => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }),
    setTimeout: vi.fn(() => 1),
    clearTimeout: vi.fn(),
    localStorage: { getItem: () => null, removeItem: vi.fn() },
  });
  vi.stubGlobal("document", { documentElement: { lang: "", dataset: {} } });
});
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
  vi.unstubAllGlobals();
});

it("retains cited projects after six follow-ups without changing the displayed answer", async () => {
  const send = vi.fn().mockImplementation(
    async () =>
      new Response(
        frame("metadata", {}) +
          frame("token", { delta: "It has a reader and a writer. [S1]" }) +
          frame("citations", {
            items: [
              { id: "S1", repository: "sample/river-tools", url: "/source" },
            ],
          }) +
          frame("complete", { insufficient_evidence: false }),
      ),
  );
  vi.stubGlobal("fetch", send);
  const view = await app("en", []);
  for (let n = 0; n < 6; n += 1)
    await view.submit(n === 0 ? "Explain river-tools" : "How does it work?");
  await view.submit("What are its main parts?");
  const history = JSON.parse(send.mock.calls[6][1].body).history;
  expect(history).toHaveLength(10);
  expect(history[0].content).toBe("How does it work?");
  expect(history[9].content).toBe(
    "It has a reader and a writer. [S1]\n\nSources: sample/river-tools",
  );
  expect(view.render().turns.at(-1)?.content).toBe(
    "It has a reader and a writer. [S1]",
  );
});

function advanceCharacterTimer() {
  const [advance] = vi.mocked(window.setTimeout).mock.lastCall!;
  if (typeof advance !== "function") throw new Error("Missing character timer");
  advance();
}

async function app(
  locale: LanguageTag,
  suggestions: string[],
  faqQuestions: string[] = [],
  online = true,
  liveChatConfigured = true,
  statusResponse?: Promise<{ chat_available: boolean }>,
) {
  const profile: PublicProfile = {
    schema_version: 1,
    locale,
    available_locales: availableLocales(legacyTags),
    profile: {
      display_name: "Fixture owner",
      headline: "Headline",
      bio: "Bio",
      greeting: "Greeting",
      location: null,
      avatar_url: null,
      links: [],
    },
    repositories: [],
    suggested_questions: suggestions,
    character: {
      mode: "custom",
      asset_url: "/api/public/character.png",
      revision: 1,
      frame_duration_ms: 160,
      movement: "none",
    },
    index: { version: "fixture", built_at: "2026-10-19", repository_count: 0 },
  };
  const faq: PublicFaq = {
    bundle_id: "fixture",
    locale,
    entries: faqQuestions.map((question, index) => ({
      entry_id: `faq-${index}`,
      question,
      variants: [],
      answer_markdown: "Approved answer",
      citations: [],
    })),
  };
  data.profile.mockResolvedValue(profile);
  data.faq.mockResolvedValue(faq);
  data.status.mockImplementation(
    () =>
      statusResponse ??
      Promise.resolve({
        chat_available: online,
        ...(liveChatConfigured ? {} : { live_chat_configured: false }),
      }),
  );
  const render = () => {
    hooks.cursor = 0;
    hooks.effects = [];
    return VisitorApp().props as Parameters<typeof VisitorPage>[0];
  };
  render().onLocaleChange(locale);
  render();
  for (const effect of hooks.effects.slice()) {
    const cleanup = effect();
    if (typeof cleanup === "function") cleanups.push(cleanup as () => void);
  }
  await vi.waitFor(() => expect(render().profile).toEqual(profile));
  const markup = () => renderToStaticMarkup(<VisitorPage {...render()} />);
  const submit = async (question: string) => {
    render().onQuestionChange(question);
    render().onSubmit();
    await vi.waitFor(() => expect(render().pending).toBe(false));
  };
  return { render, markup, submit };
}

it.each([true, false])(
  "shows a neutral state while checking chat before availability becomes %s",
  async (available) => {
    let resolve!: (result: { chat_available: boolean }) => void;
    const status = new Promise<{ chat_available: boolean }>((done) => {
      resolve = done;
    });
    const view = await app(
      "zh-TW",
      [],
      ["Fixture question"],
      true,
      true,
      status,
    );
    const copy = messages["zh-TW"];
    expect(view.markup()).toContain(copy.statusLoading);
    expect(view.markup()).not.toContain(copy.statusUnavailable);
    expect(view.markup()).not.toContain(copy.restingBadge);
    expect(view.markup()).not.toContain(
      `<span class="px-badge">${copy.statusAvailable}</span>`,
    );
    expect(view.render().offlineFaqAvailable).toBe(false);
    resolve({ chat_available: available });
    await vi.waitFor(() =>
      expect(view.markup()).toContain(
        available ? copy.statusReady : copy.statusUnavailable,
      ),
    );
    expect(view.markup()).not.toContain(copy.statusLoading);
    expect(view.render().offlineFaqAvailable).toBe(!available);
  },
);

describe("visitor no-match UX", () => {
  it.each([
    ["zh-TW", "這題不在介紹範圍內"],
    ["zh-CN", "这题不在介绍范围内"],
    ["en", "This site doesn’t cover this question"],
  ] as const)(
    "distinguishes success, temporary failure, absent information and a scope decline in %s",
    async (locale, outsideScope) => {
      const copy = messages[locale].processingStatus;
      const expected = [
        copy.complete,
        copy.unanswered,
        copy.notInPortfolio,
        outsideScope,
      ];
      expect(new Set(expected).size).toBe(4);
      const send = vi
        .fn()
        .mockResolvedValueOnce(reply("Synthetic result", false))
        .mockResolvedValueOnce(reply("Synthetic result", true, [], "temporary"))
        .mockResolvedValueOnce(
          reply("Synthetic result", true, [], "no_content"),
        )
        .mockResolvedValueOnce(
          reply("Synthetic result", true, [], "scope_declined"),
        );
      vi.stubGlobal("fetch", send);
      const view = await app(locale, []);
      for (const [index, status] of [
        "complete",
        "unanswered",
        "notInPortfolio",
        "outsideScope",
      ].entries()) {
        await view.submit("Synthetic input");
        expect(view.render().turns.at(-1)?.process?.status).toBe(status);
        const markup = renderToStaticMarkup(
          <VisitorConversation
            {...view.render()}
            turns={[view.render().turns.at(-1)!]}
          />,
        );
        expect(markup).toContain(
          `<p class="chat-process__status" role="status" aria-live="polite">${expected[index]}</p>`,
        );
        expect(markup.includes(`>${messages[locale].askAgain}</button>`)).toBe(
          status === "unanswered",
        );
        expect(markup).not.toContain(`>${messages[locale].retry}</button>`);
      }
    },
  );

  it.each(["zh-TW", "en"] as const)(
    "keeps exactly one page h1 on the non-preview visitor page in %s",
    async (locale) => {
      const view = await app(locale, ["Next?"]);
      const markup = view.markup();
      expect(markup.match(/<h1\b/g)).toHaveLength(1);
      expect(markup).toMatch(
        new RegExp(
          `<h1 id="[^"]+-dialogue-title" lang="${locale}">Greeting<\\/h1>`,
        ),
      );
      expect(markup.match(/<main\b/g)).toHaveLength(1);
      expect(markup).not.toContain('data-preview="true"');
    },
  );

  it.each(["zh-TW", "en"] as const)(
    "shows temporary copy and asks the same question again without no-match history in %s",
    async (locale) => {
      const text =
        locale === "zh-TW"
          ? "這次沒能整理出可靠的回答，請再問一次。"
          : "I couldn't put together a reliable answer this time. Please ask again.";
      const send = vi
        .fn()
        .mockResolvedValueOnce(reply(text, true, [], "temporary"))
        .mockResolvedValueOnce(reply("Answered", false));
      vi.stubGlobal("fetch", send);
      const view = await app(locale, ["Next?"]);
      await view.submit("Same question?");
      expect(send).toHaveBeenCalledTimes(1);
      expect(view.render().characterState).toBe("idle");
      expect(view.render().suggestions).toEqual(["Next?"]);
      expect(view.render().turns[1].suggestedQuestions).toEqual([]);
      expect(view.render().turns[1].contactLink).toBeUndefined();
      expect(view.render().turns[1].process?.status).toBe("unanswered");
      expect(view.markup()).toContain(
        `<p class="chat-process__status" role="status" aria-live="polite">${messages[locale].processingStatus.unanswered}</p>`,
      );
      expect(view.markup()).toContain(text.replaceAll("'", "&#x27;"));
      expect(view.markup()).toContain(
        `<button class="px-button px-button--secondary" type="button">${messages[locale].askAgain}</button>`,
      );
      expect(view.markup()).not.toContain('class="answer-suggestions"');
      const props = view.render();
      const conversation = VisitorConversation({ ...props });
      const assistant = conversation!.props.children[1];
      const button = assistant.props.children.find(
        (child: { type?: string } | null | false) =>
          child && child.type === "button",
      );
      button.props.onClick();
      await vi.waitFor(() => expect(view.render().pending).toBe(false));
      expect(send).toHaveBeenCalledTimes(2);
      expect(JSON.parse(send.mock.calls[1][1].body)).toEqual({
        message: "Same question?",
        locale,
        history: [],
      });
      expect(view.render().turns.at(-1)?.process?.status).toBe("complete");
      expect(view.render().characterState).toBe("talk");
      advanceCharacterTimer();
      expect(view.render().characterState).toBe("success");
      expect(view.markup()).toContain(
        `<p class="chat-process__status" role="status" aria-live="polite">${messages[locale].processingStatus.complete}</p>`,
      );
    },
  );

  it.each([
    "no_content",
    "UNKNOWN",
    "Temporary",
    "__proto__",
    null,
    1,
    {},
    ["temporary"],
    undefined,
  ])("accepts only exact kinds and treats %j as no_content", async (kind) => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(reply("No content", true, ["Next?"], kind)),
    );
    const view = await app("en", ["Next?"]);
    await view.submit("Question");
    expect(view.render().turns[1].noMatchKind).toBe("no_content");
    expect(view.render().turns[1].process?.status).toBe("notInPortfolio");
    expect(view.markup()).toContain(
      messages.en.processingStatus.notInPortfolio,
    );
    expect(view.render().turns[1].suggestedQuestions).toEqual(["Next?"]);
    expect(view.render().suggestions).toEqual([]);
    expect(view.render().characterState).toBe("idle");
    expect(view.markup()).not.toContain(messages.en.askAgain);
    expect(view.markup()).not.toContain(messages.en.retry);
  });

  it.each(["zh-TW", "en"] as const)(
    "keeps no-match idle, removes only latest duplicates, restores suggestions and excludes no-match history in %s",
    async (locale) => {
      const next = locale === "en" ? "Explore architecture?" : "探索架構？";
      const other = locale === "en" ? "Show the sources?" : "看看來源？";
      const send = vi
        .fn()
        .mockResolvedValueOnce(reply("No match", true, [next, next]))
        .mockResolvedValueOnce(reply("Answered", false))
        .mockResolvedValueOnce(reply("Another answer", false));
      vi.stubGlobal("fetch", send);
      const view = await app(locale, [next, next, other], [other, other]);
      expect(view.render().suggestions).toEqual([other, next]);
      await view.submit("Unsupported topic");
      expect(view.render().characterState).toBe("idle");
      expect(view.render().suggestions).toEqual([other]);
      expect(view.markup().match(/class="answer-suggestions"/g)).toHaveLength(
        1,
      );
      expect(
        view
          .markup()
          .split(
            `<button class="px-chip" data-suggestion-action="ask" lang="${locale}" type="button">${next}</button>`,
          ).length - 1,
      ).toBe(1);
      expect(view.markup()).toContain(
        `<h3 class="px-label">${messages[locale].suggested}</h3>`,
      );
      await view.submit("Supported topic");
      expect(JSON.parse(send.mock.calls[1][1].body).history).toEqual([]);
      expect(view.render().characterState).toBe("talk");
      advanceCharacterTimer();
      expect(view.render().characterState).toBe("success");
      expect(view.render().suggestions).toEqual([other, next]);
      expect(view.render().turns[1].suggestedQuestions).toEqual([next, next]);
      await view.submit("Follow up");
      expect(JSON.parse(send.mock.calls[2][1].body)).toEqual({
        message: "Follow up",
        locale,
        history: [
          { role: "user", content: "Supported topic" },
          { role: "assistant", content: "Answered" },
        ],
      });
    },
  );

  it.each(["zh-TW", "en"] as const)(
    "hides the empty suggestion section and restores it after an answer in %s",
    async (locale) => {
      const send = vi
        .fn()
        .mockResolvedValueOnce(reply("No match", true, ["Next?", "Next?"]))
        .mockResolvedValueOnce(reply("Answer", false));
      vi.stubGlobal("fetch", send);
      const view = await app(locale, ["Next?", "Next?"], ["Next?"]);
      await view.submit("No evidence");
      expect(view.render().suggestions).toEqual([]);
      expect(view.markup()).not.toContain('class="visitor-suggestions"');
      expect(view.markup()).not.toContain(
        `<h3 class="px-label">${messages[locale].suggested}</h3>`,
      );
      await view.submit("Found evidence");
      expect(view.render().suggestions).toEqual(["Next?"]);
      expect(view.markup()).toContain('class="visitor-suggestions"');
      expect(view.markup()).toContain(
        `<h3 class="px-label">${messages[locale].suggested}</h3>`,
      );
      expect(view.markup()).toContain('class="answer-suggestions"');
    },
  );

  it.each(["zh-TW", "en"] as const)(
    "disables resting input with zero FAQs and retains offline FAQ lookup and history when FAQs exist in %s",
    async (locale) => {
      const restingEmpty = await app(locale, [], [], false);
      expect(restingEmpty.render().askMode).toBe("live");
      expect(restingEmpty.render().offlineFaqAvailable).toBe(false);
      expect(restingEmpty.markup()).toMatch(/<textarea[^>]*disabled=""/);
      expect(restingEmpty.markup()).toMatch(
        /<button class="px-button px-button--primary" disabled="" type="submit">/,
      );
      await restingEmpty.submit("Unknown question");
      expect(restingEmpty.render().turns).toHaveLength(0);
      expect(restingEmpty.render().characterState).toBe("offline");
      hooks.values = [];
      const offline = await app(locale, [], ["Approved?"], false);
      await offline.submit("Unknown question");
      expect(offline.render().turns[1].content).toBe(
        messages[locale].offlineFaqNoMatch,
      );
      expect(offline.render().characterState).toBe("idle");
      await offline.submit("Approved?");
      expect(offline.render().characterState).toBe("success");
      advanceCharacterTimer();
      expect(offline.render().characterState).toBe("offline");
      hooks.values = [];
      const online = await app(locale, [], ["Approved?"]);
      online.render().onSelectSuggestion("Approved?");
      expect(online.render().characterState).toBe("success");
      const send = vi.fn().mockResolvedValue(reply("Live answer", false));
      vi.stubGlobal("fetch", send);
      await online.submit("Follow up");
      expect(JSON.parse(send.mock.calls[0][1].body).history).toEqual([
        { role: "user", content: "Approved?" },
        { role: "assistant", content: "Approved answer" },
      ]);
    },
  );
});

describe("a published site without live chat", () => {
  it.each(["zh-TW", "zh-CN", "en"] as const)(
    "offers only the approved questions, without a chat box, in %s",
    async (locale) => {
      const send = vi.fn();
      vi.stubGlobal("fetch", send);
      const approved =
        locale === "en" ? "Approved question?" : "已核准的問題？";
      const unapproved =
        locale === "en" ? "Unapproved question?" : "未核准的問題？";
      const view = await app(locale, [unapproved], [approved], false, false);
      const copy = messages[locale];
      expect(view.markup()).toContain(copy.dialogueAnswers);
      expect(view.markup()).toContain(copy.questionsTitle);
      expect(view.markup()).not.toContain("Greeting");
      expect(view.markup()).not.toContain(copy.visitorWelcomeText);
      expect(view.markup().indexOf(copy.clickOnlyNote)).toBeLessThan(
        view.markup().indexOf(approved),
      );
      expect(view.markup()).toContain(copy.statusNoLiveChat);
      expect(view.markup()).toContain(copy.clickOnlyNote);
      expect(view.markup()).not.toContain(copy.dialogueResting);
      expect(view.markup()).not.toContain(
        `<span class="px-badge">${copy.restingBadge}</span>`,
      );
      expect(view.render().characterState).toBe("offline");
      expect(view.markup()).toContain(`aria-label="${copy.npcResting}"`);
      expect(view.markup()).not.toContain(copy.recheckStatus);
      expect(view.markup()).not.toContain("<textarea");
      expect(view.markup()).not.toContain(unapproved);
      expect(view.render().canAskSuggestion(approved)).toBe(true);
      await view.submit("A free-form question");
      expect(view.render().turns).toHaveLength(0);
      view.render().onSelectSuggestion(approved);
      expect(view.markup()).toContain("Approved answer");
      expect(view.render().turns).toHaveLength(2);
      expect(view.render().characterState).toBe("success");
      advanceCharacterTimer();
      expect(view.render().characterState).toBe("offline");
      expect(send).not.toHaveBeenCalled();
    },
  );

  it.each(["zh-TW", "zh-CN", "en"] as const)(
    "shows only the work when no answer is approved in %s",
    async (locale) => {
      const view = await app(locale, ["Anything?"], [], false, false);
      const copy = messages[locale];
      expect(view.markup()).toContain(copy.noProjects);
      expect(view.markup()).not.toContain(copy.dialogueShowcase);
      view.render().profile!.repositories.push({
        slug: "owner/project",
        summary: "A small tool",
        role: "Author",
        tags: [],
        demo_url: null,
      });
      expect(view.render().askMode).toBe("showcase");
      expect(view.markup()).toContain(copy.statusNoLiveChat);
      expect(view.markup()).toContain(copy.dialogueAvailable);
      expect(view.markup()).not.toContain("Greeting");
      expect(view.markup()).not.toContain(copy.clickOnlyNote);
      expect(view.markup()).toContain(copy.dialogueShowcase);
      expect(view.markup()).toContain(
        'href="https://github.com/owner/project"',
      );
      expect(view.markup()).toContain(copy.githubLink);
      expect(view.markup()).not.toContain(copy.chatTitle);
      expect(view.markup()).not.toContain("Anything?");
      expect(view.markup()).not.toContain("<textarea");
      expect(view.markup()).not.toContain(
        `<span class="px-badge">${copy.restingBadge}</span>`,
      );
      expect(view.render().characterState).toBe("offline");
      expect(view.markup()).toContain(`aria-label="${copy.npcResting}"`);
      expect(view.markup()).toContain("--character-row-offset-y:-384px");
      expect(view.markup()).toContain("--character-animation-duration:3200ms");
    },
  );

  it("keeps the top visible without turns and follows newest entries once a conversation exists", () => {
    const layout = { scrollTop: 300 };
    const log = { scrollTop: 500, closest: () => layout as HTMLElement };
    expect(followsNewestEntry("live", log, true)).toBe(true);
    expect(followsNewestEntry("answers", log, true)).toBe(true);
    expect([log.scrollTop, layout.scrollTop]).toEqual([500, 300]);
    expect(followsNewestEntry("live", log, false)).toBe(false);
    expect([log.scrollTop, layout.scrollTop]).toEqual([0, 0]);
    log.scrollTop = 500;
    layout.scrollTop = 300;
    expect(followsNewestEntry("answers", log, false)).toBe(false);
    expect([log.scrollTop, layout.scrollTop]).toEqual([0, 0]);
    log.scrollTop = 500;
    layout.scrollTop = 300;
    expect(followsNewestEntry("showcase", log, false)).toBe(false);
    expect([log.scrollTop, layout.scrollTop]).toEqual([0, 0]);
  });

  it("keeps the chat box disabled when live chat is resting with zero FAQs", async () => {
    const view = await app("en", [], [], false);
    expect(view.render().askMode).toBe("live");
    expect(view.render().offlineFaqAvailable).toBe(false);
    expect(view.markup()).toMatch(/<textarea[^>]*disabled=""/);
    expect(view.markup()).toContain(messages.en.restingBadge);
  });
});

describe("resting approved questions", () => {
  it.each(["zh-TW", "en"] as const)(
    "shows an admitted FAQ question enabled in %s",
    async (locale) => {
      const approved =
        locale === "zh-TW" ? "這個專案做什麼？" : "What does this project do?";
      const view = await app(locale, [], [approved], false);
      const block = view
        .markup()
        .match(/<div class="visitor-resting-faq">([\s\S]*?)<\/div>/)?.[1];
      expect(block).toContain(messages[locale].dialogueFaqLabel);
      expect(block).toContain(`type="button">${approved}</button>`);
      expect(block).not.toContain("disabled");
    },
  );

  it.each(["zh-TW", "en"] as const)(
    "omits non-FAQ suggestions from the approved block in %s",
    async (locale) => {
      const approved =
        locale === "zh-TW" ? "已核准的問題？" : "An approved question?";
      const unapproved =
        locale === "zh-TW" ? "未核准的問題？" : "An unapproved question?";
      const view = await app(locale, [unapproved], [approved], false);
      const block = view
        .markup()
        .match(/<div class="visitor-resting-faq">([\s\S]*?)<\/div>/)?.[1];
      expect(block).toContain(approved);
      expect(block).not.toContain(unapproved);
    },
  );

  it.each(["zh-TW", "en"] as const)(
    "hides the whole approved block when no suggestion qualifies in %s",
    async (locale) => {
      const view = await app(locale, ["Not an approved FAQ?"], [], false);
      expect(view.markup()).not.toContain('class="visitor-resting-faq"');
      expect(view.markup()).not.toContain(messages[locale].dialogueFaqLabel);
    },
  );
});

describe("locale changes in conversation history", () => {
  it.each(["zh-TW", "en"] as const)(
    "localizes app-owned offline non-answers with suggestions in %s",
    async (locale) => {
      const view = await app(locale, [], ["Approved?"], false);
      await view.submit("Unknown question");
      const next = locale === "zh-TW" ? "en" : "zh-TW";
      view.render().onLocaleChange(next);
      expect(view.markup()).toContain(messages[next].offlineFaqNoMatch);
      expect(view.markup()).not.toContain(messages[locale].offlineFaqNoMatch);
      expect(view.render().turns[0].content).toBe("Unknown question");
    },
  );

  it.each(["zh-TW", "zh-CN", "en"] as const)(
    "blocks offline submission when resting has zero FAQs in %s",
    async (locale) => {
      const view = await app(locale, ["Draft prompt?"], [], false);
      expect(view.render().offlineFaqAvailable).toBe(false);
      await view.submit("Unknown question");
      expect(view.render().turns).toHaveLength(0);
      expect(view.markup()).toContain(
        messages[locale].suggestionActionUnavailable,
      );
      expect(view.markup()).not.toContain(
        messages[locale].suggestionActionFill,
      );
      expect(view.markup()).toContain('data-suggestion-action="unavailable"');
    },
  );

  it.each(["zh-TW", "en"] as const)(
    "localizes the app-owned failure message in %s",
    async (locale) => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockRejectedValue(new Error("Fixture failure")),
      );
      const view = await app(locale, []);
      await view.submit("Question before failure");
      const next = locale === "zh-TW" ? "en" : "zh-TW";
      view.render().onLocaleChange(next);
      expect(view.markup()).toContain(messages[next].genericError);
      expect(view.markup()).not.toContain(messages[locale].genericError);
    },
  );

  it.each(["zh-TW", "en"] as const)(
    "localizes the app-owned cancellation message in %s",
    async (locale) => {
      vi.stubGlobal(
        "fetch",
        vi.fn(() => new Promise<Response>(() => undefined)),
      );
      const view = await app(locale, []);
      view.render().onQuestionChange("Question to cancel");
      view.render().onSubmit();
      expect(view.render().pending).toBe(true);
      view.render().onCancel?.();
      const next = locale === "zh-TW" ? "en" : "zh-TW";
      view.render().onLocaleChange(next);
      expect(view.markup()).toContain(messages[next].processingCancelled);
      expect(view.markup()).not.toContain(messages[locale].processingCancelled);
      expect(view.render().pending).toBe(false);
    },
  );

  it("preserves actual NPC content even when it equals an app-owned message", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(reply(messages["zh-TW"].genericError, false)),
    );
    const view = await app("zh-TW", []);
    await view.submit("保留實際對話");
    view.render().onLocaleChange("en");
    expect(view.markup()).toContain(messages["zh-TW"].genericError);
    expect(view.markup()).not.toContain(messages.en.genericError);
    expect(view.render().turns[0].content).toBe("保留實際對話");
  });
});

it("marks a live answer with its language and renders only supported inline markers", async () => {
  const text =
    "**Check** `python <skill-dir>/check.py`\nRead <path>. a < b > c. `unmatched **marker";
  const send = vi
    .fn()
    .mockImplementation(async () => reply(text, false, [], undefined, "en"));
  vi.stubGlobal("fetch", send);
  const view = await app("zh-TW", []);
  await view.submit("How do I check the files?");
  const markup = view.markup();
  expect(markup).toContain('<div class="turn__body" lang="en">');
  expect(markup).toContain("<strong>Check</strong>");
  expect(markup).toContain("<code>python &lt;skill-dir&gt;/check.py</code>");
  expect(markup).toContain("&lt;path&gt;. a &lt; b &gt; c.");
  expect(markup).toContain("`unmatched **marker");
  expect(markup).not.toContain("<skill-dir>");
});

it.each(["zh-TW", "en"] as const)(
  "hints once after two consecutive temporary failures on the same question in %s",
  async (locale) => {
    const suggestions = [
      "Question A?",
      "Question B?",
      "Question C?",
      "Question D?",
    ];
    const send = vi
      .fn()
      .mockImplementation(async () =>
        reply(
          "Temporary unavailable.",
          true,
          ["Ignore suggestions from a temporary response"],
          "temporary",
        ),
      );
    vi.stubGlobal("fetch", send);
    const view = await app(locale, suggestions);
    const hint = messages[locale].rephraseQuestion;
    await view.submit("Try this question?");
    expect(view.markup()).not.toContain(hint);
    expect(view.render().turns.at(-1)?.suggestedQuestions).toEqual([]);
    await view.submit("A different question?");
    expect(view.markup()).not.toContain(hint);
    await view.submit("Try this question?");
    expect(view.markup()).not.toContain(hint);
    await view.submit("Try this question?");
    expect(view.markup().split(hint)).toHaveLength(2);
    expect(view.render().turns.at(-1)?.suggestedQuestions).toEqual(
      suggestions.slice(0, 3),
    );
    await view.submit("Try this question?");
    expect(view.markup().split(hint)).toHaveLength(2);
    expect(send).toHaveBeenCalledTimes(5);
  },
);

it("renders only GitHub project links for a scope decline", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () =>
        new Response(
          frame("metadata", {}) +
            frame("token", { delta: "See GitHub for code details." }) +
            frame("complete", {
              insufficient_evidence: true,
              no_match_kind: "scope_declined",
              answer_language: "en",
              suggested_questions: ["What does the project do?"],
              project_links: [
                {
                  label: "sample/river-tools",
                  url: "https://github.com/sample/river-tools",
                },
                {
                  label: "sample/tide-clock",
                  url: "https://github.com/sample/tide-clock",
                },
                { label: "Unsafe link", url: "https://invalid.example/a/b" },
              ],
            }),
        ),
    ),
  );
  const view = await app("zh-TW", []);
  await view.submit("Paste the code.");
  const markup = view.markup();
  expect(markup).toContain('<div class="turn__body" lang="en">');
  expect(markup).toContain("See GitHub for code details.");
  expect(markup).toContain(
    'href="https://github.com/sample/river-tools" rel="noopener noreferrer"',
  );
  expect(markup).toContain(
    'href="https://github.com/sample/tide-clock" rel="noopener noreferrer"',
  );
  expect(markup).toContain("What does the project do?");
  expect(markup).not.toContain("Unsafe link");
});

it("displays the server's invitation and suggestions for a decline without project links", async () => {
  const answer =
    "This site only answers questions about the portfolio owner's projects. Ask me what one of these projects does.";
  const suggestion = "Who is the project for?";
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => reply(answer, true, [suggestion], "scope_declined")),
  );
  const view = await app("en", []);
  await view.submit("How far away is Jupiter?");
  const turn = view.render().turns.at(-1)!;
  expect(turn.process?.status).toBe("outsideScope");
  expect(turn.projectLinks).toBeUndefined();
  const markup = view.markup();
  expect(markup).toContain("Ask me what one of these projects does.");
  expect(markup).toContain(suggestion);
  expect(markup).not.toContain("See GitHub for code details.");
});

describe("visitor UI gap regressions", () => {
  it.each([
    [0, "showcase"],
    [1, "answers"],
    [8, "answers"],
    [9, "answers"],
    [10, "answers"],
  ] as const)(
    "exposes all %i approved questions in pure Q&A mode without an input box",
    async (count, expectedMode) => {
      for (const locale of ["zh-TW", "en"] as const) {
        hooks.values = [];
        const questions = Array.from(
          { length: count },
          (_, index) => `Approved Q${index + 1} (${locale})?`,
        );
        const view = await app(locale, [], questions, false, false);
        expect(view.render().askMode).toBe(expectedMode);
        const markup = view.markup();
        expect(markup).not.toContain("<textarea");
        if (count === 0) {
          expect(markup).not.toContain("visitor-suggestions");
          continue;
        }
        const suggestionButtons = markup.match(
          /data-suggestion-action="approved"/g,
        );
        expect(suggestionButtons).toHaveLength(count);
        for (const question of questions) {
          expect(markup).toContain(question);
        }
        const lastQuestion = questions[count - 1]!;
        view.render().onSelectSuggestion(lastQuestion);
        expect(view.render().turns.at(-2)?.content).toBe(lastQuestion);
        expect(view.render().turns.at(-1)?.content).toBe("Approved answer");
      }
    },
  );

  it("retains the 8-question curated cap in live chat mode", async () => {
    const questions = Array.from({ length: 10 }, (_, i) => `Live Q${i + 1}?`);
    const view = await app("en", questions, [], true, true);
    expect(view.render().askMode).toBe("live");
    const markup = view.markup();
    expect(markup.match(/data-suggestion-action="fill"/g)).toHaveLength(8);
    expect(markup).not.toContain("Live Q9?");
    expect(markup).not.toContain("Live Q10?");
  });

  it.each(["zh-TW", "en"] as const)(
    "distinguishes approved, fill-in, and direct follow-up suggestion actions while preserving behavior in %s",
    async (locale) => {
      const send = vi
        .fn()
        .mockResolvedValueOnce(
          reply("First reply", true, ["Follow up now?"], "no_content"),
        )
        .mockResolvedValueOnce(reply("Second reply", false));
      vi.stubGlobal("fetch", send);
      const copy = messages[locale];
      const view = await app(
        locale,
        ["Draft prompt?"],
        ["Approved FAQ?"],
        true,
        true,
      );
      const initialMarkup = view.markup();
      expect(initialMarkup).toContain(copy.suggestionActionApproved);
      expect(initialMarkup).toContain(copy.suggestionActionFill);
      expect(initialMarkup).toContain(
        `class="px-chip" data-suggestion-action="approved"`,
      );
      expect(initialMarkup).toContain(
        `class="px-chip" data-suggestion-action="fill"`,
      );

      // Approved chip displays its answer immediately without calling fetch.
      view.render().onSelectSuggestion("Approved FAQ?");
      expect(send).not.toHaveBeenCalled();
      expect(view.render().turns.at(-1)?.content).toBe("Approved answer");

      // General suggestion chip fills the input without calling fetch.
      view.render().onSelectSuggestion("Draft prompt?");
      expect(send).not.toHaveBeenCalled();
      expect(view.render().question).toBe("Draft prompt?");
      expect(view.render().characterState).toBe("listen");

      // Submitting and clicking an in-turn follow-up sends a second chat request.
      await view.submit("Ask live?");
      expect(send).toHaveBeenCalledTimes(1);
      const afterReplyMarkup = view.markup();
      expect(afterReplyMarkup).toContain(copy.suggestionActionAsk);
      expect(afterReplyMarkup).toContain(
        `class="px-chip" data-suggestion-action="ask"`,
      );
      view.render().onRetry("Follow up now?");
      await vi.waitFor(() => expect(view.render().pending).toBe(false));
      expect(send).toHaveBeenCalledTimes(2);
    },
  );

  it("preserves visible static Q&A turns with original-language label across locale switches", async () => {
    const view = await app("zh-TW", [], ["繁中核准題？"], false, false);
    view.render().onSelectSuggestion("繁中核准題？");
    expect(view.render().turns).toHaveLength(2);

    // Switch to English: previously read Q&A remains visible and labeled.
    view.render().onLocaleChange("en");
    expect(view.render().turns).toHaveLength(2);
    const englishMarkup = view.markup();
    expect(englishMarkup).toContain("繁中核准題？");
    expect(englishMarkup).toContain("Approved answer");
    expect(englishMarkup).toContain(
      messages.en.turnOriginalLanguage("繁體中文"),
    );

    // Switch back to Traditional Chinese: turns remain intact without redundant label.
    view.render().onLocaleChange("zh-TW");
    expect(view.render().turns).toHaveLength(2);
    const zhMarkup = view.markup();
    expect(zhMarkup).toContain("繁中核准題？");
    expect(zhMarkup).not.toContain('class="turn__origin-lang px-meta"');
  });

  it.each(["zh-TW", "en"] as const)(
    "omits available status badge on profile load failure and uses honest resting/online copy in %s",
    async (locale) => {
      const copy = messages[locale];
      const online = await app(locale, ["A suggestion?"], [], true, true);
      expect(online.markup()).toContain(copy.visitorWelcomeText);
      expect(online.markup()).not.toContain("從下方問題開始");
      expect(online.markup()).not.toContain("Choose a question below");

      // Profile error even while chat status reports available: no "Available" badge.
      const failedMarkup = renderToStaticMarkup(
        <VisitorPage
          {...online.render()}
          chatAvailable
          chatStatusLoading={false}
          profile={null}
          profileError
        />,
      );
      expect(failedMarkup).toContain(copy.profileUnavailable);
      expect(failedMarkup).toContain(copy.dialogueUnavailable);
      expect(failedMarkup).toContain(copy.retryProfile);
      expect(failedMarkup).not.toContain(
        `<span class="px-badge">${copy.statusAvailable}</span>`,
      );
      expect(failedMarkup).not.toContain(copy.dialogueAvailable);

      // Resting with approved FAQ: explains approved Q&A scope instead of inviting free-form chat.
      hooks.values = [];
      const restingWithFaq = await app(locale, [], ["Approved?"], false, true);
      const restingFaqMarkup = restingWithFaq.markup();
      expect(restingFaqMarkup).toContain(copy.dialogueFaq);
      expect(restingFaqMarkup).toContain(
        copy.visitorWelcomeRestingFaq.replaceAll("&", "&amp;"),
      );
      expect(restingFaqMarkup).not.toContain(copy.visitorWelcomeText);
      expect(restingFaqMarkup).toContain(
        copy.inputPlaceholderRestingFaq.replaceAll("&", "&amp;"),
      );

      // Resting without approved FAQ: does not promise FAQ lookup or free-form chat.
      hooks.values = [];
      const restingNoFaq = await app(locale, ["Draft?"], [], false, true);
      const restingNoFaqMarkup = restingNoFaq.markup();
      expect(restingNoFaqMarkup).toContain(
        copy.dialogueRestingNoFaq.replaceAll("&", "&amp;"),
      );
      expect(restingNoFaqMarkup).toContain(copy.visitorWelcomeRestingNoFaq);
      expect(restingNoFaqMarkup).not.toContain(copy.visitorWelcomeText);
      expect(restingNoFaqMarkup).toContain(copy.suggestionActionUnavailable);
      expect(restingNoFaqMarkup).not.toContain(copy.suggestionActionFill);
      expect(restingNoFaqMarkup).toMatch(/<textarea[^>]*disabled=""/);
    },
  );

  it.each(["zh-TW", "zh-CN", "en"] as const)(
    "exposes more than 8 approved FAQs in resting mode and keeps draft suggestions honestly labeled in %s",
    async (locale) => {
      const copy = messages[locale];
      const faqs = Array.from(
        { length: 12 },
        (_, index) => `Approved resting Q${index + 1}?`,
      );
      const view = await app(
        locale,
        ["Live-only draft Q1?", "Live-only draft Q2?"],
        faqs,
        false,
        true,
      );
      const markup = view.markup();
      expect(markup.match(/data-suggestion-action="approved"/g)).toHaveLength(
        12,
      );
      expect(markup).toContain("Approved resting Q12?");
      expect(markup).toContain(copy.suggestionActionApproved);
      expect(markup).toContain(copy.suggestionActionUnavailable);
      expect(markup).not.toContain(copy.suggestionActionFill);
      expect(markup).toContain('data-suggestion-action="unavailable"');
    },
  );

  it("restores focus to the question input after a normal live reply when focus was lost, without stealing moved focus", async () => {
    const send = vi
      .fn()
      .mockResolvedValueOnce(reply("First reply", false))
      .mockResolvedValueOnce(reply("Second reply", false));
    vi.stubGlobal("fetch", send);

    const body = {} as HTMLElement;
    const html = { lang: "en", dataset: {} } as unknown as HTMLElement;
    const otherControl = { isConnected: true } as unknown as Element;
    const doc = {
      documentElement: html,
      body,
      activeElement: body as Element,
    };
    vi.stubGlobal("document", doc);

    const view = await app("en", []);
    const focusInput = vi.fn();
    const inputRef = view.render().questionInputRef!;
    inputRef.current = {
      focus: focusInput,
      disabled: false,
    } as unknown as HTMLTextAreaElement;

    const runEffects = () => {
      for (const effect of hooks.effects.splice(0)) {
        const cleanup = effect();
        if (typeof cleanup === "function") cleanups.push(cleanup as () => void);
      }
    };

    // Normal completion with focus lost on body -> restores focus to textarea.
    await view.submit("First question");
    view.render();
    runEffects();
    expect(focusInput).toHaveBeenCalledTimes(1);

    // Normal completion while user moved focus to another control -> does NOT steal focus.
    doc.activeElement = otherControl;
    await view.submit("Second question");
    view.render();
    runEffects();
    expect(focusInput).toHaveBeenCalledTimes(1);
  });

  it("shows honest loading and error states inside the projects dialog", async () => {
    const view = await app("zh-TW", [], [], true, true);
    const loadingHtml = renderToStaticMarkup(
      <VisitorPage {...view.render()} profile={null} profileError={false} />,
    );
    const loadingDialog =
      loadingHtml.match(/<dialog[\s\S]*?<\/dialog>/)?.[0] ?? "";
    expect(loadingDialog).toContain(messages["zh-TW"].profileLoading);
    expect(loadingDialog).not.toContain(messages["zh-TW"].noProjects);

    const errorHtml = renderToStaticMarkup(
      <VisitorPage {...view.render()} profile={null} profileError />,
    );
    const errorDialog = errorHtml.match(/<dialog[\s\S]*?<\/dialog>/)?.[0] ?? "";
    expect(errorDialog).toContain(messages["zh-TW"].profileUnavailable);
    expect(errorDialog).toContain(messages["zh-TW"].retryProfile);
    expect(errorDialog).not.toContain(messages["zh-TW"].profileLoading);
    expect(errorDialog).not.toContain(messages["zh-TW"].noProjects);
  });

  it("handles slow chat status failure without stealing focus and suppresses stale, retried, or unmounted failures", async () => {
    const body = {} as HTMLElement;
    const html = { lang: "en", dataset: {} } as unknown as HTMLElement;
    const appearanceControl = { isConnected: true } as unknown as Element;
    const doc = {
      documentElement: html,
      body,
      activeElement: appearanceControl,
    };
    vi.stubGlobal("document", doc);

    let rejectInitialStatus!: (error: Error) => void;
    const initialStatus = new Promise<{ chat_available: boolean }>(
      (_, reject) => {
        rejectInitialStatus = reject;
      },
    );
    const view = await app("en", [], [], true, true, initialStatus);
    const focusStatus = vi.fn();
    view.render().chatStatusRef!.current = {
      focus: focusStatus,
      isConnected: true,
    } as unknown as HTMLParagraphElement;

    const flushFocusEffects = () => {
      view.render();
      for (const effect of hooks.effects.slice(-2)) {
        const cleanup = effect();
        if (typeof cleanup === "function") cleanups.push(cleanup as () => void);
      }
    };

    // Slow status failure while focus is inside Appearance panel -> never steals focus.
    rejectInitialStatus(new Error("status unavailable"));
    await vi.waitFor(() => expect(view.render().chatStatusLoading).toBe(false));
    expect(view.render().chatAvailable).toBe(false);
    flushFocusEffects();
    expect(focusStatus).not.toHaveBeenCalled();

    // Stale status rejection after a newer recheck succeeds must not revert chatAvailable or focus.
    let rejectStaleStatus!: (error: Error) => void;
    data.status
      .mockImplementationOnce(
        () =>
          new Promise((_, reject) => {
            rejectStaleStatus = reject;
          }),
      )
      .mockResolvedValueOnce({ chat_available: true });
    view.render().onRecheckStatus();
    view.render().onRecheckStatus();
    await vi.waitFor(() => expect(view.render().chatAvailable).toBe(true));
    doc.activeElement = body;
    rejectStaleStatus(new Error("stale failure"));
    await Promise.resolve();
    flushFocusEffects();
    expect(view.render().chatAvailable).toBe(true);
    expect(focusStatus).not.toHaveBeenCalled();

    // Current recheck failure when focus IS lost focuses chatStatus once.
    data.status.mockRejectedValueOnce(new Error("status unavailable"));
    doc.activeElement = body;
    view.render().onRecheckStatus();
    await vi.waitFor(() => expect(view.render().chatAvailable).toBe(false));
    flushFocusEffects();
    expect(focusStatus).toHaveBeenCalledTimes(1);

    // Unmounting while a slow status recheck is pending suppresses late rejection & focus.
    let rejectAfterUnmount!: (error: Error) => void;
    data.status.mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          rejectAfterUnmount = reject;
        }),
    );
    view.render().onRecheckStatus();
    for (const cleanup of cleanups.splice(0)) cleanup();
    rejectAfterUnmount(new Error("after unmount"));
    await Promise.resolve();
    expect(focusStatus).toHaveBeenCalledTimes(1);
  });
});
