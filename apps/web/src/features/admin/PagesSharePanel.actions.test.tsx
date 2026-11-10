import {
  Children,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";
import { beforeEach, expect, it, vi } from "vitest";
import { PagesSharePanel, type PagesSharingState } from "./PagesSharePanel";

const hooks = vi.hoisted(() => ({ values: [] as unknown[], cursor: 0 }));
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useEffect: vi.fn(),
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
});

it("saves the target, walks one publishing panel at a time, and verifies explicitly", async () => {
  const saved: PagesSharingState = {
    pages_url: "https://fixture.github.io/project/",
    configured: true,
    verified: false,
    verified_at: null,
    verified_content_sha256: null,
  };
  const request = vi.fn(async (path: string) =>
    path.endsWith("/verify") ? { ...saved, verified: true } : saved,
  );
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
  const current = () =>
    render().find((node) => node.props["aria-current"] === "step")!;
  expect(current().props.children).toEqual([1, ". ", "Create website"]);
  const url = render().find((node) => node.props.id === "pages-share-url")!;
  (url.props.onChange as (event: unknown) => void)({
    target: { value: saved.pages_url },
  });
  click("Save");
  await vi.waitFor(() =>
    expect(input.onStateChange).toHaveBeenCalledWith(saved),
  );
  expect(current().props.children).toEqual([2, ". ", "Upload"]);
  click("Uploaded, next step");
  expect(current().props.children).toEqual([3, ". ", "Enable Pages"]);
  click("Pages enabled, next step");
  expect(current().props.children).toEqual([4, ". ", "Verify"]);
  expect(request).toHaveBeenCalledTimes(1);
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
  expect(
    render().filter(
      (node) => node.type === "div" && node.props.hidden === false,
    ),
  ).toHaveLength(1);
  const first = render().find(
    (node) =>
      node.type === "button" &&
      Array.isArray(node.props.children) &&
      node.props.children[0] === 1,
  )!;
  (first.props.onClick as () => void)();
  expect(current().props.children).toEqual([1, ". ", "Create website"]);
});
