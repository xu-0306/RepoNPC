/**
 * A conversation follows its newest entry. The list of work is read from the top, so
 * showing it rewinds the log (and the page, which scrolls instead on short phones).
 */
export function followsNewestEntry(
  askMode: "live" | "answers" | "showcase",
  log: Pick<HTMLElement, "scrollTop" | "closest"> | null,
): boolean {
  if (askMode !== "showcase") return true;
  for (const element of [log, log?.closest(".visitor-layout")])
    if (element) element.scrollTop = 0;
  return false;
}

/** Apply a deferred focus request only after the chat input is enabled again. */
export function focusQuestionAfterPendingClears(
  pending: boolean,
  requested: { current: boolean },
  input: Pick<HTMLTextAreaElement, "focus"> | null,
) {
  if (pending || !requested.current || input === null) return;
  requested.current = false;
  input.focus();
}
