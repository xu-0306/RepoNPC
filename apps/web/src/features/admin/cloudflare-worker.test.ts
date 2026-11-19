import { describe, expect, it, vi } from "vitest";
import source from "./cloudflare-worker.js?raw";

const worker = (
  await import(/* @vite-ignore */ `data:text/javascript;base64,${btoa(source)}`)
).default;

describe("Cloudflare Worker source", () => {
  it("forwards the request to loopback and replaces untrusted headers", async () => {
    const fetch = vi.fn<(request: Request) => Promise<Response>>(
      async () => new Response("ok"),
    );
    const request = new Request(
      "https://chat.example.workers.dev/api/chat?q=1",
      {
        method: "POST",
        body: "message",
        headers: {
          cookie: "session=x",
          authorization: "secret",
          "x-csrf-token": "secret",
          "x-forwarded-for": "203.0.113.1",
          "x-real-ip": "203.0.113.2",
          "cf-connecting-ip": "198.51.100.7",
          "x-reponpc-visitor-ip": "192.0.2.1",
          origin: "https://account.github.io",
        },
      },
    );
    await worker.fetch(request, { LOCAL_PORT: "9043", VPC_SERVICE: { fetch } });
    const forwarded = fetch.mock.calls[0][0] as Request;
    expect(forwarded.url).toBe("http://127.0.0.1:9043/api/chat?q=1");
    expect(forwarded.headers.get("host")).toBe("127.0.0.1:9043");
    expect(forwarded.method).toBe("POST");
    expect(await forwarded.text()).toBe("message");
    expect(forwarded.headers.get("origin")).toBe("https://account.github.io");
    expect(forwarded.headers.get("x-reponpc-visitor-ip")).toBe("198.51.100.7");
    for (const name of [
      "cookie",
      "authorization",
      "x-csrf-token",
      "x-forwarded-for",
      "cf-connecting-ip",
      "x-real-ip",
    ])
      expect(forwarded.headers.has(name)).toBe(false);
  });

  it("does not forward a forged address without a Cloudflare address", async () => {
    const fetch = vi.fn<(request: Request) => Promise<Response>>(
      async () => new Response(),
    );
    await worker.fetch(
      new Request("https://test.example/", {
        headers: { "x-reponpc-visitor-ip": "192.0.2.1" },
      }),
      { LOCAL_PORT: "1", VPC_SERVICE: { fetch } },
    );
    expect(
      (fetch.mock.calls[0][0] as Request).headers.has("x-reponpc-visitor-ip"),
    ).toBe(false);
  });

  it.each([undefined, "", "0", "65536", "1.5", "abc"])(
    "rejects invalid port %s",
    async (port) => {
      const fetch = vi.fn();
      expect(
        (
          await worker.fetch(new Request("https://test.example/"), {
            LOCAL_PORT: port,
            VPC_SERVICE: { fetch },
          })
        ).status,
      ).toBe(500);
      expect(fetch).not.toHaveBeenCalled();
    },
  );

  it("rejects other methods and handles origin failure", async () => {
    const fetch = vi.fn(async () => {
      throw new Error("offline");
    });
    const env = { LOCAL_PORT: "9043", VPC_SERVICE: { fetch } };
    expect(
      (
        await worker.fetch(
          new Request("https://test.example/", { method: "PUT" }),
          env,
        )
      ).status,
    ).toBe(405);
    expect(fetch).not.toHaveBeenCalled();
    expect(
      (await worker.fetch(new Request("https://test.example/"), env)).status,
    ).toBe(502);
  });

  it("returns the original streaming response without reading it", async () => {
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode("data: event\n\n"));
        controller.close();
      },
    });
    const response = new Response(stream, {
      status: 201,
      headers: { "content-type": "text/event-stream" },
    });
    const result = await worker.fetch(new Request("https://test.example/"), {
      LOCAL_PORT: "9043",
      VPC_SERVICE: { fetch: async () => response },
    });
    expect(result).toBe(response);
    expect(result.bodyUsed).toBe(false);
    expect(result.body).toBe(stream);
    expect(await result.text()).toBe("data: event\n\n");
  });
});
