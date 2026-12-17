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
