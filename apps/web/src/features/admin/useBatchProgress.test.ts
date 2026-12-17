import {
  Children,
  isValidElement,
  type ReactNode,
  type ReactElement,
} from "react";
import { afterEach, expect, it, vi } from "vitest";
import type { BatchProgressState } from "./BatchAnalysisPanel";
import { BatchAnalysisPanel, type BatchJobStatus } from "./BatchAnalysisPanel";
function useBatchProgress(
  progress: BatchProgressState,
  status: BatchJobStatus,
) {
  const tree = BatchAnalysisPanel({
    locale: "en",
    progress,
    job: { id: "clock", status, items: [] },
    preflight: { status: "idle" },
    recovery: false,
    stream: { connection: "idle", reconnectAttempts: 0, lastEventId: null },
    actions: { pending: null, error: null },
    onPause: vi.fn(),
    onResume: vi.fn(),
    onCancel: vi.fn(),
    onRetry: vi.fn(),
    onReanalyze: vi.fn(),
    onDismissRecovery: vi.fn(),
    onReconcile: vi.fn(),
    onRetryPreflight: vi.fn(),
  });
  function all(node: ReactNode): ReactElement<Record<string, unknown>>[] {
    return Children.toArray(node).flatMap((child) =>
      isValidElement<Record<string, unknown>>(child)
        ? [child, ...all(child.props.children as ReactNode)]
        : [],
    );
  }
  const child = all(tree).find(
    (node) =>
      typeof node.type === "function" && node.type.name === "ProgressSummary",
  );
  if (!child) return false;
  (child.type as (props: unknown) => ReactNode)(child.props);
  return true;
}

const hooks = vi.hoisted(() => ({
  value: null as BatchProgressState | null,
  effect: null as (() => void | (() => void)) | null,
}));
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useState: (value: BatchProgressState) => [
    hooks.value ?? value,
    (next: BatchProgressState) => {
      hooks.value = next;
    },
  ],
  useEffect: (effect: () => void | (() => void)) => {
    hooks.effect = effect;
  },
}));
function resetHooks() {
  hooks.value = null;
  hooks.effect = null;
}

afterEach(() => {
  resetHooks();
  vi.useRealTimers();
});

it("updates every second without events, reports overdue, and stops on cleanup", () => {
  vi.useFakeTimers();
  const progress = {
    activeItems: 1,
    elapsedSeconds: 4,
    reportedAt: performance.now(),
    estimatedRemaining: {
      minimumSeconds: 0,
      maximumSeconds: 2,
      confidence: "low",
    },
  } as BatchProgressState;
  useBatchProgress(progress, "running");
  const cleanup = hooks.effect?.();
  vi.advanceTimersByTime(1000);
  expect(hooks.value?.elapsedSeconds ?? progress.elapsedSeconds).toBe(5);
  vi.advanceTimersByTime(2000);
  expect(hooks.value?.elapsedSeconds).toBe(7);
  expect(hooks.value?.overdue).toBe(true);
  if (typeof cleanup === "function") cleanup();
  vi.advanceTimersByTime(10_000);
  expect(hooks.value?.elapsedSeconds).toBe(7);
});

it("keeps the last server report's clock when returning to the analysis workspace", () => {
  vi.useFakeTimers();
  const progress = {
    activeItems: 1,
    elapsedSeconds: 72,
    estimatedRemaining: null,
    reportedAt: performance.now(),
  } as BatchProgressState;
  useBatchProgress(progress, "running");
  const cleanup = hooks.effect?.();
  if (typeof cleanup === "function") cleanup();
  resetHooks();

  vi.advanceTimersByTime(288_000);
  useBatchProgress(progress, "running");
  const remountCleanup = hooks.effect?.();
  expect(hooks.value?.elapsedSeconds).toBe(360);
  if (typeof remountCleanup === "function") remountCleanup();
});

it("uses a new server report immediately and ignores changes to the local wall clock", () => {
  vi.useFakeTimers();
  const progress = {
    activeItems: 1,
    elapsedSeconds: 40,
    estimatedRemaining: null,
    reportedAt: performance.now(),
  } as BatchProgressState;
  useBatchProgress(progress, "running");
  const cleanup = hooks.effect?.();
  vi.advanceTimersByTime(1_000);
  expect(hooks.value?.elapsedSeconds).toBe(41);
  if (typeof cleanup === "function") cleanup();

  useBatchProgress(
    { ...progress, elapsedSeconds: 56, reportedAt: performance.now() },
    "running",
  );
  const freshCleanup = hooks.effect?.();
  expect(hooks.value?.elapsedSeconds).toBe(56);
  vi.setSystemTime(Date.now() - 60_000);
  vi.advanceTimersByTime(1_000);
  expect(hooks.value?.elapsedSeconds).toBe(57);
  if (typeof freshCleanup === "function") freshCleanup();
});

it.each(["queued", "running"] as const)(
  "does not accumulate during capacity or rate-reset waits in %s",
  (status) => {
    vi.useFakeTimers();
    const progress = {
      activeItems: 0,
      elapsedSeconds: 7,
      reportedAt: performance.now(),
      estimatedRemaining: null,
    } as BatchProgressState;
    useBatchProgress(progress, status);
    hooks.effect?.();
    vi.advanceTimersByTime(60_000);
    expect(hooks.value?.elapsedSeconds ?? progress.elapsedSeconds).toBe(7);
    expect(vi.getTimerCount()).toBe(0);
  },
);

it.each([
  "paused",
  "cancelling",
  "cancelled",
  "completed",
  "completed_with_errors",
  "failed",
] as const)("does not accumulate in %s", (status) => {
  vi.useFakeTimers();
  const progress = {
    elapsedSeconds: 7,
    reportedAt: performance.now(),
    estimatedRemaining: null,
  } as BatchProgressState;
  useBatchProgress(progress, status);
  hooks.effect?.();
  vi.advanceTimersByTime(10_000);
  expect(hooks.value?.elapsedSeconds ?? progress.elapsedSeconds).toBe(7);
  expect(vi.getTimerCount()).toBe(0);
});
