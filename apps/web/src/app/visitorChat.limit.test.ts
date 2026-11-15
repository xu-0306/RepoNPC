import { describe, expect, it } from "vitest";

import { messages } from "../i18n/messages";
import {
  ChatDeliveryError,
  chatFailureCopyKey,
  collectValidatedReply,
} from "./visitorChat";

function errorStream(data: unknown): ReadableStream<Uint8Array> {
  const text = `event: error\ndata: ${JSON.stringify(data)}\n\n`;
  return new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(text));
      controller.close();
    },
  });
}

async function failureOf(data: unknown): Promise<unknown> {
  try {
    await collectValidatedReply(errorStream(data));
  } catch (error) {
    return error;
  }
  throw new Error("expected the stream to fail");
}

describe("visitor chat daily limits", () => {
  it.each([
    ["VISITOR_DAILY_LIMIT", "visitorLimit"],
    ["DAILY_BUDGET_EXHAUSTED", "dailyBudget"],
    ["RATE_LIMITED", "genericError"],
    ["REQUEST_FAILED", "genericError"],
  ] as const)("maps the %s error event to %s", async (code, key) => {
    const error = await failureOf({
      error: { code, message: "ignored", retry_after_seconds: 3600 },
    });
    expect(error).toBeInstanceOf(ChatDeliveryError);
    expect((error as Error).message).toBe("chat delivery failed");
    expect(chatFailureCopyKey(error)).toBe(key);
  });

  it("falls back to the generic text for malformed error events and other failures", async () => {
    for (const data of [{}, { error: null }, { error: { code: 7 } }, "x"]) {
      expect(chatFailureCopyKey(await failureOf(data))).toBe("genericError");
    }
    expect(chatFailureCopyKey(new Error("chat unavailable"))).toBe(
      "genericError",
    );
    expect(chatFailureCopyKey(undefined)).toBe("genericError");
  });

  it("has visitor text for both limits in every chrome language", () => {
    for (const catalog of Object.values(messages)) {
      expect(catalog.visitorLimit.length).toBeGreaterThan(5);
      expect(catalog.dailyBudget.length).toBeGreaterThan(5);
      expect(catalog.visitorLimit).not.toBe(catalog.dailyBudget);
    }
  });
});
