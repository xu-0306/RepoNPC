import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";

import { publicationMessages } from "../../i18n/publicationMessages";
import {
  PublishActivityTimer,
  type PublicationActivity,
} from "./PublishActivityFeed";

const hooks = vi.hoisted(() => ({
  now: undefined as number | undefined,
  effect: undefined as (() => void | (() => void)) | undefined,
}));

vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useEffect: (effect: () => void | (() => void)) => {
    hooks.effect ??= effect;
  },
  useState: (initial: () => number) => {
    hooks.now ??= initial();
    return [
      hooks.now,
      (next: number) => {
        hooks.now = next;
      },
    ];
  },
}));

afterEach(() => {
  hooks.effect = undefined;
  hooks.now = undefined;
  vi.useRealTimers();
});

it.each([
  ["describe_wait", "0:00", "0:01", "0:03"],
  [
    "describe_backoff",
    "Retry in 0:02 (retry 2 of 3)",
    "Retry in 0:01 (retry 2 of 3)",
    "Retry in 0:00 (retry 2 of 3)",
  ],
] as const)(
  "ticks %s on the client without live announcements",
  (stage, first, second, last) => {
    vi.useFakeTimers();
    const at = "2026-11-25T09:00:00.370Z";
    vi.setSystemTime(new Date(at));
    const entry: PublicationActivity = {
      at,
      seq: 1,
      stage,
      wait_seconds: 2,
      attempt: 2,
      attempts: 3,
    };
    const render = () =>
      renderToStaticMarkup(
        PublishActivityTimer({
          entry,
          copy: publicationMessages.en.live,
          locale: "en",
        }),
      );
    expect(render()).toContain(first);
    const cleanup = hooks.effect?.();
    vi.advanceTimersByTime(999);
    expect(render()).toContain(first);
    vi.advanceTimersByTime(1);
    expect(render()).toContain(second);
    vi.advanceTimersByTime(2000);
    expect(render()).toContain(last);
    expect(render()).toContain('aria-live="off"');
    cleanup?.();
    expect(vi.getTimerCount()).toBe(0);
  },
);
