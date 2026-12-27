import {
  Children,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LocalPublishingWorkspace } from "./LocalPublishingWorkspace";
import { CoverageFaqPanel } from "./CoverageFaqPanel";
import { endonym, type LanguageTag } from "../../i18n/languages";
import { ADMIN_CHROMES, SITE_SETS } from "./__fixtures__/siteLanguages";
import { LANGUAGES } from "../../i18n/languages";
import { publicationMessages } from "../../i18n/publicationMessages";

// The suite uses Node; retain hook state while exercising the real component's
// event handlers and element tree, without mounting unrelated polling panels.
const hooks = vi.hoisted(() => ({
  values: [] as unknown[],
  cursor: 0,
  effects: [] as Array<{ fn: () => unknown; deps?: unknown[] }>,
}));
vi.mock("react", async (importOriginal) => {
  const react = await importOriginal<typeof import("react")>();
  return {
    ...react,
    useEffect: (fn: () => unknown, deps?: unknown[]) => {
      hooks.effects.push({ fn, deps });
    },
    useState: (initial: unknown) => {
      const index = hooks.cursor++;
      if (!(index in hooks.values)) hooks.values[index] = initial;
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

function runPreviewEffect() {
  const entry = [...hooks.effects]
    .reverse()
    .find((item) => item.deps && item.deps.length === 4);
  entry?.fn();
}

function elements(node: ReactNode): ReactElement<Record<string, unknown>>[] {
  return Children.toArray(node).flatMap((child) =>
    isValidElement<Record<string, unknown>>(child)
      ? [child, ...elements(child.props.children as ReactNode)]
      : [],
  );
}

beforeEach(() => {
  hooks.values = [];
  hooks.cursor = 0;
  hooks.effects = [];
});
afterEach(() => vi.unstubAllGlobals());

it.each(LANGUAGES.map(({ tag }) => tag))(
  "shows description progress, missing passages and unavailable models in %s",
  (locale) => {
    const view = workspace(locale, vi.fn() as <T>() => Promise<T>);
    const copy = publicationMessages[locale];
    for (const [state, missing, expected] of [
      ["running", 0, copy.running(2, 5)],
      [
        "done",
        7,
        copy.missing(
          7,
          new Intl.NumberFormat(locale, {
            style: "percent",
            maximumFractionDigits: 1,
          }).format(7 / 19),
        ),
      ],
      ["unavailable", 0, copy.unavailable],
    ] as const) {
      hooks.values[1] = {
        state: state === "running" ? "preparing" : "ready",
        index_ready: true,
        draft_changed: false,
        error_code: null,
        description_progress: {
          state,
          done_batches: 2,
          total_batches: 5,
          described: 12,
          missing,
        },
      };
      const statuses = view
        .render()
        .filter((node) => node.props.role === "status");
      expect(statuses.some((node) => node.props.children === expected)).toBe(
        true,
      );
      expect(expected).not.toContain("?");
    }
  },
);

it.each(LANGUAGES.map(({ tag }) => tag))(
  "hands the live preparation steps and elapsed time to the activity feed in %s",
  (locale) => {
    const view = workspace(locale, vi.fn() as <T>() => Promise<T>);
    const step = {
      seq: 1,
      at: "2026-11-20T08:00:00+00:00",
      stage: "repository",
      slug: "owner/project",
    };
    for (const [state, running] of [
      ["preparing", true],
      ["ready", false],
    ] as const) {
      hooks.values[1] = {
        state,
        index_ready: false,
        draft_changed: false,
        error_code: null,
        activity: [step],
        elapsed_seconds: 61,
      };
      const feed = view.render().find((node) => "entries" in node.props);
      expect(feed?.props.entries).toEqual([step]);
      expect(feed?.props.running).toBe(running);
      expect(feed?.props.elapsedSeconds).toBe(61);
    }
    hooks.values[1] = {
      state: "ready",
      index_ready: true,
      draft_changed: false,
      error_code: null,
      activity: [],
    };
    expect(view.render().some((node) => "entries" in node.props)).toBe(false);
  },
);

it("does not send the owner to model setup while a preparation is running", () => {
  const view = workspace("zh-TW", vi.fn() as <T>() => Promise<T>);
  view.input.selection = { ...view.input.selection, eligible: false };
  const setup = () =>
    view
      .render()
      .some((node) => node.props.onClick === view.input.onConfigureModels);
  hooks.values[1] = {
    state: "preparing",
    index_ready: false,
    error_code: null,
  };
  expect(setup()).toBe(false);
  hooks.values[1] = { state: "idle", index_ready: false, error_code: null };
  expect(setup()).toBe(true);
});

it("keeps description message keys aligned in every registered language", () => {
  expect(Object.keys(publicationMessages).sort()).toEqual(
    LANGUAGES.map(({ tag }) => tag).sort(),
  );
  for (const copy of Object.values(publicationMessages)) {
    expect(Object.keys(copy).sort()).toEqual([
      "activity",
      "activityCount",
      "activityEarlier",
      "activityHint",
      "activityHistory",
      "activityLabel",
      "activityLastTitle",
      "activityMeter",
      "activityNow",
      "activityRecent",
      "activitySampleToggle",
      "activityTitle",
      "elapsed",
      "live",
      "missing",
      "running",
      "sampleLabel",
      "unavailable",
    ]);
    expect(Object.keys(copy.live).sort()).toEqual([
      "calculating",
      "eta",
      "generating",
      "noResponse",
      "providerQuote",
      "resume",
      "retry",
      "status",
      "stopped",
      "summary",
      "thinking",
      "timeout",
      "waiting",
    ]);
    expect(Object.keys(copy.activity).sort()).toEqual([
      "describeBatch",
      "describeDone",
      "describeRetry",
      "embed",
      "read",
      "repository",
      "verify",
    ]);
    expect(Object.keys(copy.activityMeter).sort()).toEqual(["batch", "embed"]);
    for (const meter of Object.values(copy.activityMeter)) {
      expect(Object.keys(meter).sort()).toEqual(["label", "unit"]);
    }
    expect(copy.running(29, 31)).toContain("29");
    expect(copy.running(29, 31)).toContain("31");
    expect(copy.missing(37, "5%")).toContain("37");
    expect(copy.missing(37, "5%")).toContain("5%");
    expect(copy.unavailable.length).toBeGreaterThan(10);
  }
});

it("previews locally before Pages is configured, blocks duplicate requests and keeps downloads locked", async () => {
  let finish!: (value: unknown) => void;
  const request = vi.fn(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const view = workspace("en", request as <T>() => Promise<T>);
  const guide = () =>
    view.render().find((node) => "onPreviewReadme" in node.props)!;
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  vi.stubGlobal("document", { getElementById: () => ({ focus: vi.fn() }) });
  (guide().props.onPreviewReadme as () => void)();
  (guide().props.onPreviewReadme as () => void)();
  expect(request).toHaveBeenCalledTimes(1);
  expect(request).toHaveBeenCalledWith(
    "/api/admin/sharing/readme-preview?locale=en",
  );
  finish({
    markdown: "> Local preview · not published\n\n# Owner",
    card_png_base64: "safe-png-fixture",
    label: "Local preview · not published",
    local_preview: true,
  });
  await vi.waitFor(() =>
    expect(guide().props.readmePreview).toContain("# Owner"),
  );
  expect(guide().props.localPreviewCard).toBe("safe-png-fixture");
  (guide().props.onDownloadReadme as () => void)();
  expect(fetch).not.toHaveBeenCalled();
  expect(guide().props.verifiedPagesUrl).toBeNull();
});

it.each([false, true])(
  "rejects malformed local previews and handles private request failures (%s)",
  async (malformed) => {
    const request = vi.fn(async () => {
      if (malformed) return { markdown: "untrusted-response-canary" };
      throw new Error("private-request-canary");
    });
    const view = workspace(
      "en",
      request as <T>(path: string, options?: RequestInit) => Promise<T>,
    );
    const guide = () =>
      view.render().find((node) => "onPreviewReadme" in node.props)!;
    (guide().props.onPreviewReadme as () => void)();
    await vi.waitFor(() => expect(guide().props.notice).not.toBe(""));
    expect(guide().props.readmePreview).toBeNull();
    expect(guide().props.localPreviewCard).toBeUndefined();
    expect(guide().props.notice).not.toMatch(
      /(?:untrusted-response|private-request)-canary/,
    );
  },
);

it("tracks the saved Pages owner in README links until a profile account is entered", () => {
  const view = workspace("en", vi.fn());
  const guide = () =>
    view.render().find((node) => "onPreviewReadme" in node.props)!;
  const saveSite = (owner: string) => {
    const pages = view.render().find((node) => "observedState" in node.props)!;
    (pages.props.onStateChange as (value: unknown) => void)({
      pages_url: `https://${owner}.github.io/portfolio/`,
      configured: true,
      verified: true,
      verified_at: "2026-12-27T00:00:00Z",
      verified_content_sha256: "a".repeat(64),
    });
  };
  expect(guide().props.account).toBe("fixture");
  saveSite("first");
  expect(guide().props.repositoryUrl).toBe("https://github.com/first/first");
  saveSite("second");
  expect(guide().props.account).toBe("second");
  expect(guide().props.repositoryUrl).toBe("https://github.com/second/second");
  (guide().props.onAccountChange as (value: string) => void)("personal");
  saveSite("third");
  expect(guide().props.account).toBe("personal");
  expect(guide().props.repositoryUrl).toBe(
    "https://github.com/personal/personal",
  );
});

it("discards an in-flight local preview when Pages verification changes", async () => {
  let finish!: (value: unknown) => void;
  const request = vi.fn(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const view = workspace("en", request as <T>() => Promise<T>);
  const guide = () =>
    view.render().find((node) => "onPreviewReadme" in node.props)!;
  (guide().props.onPreviewReadme as () => void)();
  const pages = view.render().find((node) => "observedState" in node.props)!;
  (pages.props.onStateChange as (value: unknown) => void)({
    pages_url: "https://fixture.github.io/project/",
    configured: true,
    verified: true,
    verified_at: "2026-11-10T00:00:00Z",
    verified_content_sha256: "a".repeat(64),
  });
  guide();
  finish({
    local_preview: true,
    markdown: "stale content",
    card_png_base64: "fixture",
    label: "Local preview · not published",
  });
  await vi.waitFor(() => expect(guide().props.busy).toBe(false));
  expect(guide().props.readmePreview).toBeNull();
  expect(guide().props.localPreviewCard).toBeUndefined();
});

it.each(["zh-TW", "en"] as const)(
  "refreshes the README live-chat status after the gateway changes in %s",
  async (locale) => {
    const liveOrigin = "https://host.example.ts.net:10000";
    const state = {
      pages_url: "https://another-owner.github.io/site/",
      pages_origin: "https://another-owner.github.io",
      configured: true,
      verified: true,
      verified_at: "2026-11-03T00:00:00Z",
      verified_content_sha256: "a".repeat(64),
      live_chat_origin: liveOrigin,
    };
    const request = vi.fn(async (path: string) =>
      path === "/api/admin/sharing/state" ? state : {},
    ) as unknown as <T>(path: string, options?: RequestInit) => Promise<T>;
    const input = {
      locale,
      content: "Public draft",
      spriteBase64: null,
      revision: null,
      initialAccount: "another-owner",
      selection: null,
      request,
      onStored: vi.fn(),
      onCreateDraft: vi.fn(),
      repositories: [],
      onAddClaim: vi.fn(),
    };
    const render = () => {
      hooks.cursor = 0;
      return elements(LocalPublishingWorkspace(input));
    };
    const gateway = () =>
      render().find((node) => "onSharingChanged" in node.props)!;
    const guide = () =>
      render().find((node) => "liveChatOrigin" in node.props)!;

    (gateway().props.onSharingChanged as () => void)();
    await vi.waitFor(() =>
      expect(request).toHaveBeenCalledWith("/api/admin/sharing/state"),
    );
    expect(guide().props.liveChatOrigin).toBe(liveOrigin);
  },
);

it.each(
  ADMIN_CHROMES.flatMap((locale) =>
    SITE_SETS.map((supported) => ({ locale, supported })),
  ),
)(
  "uses selected site languages for card, FAQ and README with $locale chrome over $supported",
  async ({ locale, supported }) => {
    const initialLocale = supported[supported.length - 1];
    const request = vi.fn().mockResolvedValue({});
    const input = {
      locale,
      locales: { default: initialLocale, supported },
      content: "Public draft",
      spriteBase64: null,
      revision: null,
      initialAccount: "another-owner",
      selection: null,
      request,
      onStored: vi.fn(),
      onCreateDraft: vi.fn(),
      repositories: [],
      onAddClaim: vi.fn(),
    };
    const render = () => {
      hooks.cursor = 0;
      return elements(LocalPublishingWorkspace(input));
    };
    const select = () =>
      render().find(
        (node) => node.props.id === "publication-content-language",
      )!;
    const guide = () =>
      render().find((node) => "onPreviewReadme" in node.props)!;
    const sharing = () =>
      render().find((node) => "observedState" in node.props)!;
    expect(select().props.value).toBe(initialLocale);
    const options = elements(select()).filter((node) => node.type === "option");
    expect(options.map((node) => node.props.value)).toEqual(supported);
    expect(options.map((node) => node.props.children)).toEqual(
      supported.map(endonym),
    );
    const chosen = supported[0];
    (select().props.onChange as (event: unknown) => void)({
      target: { value: chosen as LanguageTag },
    });
    render();
    runPreviewEffect();
    await vi.waitFor(() =>
      expect(request).toHaveBeenCalledWith(
        `/api/admin/portfolio/preview?locale=${chosen}`,
        expect.objectContaining({ method: "POST" }),
      ),
    );
    const faq = render().find((node) => node.type === CoverageFaqPanel)!;
    expect(faq.props.contentLocale).toBe(chosen);
    expect(faq.props.locale).toBe(locale);
    (sharing().props.onStateChange as (value: unknown) => void)({
      pages_url: "https://another-owner.github.io/site/",
      configured: true,
      verified: true,
      verified_at: "2026-11-03T00:00:00Z",
      verified_content_sha256: "a".repeat(64),
    });
    const fetchReadme = vi
      .fn()
      .mockResolvedValue(new Response("# Public owner"));
    vi.stubGlobal("fetch", fetchReadme);
    vi.stubGlobal("document", { getElementById: () => ({ focus: vi.fn() }) });
    (guide().props.onPreviewReadme as () => void)();
    await vi.waitFor(() => expect(guide().props.busy).toBe(false));
    expect(fetchReadme).toHaveBeenCalledExactlyOnceWith(
      `/api/admin/sharing/readme?locale=${chosen}`,
      { credentials: "same-origin", cache: "no-store" },
    );
  },
);

describe("local publication operation feedback", () => {
  it.each(["zh-TW", "en"] as const)(
    "previews exact confirmed content and requests a checked README download once in %s",
    async (locale) => {
      const requestCalls = vi.fn();
      const input = {
        locale,
        content: "unapplied draft canary",
        spriteBase64: null,
        revision: null,
        initialAccount: "another-owner",
        selection: null,
        request: async <T,>() => {
          requestCalls();
          return {} as T;
        },
        onStored: vi.fn(),
        onCreateDraft: vi.fn(),
        repositories: [],
        onAddClaim: vi.fn(),
      };
      const render = () => {
        hooks.cursor = 0;
        return elements(LocalPublishingWorkspace(input));
      };
      const guide = () =>
        render().find((node) => "onDownloadReadme" in node.props)!;
      const sharing = () =>
        render().find((node) => "observedState" in node.props)!;
      const state = {
        pages_url: "https://another-owner.github.io/site/",
        configured: true,
        verified: true,
        verified_at: "2026-10-12T00:00:00Z",
        verified_content_sha256: "a".repeat(64),
      };
      const action = () => (guide().props.onDownloadReadme as () => void)();
      const text =
        "# Confirmed public owner\n\n[![NPC](https://another-owner.github.io/site/card-light-en.gif)](https://another-owner.github.io/site/)\n";
      let finish!: (response: Response) => void;
      const fetchReadme = vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            finish = resolve;
          }),
      );
      vi.stubGlobal("fetch", fetchReadme);
      const link = { href: "", download: "", click: vi.fn(), remove: vi.fn() };
      const append = vi.fn();
      const focus = vi.fn();
      vi.stubGlobal("document", {
        createElement: vi.fn(() => link),
        body: { append },
        getElementById: vi.fn(() => ({ focus })),
      });
      const createUrl = vi
        .spyOn(URL, "createObjectURL")
        .mockReturnValue("blob:readme-fixture");
      const revokeUrl = vi
        .spyOn(URL, "revokeObjectURL")
        .mockImplementation(() => undefined);
      const response = () =>
        new Response(text, {
          headers: {
            "content-type": "text/markdown; charset=utf-8",
            "content-disposition": 'attachment; filename="README.md"',
          },
        });
      try {
        action();
        await vi.waitFor(() => expect(guide().props.busy).toBe(false));
        expect(fetchReadme).not.toHaveBeenCalled();
        (sharing().props.onStateChange as (value: unknown) => void)(state);
        (guide().props.onPreviewReadme as () => void)();
        finish(response());
        await vi.waitFor(() => expect(guide().props.readmePreview).toBe(text));
        await vi.waitFor(() => expect(focus).toHaveBeenCalledOnce());
        expect(link.click).not.toHaveBeenCalled();
        expect(input.content).toBe("unapplied draft canary");
        action();
        action();
        expect(guide().props.busy).toBe(true);
        expect(fetchReadme).toHaveBeenCalledTimes(2);
        finish(response());
        await vi.waitFor(() => expect(link.click).toHaveBeenCalledOnce());
        expect(fetchReadme).toHaveBeenLastCalledWith(
          `/api/admin/sharing/readme?locale=${locale}`,
          {
            credentials: "same-origin",
            cache: "no-store",
          },
        );
        const file = createUrl.mock.calls[0][0] as Blob;
        expect(file.type).toBe("text/markdown;charset=utf-8");
        expect(await file.text()).toBe(text);
        expect(link.download).toBe("README.md");
        expect(link.href).toBe("blob:readme-fixture");
        expect(append).toHaveBeenCalledWith(link);
        expect(link.remove).toHaveBeenCalledOnce();
        expect(guide().props.notice).toContain(
          locale === "zh-TW"
            ? "等候 README.md 下載完成"
            : "Wait for README.md to finish downloading",
        );
        (sharing().props.onStateChange as (value: unknown) => void)({
          ...state,
          verified_content_sha256: "b".repeat(64),
        });
        expect(guide().props.readmePreview).toBeNull();
        action();
        finish(
          new Response(
            JSON.stringify({ error: { code: "SHARING_CONFLICT" } }),
            { status: 409 },
          ),
        );
        await vi.waitFor(() =>
          expect(guide().props.notice).toContain(
            locale === "zh-TW"
              ? "README 尚未取得"
              : "README could not be retrieved",
          ),
        );
        expect(guide().props.notice).toContain(
          locale === "zh-TW" ? "儲存並準備 NPC" : "Save and prepare NPC",
        );
        expect(guide().props.notice).not.toContain(
          locale === "zh-TW" ? "重新上傳" : "upload the current site",
        );
        expect(link.click).toHaveBeenCalledOnce();
        expect(requestCalls).not.toHaveBeenCalled();
        expect(input.onStored).not.toHaveBeenCalled();
      } finally {
        createUrl.mockRestore();
        revokeUrl.mockRestore();
      }
    },
  );
  it.each(["zh-TW", "en"] as const)(
    "scopes success, failure and partial preparation to the initiating area in %s",
    async (locale) => {
      const zh = locale === "zh-TW";
      let failure: string | null = null;
      const request = vi.fn(async (path: string) => {
        if (path === failure) throw new Error("private-failure-canary");
        return {
          content: "unchanged public draft",
          revision: "saved",
          sprite_base64: null,
        };
      });
      const onStored = vi.fn();
      const input = {
        locale,
        content: "unchanged public draft",
        spriteBase64: null,
        revision: null,
        initialAccount: "fixture",
        selection: {
          eligible: true,
          reason: "",
          chat: {
            profile_id: "chat",
            model_id: "chat-model",
            status: "ready",
            tested: true,
          },
          embedding: {
            profile_id: "search",
            model_id: "search-model",
            status: "ready",
            tested: true,
          },
          selection: {
            chat_profile_id: "chat",
            embedding_profile_id: "search",
            generation: 1,
            updated_at: "",
          },
        },
        request: request as <T>(
          path: string,
          options?: RequestInit,
        ) => Promise<T>,
        onStored,
        onCreateDraft: vi.fn(),
        repositories: [],
        onAddClaim: vi.fn(),
      };
      const render = () => {
        hooks.cursor = 0;
        return elements(LocalPublishingWorkspace(input));
      };
      const section = () =>
        render().find(
          (node) =>
            node.props["aria-labelledby"] === "local-publication-heading",
        )!;
      const localAlerts = () =>
        elements(section()).filter(
          (node) =>
            (node.props.role === "alert" || node.props.role === "status") &&
            typeof node.props.children === "string" &&
            node.props.children !==
              (locale === "zh-TW"
                ? "正在讀取本機發布狀態…"
                : "Loading local publication status…"),
        );
      const share = () => render().find((node) => "onCopy" in node.props)!;
      const click = (name: string) => {
        const button = render().find(
          (node) => node.type === "button" && node.props.children === name,
        )!;
        expect(button.props.disabled).toBeFalsy();
        (button.props.onClick as () => void)();
      };
      const expectLocal = async (text: string) => {
        await vi.waitFor(() => {
          expect(localAlerts()).toHaveLength(1);
          expect(localAlerts()[0].props.children).toContain(text);
        });
        expect(share().props.notice).toBe("");
        expect(localAlerts()[0].props.children).not.toContain(
          "private-failure-canary",
        );
        expect(input.content).toBe("unchanged public draft");
      };

      click(zh ? "只儲存草稿" : "Save draft only");
      await expectLocal(zh ? "已儲存在本機" : "Saved locally");
      expect(localAlerts()[0].props.role).toBe("status");
      expect(localAlerts()[0].props.className).toBeUndefined();
      expect(onStored).toHaveBeenCalledTimes(1);
      expect(request.mock.calls.map(([path]) => path)).toEqual([
        "/api/admin/portfolio",
      ]);

      failure = "/api/admin/portfolio";
      click(zh ? "只儲存草稿" : "Save draft only");
      await expectLocal(zh ? "操作未完成" : "Could not complete");
      expect(localAlerts()[0].props.role).toBe("alert");
      expect(localAlerts()[0].props.className).toBe("publication-notice");
      expect(onStored).toHaveBeenCalledTimes(1);

      failure = "/api/admin/portfolio/prepare";
      click(zh ? "儲存並準備 NPC" : "Save and prepare NPC");
      await expectLocal(zh ? "草稿已儲存在本機" : "draft was saved locally");
      expect(localAlerts()[0].props.children).toContain(
        zh ? "尚無法確認" : "could not be confirmed",
      );
      expect(onStored).toHaveBeenCalledTimes(2);

      failure = `/api/admin/portfolio/preview?locale=${locale}`;
      render();
      runPreviewEffect();
      await vi.waitFor(() => {
        const retry = render().find(
          (node) =>
            node.type === "button" &&
            node.props.children === (zh ? "重新預覽" : "Retry preview"),
        );
        expect(retry).toBeDefined();
      });
      expect(
        localAlerts().some((node) =>
          String(node.props.children).includes(
            zh ? "操作未完成" : "Could not complete",
          ),
        ),
      ).toBe(true);
      // Clear preview error before checking unrelated share copy notice.
      failure = "";
      render();
      runPreviewEffect();
      await vi.waitFor(() =>
        expect(
          render().find(
            (node) =>
              node.type === "button" &&
              node.props.children === (zh ? "重新預覽" : "Retry preview"),
          ),
        ).toBeUndefined(),
      );

      const writeText = vi.fn().mockResolvedValue(undefined);
      vi.stubGlobal("navigator", { clipboard: { writeText } });
      const markdown = "[Pages](<https://fixture.github.io/project/>)";
      (share().props.onCopy as (value: string) => void)(markdown);
      await vi.waitFor(() =>
        expect(share().props.notice).toContain(zh ? "已複製" : "Copied"),
      );
      expect(writeText).toHaveBeenCalledWith(markdown);
      expect(localAlerts()).toHaveLength(0);

      writeText.mockRejectedValueOnce(new Error("private-failure-canary"));
      (share().props.onCopy as (value: string) => void)(markdown);
      await vi.waitFor(() =>
        expect(share().props.notice).toContain(
          zh ? "操作未完成" : "Could not complete",
        ),
      );
      expect(share().props.notice).not.toContain("private-failure-canary");
      expect(localAlerts()).toHaveLength(0);
    },
  );
});

function workspace(
  locale: LanguageTag,
  request: <T>(path: string, options?: RequestInit) => Promise<T>,
) {
  const input = {
    locale,
    request,
    content: "retained draft",
    spriteBase64: null,
    revision: "original",
    initialAccount: "fixture",
    selection: {
      eligible: true,
      reason: "",
      chat: {
        profile_id: "chat",
        model_id: "chat-model",
        status: "ready",
        tested: true,
      },
      embedding: {
        profile_id: "search",
        model_id: "search-model",
        status: "ready",
        tested: true,
      },
      selection: {
        chat_profile_id: "chat",
        embedding_profile_id: "search",
        generation: 1,
        updated_at: "",
      },
    },
    onStored: vi.fn(),
    onCreateDraft: vi.fn(),
    onConfigureModels: vi.fn(),
    repositories: [],
    onAddClaim: vi.fn(),
  };
  const render = () => {
    hooks.cursor = 0;
    return elements(LocalPublishingWorkspace(input));
  };
  const button = (label: string) =>
    render().find(
      (node) => node.type === "button" && node.props.children === label,
    )!;
  return { input, render, button };
}

it.each(["zh-TW", "en"] as const)(
  "keeps the save control focusable while blocking duplicate submissions in %s",
  async (locale) => {
    let finish!: (value: unknown) => void;
    const request = vi.fn(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const view = workspace(locale, request as <T>() => Promise<T>);
    const label = locale === "zh-TW" ? "只儲存草稿" : "Save draft only";
    const original = view.button(label);
    const click = original.props.onClick as () => void;
    click();
    click(); // Same-render activation must not send a second write.
    const busy = view.button(label);
    expect(busy.props.disabled).toBe(false);
    expect(busy.props["aria-disabled"]).toBe(true);
    (busy.props.onClick as () => void)();
    expect(request).toHaveBeenCalledTimes(1);
    finish({
      content: "retained draft",
      sprite_base64: null,
      revision: "saved",
    });
    await vi.waitFor(() =>
      expect(view.button(label).props["aria-disabled"]).toBe(false),
    );
    expect(view.button(label).props.disabled).toBe(false);
    expect(view.input.onStored).toHaveBeenCalledTimes(1);
  },
);

const sourceFailureCodes = new Set([
  "GITHUB_RATE_LIMITED",
  "GITHUB_ERROR",
  "EMPTY_REPOSITORY",
  "GITHUB_TIMEOUT",
  "NOT_FOUND",
  "ARCHIVED_NOT_ALLOWED",
  "ARCHIVE_TOO_LARGE",
  "ARCHIVE_INVALID",
  "ARCHIVE_UNSAFE",
]);

const publicationErrors = [
  [
    "GITHUB_RATE_LIMITED",
    "為了避免被 GitHub 擋下",
    "RepoNPC paused work that needs new data",
  ],
  ["GITHUB_ERROR", "GitHub 暫時無法使用", "GitHub is temporarily unavailable"],
  [
    "EMPTY_REPOSITORY",
    "這個 GitHub 專案是空的，沒有內容可以分析。請改選其他專案。",
    "This GitHub project is empty, so there is nothing to analyze. Choose another project.",
  ],
  [
    "GITHUB_TIMEOUT",
    "GitHub 暫時無法使用",
    "GitHub is temporarily unavailable",
  ],
  ["NOT_FOUND", "找不到這個專案", "Project not found"],
  ["ARCHIVED_NOT_ALLOWED", "這個專案已封存", "project is archived"],
  ["ARCHIVE_TOO_LARGE", "超過大小限制", "archive exceeds the size limit"],
  [
    "ARCHIVE_INVALID",
    "無法讀取 GitHub 提供的專案壓縮檔",
    "Could not read the project archive",
  ],
  [
    "ARCHIVE_UNSAFE",
    "無法安全使用的路徑或檔案",
    "archive failed safety checks",
  ],
  ["PORTFOLIO_CONFLICT", "核對最新草稿", "compare the latest draft"],
  ["PORTFOLIO_BUSY", "取消準備", "cancel preparation"],
  ["PORTFOLIO_MODEL_CHANGED", "重新測試", "retest"],
  ["EMBEDDING_PROBE_REQUIRED", "確認選用", "confirm both model selections"],
  ["CONFIG_INVALID", "必填欄位", "required fields"],
  ["PORTFOLIO_ASSET_REQUIRED", "角色與動畫", "Character & animation"],
  ["PAYLOAD_TOO_LARGE", "縮減草稿", "Reduce the draft"],
  ["PORTFOLIO_WRITE_FAILED", "存取權限", "access permissions"],
  ["PORTFOLIO_CORRUPT", "不要刪除", "do not delete"],
  ["EMBEDDING_REINDEX_INTERRUPTED", "重新開始", "start again"],
  ["EMBEDDING_REINDEX_CANCELLED", "重新開始", "start again"],
  ["EMBEDDING_REINDEX_TIMEOUT", "電腦資源", "computer resources"],
  ["PORTFOLIO_PREPARE_FAILED", "維護", "Maintenance"],
  [
    "EMBEDDING_REINDEX_FAILED",
    "已完成的程式碼說明會保留",
    "reuse completed code descriptions",
  ],
  ["EMBEDDING_ACTIVATION_FAILED", "解除固定", "select it first"],
  ["SERVICE_NOT_READY", "維護", "Maintenance"],
  ["REQUEST_FAILED", "網路連線", "network connection"],
  ["untrusted-runtime-canary", "無法確認原因", "cause is unknown"],
] as const;

describe.each(["zh-TW", "en"] as const)(
  "safe actionable publication failures in %s",
  (locale) => {
    it.each(publicationErrors)(
      "shows safe actionable failures for requests, partial saves and stored status: %s",
      async (code, zh, en) => {
        hooks.values = [];
        let mode: "save" | "prepare" | "status" = "save";
        const request = vi.fn(async (path: string) => {
          if (
            mode === "save" ||
            (mode === "prepare" && path.endsWith("/prepare"))
          )
            throw new Error(code);
          if (path.endsWith("/prepare"))
            return {
              state: "failed",
              index_ready: true,
              draft_changed: true,
              error_code: code,
              retry_at: null,
              revision: "saved",
              active_bundle_id: "previous",
            };
          return {
            content: "retained draft",
            sprite_base64: null,
            revision: "saved",
          };
        });
        const view = workspace(
          locale,
          request as <T>(path: string) => Promise<T>,
        );
        const alerts = () =>
          view.render().filter((node) => node.props.role === "alert");
        const expectRecovery = async () => {
          await vi.waitFor(() => expect(alerts()).toHaveLength(1), {
            interval: 1,
          });
          const text = elements(alerts()[0])
            .map((node) =>
              Children.toArray(node.props.children as ReactNode)
                .filter((child) => typeof child === "string")
                .join(""),
            )
            .join("");
          expect(text).toContain(locale === "zh-TW" ? zh : en);
          if (code === "EMBEDDING_REINDEX_FAILED") {
            expect(text).toContain(
              mode === "status"
                ? locale === "zh-TW"
                  ? "儲存並更新 NPC"
                  : "Save and update NPC"
                : locale === "zh-TW"
                  ? "儲存並準備 NPC"
                  : "Save and prepare NPC",
            );
          }
          expect(text).not.toContain(code);
          if (code === "EMPTY_REPOSITORY") {
            expect(text).not.toMatch(
              /稍後|try again later|temporarily unavailable/i,
            );
          }
          if (sourceFailureCodes.has(code)) {
            expect(text).not.toMatch(/維護|Maintenance/);
            expect(text).not.toMatch(/重新測試|retest/);
          }
          expect(view.input.content).toBe("retained draft");
        };
        (
          view.button(locale === "zh-TW" ? "只儲存草稿" : "Save draft only")
            .props.onClick as () => void
        )();
        await expectRecovery();
        expect(view.input.onStored).not.toHaveBeenCalled();
        mode = "prepare";
        (
          view.button(
            locale === "zh-TW" ? "儲存並準備 NPC" : "Save and prepare NPC",
          ).props.onClick as () => void
        )();
        await expectRecovery();
        expect(alerts()[0].props.children).toContain(
          locale === "zh-TW" ? "草稿已儲存" : "draft was saved",
        );
        expect(view.input.onStored).toHaveBeenCalledTimes(1);
        mode = "status";
        (
          view.button(
            locale === "zh-TW" ? "儲存並準備 NPC" : "Save and prepare NPC",
          ).props.onClick as () => void
        )();
        await expectRecovery();
        expect(
          view
            .render()
            .some((node) => node.type === "a" && node.props.href === "/"),
        ).toBe(true);
      },
    );
  },
);

it("maps a native network failure without showing the exception", async () => {
  const view = workspace("en", async () => {
    throw new TypeError("private-network-detail");
  });
  (view.button("Save draft only").props.onClick as () => void)();
  await vi.waitFor(() => {
    const alert = view.render().find((node) => node.props.role === "alert")!;
    expect(alert.props.children).toContain("network connection");
    expect(alert.props.children).not.toContain("private-network-detail");
  });
  expect(view.button("Save draft only").props["aria-disabled"]).toBe(false);
});

it.each(["zh-TW", "zh-CN", "en"] as const)(
  "shows stored GitHub retry waits only while retry_at is in the future in %s",
  (locale) => {
    const now = vi
      .spyOn(Date, "now")
      .mockReturnValue(Date.parse("2026-10-20T00:00:00Z"));
    try {
      for (const retryAt of [
        "2026-10-20T00:02:00Z",
        null,
        "2026-10-19T23:59:59Z",
      ]) {
        hooks.values = [];
        const view = workspace(locale, async <T,>() => ({}) as T);
        view.render();
        hooks.values[1] = {
          state: "failed",
          index_ready: true,
          draft_changed: true,
          error_code: "GITHUB_RATE_LIMITED",
          retry_at: retryAt,
          revision: "saved",
          active_bundle_id: "previous",
          message: "private-upstream-exception-canary",
        };
        const alerts = view
          .render()
          .filter((node) => node.props.role === "alert");
        expect(alerts).toHaveLength(1);
        const text = elements(alerts[0])
          .flatMap((node) =>
            Children.toArray(node.props.children as ReactNode).filter(
              (child) => typeof child === "string",
            ),
          )
          .join("");
        const labels = {
          "zh-TW": "為了避免被 GitHub 擋下",
          "zh-CN": "为了避免被 GitHub 挡下",
          en: "RepoNPC paused work that needs new data",
        };
        const waits = {
          "zh-TW": "請在約 2 分 0 秒 後再試。",
          "zh-CN": "请在约 2 分 0 秒 后再试。",
          en: "Try again in about 2m 0s.",
        };
        const reasons = {
          "zh-TW": ["每小時只開放 60 次讀取", "沒有任何內容遺失"],
          "zh-CN": ["每小时只开放 60 次读取", "没有任何内容遗失"],
          en: ["60 reads per hour", "Nothing is lost"],
        };
        expect(text).toContain(labels[locale]);
        for (const reason of reasons[locale]) expect(text).toContain(reason);
        if (retryAt === "2026-10-20T00:02:00Z") {
          expect(text).toContain(waits[locale]);
          expect(text).toMatch(/\d{2}:\d{2}/);
        } else {
          expect(text).not.toMatch(/\d{2}:\d{2}/);
          expect(text).not.toMatch(/請在約|请在约|Try again in about/);
        }
        expect(text).not.toMatch(/維護|Maintenance|重新測試|retest/);
        expect(text).not.toContain("private-upstream-exception-canary");
      }
    } finally {
      now.mockRestore();
    }
  },
);

it.each(["zh-TW", "en"] as const)(
  "leads from saving a draft to Pages and README in %s",
  async (locale) => {
    const zh = locale === "zh-TW";
    const saved = async () => ({
      content: "Public draft",
      revision: "saved",
      sprite_base64: null,
    });
    const savedNotice = async () => {
      hooks.values = [];
      const input = {
        locale,
        content: "Public draft",
        spriteBase64: null,
        revision: null,
        initialAccount: "fixture",
        selection: null,
        request: saved as <T>(
          path: string,
          options?: RequestInit,
        ) => Promise<T>,
        onStored: vi.fn(),
        onCreateDraft: vi.fn(),
        repositories: [],
        onAddClaim: vi.fn(),
      };
      const render = () => {
        hooks.cursor = 0;
        return elements(LocalPublishingWorkspace(input));
      };
      const button = render().find(
        (node) =>
          node.type === "button" &&
          node.props.children === (zh ? "只儲存草稿" : "Save draft only"),
      )!;
      (button.props.onClick as () => void)();
      let message = "";
      await vi.waitFor(() => {
        const status = render().find(
          (node) =>
            node.props.role === "status" &&
            typeof node.props.children === "string" &&
            node.props.children.startsWith(
              zh ? "已儲存在本機" : "Saved locally",
            ),
        );
        expect(status).toBeDefined();
        message = status!.props.children as string;
      });
      return message;
    };
    const notice = await savedNotice();
    expect(notice).toContain(zh ? "第 2 段（Pages）" : "section 2 (Pages)");
    expect(notice).toContain(zh ? "第 3 段（README）" : "section 3 (README)");
    expect(notice).toContain(
      zh ? "訪客內容尚未變更" : "Visitor content has not changed",
    );
    expect(notice).not.toMatch(/試用|trial|正式模式|production mode/i);
  },
);

it.each([false, true])(
  "explains optional missing descriptions with timing available=%s",
  (measured) => {
    const view = workspace("en", vi.fn() as <T>() => Promise<T>);
    hooks.values[1] = {
      state: "ready",
      index_ready: true,
      description_progress: {
        state: "done",
        missing: 30,
        done_batches: 2,
        total_batches: 2,
      },
      activity: measured
        ? [
            {
              seq: 1,
              stage: "describe_batch",
              at: "2026-11-22T01:00:00Z",
              done: 1,
            },
            {
              seq: 2,
              stage: "describe_done",
              at: "2026-11-22T01:02:00Z",
              done: 1,
              described: 10,
            },
          ]
        : [],
    };
    const message = view.render().find((node) => "minutes" in node.props);
    expect(message).toBeDefined();
    const html = renderToStaticMarkup(message!);
    expect(html).toContain(
      "Answers still work, but finding the right code may be less precise.",
    );
    expect(html).toContain("Filling them in is optional.");
    expect(html).toContain(
      measured ? "about 6 min." : "about as long as the first run.",
    );
  },
);

it.each([
  ["zh-TW", "有 12.5% 的段落沒有說明", "儲存並更新 NPC", "AI 服務商回應 418"],
  ["zh-CN", "有 12.5% 的段落没有说明", "保存并更新 NPC", "AI 服务商回应 418"],
  [
    "en",
    "12.5% of code passages have no description",
    "Save and update NPC",
    "AI provider returned 418",
  ],
] as const)(
  "shows the missing percentage and keeps the one update button in %s",
  (locale, percent, label, statusCopy) => {
    const ownerText =
      "Provider said <script>no</script> https://support.example/status";
    const view = workspace(locale, vi.fn() as <T>() => Promise<T>);
    hooks.values[1] = {
      state: "ready",
      index_ready: true,
      description_progress: {
        state: "done",
        missing: 3,
        described: 21,
        done_batches: 4,
        total_batches: 4,
      },
      activity: [
        {
          seq: 1,
          stage: "describe_done",
          at: "2026-11-20T08:00:00Z",
          provider_message: ownerText,
          status: 418,
        },
        { seq: 2, stage: "verify", at: "2026-11-20T08:00:09Z" },
      ],
    };
    const rendered = view.render();
    expect(
      rendered.some(
        (node) =>
          node.props.role === "status" &&
          typeof node.props.children === "string" &&
          node.props.children.includes(percent),
      ),
    ).toBe(true);
    const diagnostic = rendered.find(
      (node) =>
        (node.props.entry as { provider_message?: string } | undefined)
          ?.provider_message === ownerText,
    );
    expect(diagnostic).toBeDefined();
    const html = renderToStaticMarkup(diagnostic!);
    expect(html).toContain(statusCopy);
    expect(html).toContain(
      "&lt;script&gt;no&lt;/script&gt; https://support.example/status",
    );
    expect(html).not.toMatch(/<script|<a\b|href=/u);
    expect(
      rendered.some(
        (node) =>
          node.type === "button" &&
          node.props.children === label &&
          typeof node.props.onClick === "function",
      ),
    ).toBe(true);
  },
);

describe("save-to-prepare handoff lock and sharing navigation", () => {
  it("notifies onSavePendingChange from save start through prepare handoff and releases while preparing runs", async () => {
    let resolvePut!: (value: unknown) => void;
    let resolvePrepare!: (value: unknown) => void;
    const calls: string[] = [];
    const request = vi.fn((path: string, options?: RequestInit) => {
      calls.push(`${options?.method ?? "GET"} ${path}`);
      if (path === "/api/admin/portfolio" && options?.method === "PUT") {
        return new Promise((resolve) => {
          resolvePut = resolve;
        });
      }
      if (
        path === "/api/admin/portfolio/prepare" &&
        options?.method === "POST"
      ) {
        return new Promise((resolve) => {
          resolvePrepare = resolve;
        });
      }
      return Promise.resolve({});
    });
    const onSavePendingChange = vi.fn();
    const view = workspace(
      "zh-TW",
      request as <T>(path: string, options?: RequestInit) => Promise<T>,
    );
    Object.assign(view.input, { onSavePendingChange });

    (view.button("儲存並準備 NPC").props.onClick as () => void)();
    expect(onSavePendingChange.mock.calls).toEqual([[true]]);
    expect(calls).toEqual(["PUT /api/admin/portfolio"]);

    resolvePut({
      content: "retained draft",
      sprite_base64: null,
      revision: "saved-v2",
    });
    await vi.waitFor(() =>
      expect(calls).toEqual([
        "PUT /api/admin/portfolio",
        "POST /api/admin/portfolio/prepare",
      ]),
    );
    // Still locked while waiting for the prepare request handoff to finish.
    expect(onSavePendingChange.mock.calls).toEqual([[true]]);

    resolvePrepare({
      state: "preparing",
      index_ready: false,
      draft_changed: false,
      error_code: null,
      retry_at: null,
      revision: "saved-v2",
      active_bundle_id: null,
    });
    await vi.waitFor(() =>
      expect(onSavePendingChange.mock.calls).toEqual([[true], [false]]),
    );
    // Once preparation has started in the background, leaving the page is allowed again.
    expect(
      view
        .render()
        .some(
          (node) =>
            node.props.role === "status" &&
            typeof node.props.children === "string" &&
            node.props.children.includes("可離開此頁再回來"),
        ),
    ).toBe(true);
  });

  it("releases onSavePendingChange on PUT failure, prepare failure, and draft-only save", async () => {
    let failAt: "put" | "prepare" | null = "put";
    const request = vi.fn(async (path: string) => {
      if (failAt === "put" && path === "/api/admin/portfolio") {
        throw new Error("REQUEST_FAILED");
      }
      if (failAt === "prepare" && path === "/api/admin/portfolio/prepare") {
        throw new Error("PORTFOLIO_PREPARE_FAILED");
      }
      return {
        content: "retained draft",
        sprite_base64: null,
        revision: "saved-v2",
      };
    });
    const onSavePendingChange = vi.fn();
    const view = workspace(
      "en",
      request as <T>(path: string, options?: RequestInit) => Promise<T>,
    );
    Object.assign(view.input, { onSavePendingChange });

    (view.button("Save and prepare NPC").props.onClick as () => void)();
    await vi.waitFor(() =>
      expect(onSavePendingChange.mock.calls).toEqual([[true], [false]]),
    );

    onSavePendingChange.mockClear();
    failAt = "prepare";
    (view.button("Save and prepare NPC").props.onClick as () => void)();
    await vi.waitFor(() =>
      expect(onSavePendingChange.mock.calls).toEqual([[true], [false]]),
    );

    onSavePendingChange.mockClear();
    failAt = null;
    (view.button("Save draft only").props.onClick as () => void)();
    await vi.waitFor(() =>
      expect(onSavePendingChange.mock.calls).toEqual([[true], [false]]),
    );
  });

  it("tracks the active sharing step chip and opens both optional disclosures symmetrically", () => {
    const panels: Record<string, { open: boolean }> = {
      "publication-appearance": { open: false },
      "publication-live-chat": { open: false },
    };
    vi.stubGlobal("document", {
      getElementById: (id: string) => panels[id] ?? null,
    });
    const view = workspace("zh-TW", vi.fn() as <T>() => Promise<T>);
    const navLinks = () => {
      const nav = view.render().find((node) => node.type === "nav")!;
      return elements(nav).filter((node) => node.type === "a");
    };
    const activeHref = () =>
      navLinks().find((link) => link.props["aria-current"] === "step")?.props
        .href;
    const detailsOpen = (id: string) =>
      view
        .render()
        .find((node) => node.type === "details" && node.props.id === id)?.props
        .open;

    expect(activeHref()).toBe("#local-publication-heading");
    expect(detailsOpen("publication-appearance")).toBe(false);
    expect(detailsOpen("publication-live-chat")).toBe(false);

    for (const href of [
      "#publication-appearance",
      "#visitor-questions-heading",
      "#pages-share-panel-heading",
      "#github-share-guide-heading",
      "#visitor-gateway-heading",
    ]) {
      const link = navLinks().find((node) => node.props.href === href)!;
      (link.props.onClick as () => void)();
      expect(activeHref()).toBe(href);
    }
    expect(detailsOpen("publication-appearance")).toBe(true);
    expect(detailsOpen("publication-live-chat")).toBe(true);
    expect(panels["publication-appearance"].open).toBe(true);
    expect(panels["publication-live-chat"].open).toBe(true);
  });

  it("locks workspace navigation and pauses sharing polling while a Pages operation is running", async () => {
    vi.useFakeTimers();
    try {
      let sharingRequests = 0;
      const initialSharing = {
        pages_url: "https://fixture.github.io/project/",
        configured: true,
        verified: false,
        verified_at: null,
        verified_content_sha256: null,
      };
      const request = vi.fn(async (path: string) => {
        if (path === "/api/admin/sharing/state") {
          sharingRequests += 1;
          if (sharingRequests > 1) throw new Error("SERVICE_NOT_READY");
          return initialSharing;
        }
        return {
          state: "ready",
          index_ready: true,
          draft_changed: false,
          error_code: null,
          retry_at: null,
          revision: "rev-1",
          active_bundle_id: "bundle-1",
        };
      });
      const onSavePendingChange = vi.fn();
      const view = workspace(
        "zh-TW",
        request as <T>(path: string, options?: RequestInit) => Promise<T>,
      );
      Object.assign(view.input, { onSavePendingChange });
      view.render();
      // Start the polling effect (deps: [request]).
      const pollEffect = hooks.effects.find(
        (item) =>
          item.deps && item.deps.length === 1 && item.deps[0] === request,
      )!;
      const cleanupPoll = pollEffect.fn() as (() => void) | undefined;
      await vi.advanceTimersByTimeAsync(0);
      expect(sharingRequests).toBe(1);

      const pagesPanel = () =>
        view.render().find((node) => "onOperationPendingChange" in node.props)!;
      expect(pagesPanel().props.observedState).toEqual(initialSharing);

      // Starting a Pages download/verify locks workspace navigation and pauses sharing polls.
      (pagesPanel().props.onOperationPendingChange as (v: boolean) => void)(
        true,
      );
      expect(onSavePendingChange).toHaveBeenLastCalledWith(true);

      await vi.advanceTimersByTimeAsync(3500);
      // Poll ran for portfolio/status, but skipped /api/admin/sharing/state and kept observedState intact.
      expect(sharingRequests).toBe(1);
      expect(pagesPanel().props.observedState).toEqual(initialSharing);

      // Finishing the Pages operation releases navigation lock and resumes polling.
      (pagesPanel().props.onOperationPendingChange as (v: boolean) => void)(
        false,
      );
      expect(onSavePendingChange).toHaveBeenLastCalledWith(false);
      await vi.advanceTimersByTimeAsync(3500);
      expect(sharingRequests).toBe(2);

      cleanupPoll?.();
    } finally {
      vi.useRealTimers();
    }
  });

  it("scrolls and focuses the target section on chip click, allows folding disclosures, and keeps clicked chip active", () => {
    const summaryFocus = vi.fn();
    const targets: Record<
      string,
      {
        tagName: string;
        open?: boolean;
        tabIndex: number;
        focus: ReturnType<typeof vi.fn>;
        scrollIntoView: ReturnType<typeof vi.fn>;
        querySelector?: ReturnType<typeof vi.fn>;
      }
    > = {
      "local-publication-heading": {
        tagName: "H2",
        tabIndex: 0,
        focus: vi.fn(),
        scrollIntoView: vi.fn(),
      },
      "publication-appearance": {
        tagName: "DETAILS",
        open: false,
        tabIndex: 0,
        focus: vi.fn(),
        scrollIntoView: vi.fn(),
        querySelector: vi.fn(() => ({
          tagName: "SUMMARY",
          focus: summaryFocus,
        })),
      },
      "pages-share-panel-heading": {
        tagName: "H2",
        tabIndex: 0,
        focus: vi.fn(),
        scrollIntoView: vi.fn(),
      },
      "publication-live-chat": {
        tagName: "DETAILS",
        open: false,
        tabIndex: 0,
        focus: vi.fn(),
        scrollIntoView: vi.fn(),
      },
      "visitor-gateway-heading": {
        tagName: "H2",
        tabIndex: 0,
        focus: vi.fn(),
        scrollIntoView: vi.fn(),
      },
    };
    const observerState: {
      callback:
        | ((
            entries: Array<{ target: unknown; isIntersecting: boolean }>,
          ) => void)
        | null;
    } = { callback: null };
    const observed: unknown[] = [];
    vi.stubGlobal("document", {
      getElementById: (id: string) => targets[id] ?? null,
    });
    vi.stubGlobal("window", {
      location: { hash: "" },
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(
          cb: (
            entries: Array<{ target: unknown; isIntersecting: boolean }>,
          ) => void,
        ) {
          observerState.callback = cb;
        }
        observe(element: unknown) {
          observed.push(element);
        }
        disconnect() {}
      },
    );
    const now = vi.spyOn(Date, "now").mockReturnValue(10_000);
    try {
      const view = workspace("zh-TW", vi.fn() as <T>() => Promise<T>);
      view.render();
      // Run the navigation/observer effect.
      const navEffect = hooks.effects.find(
        (item) => item.deps && item.deps.length === 0,
      );
      // Second empty-deps effect is the hash + IntersectionObserver effect.
      const emptyEffects = hooks.effects.filter(
        (item) => item.deps && item.deps.length === 0,
      );
      expect(navEffect).toBeDefined();
      emptyEffects[1]?.fn();
      // Live chat observer watches the always-visible <details> wrapper so collapsed sections still track.
      expect(observed).toContain(targets["publication-live-chat"]);

      const navLinks = () => {
        const nav = view.render().find((node) => node.type === "nav")!;
        return elements(nav).filter((node) => node.type === "a");
      };
      const activeHref = () =>
        navLinks().find((link) => link.props["aria-current"] === "step")?.props
          .href;

      // Clicking Pages scrolls the heading into view and focuses it without scroll.
      const pagesChip = navLinks().find(
        (link) => link.props.href === "#pages-share-panel-heading",
      )!;
      (pagesChip.props.onClick as () => void)();
      expect(
        targets["pages-share-panel-heading"].scrollIntoView,
      ).toHaveBeenCalledWith({ block: "start", behavior: "instant" });
      expect(targets["pages-share-panel-heading"].focus).toHaveBeenCalledWith({
        preventScroll: true,
      });

      // Clicking optional appearance opens disclosure, scrolls it, and focuses its summary.
      const appearanceChip = navLinks().find(
        (link) => link.props.href === "#publication-appearance",
      )!;
      (appearanceChip.props.onClick as () => void)();
      expect(targets["publication-appearance"].open).toBe(true);
      expect(
        targets["publication-appearance"].scrollIntoView,
      ).toHaveBeenCalledWith({ block: "start", behavior: "instant" });
      expect(summaryFocus).toHaveBeenCalledWith({ preventScroll: true });

      // Folding the disclosure via onToggle closes it cleanly; re-clicking the chip reopens it.
      const appearanceDetails = view
        .render()
        .find(
          (node) =>
            node.type === "details" &&
            node.props.id === "publication-appearance",
        )!;
      (appearanceDetails.props.onToggle as (event: unknown) => void)({
        currentTarget: { open: false },
      });
      expect(
        view
          .render()
          .find(
            (node) =>
              node.type === "details" &&
              node.props.id === "publication-appearance",
          )?.props.open,
      ).toBe(false);
      (appearanceChip.props.onClick as () => void)();
      expect(
        view
          .render()
          .find(
            (node) =>
              node.type === "details" &&
              node.props.id === "publication-appearance",
          )?.props.open,
      ).toBe(true);

      // Clicking live chat keeps its chip active even if an earlier section is also intersecting after 600ms.
      const liveChatChip = navLinks().find(
        (link) => link.props.href === "#visitor-gateway-heading",
      )!;
      (liveChatChip.props.onClick as () => void)();
      expect(activeHref()).toBe("#visitor-gateway-heading");
      expect(targets["publication-live-chat"].open).toBe(true);
      expect(
        targets["visitor-gateway-heading"].scrollIntoView,
      ).toHaveBeenCalledWith({ block: "start", behavior: "instant" });
      now.mockReturnValue(11_000);
      observerState.callback?.([
        { target: targets["pages-share-panel-heading"], isIntersecting: true },
        { target: targets["publication-live-chat"], isIntersecting: true },
      ]);
      expect(activeHref()).toBe("#visitor-gateway-heading");
    } finally {
      now.mockRestore();
    }
  });
});
