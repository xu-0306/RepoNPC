type FocusDocument = Pick<
  Document,
  "activeElement" | "body" | "documentElement"
>;

/** True when keyboard focus is absent, disconnected, or fell back to the document. */
export function isFocusLost(
  doc: FocusDocument | undefined = typeof document === "undefined"
    ? undefined
    : document,
): boolean {
  if (!doc) return false;
  const active = doc.activeElement;
  if (!active) return true;
  if (active === doc.body || active === doc.documentElement) return true;
  if ("isConnected" in active && active.isConnected === false) return true;
  return false;
}

/**
 * Read projects and empty question views from the top, including on short phones.
 * Only follow newest entries once a conversation exists.
 */
export function followsNewestEntry(
  askMode: "live" | "answers" | "showcase",
  log: Pick<HTMLElement, "scrollTop" | "closest"> | null,
  hasConversation: boolean,
): boolean {
  if ((askMode === "live" || askMode === "answers") && hasConversation)
    return true;
  for (const element of [log, log?.closest(".visitor-layout")])
    if (element) element.scrollTop = 0;
  return false;
}

/** Apply a deferred focus request only when focus was lost after the chat input re-enables. */
export function focusQuestionAfterPendingClears(
  pending: boolean,
  requested: { current: boolean },
  input: (Pick<HTMLTextAreaElement, "focus"> & { disabled?: boolean }) | null,
  doc: FocusDocument | undefined = typeof document === "undefined"
    ? undefined
    : document,
) {
  if (pending || !requested.current || input === null) return;
  // Keep the flag set during focus so restoring it doesn't start a new question.
  if (!input.disabled && (!doc || isFocusLost(doc))) input.focus();
  requested.current = false;
}

/** Focus a newly surfaced error or status announcement only when keyboard focus was lost. */
export function focusElementIfLost(
  active: boolean,
  requested: { current: boolean },
  element: (Pick<HTMLElement, "focus"> & { isConnected?: boolean }) | null,
  doc: FocusDocument | undefined = typeof document === "undefined"
    ? undefined
    : document,
): boolean {
  if (!requested.current) return false;
  requested.current = false;
  if (!active || !element) return false;
  if ("isConnected" in element && element.isConnected === false) return false;
  if (!doc || !isFocusLost(doc)) return false;
  element.focus();
  return true;
}

/** Expand the turn's citation list, pause auto-follow, and focus the exact verified source link. */
export function focusCitationInTurn(
  citationId: string,
  trigger: Pick<HTMLElement, "closest"> | null,
  onExplicitJump?: () => void,
): boolean {
  const turn = trigger?.closest(".turn");
  if (!turn) return false;
  const details = turn.querySelector<HTMLDetailsElement>("details.citations");
  if (!details) return false;
  const target = Array.from(
    details.querySelectorAll<HTMLAnchorElement>("a[data-citation-id]"),
  ).find((link) => link.dataset.citationId === citationId);
  if (!target) return false;
  onExplicitJump?.();
  details.open = true;
  target.scrollIntoView?.({ block: "nearest" });
  target.focus();
  return true;
}

/** True when keyboard focus is inside a citation disclosure within the log. */
export function isReadingCitationDetails(
  doc: FocusDocument | undefined,
  container: Pick<HTMLElement, "contains"> | null,
): boolean {
  if (!doc || !container) return false;
  const active = doc.activeElement as HTMLElement | null;
  if (!active || !container.contains(active)) return false;
  return Boolean(active.closest?.("details.citations"));
}

/**
 * Sync the set of open citation disclosures within `container` and return true when
 * at least one citation disclosure newly opened (including via touch without focus).
 */
export function syncOpenedCitations(
  container: Pick<HTMLElement, "querySelectorAll"> | null,
  knownOpen: Set<Element>,
): boolean {
  if (!container?.querySelectorAll) return false;
  const currentOpen = Array.from(
    container.querySelectorAll("details.citations[open]"),
  );
  const newlyOpened = currentOpen.some((details) => !knownOpen.has(details));
  knownOpen.clear();
  for (const details of currentOpen) knownOpen.add(details);
  return newlyOpened;
}

/** Track a citation `<details>` toggle event and return true when it just expanded. */
export function handleCitationToggle(
  target: EventTarget | null,
  knownOpen: Set<Element>,
): boolean {
  const details = target as
    | (Element & { open?: boolean; matches?: (selector: string) => boolean })
    | null;
  if (!details || !details.matches?.("details.citations")) return false;
  if (details.open) {
    knownOpen.add(details);
    return true;
  }
  knownOpen.delete(details);
  return false;
}

/**
 * After a new non-streaming answer scrolls into view, move focus to that answer when
 * focus was lost or stayed on a suggestion chip (always in pure Q&A, or when scrolled off-screen).
 */
export function focusNewAnswerIfNeeded(
  askMode: "live" | "answers" | "showcase",
  turnId: string | undefined,
  scroll:
    | (Pick<HTMLElement, "querySelectorAll" | "closest"> & {
        getBoundingClientRect?: () => DOMRect;
      })
    | null,
  doc: FocusDocument | undefined = typeof document === "undefined"
    ? undefined
    : document,
): boolean {
  if (!turnId || !scroll || !doc) return false;
  const active = doc.activeElement as HTMLElement | null;
  const inRestingFaq = Boolean(active?.closest?.(".visitor-resting-faq"));
  const inLogSuggestions = Boolean(
    active?.closest?.(".visitor-suggestions") ||
      active?.closest?.(".answer-suggestions"),
  );
  const inSuggestions = inRestingFaq || inLogSuggestions;
  const lost = isFocusLost(doc);
  if (!lost && !inSuggestions) return false;
  if (inSuggestions && askMode !== "answers") {
    const viewport =
      (scroll.closest?.(".visitor-layout") as
        | { getBoundingClientRect?: () => DOMRect }
        | null
        | undefined) ?? scroll;
    const activeRect = active?.getBoundingClientRect?.();
    const scrollRect = scroll.getBoundingClientRect?.();
    const layoutRect = viewport.getBoundingClientRect?.();
    const top = inRestingFaq
      ? (layoutRect?.top ?? 0)
      : Math.max(scrollRect?.top ?? 0, layoutRect?.top ?? 0);
    const bottom = inRestingFaq
      ? (layoutRect?.bottom ?? Number.POSITIVE_INFINITY)
      : Math.min(
          scrollRect?.bottom ?? Number.POSITIVE_INFINITY,
          layoutRect?.bottom ?? Number.POSITIVE_INFINITY,
        );
    const offScreen =
      activeRect !== undefined &&
      (activeRect.bottom <= top || activeRect.top >= bottom);
    if (!offScreen) return false;
  }
  const target = Array.from(
    scroll.querySelectorAll<HTMLElement>("li.turn--assistant"),
  ).find((item) => item.dataset?.turnId === turnId);
  if (!target) return false;
  target.focus();
  return true;
}
