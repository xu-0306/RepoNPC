import { expectAdminChrome } from "./__fixtures__/adminChromeSweep";
import { isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AdminWorkspace, type AdminWorkspaceProps } from "./AdminWorkspace";
import { OnboardingStepper } from "./OnboardingStepper";
import { GUIDED_PROGRESS_COPY } from "./GuidedOnboardingView";
import { initialGuidedOnboardingState } from "./guidedOnboarding";
import { LANGUAGES } from "../../i18n/languages";

const hooks = vi.hoisted(() => ({
  direct: false,
  values: [] as unknown[],
  cursor: 0,
}));

vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return {
    ...actual,
    useState: (initial: unknown) => {
      if (!hooks.direct) return actual.useState(initial);
      const index = hooks.cursor++;
      if (!(index in hooks.values)) {
        hooks.values[index] =
          typeof initial === "function"
            ? (initial as () => unknown)()
            : initial;
      }
      return [
        hooks.values[index],
        (next: unknown) => {
          hooks.values[index] =
            typeof next === "function"
              ? (next as (prev: unknown) => unknown)(hooks.values[index])
              : next;
        },
      ];
    },
    useRef: (initial: unknown) => {
      if (!hooks.direct) return actual.useRef(initial);
      const index = hooks.cursor++;
      if (!(index in hooks.values)) hooks.values[index] = { current: initial };
      return hooks.values[index];
    },
    useEffect: (fn: () => void | (() => void), deps?: unknown[]) =>
      hooks.direct ? undefined : actual.useEffect(fn, deps),
  };
});

afterEach(() => {
  hooks.direct = false;
  hooks.values = [];
  hooks.cursor = 0;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// Node omits overlay portals. Expose authored popover content for the existing
// markup assertions; browser focus and dismissal still need browser checks.
vi.mock("react-aria-components", async (importOriginal) => {
  const rac = await importOriginal<typeof import("react-aria-components")>();
  return {
    ...rac,
    Popover: ({ children }: { children: ReactNode }) => <>{children}</>,
  };
});

function props(
  overrides: Partial<AdminWorkspaceProps> = {},
): AdminWorkspaceProps {
  return {
    locale: "en",
    draft: "schema_version: 1\n",
    validation: { valid: true, errors: [], warnings: [] },
    preview: {
      profile: {
        en: {
          display_name: "Ada",
          headline: "Builder",
          bio: "Evidence-backed work.",
        },
      },
      character: { mode: "builtin", revision: 1, png_base64: "abc" },
      cards: { "light-en": { png_base64: "card" } },
    },
    status: {
      active_bundle_id: "bundle-1",
      previous_bundle_id: null,
      pinned_bundle_id: null,
      last_checked_at: "2026-08-13T00:00:00Z",
    },
    snippet: {
      markdown:
        "[![RepoNPC](https://example.test/card.png)](https://example.test)",
    },
    busy: false,
    authenticated: true,
    notice: "",
    onDraftChange: vi.fn(),
    onValidate: vi.fn(),
    onPreview: vi.fn(),
    onCopy: vi.fn(),
    onLogout: vi.fn(),
    ...overrides,
  };
}

describe("AdminWorkspace", () => {
  it.each(LANGUAGES)(
    "preserves registry order, endonyms and the pressed state for $tag",
    ({ tag }) => {
      const markup = renderToStaticMarkup(
        <AdminWorkspace {...props({ locale: tag, onLocaleChange: vi.fn() })} />,
      );
      expectAdminChrome((chromeLocale) =>
        renderToStaticMarkup(
          <AdminWorkspace
            {...props({ locale: tag, onLocaleChange: vi.fn() })}
            locale={chromeLocale}
          />,
        ),
      );
      const group = markup.match(
        /<div\b(?=[^>]*class="admin-workspace__locale")(?=[^>]*role="group")(?=[^>]*aria-label="[^"]+")[^>]*>(.*?)<\/div>/,
      )?.[1];
      expect(group).toBeDefined();
      const buttons = [
        ...group!.matchAll(
          /<button\b[^>]*aria-label="([^"]+)"[^>]*aria-pressed="(true|false)"[^>]*>(.*?)<\/button>/g,
        ),
      ].map(([, label, pressed, text]) => ({ label, pressed, text }));
      expect(buttons).toEqual(
        LANGUAGES.map((language) => ({
          label: language.endonym,
          pressed: String(language.tag === tag),
          text: language.endonym,
        })),
      );
    },
  );

  it.each([
    ["zh-TW", "RepoNPC 管理工作區"],
    ["en", "RepoNPC admin workspace"],
  ] as const)(
    "keeps the brand paragraph unnamed and the navigation named in %s",
    (locale, title) => {
      const markup = renderToStaticMarkup(
        <AdminWorkspace
          {...props({ locale, guidedView: <h1>Page purpose</h1> })}
        />,
      );
      expect(markup).toContain('<p class="admin-workspace__title">RepoNPC</p>');
      expect(markup).not.toMatch(/<p\b[^>]*aria-label=/);
      expect(markup).toContain(
        `<nav aria-label="${title}" class="admin-workspace__modes">`,
      );
      expect(markup.match(/<main\b/g)).toHaveLength(1);
      expect(markup.match(/<header\b/g)).toHaveLength(1);
      const landmarks = [...markup.matchAll(/<(main|nav|header)\b[^>]*>/g)];
      const names = landmarks.map((landmark) => {
        const name = landmark[0].match(/aria-label="([^"]*)"/);
        if (!name) return landmark[1];
        expect(name[1].trim()).not.toBe("");
        return `${landmark[1]}:${name[1]}`;
      });
      expect(new Set(names).size).toBe(names.length);
    },
  );

  it("uses only the active canonical character on the static scene strip", () => {
    const markup = renderToStaticMarkup(
      <AdminWorkspace
        {...props({
          activeCharacter: {
            mode: "custom",
            revision: 42,
            asset_url: "/api/public/character.png?rev=42",
            frame_duration_ms: 160,
            movement: "none",
          },
        })}
      />,
    );
    expect(markup).toContain("/api/public/character.png?rev=42");
    expect(markup).not.toContain('class="admin-workspace__npc"');
    expect(markup).toContain('data-reduced-motion="true"');
    expect(markup).toContain('data-character-state="idle"');
    const empty = renderToStaticMarkup(<AdminWorkspace {...props()} />);
    expect(empty).toContain('class="admin-workspace__scene px-scene"');
    expect(empty).not.toContain('class="px-scene__npc"');
    expect(empty).not.toContain("character-renderer");
  });
  it("renders semantic editable, validation, preview, publication, and snippet regions", () => {
    const markup = renderToStaticMarkup(
      <AdminWorkspace
        {...props({ guidedView: <div />, workspaceMode: "advanced" })}
      />,
    );

    expect(markup).toContain(
      '<nav aria-label="RepoNPC admin workspace" class="admin-workspace__modes">',
    );
    expect(markup).toContain('class="admin-workspace__title"');
    expect(markup).toContain('aria-labelledby="admin-draft-heading"');
    expect(markup).toContain('aria-labelledby="admin-validation-heading"');
    expect(markup).toContain('aria-labelledby="admin-preview-heading"');
    expect(markup).toContain('aria-labelledby="admin-status-heading"');
    expect(markup).toContain('aria-labelledby="admin-snippet-heading"');
    expect(markup).toContain('aria-label="Unsaved character preview"');
    expect(markup).toContain(
      'aria-label="Unsaved RepoNPC card preview: light-en"',
    );
    expect(markup).not.toContain("data:image/png;base64");
    expect(markup).toContain("Unsaved preview");
    expect(markup).toContain("bundle-1");
    expect(markup).toContain("Copy snippet");
  });

  it("keeps field errors and warnings distinguishable with accessible roles", () => {
    const markup = renderToStaticMarkup(
      <AdminWorkspace
        {...props({
          validation: {
            valid: false,
            errors: [
              { path: "profile.bio.en", code: "required", message: "Required" },
            ],
            warnings: [
              {
                path: "card.revision",
                message: "Consider increasing revision",
              },
            ],
          },
        })}
      />,
    );

    expect(markup).toContain('role="alert"');
    expect(markup).toContain('aria-label="Errors"');
    expect(markup).toContain('role="status"');
    expect(markup).toContain('aria-label="Warnings"');
    expect(markup).toContain("profile.bio.en");
    expect(markup).toContain("Consider increasing revision");
  });

  it("disables editing actions when unauthenticated", () => {
    const signedOutMarkup = renderToStaticMarkup(
      <AdminWorkspace {...props({ authenticated: false })} />,
    );
    expect(signedOutMarkup).toContain('role="alert"');
    expect(signedOutMarkup).toContain("Sign in to an admin session");
    expect(signedOutMarkup).toMatch(/<textarea[^>]*disabled[^>]*>/);
  });

  it("does not cross-fallback a preview profile into another locale", () => {
    const markup = renderToStaticMarkup(
      <AdminWorkspace {...props({ locale: "zh-TW" })} />,
    );

    expect(markup).not.toContain("Ada");
    expect(markup).toContain("未儲存預覽");
  });

  it("keeps local validation and preview tools usable", () => {
    const markup = renderToStaticMarkup(<AdminWorkspace {...props()} />);

    expect(markup).toMatch(/<button[^>]*>Check configuration<\/button>/);
    expect(markup).toMatch(/<button[^>]*>Preview changes<\/button>/);
  });

  it("keeps degraded-operation notices inside the workspace", () => {
    const markup = renderToStaticMarkup(
      <AdminWorkspace
        {...props({
          notice:
            "You are signed in, but local portfolio management is not ready.",
        })}
      />,
    );

    expect(markup).toContain('class="admin-workspace__notice"');
    expect(markup).toContain('role="alert"');
    expect(markup).toContain("local portfolio management is not ready");
  });

  it("keeps Traditional Chinese and English presentation text complete", () => {
    const zhMarkup = renderToStaticMarkup(
      <AdminWorkspace
        {...props({
          locale: "zh-TW",
          guidedView: <div />,
          workspaceMode: "advanced",
        })}
      />,
    );
    expect(zhMarkup).toContain(
      '<nav aria-label="RepoNPC 管理工作區" class="admin-workspace__modes">',
    );
    expect(zhMarkup).toContain("未儲存預覽");
    expect(zhMarkup).toContain("README 複製片段");
  });

  it("renders the localized workspace shell and language controls", () => {
    const markup = renderToStaticMarkup(
      <AdminWorkspace {...props({ onLocaleChange: vi.fn() })} />,
    );

    expect(markup).toContain("Pixel Workshop");
    expect(markup).not.toContain("Follow the steps");
    expect(markup).not.toContain("admin-workspace__speech");
    expect(markup).toContain('aria-label="Interface language"');
    expect(markup).toContain('aria-pressed="true"');
    expect(markup).toContain("Setup guide");
    expect(markup).toContain('aria-label="Display settings"');
    expect(markup).toMatch(
      /<button(?=[^>]*aria-label="Display settings")(?=[^>]*aria-expanded="false")[^>]*>/,
    );
    expect(markup).toContain('role="dialog"');
    expect(markup).not.toContain('<details class="admin-display-settings"');
    expect(markup).toContain('id="admin-interface-scale"');
    expect(markup).toContain("Standard (100%)");
    expect(markup).toContain("Large (125%)");
    expect(markup).toContain("Comfortable (default, 112.5%)");
    expect(markup).toContain("Administrator");
  });

  it("gives ordinary character setup its own workspace and keeps raw YAML advanced", () => {
    const guided = renderToStaticMarkup(
      <AdminWorkspace
        {...props({
          guidedView: <section id="guided-fixture">Start guided setup</section>,
          characterAssetView: (
            <section id="character-fixture">Upload character art</section>
          ),
          workspaceMode: "guided",
          onWorkspaceModeChange: vi.fn(),
        })}
      />,
    );
    expect(guided).toContain('id="guided-fixture"');
    expect(guided).toContain("Character &amp; animation");
    expect(guided).not.toContain('id="character-fixture"');
    expect(guided).not.toContain('id="admin-config-draft"');

    const character = renderToStaticMarkup(
      <AdminWorkspace
        {...props({
          guidedView: <section id="guided-fixture">Start guided setup</section>,
          characterAssetView: (
            <section id="character-fixture">Upload character art</section>
          ),
          workspaceMode: "character",
          onWorkspaceModeChange: vi.fn(),
        })}
      />,
    );
    expect(character).toContain('id="character-fixture"');
    expect(character).not.toContain('id="guided-fixture"');
    expect(character).not.toContain('id="admin-config-draft"');

    const advanced = renderToStaticMarkup(
      <AdminWorkspace
        {...props({
          guidedView: <section id="guided-fixture">Start guided setup</section>,
          characterAssetView: (
            <section id="character-fixture">Upload character art</section>
          ),
          workspaceMode: "advanced",
          onWorkspaceModeChange: vi.fn(),
        })}
      />,
    );
    expect(advanced).not.toContain('id="guided-fixture"');
    expect(advanced).not.toContain('id="character-fixture"');
    expect(advanced).toContain('id="admin-config-draft"');
    expect(advanced).toMatch(
      /<button[^>]*aria-pressed="true"[^>]*>Advanced:[^<]+<\/button>/,
    );
    expect(advanced).not.toContain("edit raw YAML");
  });

  it("shows only the guided error surface while guided mode is active", () => {
    const guided = renderToStaticMarkup(
      <AdminWorkspace
        {...props({
          notice: "Global workspace failure",
          guidedView: <p role="alert">Guided operation failure</p>,
          workspaceMode: "guided",
          onWorkspaceModeChange: vi.fn(),
        })}
      />,
    );

    expect(guided).toContain("Guided operation failure");
    expect(guided).not.toContain("Global workspace failure");
    expect(guided.match(/role="alert"/g)).toHaveLength(1);

    const advanced = renderToStaticMarkup(
      <AdminWorkspace
        {...props({
          notice: "Global workspace failure",
          guidedView: <p role="alert">Guided operation failure</p>,
          workspaceMode: "advanced",
          onWorkspaceModeChange: vi.fn(),
        })}
      />,
    );

    expect(advanced).toContain("Global workspace failure");
    expect(advanced).not.toContain("Guided operation failure");
  });
});

it.each(["guided", "advanced", "character", "publish", "maintenance"] as const)(
  "renders the header help disclosure with route steps and share guide link in %s mode",
  (workspaceMode) => {
    const markup = renderToStaticMarkup(
      <AdminWorkspace
        {...props({
          workspaceMode,
          guidedRoute: "ai",
          guidedView: <h2 id="guided-onboarding-heading">Guide</h2>,
          characterAssetView: (
            <h2 id="admin-character-converter-heading">Character</h2>
          ),
          publicationView: <h2 id="local-publication-heading">Publication</h2>,
          maintenanceView: <h2 id="admin-maintenance-heading">Maintenance</h2>,
        })}
      />,
    );
    expect(markup).toContain('<details class="admin-workspace__help">');
    expect(markup).toContain(
      'class="px-button px-button--secondary" href="/admin/share-guide"',
    );
    for (const step of [
      "Prepare AI",
      "Discover and select",
      "Analyze",
      "Confirm contribution",
      "Basic profile",
    ]) {
      expect(markup).toContain(`<strong>${step}</strong>`);
    }
  },
);

it.each(["guided", "character", "publish", "advanced", "maintenance"] as const)(
  "keeps shell landmark order and the quest rail in %s mode",
  (workspaceMode) => {
    const markup = renderToStaticMarkup(
      <AdminWorkspace
        {...props({
          workspaceMode,
          busy: true,
          onLocaleChange: vi.fn(),
          guidedView: <h2 id="guided-onboarding-heading">Guide</h2>,
          characterAssetView: (
            <h2 id="admin-character-converter-heading">Character</h2>
          ),
          publicationView: <h2 id="local-publication-heading">Publish</h2>,
          maintenanceView: <h2 id="admin-maintenance-heading">Maintenance</h2>,
          questRail: (
            <OnboardingStepper
              copy={GUIDED_PROGRESS_COPY.en}
              locale="en"
              state={{ ...initialGuidedOnboardingState(), step: "analysis" }}
            />
          ),
        })}
      />,
    );
    const header = markup.indexOf("<header");
    const modes = markup.indexOf('class="admin-workspace__modes"');
    const rail = markup.indexOf('class="onboarding-stepper');
    const content = markup.indexOf('<main class="admin-workspace__content"');
    expect(header).toBeLessThan(modes);
    expect(modes).toBeLessThan(rail);
    expect(rail).toBeLessThan(content);
    const tabs = markup
      .slice(modes, rail)
      .match(
        /<button[^>]+class="px-tab(?: admin-workspace__advanced-tab)?"[^>]*>/g,
      )!;
    expect(tabs).toHaveLength(5);
    expect(
      tabs.filter((tab) => tab.includes("admin-workspace__advanced-tab")),
    ).toHaveLength(1);
    expect(tabs.every((tab) => tab.includes('disabled=""'))).toBe(true);
    expect(
      tabs.filter((tab) => tab.includes('aria-pressed="true"')),
    ).toHaveLength(1);
    expect(markup).toContain('aria-label="Interface language"');
    expect(markup).toContain('aria-label="Display settings"');
    expect(markup).toContain("Administrator");
    expect(markup).toContain("Log out");
  },
);

it("keeps optional modes conditional and uses full width when the rail has no applicable step", () => {
  for (const step of ["intro", "draft"] as const) {
    const markup = renderToStaticMarkup(
      <AdminWorkspace
        {...props({
          guidedView: <h2 id="guided-onboarding-heading">Guide</h2>,
          questRail: (
            <OnboardingStepper
              copy={GUIDED_PROGRESS_COPY.en}
              locale="en"
              state={{ ...initialGuidedOnboardingState(), step }}
            />
          ),
        })}
      />,
    );
    expect(markup).not.toContain('class="onboarding-stepper');
    expect(markup).not.toContain("Preview &amp; share");
    expect(markup).not.toContain(">Maintenance<");
    expect(
      markup.match(/class="px-tab(?: admin-workspace__advanced-tab)?"/g),
    ).toHaveLength(3);
    expect(
      markup.match(/class="px-tab admin-workspace__advanced-tab"/g),
    ).toHaveLength(1);
  }
});

it.each([
  ["zh-TW", "顯示設定", "使用說明", "管理員", "登出"],
  ["en", "Display settings", "Setup guide", "Administrator", "Log out"],
] as const)(
  "keeps full accessible utility names when the %s phone header shows icons",
  (locale, display, help, owner, logout) => {
    const markup = renderToStaticMarkup(
      <AdminWorkspace {...props({ locale, onLocaleChange: vi.fn() })} />,
    );
    const header = markup.slice(
      markup.indexOf("<header"),
      markup.indexOf("</header>"),
    );
    expect(
      header.match(/class="admin-workspace__utility-label"/g),
    ).toHaveLength(3);
    expect(header).toMatch(
      new RegExp(`<button[^>]*aria-label="${display}"[^>]*>`),
    );
    expect(header).toContain(
      `<span class="admin-workspace__utility-label">${display}</span>`,
    );
    expect(header).toMatch(
      new RegExp(
        `<details class="admin-workspace__help"><summary aria-label="${help}"><span aria-hidden="true">\\?</span><span class="admin-workspace__utility-label">${help}</span></summary>`,
      ),
    );
    expect(header).toContain(
      `<span aria-hidden="true">R</span><span class="admin-workspace__utility-label">${owner}</span>`,
    );
    expect(header).toContain(`aria-label="${owner}"`);
    expect(header).toMatch(
      new RegExp(
        `<button class="admin-workspace__logout[^>]*>${logout}</button>`,
      ),
    );
    expect(header).toContain('aria-label="繁體中文"');
    expect(header).toContain('aria-label="English"');
    expect(header).not.toMatch(
      /class="admin-workspace__utility-label"[^>]*aria-hidden/,
    );
  },
);

it.each(["zh-TW", "en"] as const)(
  "locks tab switching and logout with an accessible status during save-to-prepare handoff in %s and unlocks when cleared",
  (locale) => {
    const locked = renderToStaticMarkup(
      <AdminWorkspace
        {...props({
          locale,
          workspaceMode: "publish",
          navigationLocked: true,
          guidedView: <h2 id="guided-onboarding-heading">Guide</h2>,
          characterAssetView: (
            <h2 id="admin-character-converter-heading">Character</h2>
          ),
          publicationView: <h2 id="local-publication-heading">Publish</h2>,
          maintenanceView: <h2 id="admin-maintenance-heading">Maintenance</h2>,
        })}
      />,
    );
    expect(locked).toContain('id="admin-navigation-lock-reason" role="status"');
    expect(locked).toMatch(
      /<button[^>]*class="admin-workspace__logout[^"]*"[^>]*aria-describedby="admin-navigation-lock-reason"[^>]*disabled=""[^>]*>/,
    );
    const tabs = locked.match(
      /<button[^>]+class="px-tab(?: admin-workspace__advanced-tab)?"[^>]*>/g,
    )!;
    expect(tabs).toHaveLength(5);
    expect(
      tabs.every(
        (tab) =>
          tab.includes('disabled=""') &&
          tab.includes('aria-describedby="admin-navigation-lock-reason"'),
      ),
    ).toBe(true);
    expectAdminChrome((chrome) =>
      renderToStaticMarkup(
        <AdminWorkspace
          {...props({
            locale: chrome,
            workspaceMode: "publish",
            navigationLocked: true,
            guidedView: <h2 id="guided-onboarding-heading">Guide</h2>,
            publicationView: <h2 id="local-publication-heading">Publish</h2>,
          })}
        />,
      ),
    );

    const unlocked = renderToStaticMarkup(
      <AdminWorkspace
        {...props({
          locale,
          workspaceMode: "publish",
          navigationLocked: false,
          guidedView: <h2 id="guided-onboarding-heading">Guide</h2>,
          publicationView: <h2 id="local-publication-heading">Publish</h2>,
        })}
      />,
    );
    expect(unlocked).not.toContain("admin-navigation-lock-reason");
    expect(unlocked).not.toMatch(
      /<button[^>]*class="admin-workspace__logout[^"]*"[^>]*disabled=""/,
    );
  },
);

it("renders focusable blocked feedback with recovery actions on non-guided pages only", () => {
  const blockedNotice = {
    key: 1,
    message: "Cannot return directly to guided setup.",
    detail: "Your draft is kept unchanged.",
    actions: [
      {
        label: "Continue editing settings file",
        variant: "primary" as const,
        onClick: vi.fn(),
      },
      {
        label: "Download current draft (reponpc.yml)",
        variant: "secondary" as const,
        onClick: vi.fn(),
      },
    ],
  };
  const advanced = renderToStaticMarkup(
    <AdminWorkspace
      {...props({
        workspaceMode: "advanced",
        guidedView: <div>Guided</div>,
        blockedNotice,
      })}
    />,
  );
  expect(advanced).toContain(
    'id="admin-workspace-blocked-notice" role="alert" tabindex="-1"',
  );
  expect(advanced).toContain("Cannot return directly to guided setup.");
  expect(advanced).toContain("Your draft is kept unchanged.");
  expect(advanced).toContain("Continue editing settings file");
  expect(advanced).toContain("Download current draft (reponpc.yml)");

  const guided = renderToStaticMarkup(
    <AdminWorkspace
      {...props({
        workspaceMode: "guided",
        guidedView: <p role="alert">Guided error</p>,
        blockedNotice,
      })}
    />,
  );
  expect(guided).not.toContain("admin-workspace-blocked-notice");
});

it.each(["zh-TW", "en"] as const)(
  "formats timestamped website data versions and last-checked times on the advanced page in %s",
  (locale) => {
    const activeId = "20261210T171937Z-a1b2c3d4";
    const pinnedId = "20261209T080000Z-prev0001";
    const checkedAt = "2026-12-10T18:30:00Z";
    const markup = renderToStaticMarkup(
      <AdminWorkspace
        {...props({
          locale,
          workspaceMode: "advanced",
          status: {
            active_bundle_id: activeId,
            previous_bundle_id: pinnedId,
            pinned_bundle_id: pinnedId,
            last_checked_at: checkedAt,
          },
        })}
      />,
    );
    const expectedActive = new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date("2026-12-10T17:19:37Z"));
    const expectedChecked = new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(checkedAt));
    expect(markup).toContain(
      `<time dateTime="2026-12-10T17:19:37.000Z" title="${activeId}">${expectedActive}</time>`,
    );
    expect(markup).toContain(`<code>${activeId}</code>`);
    expect(markup).toContain(`<code>${pinnedId}</code>`);
    expect(markup).toContain(
      `<time dateTime="${checkedAt}">${expectedChecked}</time>`,
    );
  },
);

it("does not pull viewport back to an in-page anchor link on pointer/touch focus, while uncovering keyboard-obscured controls", () => {
  hooks.direct = true;
  const frames: FrameRequestCallback[] = [];
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
    frames.push(cb);
    return frames.length;
  });
  const elementFromPoint = vi.fn();
  const activeElementRef: { current: unknown } = { current: null };
  vi.stubGlobal("document", {
    elementFromPoint,
    get activeElement() {
      return activeElementRef.current;
    },
  });
  const now = vi.spyOn(Date, "now").mockReturnValue(5000);
  hooks.cursor = 0;
  const root = AdminWorkspace(
    props({ workspaceMode: "publish", publicationView: <div /> }),
  ) as ReactElement<Record<string, unknown>>;
  expect(isValidElement(root)).toBe(true);
  const onPointerDownCapture = root.props.onPointerDownCapture as () => void;
  const onTouchStartCapture = root.props.onTouchStartCapture as () => void;
  const onKeyDownCapture = root.props.onKeyDownCapture as () => void;
  const onFocusCapture = root.props.onFocusCapture as (event: {
    target: unknown;
  }) => void;

  const makeTarget = (
    tagName: string,
    href: string | null,
    rect = { left: 10, top: 20, width: 100, height: 32 },
  ) => ({
    tagName,
    hasAttribute: () => false,
    getAttribute: (name: string) => (name === "href" ? href : null),
    closest: () => null,
    getBoundingClientRect: () => rect,
    contains: (other: unknown) => other === target,
    scrollIntoView: vi.fn(),
  });
  let target = makeTarget("A", "#pages-share-panel-heading", {
    left: 10,
    top: -2400,
    width: 100,
    height: 32,
  });

  // 1. Fast pointer click on an in-page anchor link skips rAF scroll-back immediately.
  activeElementRef.current = target;
  onPointerDownCapture();
  onFocusCapture({ target });
  expect(frames).toHaveLength(0);
  expect(target.scrollIntoView).not.toHaveBeenCalled();

  // 2. Touch tap on an in-page anchor link also skips scroll-back immediately.
  now.mockReturnValue(7000);
  onTouchStartCapture();
  now.mockReturnValue(7100);
  onFocusCapture({ target });
  expect(frames).toHaveLength(0);
  expect(target.scrollIntoView).not.toHaveBeenCalled();

  // 3. Even without a pointer timestamp (e.g. synthetic focus + hash scroll),
  //    off-screen anchor (elementFromPoint -> null) must not scroll back to top.
  onKeyDownCapture();
  elementFromPoint.mockReturnValue(null);
  onFocusCapture({ target });
  expect(frames).toHaveLength(1);
  frames.shift()!(0);
  expect(target.scrollIntoView).not.toHaveBeenCalled();

  // 4. If focus already moved elsewhere before rAF fires, do not scroll the stale target.
  const fixedOverlay = { tagName: "DIV" };
  elementFromPoint.mockReturnValue(fixedOverlay);
  activeElementRef.current = { tagName: "H2" };
  onFocusCapture({ target });
  expect(frames).toHaveLength(1);
  frames.shift()!(0);
  expect(target.scrollIntoView).not.toHaveBeenCalled();

  // 5. Keyboard Tab onto a control covered inside the viewport by a fixed bar still uncovers it.
  target = makeTarget("BUTTON", null, {
    left: 16,
    top: 760,
    width: 140,
    height: 40,
  });
  activeElementRef.current = target;
  elementFromPoint.mockReturnValue(fixedOverlay);
  onKeyDownCapture();
  onFocusCapture({ target });
  expect(frames).toHaveLength(1);
  frames.shift()!(0);
  expect(target.scrollIntoView).toHaveBeenCalledWith({
    block: "center",
    behavior: "instant",
  });
});

it("offers direct reponpc.yml download and post-validation Preview & share save guidance in all three locales", () => {
  const onDownloadDraft = vi.fn();
  const onWorkspaceModeChange = vi.fn();

  // Trilingual check for invalidLanguages + direct download button.
  expectAdminChrome(
    (locale) =>
      renderToStaticMarkup(
        <AdminWorkspace
          {...props({
            locale,
            workspaceMode: "advanced",
            guidedView: <div />,
            publicationView: <div />,
            invalidLanguages: true,
            validation: {
              valid: false,
              errors: [
                {
                  path: "profile.headline",
                  code: "value_error",
                  message: "Error",
                },
              ],
              warnings: [],
            },
            onDownloadDraft,
            onWorkspaceModeChange,
          })}
        />,
      ),
    [
      "reponpc.yml",
      "zh-TW",
      "zh-CN",
      "en",
      "locales.supported",
      "locales.default",
    ],
    ["profile.headline", "Error"],
  );

  // Trilingual check for valid draft guidance pointing to Preview & share -> Save draft only.
  expectAdminChrome(
    (locale) =>
      renderToStaticMarkup(
        <AdminWorkspace
          {...props({
            locale,
            workspaceMode: "advanced",
            guidedView: <div />,
            publicationView: <div />,
            validation: { valid: true, errors: [], warnings: [] },
            onDownloadDraft,
            onWorkspaceModeChange,
          })}
        />,
      ),
    ["reponpc.yml"],
  );

  const zhValid = renderToStaticMarkup(
    <AdminWorkspace
      {...props({
        locale: "zh-TW",
        workspaceMode: "advanced",
        guidedView: <div />,
        publicationView: <div />,
        validation: { valid: true, errors: [], warnings: [] },
        onDownloadDraft,
        onWorkspaceModeChange,
      })}
    />,
  );
  expect(zhValid).toContain("下載目前草稿（reponpc.yml）");
  expect(zhValid).toContain("只儲存草稿");
  expect(zhValid).toContain("前往預覽與分享");

  const enValid = renderToStaticMarkup(
    <AdminWorkspace
      {...props({
        locale: "en",
        workspaceMode: "advanced",
        guidedView: <div />,
        publicationView: <div />,
        validation: { valid: true, errors: [], warnings: [] },
        onDownloadDraft,
        onWorkspaceModeChange,
      })}
    />,
  );
  expect(enValid).toContain("Download current draft (reponpc.yml)");
  expect(enValid).toContain("Save draft only");
  expect(enValid).toContain("Open Preview &amp; share");

  // Download button is disabled when draft is empty.
  const emptyDraftMarkup = renderToStaticMarkup(
    <AdminWorkspace
      {...props({
        locale: "en",
        draft: "   ",
        workspaceMode: "advanced",
        guidedView: <div />,
        onDownloadDraft,
      })}
    />,
  );
  expect(emptyDraftMarkup).toMatch(
    /<button[^>]*disabled=""[^>]*>Download current draft \(reponpc\.yml\)<\/button>/,
  );
});
