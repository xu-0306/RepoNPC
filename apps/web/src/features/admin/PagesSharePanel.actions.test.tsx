import {
  Children,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PagesSharePanel, type PagesSharingState } from "./PagesSharePanel";

const hooks = vi.hoisted(() => ({
  values: [] as unknown[],
  cursor: 0,
  effects: [] as (() => unknown)[],
}));
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useEffect: (effect: () => unknown, deps: unknown[]) => {
    const index = hooks.cursor++;
    const previous = hooks.values[index] as unknown[] | undefined;
    if (previous?.every((value, position) => value === deps[position])) return;
    hooks.values[index] = deps;
    hooks.effects.push(effect);
  },
  useState: (initial: unknown) => {
    const index = hooks.cursor++;
    if (!(index in hooks.values)) hooks.values[index] = initial;
    return [
      hooks.values[index],
      (value: unknown) => {
        hooks.values[index] = value;
      },
    ];
  },
  useRef: (initial: unknown) => {
    const index = hooks.cursor++;
    if (!(index in hooks.values)) hooks.values[index] = { current: initial };
    return hooks.values[index];
  },
}));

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
afterEach(() => {
  vi.unstubAllGlobals();
});

it("saves the target then downloads, walks one publishing panel at a time, and verifies explicitly", async () => {
  const saved: PagesSharingState = {
    pages_url: "https://fixture.github.io/project/",
    configured: true,
    verified: false,
    verified_at: null,
    verified_content_sha256: null,
  };
  const order: string[] = [];
  const request = vi.fn(async (path: string) => {
    order.push(path);
    return path.endsWith("/verify") ? { ...saved, verified: true } : saved;
  });
  const fetchMock = vi.fn(async (path: string) => {
    order.push(path);
    return new Response(new Uint8Array([80, 75, 5, 6]), {
      status: 200,
      headers: { "content-type": "application/zip" },
    });
  });
  const link = { href: "", download: "", click: vi.fn(), remove: vi.fn() };
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("document", {
    createElement: () => link,
    body: { append: vi.fn() },
  });
  vi.stubGlobal("URL", {
    ...URL,
    createObjectURL: vi.fn(() => "blob:site-zip"),
    revokeObjectURL: vi.fn(),
  });
  const input = {
    locale: "en" as const,
    account: "fixture",
    request: request as unknown as <T>(
      path: string,
      options?: RequestInit,
    ) => Promise<T>,
    observedState: { ...saved, pages_url: null, configured: false },
    onStateChange: vi.fn(),
    onOperationPendingChange: vi.fn(),
    npcPrepared: true,
  };
  const render = () => {
    hooks.cursor = 0;
    return elements(PagesSharePanel(input));
  };
  const click = (label: string) => {
    const button = render().find(
      (node) => node.type === "button" && node.props.children === label,
    )!;
    expect(button.props.disabled).toBeFalsy();
    (button.props.onClick as () => void)();
  };
  const verifyButton = () =>
    render().find(
      (node) =>
        node.type === "button" && node.props.children === "Check Pages site",
    )!;
  expect(verifyButton().props.disabled).toBe(true);
  const url = render().find((node) => node.props.id === "pages-share-url")!;
  (url.props.onChange as (event: unknown) => void)({
    target: { value: saved.pages_url },
  });
  click("Save URL and download website ZIP");
  await vi.waitFor(() => expect(link.click).toHaveBeenCalledTimes(1));
  expect(input.onStateChange).toHaveBeenCalledWith(saved);
  expect(order).toEqual([
    "/api/admin/sharing/pages",
    "/api/admin/sharing/export",
  ]);
  expect(link.download).toBe("reponpc-site.zip");
  click("Check Pages site");
  await vi.waitFor(() =>
    expect(input.onStateChange).toHaveBeenCalledWith({
      ...saved,
      verified: true,
    }),
  );
  expect(request).toHaveBeenLastCalledWith(
    "/api/admin/sharing/verify",
    expect.objectContaining({ method: "POST" }),
  );
});

it.each([
  ["keeps the download when the saved URL comes back as observed state", true],
  ["cancels the download when another source changes the URL", false],
])("%s", async (_name, ownSave) => {
  const initial: PagesSharingState = {
    pages_url: null,
    configured: false,
    verified: false,
    verified_at: null,
    verified_content_sha256: null,
  };
  const saved = {
    ...initial,
    configured: true,
    pages_url: "https://fixture.github.io/project/",
  };
  const link = { href: "", download: "", click: vi.fn(), remove: vi.fn() };
  const input = {
    locale: "en" as const,
    account: "fixture",
    request: (async () => saved) as unknown as <T>() => Promise<T>,
    observedState: initial,
    onStateChange: vi.fn((value: PagesSharingState | null) => {
      input.observedState = value!;
    }),
    onOperationPendingChange: vi.fn(),
    npcPrepared: true,
  };
  // Renders the panel and runs the effects whose dependencies changed.
  const commit = () => {
    hooks.cursor = 0;
    const nodes = elements(PagesSharePanel(input));
    for (const effect of hooks.effects.splice(0)) effect();
    return nodes;
  };
  let signal: AbortSignal | undefined;
  vi.stubGlobal("fetch", async (_path: string, options: RequestInit) => {
    signal = options.signal!;
    if (!ownSave)
      input.observedState = {
        ...saved,
        pages_url: "https://fixture.github.io/other/",
      };
    commit();
    signal.throwIfAborted();
    return new Response(new Uint8Array([80, 75, 5, 6]), {
      headers: { "content-type": "application/zip" },
    });
  });
  vi.stubGlobal("document", {
    createElement: () => link,
    body: { append: vi.fn() },
  });
  vi.stubGlobal("URL", {
    ...URL,
    createObjectURL: () => "blob:site-zip",
    revokeObjectURL: vi.fn(),
  });
  commit();
  commit();
  const button = commit().find(
    (node) => node.props["data-testid"] === "pages-site-download",
  )!;
  (button.props.onClick as () => void)();
  await vi.waitFor(() => expect(signal).toBeDefined());
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(signal!.aborted).toBe(!ownSave);
  expect(link.click).toHaveBeenCalledTimes(ownSave ? 1 : 0);
});

it.each(["zh-TW", "en"] as const)(
  "marks an edited verified Pages URL as unsaved, names the verified URL in use, and restores cleanly in %s",
  (locale) => {
    const zh = locale === "zh-TW";
    const verified: PagesSharingState = {
      pages_url: "https://fixture.github.io/project/",
      configured: true,
      verified: true,
      verified_at: "2026-12-25T00:00:00Z",
      verified_content_sha256: "a".repeat(64),
    };
    const onPendingUrlChange = vi.fn();
    const input = {
      locale,
      account: "fixture",
      request: vi.fn() as unknown as <T>(
        path: string,
        options?: RequestInit,
      ) => Promise<T>,
      observedState: verified,
      onStateChange: vi.fn(),
      onOperationPendingChange: vi.fn(),
      onPendingUrlChange,
      npcPrepared: true,
    };
    const render = () => {
      hooks.cursor = 0;
      return elements(PagesSharePanel(input));
    };

    const initialStatus = render().find(
      (node) => node.props.role === "status",
    )!;
    expect(initialStatus.props.children).toBe(zh ? "已核對" : "Verified");

    const urlField = render().find(
      (node) => node.props.id === "pages-share-url",
    )!;
    (urlField.props.onChange as (event: unknown) => void)({
      target: { value: "https://fixture.github.io/second/" },
    });
    expect(onPendingUrlChange).toHaveBeenLastCalledWith(
      "https://fixture.github.io/second/",
    );

    const edited = render();
    const editedStatus = edited.find((node) => node.props.role === "status")!;
    expect(editedStatus.props.children).not.toBe(zh ? "已核對" : "Verified");
    expect(String(editedStatus.props.children)).toContain(
      zh ? "輸入中的網址尚未儲存" : "Entered URL is not saved yet",
    );
    const verifiedLine = edited.find(
      (node) => node.props["data-testid"] === "pages-verified-url-in-use",
    )!;
    const verifiedCode = elements(verifiedLine).find(
      (node) => node.type === "code",
    )!;
    expect(verifiedCode.props.children).toBe(verified.pages_url);
    const verifyBtn = edited.find(
      (node) =>
        node.type === "button" &&
        node.props.children === (zh ? "核對 Pages 網站" : "Check Pages site"),
    )!;
    expect(verifyBtn.props.disabled).toBe(true);

    const restoreBtn = edited.find(
      (node) =>
        node.type === "button" &&
        node.props.children === (zh ? "還原已儲存網址" : "Restore saved URL"),
    )!;
    (restoreBtn.props.onClick as () => void)();
    expect(onPendingUrlChange).toHaveBeenLastCalledWith(null);

    const restored = render();
    expect(
      restored.find((node) => node.props.role === "status")!.props.children,
    ).toBe(zh ? "已核對" : "Verified");
    expect(
      restored.find((node) => node.props.id === "pages-share-url")!.props.value,
    ).toBe(verified.pages_url);
  },
);

it("keeps a slow ZIP download and verification running across locale switches and renders notices in the new locale", async () => {
  const initial: PagesSharingState = {
    pages_url: null,
    configured: false,
    verified: false,
    verified_at: null,
    verified_content_sha256: null,
  };
  const saved: PagesSharingState = {
    pages_url: "https://fixture.github.io/project/",
    configured: true,
    verified: false,
    verified_at: null,
    verified_content_sha256: null,
  };
  const verifiedState: PagesSharingState = {
    ...saved,
    verified: true,
    verified_at: "2026-12-25T00:00:00Z",
    verified_content_sha256: "b".repeat(64),
  };
  let resolveExport!: (response: Response) => void;
  let resolveVerify!: (value: PagesSharingState) => void;
  let exportSignal: AbortSignal | undefined;
  let verifySignal: AbortSignal | undefined;
  const link = { href: "", download: "", click: vi.fn(), remove: vi.fn() };
  vi.stubGlobal("document", {
    createElement: () => link,
    body: { append: vi.fn() },
  });
  vi.stubGlobal("URL", {
    ...URL,
    createObjectURL: () => "blob:site-zip",
    revokeObjectURL: vi.fn(),
  });
  vi.stubGlobal("fetch", (_path: string, options: RequestInit) => {
    exportSignal = options.signal ?? undefined;
    return new Promise<Response>((resolve) => {
      resolveExport = resolve;
    });
  });
  const request = vi.fn((path: string, options?: RequestInit) => {
    if (path === "/api/admin/sharing/pages") return Promise.resolve(saved);
    if (path === "/api/admin/sharing/verify") {
      verifySignal = options?.signal ?? undefined;
      return new Promise<PagesSharingState>((resolve) => {
        resolveVerify = resolve;
      });
    }
    return Promise.resolve(saved);
  });
  const input: {
    locale: "zh-TW" | "zh-CN" | "en";
    account: string;
    request: <T>(path: string, options?: RequestInit) => Promise<T>;
    observedState: PagesSharingState;
    onStateChange: ReturnType<typeof vi.fn>;
    onOperationPendingChange: ReturnType<typeof vi.fn>;
    npcPrepared: boolean;
  } = {
    locale: "zh-TW",
    account: "fixture",
    request: request as unknown as <T>(
      path: string,
      options?: RequestInit,
    ) => Promise<T>,
    observedState: initial,
    onStateChange: vi.fn((value: PagesSharingState | null) => {
      if (value) input.observedState = value;
    }),
    onOperationPendingChange: vi.fn(),
    npcPrepared: true,
  };
  const commit = () => {
    hooks.cursor = 0;
    const nodes = elements(PagesSharePanel(input));
    for (const effect of hooks.effects.splice(0)) effect();
    return nodes;
  };

  commit();
  const urlField = commit().find(
    (node) => node.props.id === "pages-share-url",
  )!;
  (urlField.props.onChange as (event: unknown) => void)({
    target: { value: saved.pages_url },
  });
  const downloadBtn = commit().find(
    (node) => node.props["data-testid"] === "pages-site-download",
  )!;
  (downloadBtn.props.onClick as () => void)();
  await vi.waitFor(() => expect(exportSignal).toBeDefined());

  // Switch interface language while ZIP export is still in flight.
  input.locale = "en";
  commit();
  expect(exportSignal!.aborted).toBe(false);

  resolveExport(
    new Response(new Uint8Array([80, 75, 5, 6]), {
      status: 200,
      headers: { "content-type": "application/zip" },
    }),
  );
  await vi.waitFor(() => expect(link.click).toHaveBeenCalledTimes(1));
  const zipAlert = commit().find((node) => node.props.role === "alert")!;
  expect(String(zipAlert.props.children)).toContain("Pages URL saved");

  // Switch language again while verification is in flight.
  const verifyBtn = commit().find(
    (node) =>
      node.type === "button" && node.props.children === "Check Pages site",
  )!;
  (verifyBtn.props.onClick as () => void)();
  await vi.waitFor(() => expect(verifySignal).toBeDefined());

  input.locale = "zh-CN";
  commit();
  expect(verifySignal!.aborted).toBe(false);

  resolveVerify(verifiedState);
  await vi.waitFor(() =>
    expect(input.onStateChange).toHaveBeenCalledWith(verifiedState),
  );
  const verifyAlert = commit().find((node) => node.props.role === "alert")!;
  expect(String(verifyAlert.props.children)).toContain("相符");
});

it("explains that the URL was saved and can be retried when ZIP export fails after saving", async () => {
  const initial: PagesSharingState = {
    pages_url: null,
    configured: false,
    verified: false,
    verified_at: null,
    verified_content_sha256: null,
  };
  const saved: PagesSharingState = {
    pages_url: "https://fixture.github.io/project/",
    configured: true,
    verified: false,
    verified_at: null,
    verified_content_sha256: null,
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("{}", { status: 503 })),
  );
  const input = {
    locale: "zh-TW" as "zh-TW" | "en",
    account: "fixture",
    request: vi.fn(async () => saved) as unknown as <T>(
      path: string,
      options?: RequestInit,
    ) => Promise<T>,
    observedState: initial,
    onStateChange: vi.fn((value: PagesSharingState | null) => {
      if (value) input.observedState = value;
    }),
    onOperationPendingChange: vi.fn(),
    npcPrepared: true,
  };
  const render = () => {
    hooks.cursor = 0;
    return elements(PagesSharePanel(input));
  };
  const urlField = render().find(
    (node) => node.props.id === "pages-share-url",
  )!;
  (urlField.props.onChange as (event: unknown) => void)({
    target: { value: saved.pages_url },
  });
  const btn = render().find(
    (node) => node.props["data-testid"] === "pages-site-download",
  )!;
  (btn.props.onClick as () => void)();
  await vi.waitFor(() => {
    const alert = render().find((node) => node.props.role === "alert");
    expect(String(alert?.props.children)).toContain("Pages 網址已儲存");
    expect(String(alert?.props.children)).toContain("下載網站 ZIP 檔");
  });
  // Switching locale re-renders the saved-and-retry notice in English.
  input.locale = "en";
  const enAlert = render().find((node) => node.props.role === "alert")!;
  expect(String(enAlert.props.children)).toContain("Pages URL was saved");
  expect(String(enAlert.props.children)).toContain("Download website ZIP file");
});

it("clears stale verification success notices when the URL is edited, cleared, or restored", async () => {
  const verified: PagesSharingState = {
    pages_url: "https://fixture.github.io/site-a/",
    configured: true,
    verified: true,
    verified_at: "2026-12-25T00:00:00Z",
    verified_content_sha256: "a".repeat(64),
  };
  const onPendingUrlChange = vi.fn();
  const input = {
    locale: "zh-TW" as const,
    account: "fixture",
    request: vi.fn(async () => verified) as unknown as <T>(
      path: string,
      options?: RequestInit,
    ) => Promise<T>,
    observedState: verified,
    onStateChange: vi.fn(),
    onOperationPendingChange: vi.fn(),
    onPendingUrlChange,
    npcPrepared: true,
  };
  const render = () => {
    hooks.cursor = 0;
    return elements(PagesSharePanel(input));
  };

  // Run verification so the success alert is visible.
  const verifyBtn = render().find(
    (node) =>
      node.type === "button" && node.props.children === "核對 Pages 網站",
  )!;
  (verifyBtn.props.onClick as () => void)();
  await vi.waitFor(() => {
    const alert = render().find((node) => node.props.role === "alert");
    expect(String(alert?.props.children)).toContain("相符");
  });

  const uploadUrl = () =>
    render().find((node) => node.props["data-testid"] === "pages-site-upload")
      ?.props.href;
  expect(uploadUrl()).toBe("https://github.com/fixture/site-a/upload");

  // Editing A -> B clears the stale verification success alert.
  const urlField = render().find(
    (node) => node.props.id === "pages-share-url",
  )!;
  (urlField.props.onChange as (event: unknown) => void)({
    target: { value: "https://fixture.github.io/site-b/" },
  });
  expect(render().find((node) => node.props.role === "alert")).toBeUndefined();
  expect(onPendingUrlChange).toHaveBeenLastCalledWith(
    "https://fixture.github.io/site-b/",
  );

  expect(uploadUrl()).toBe("https://github.com/fixture/site-b/upload");

  // Clearing the field emits empty pending URL and shows cleared status, with no stale alert.
  (urlField.props.onChange as (event: unknown) => void)({
    target: { value: "" },
  });
  const clearedNodes = render();
  expect(uploadUrl()).toBeUndefined();
  expect(
    clearedNodes.find((node) => node.props.role === "alert"),
  ).toBeUndefined();
  expect(
    String(
      clearedNodes.find((node) => node.props.role === "status")?.props.children,
    ),
  ).toContain("網址已清空但尚未儲存");
  expect(onPendingUrlChange).toHaveBeenLastCalledWith("");

  // Restoring saved URL returns to verified status with no lingering alert.
  const restoreBtn = clearedNodes.find(
    (node) =>
      node.type === "button" && node.props.children === "還原已儲存網址",
  )!;
  (restoreBtn.props.onClick as () => void)();
  expect(uploadUrl()).toBe("https://github.com/fixture/site-a/upload");
  expect(render().find((node) => node.props.role === "alert")).toBeUndefined();
  expect(onPendingUrlChange).toHaveBeenLastCalledWith(null);
});
