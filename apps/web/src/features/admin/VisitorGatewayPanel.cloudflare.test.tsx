import {
  Children,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";
import { expect, it, vi } from "vitest";
import { CloudflareGuide } from "./CloudflareGuide";
import { CloudflareWorkerGuide } from "./CloudflareWorkerGuide";
import workerSource from "./cloudflare-worker.js?raw";
import {
  VisitorGatewayPanel,
  type VisitorGatewayRequest,
  type VisitorGatewayStatus,
} from "./VisitorGatewayPanel";

// Same harness as the action suite: no polling timers, hook state set by index.
const hooks = vi.hoisted(() => ({ values: [] as unknown[], cursor: 0 }));
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useEffect: vi.fn(),
  useCallback: (callback: unknown) => callback,
  useRef: (current: unknown) => ({ current }),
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
}));

type Node = ReactElement<Record<string, unknown>>;

function elements(node: ReactNode): Node[] {
  return Children.toArray(node).flatMap((child) =>
    isValidElement<Record<string, unknown>>(child)
      ? [child, ...elements(child.props.children as ReactNode)]
      : [],
  );
}

function statusFor(
  overrides: Partial<VisitorGatewayStatus> = {},
): VisitorGatewayStatus {
  return {
    revision: 7,
    gateway_origin: null,
    pages_origin: null,
    enabled: false,
    listener_ready: false,
    error_code: null,
    local_ready: true,
    entry_configured: false,
    external_verified: false,
    verified_at: null,
    verification_method: null,
    active_bundle_id: "another-bundle",
    visitor_identity: "aggregate",
    client_identity_mode: "aggregate",
    visitor_port: 9043,
    visitor_port_source: "owner",
    ...overrides,
  };
}

function renderPanel(locale: "zh-TW" | "en", status: VisitorGatewayStatus) {
  hooks.values = [status, false];
  hooks.cursor = 0;
  const request = vi.fn(async <T,>(): Promise<T> => status as T);
  const tree = elements(
    VisitorGatewayPanel({
      locale,
      request: request as VisitorGatewayRequest,
      pagesOrigin: "https://account.github.io",
    }),
  );
  const radios = tree.filter(
    (node) => node.type === "input" && node.props.type === "radio",
  );
  const text = (node: Node) =>
    elements(node.props.children as ReactNode)
      .flatMap((child) => Children.toArray(child.props.children as ReactNode))
      .concat(Children.toArray(node.props.children as ReactNode))
      .filter((item) => typeof item === "string")
      .join(" ");
  return { tree, request, radios, text };
}

const CLOUDFLARE = statusFor({
  visitor_identity: "cloudflare",
  client_identity_mode: "cloudflare",
  gateway_origin: "https://chat.example.net",
  pages_origin: "https://account.github.io",
});

it.each(["zh-TW", "en"] as const)(
  "shows Tailscale as the default choice with the Funnel form in %s",
  (locale) => {
    const { tree, radios } = renderPanel(locale, statusFor());
    expect(radios.map((node) => node.props.checked)).toEqual([
      true,
      false,
      false,
    ]);
    expect(tree.some((node) => node.type === CloudflareGuide)).toBe(false);
    expect(tree.some((node) => node.props.id === "visitor-funnel-port")).toBe(
      true,
    );
  },
);

it.each(["zh-TW", "en"] as const)(
  "shows the Cloudflare steps, the public URL field and no Funnel port in %s",
  (locale) => {
    const { tree, radios } = renderPanel(locale, CLOUDFLARE);
    expect(radios.map((node) => node.props.checked)).toEqual([
      false,
      true,
      false,
    ]);
    const guide = tree.find((node) => node.type === CloudflareGuide)!;
    expect(guide.props.visitorPort).toBe("9043");
    expect(tree.some((node) => node.props.id === "visitor-funnel-port")).toBe(
      false,
    );
    const label = tree.find(
      (node) =>
        node.type === "label" &&
        node.props.htmlFor === "visitor-gateway-origin",
    )!;
    expect(String(Children.toArray(label.props.children as ReactNode)[0])).toBe(
      locale === "zh-TW" ? "Cloudflare 公開網址" : "Cloudflare public URL",
    );
    // The Tailscale command block is not shown for the Cloudflare choice.
    expect(
      tree.some(
        (node) =>
          node.type === "code" &&
          String(node.props.children).includes("tailscale funnel"),
      ),
    ).toBe(false);
  },
);

it.each(["zh-TW", "en"] as const)(
  "says each visitor has their own limit in Cloudflare mode in %s",
  (locale) => {
    const { tree } = renderPanel(locale, CLOUDFLARE);
    const protection = tree
      .filter((node) => node.type === "p")
      .map((node) =>
        Children.toArray(node.props.children as ReactNode).join(""),
      )
      .find((value) =>
        value.startsWith(
          locale === "zh-TW" ? "訪客保護模式" : "Visitor protection",
        ),
      );
    expect(protection).toContain("Cloudflare");
    expect(protection).toContain(
      locale === "zh-TW" ? "每位訪客" : "each visitor",
    );
  },
);

it.each(["zh-TW", "en"] as const)(
  "choosing Cloudflare saves at once and forgets the saved address in %s",
  async (locale) => {
    const { radios, request } = renderPanel(
      locale,
      statusFor({
        gateway_origin: "https://host.example.ts.net",
        pages_origin: "https://account.github.io",
      }),
    );
    (radios[1].props.onChange as () => void)();
    await vi.waitFor(() =>
      expect(request).toHaveBeenCalledExactlyOnceWith(
        "/api/admin/visitor-gateway",
        {
          method: "PUT",
          body: JSON.stringify({
            revision: 7,
            gateway_origin: null,
            pages_origin: null,
            visitor_identity: "cloudflare",
          }),
        },
      ),
    );
  },
);

it("choosing Tailscale again from Cloudflare sends the aggregate choice", async () => {
  const { radios, request } = renderPanel("en", CLOUDFLARE);
  (radios[0].props.onChange as () => void)();
  await vi.waitFor(() =>
    expect(request).toHaveBeenCalledExactlyOnceWith(
      "/api/admin/visitor-gateway",
      {
        method: "PUT",
        body: JSON.stringify({
          revision: 7,
          gateway_origin: null,
          pages_origin: null,
          visitor_identity: "aggregate",
        }),
      },
    ),
  );
});

it("sends nothing when the current choice is chosen again", () => {
  const { radios, request } = renderPanel("en", CLOUDFLARE);
  (radios[1].props.onChange as () => void)();
  expect(request).not.toHaveBeenCalled();
});

it.each(["zh-TW", "en"] as const)(
  "locks the choice while live chat is running in %s",
  (locale) => {
    const { radios, request } = renderPanel(
      locale,
      statusFor({ enabled: true, listener_ready: true }),
    );
    expect(radios.map((node) => node.props.disabled)).toEqual([
      true,
      true,
      true,
    ]);
    (radios[1].props.onChange as () => void)();
    expect(request).not.toHaveBeenCalled();
  },
);

it("names the local visitor port in the Cloudflare guide", () => {
  const guide = CloudflareGuide({ locale: "en", visitorPort: "9043" });
  const code = elements(guide.props.children as ReactNode).find(
    (node) => node.type === "code",
  )!;
  expect(code.props.children).toBe("http://127.0.0.1:9043");
});

it.each(["zh-TW", "en"] as const)(
  "shows the Worker form and guide in %s",
  (locale) => {
    const state = statusFor({
      visitor_identity: "cloudflare_worker",
      client_identity_mode: "cloudflare_worker",
    });
    const { tree, radios, request } = renderPanel(locale, state);
    expect(radios.map((node) => node.props.checked)).toEqual([
      false,
      false,
      true,
    ]);
    expect(tree.some((node) => node.type === CloudflareWorkerGuide)).toBe(true);
    expect(tree.some((node) => node.props.id === "visitor-funnel-port")).toBe(
      false,
    );
    const label = tree.find(
      (node) =>
        node.type === "label" &&
        node.props.htmlFor === "visitor-gateway-origin",
    )!;
    expect(Children.toArray(label.props.children as ReactNode)[0]).toBe(
      locale === "zh-TW" ? "Cloudflare Workers 網址" : "Cloudflare Workers URL",
    );
    const text = tree
      .filter((node) => node.type === "p")
      .map((node) =>
        Children.toArray(node.props.children as ReactNode).join(""),
      )
      .join(" ");
    expect(text).toContain("Cloudflare Workers");
    expect(text).toContain(locale === "zh-TW" ? "每位訪客" : "each visitor");
    (radios[2].props.onChange as () => void)();
    expect(request).not.toHaveBeenCalled();
  },
);

it("saves the Worker choice immediately and locks it while running", async () => {
  const { radios, request } = renderPanel("en", statusFor());
  (radios[2].props.onChange as () => void)();
  await vi.waitFor(() =>
    expect(request).toHaveBeenCalledExactlyOnceWith(
      "/api/admin/visitor-gateway",
      {
        method: "PUT",
        body: JSON.stringify({
          revision: 7,
          gateway_origin: null,
          pages_origin: null,
          visitor_identity: "cloudflare_worker",
        }),
      },
    ),
  );
  const running = renderPanel(
    "en",
    statusFor({ enabled: true, listener_ready: true }),
  );
  expect(running.radios[2].props.disabled).toBe(true);
});

it("renders the exact Worker source and VPC configuration", () => {
  const guide = CloudflareWorkerGuide({ locale: "en", visitorPort: "9043" });
  const codes = elements(guide.props.children as ReactNode).filter(
    (node) => node.type === "code",
  );
  expect(codes[1].props.children).toBe(workerSource);
  const config = JSON.parse(codes[0].props.children as string);
  expect(config.vars.LOCAL_PORT).toBe("9043");
  expect(config.vpc_services).toEqual([
    { binding: "VPC_SERVICE", service_id: "<YOUR_SERVICE_ID>", remote: true },
  ]);
});
