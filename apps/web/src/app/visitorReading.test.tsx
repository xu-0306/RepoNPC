import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { VisitorConversation } from "./VisitorConversation";
import { AnswerText } from "./AnswerText";
import {
  focusCitationInTurn,
  focusElementIfLost,
  focusNewAnswerIfNeeded,
  focusQuestionAfterPendingClears,
  handleCitationToggle,
  isFocusLost,
  isReadingCitationDetails,
  syncOpenedCitations,
} from "./visitorFocus";

describe("visitor answer reading", () => {
  it("preserves continuation lines, skipped numbering and empty or unsupported text", () => {
    const markup = renderToStaticMarkup(
      <AnswerText
        lang="en"
        text={
          "1. First\n  continuation\n5) Later\n\nplain\nnext\n\n999999999999. Literal"
        }
      />,
    );
    expect(markup).toContain(
      '<ol start="1"><li>First\ncontinuation</li><li value="5">Later</li></ol>',
    );
    expect(markup).toContain('<p lang="en">plain\nnext</p>');
    expect(markup).toContain("999999999999. Literal");
    expect(renderToStaticMarkup(<AnswerText text={"\n\n"} lang="en" />)).toBe(
      "",
    );
  });
  it("keeps paragraphs, line breaks and numbered lists as semantic text", () => {
    const markup = renderToStaticMarkup(
      <VisitorConversation
        chatAvailable
        locale="en"
        pending={false}
        onRetry={vi.fn()}
        turns={[
          {
            id: "a",
            role: "assistant",
            content:
              "Direct answer.\nA new line.\n\n3. Read input\n4. Write output [S1]\n\nLast paragraph.",
          },
        ]}
      />,
    );
    expect(markup).toContain("Direct answer.\nA new line.");
    expect(markup).toContain(
      '<ol start="3"><li>Read input</li><li>Write output [S1]</li></ol>',
    );
    expect(markup).toContain('<p lang="en">Last paragraph.</p>');
    expect(markup).toContain('aria-live="polite"');
  });

  it("keeps long URLs and hostile HTML literal without creating elements or links", () => {
    const url = `https://example.invalid/${"long".repeat(150)}`;
    const markup = renderToStaticMarkup(
      <VisitorConversation
        chatAvailable
        locale="en"
        pending={false}
        onRetry={vi.fn()}
        turns={[
          {
            id: "a",
            role: "assistant",
            content: `<script>alert(1)</script>\n\n- <img src=x onerror=alert(1)>\n- ${url}`,
          },
        ]}
      />,
    );
    expect(markup).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(markup).toContain("&lt;img src=x onerror=alert(1)&gt;");
    expect(markup).toContain(`<li>${url}</li>`);
    expect(markup).not.toMatch(/<script|<img src="x"|<a\b/);
    expect(markup).toContain("<ul><li>");
  });

  it("expands the enclosing turn citations and focuses the exact verified source link", () => {
    const focusS1 = vi.fn();
    const scrollS1 = vi.fn();
    const focusS2 = vi.fn();
    const scrollS2 = vi.fn();
    const details = {
      open: false,
      querySelectorAll: () => [
        {
          dataset: { citationId: "S1" },
          focus: focusS1,
          scrollIntoView: scrollS1,
        },
        {
          dataset: { citationId: "S2" },
          focus: focusS2,
          scrollIntoView: scrollS2,
        },
      ],
    };
    const turn = {
      querySelector: (selector: string) =>
        selector === "details.citations" ? details : null,
    };
    const trigger = {
      closest: (selector: string) => (selector === ".turn" ? turn : null),
    };

    const onExplicitJump = vi.fn();
    expect(focusCitationInTurn("S99", trigger, onExplicitJump)).toBe(false);
    expect(details.open).toBe(false);
    expect(onExplicitJump).not.toHaveBeenCalled();

    expect(focusCitationInTurn("S2", trigger, onExplicitJump)).toBe(true);
    expect(onExplicitJump).toHaveBeenCalledTimes(1);
    expect(details.open).toBe(true);
    expect(scrollS2).toHaveBeenCalledWith({ block: "nearest" });
    expect(focusS2).toHaveBeenCalledTimes(1);
    expect(focusS1).not.toHaveBeenCalled();
  });

  it("detects citation reading focus so short-phone resizes do not scroll focused citations away", () => {
    const details = {};
    const citationLink = {
      closest: (selector: string) =>
        selector === "details.citations" ? details : null,
    };
    const otherButton = { closest: () => null };
    const container = {
      contains: (node: unknown) => node === citationLink,
    };
    expect(
      isReadingCitationDetails(
        {
          activeElement: citationLink as unknown as Element,
          body: {} as HTMLElement,
          documentElement: {} as HTMLElement,
        },
        container,
      ),
    ).toBe(true);
    expect(
      isReadingCitationDetails(
        {
          activeElement: otherButton as unknown as Element,
          body: {} as HTMLElement,
          documentElement: {} as HTMLElement,
        },
        container,
      ),
    ).toBe(false);
  });

  it("restores chat input focus only when focus was lost after pending clears", () => {
    const body = {} as HTMLElement;
    const html = {} as HTMLElement;
    const appearanceButton = { isConnected: true } as unknown as Element;
    const disconnected = { isConnected: false } as unknown as Element;
    expect(
      isFocusLost({ activeElement: body, body, documentElement: html }),
    ).toBe(true);
    expect(
      isFocusLost({ activeElement: disconnected, body, documentElement: html }),
    ).toBe(true);
    expect(
      isFocusLost({
        activeElement: appearanceButton,
        body,
        documentElement: html,
      }),
    ).toBe(false);

    const focus = vi.fn();
    const requested = { current: true };
    focusQuestionAfterPendingClears(
      false,
      requested,
      { focus, disabled: false },
      { activeElement: appearanceButton, body, documentElement: html },
    );
    expect(focus).not.toHaveBeenCalled();
    expect(requested.current).toBe(false);

    requested.current = true;
    focusQuestionAfterPendingClears(
      false,
      requested,
      { focus, disabled: true },
      { activeElement: body, body, documentElement: html },
    );
    expect(focus).not.toHaveBeenCalled();

    requested.current = true;
    focusQuestionAfterPendingClears(
      false,
      requested,
      { focus, disabled: false },
      { activeElement: body, body, documentElement: html },
    );
    expect(focus).toHaveBeenCalledTimes(1);
  });

  it("moves focus to newly opened Q&A answers when needed without stealing moved focus", () => {
    const body = {} as HTMLElement;
    const html = {} as HTMLElement;
    const focusTurn = vi.fn();
    const assistantTurn = {
      dataset: { turnId: "a-1" },
      focus: focusTurn,
    };
    const offScreenChip = {
      isConnected: true,
      closest: (selector: string) =>
        selector === ".visitor-suggestions" ? {} : null,
      getBoundingClientRect: () => ({ top: -120, bottom: -80 }) as DOMRect,
    };
    const visibleChip = {
      isConnected: true,
      closest: (selector: string) =>
        selector === ".visitor-suggestions" ? {} : null,
      getBoundingClientRect: () => ({ top: 100, bottom: 140 }) as DOMRect,
    };
    const appearanceButton = {
      isConnected: true,
      closest: () => null,
    };
    const scroll = {
      closest: () => ({
        getBoundingClientRect: () => ({ top: 0, bottom: 600 }) as DOMRect,
      }),
      getBoundingClientRect: () => ({ top: 0, bottom: 600 }) as DOMRect,
      querySelectorAll: () =>
        [assistantTurn] as unknown as NodeListOf<HTMLElement>,
    };

    // Pure Q&A: focus on suggestion chip moves to the new answer.
    expect(
      focusNewAnswerIfNeeded("answers", "a-1", scroll, {
        activeElement: offScreenChip as unknown as Element,
        body,
        documentElement: html,
      }),
    ).toBe(true);
    expect(focusTurn).toHaveBeenCalledTimes(1);

    // Focus moved elsewhere: never steal it.
    expect(
      focusNewAnswerIfNeeded("answers", "a-1", scroll, {
        activeElement: appearanceButton as unknown as Element,
        body,
        documentElement: html,
      }),
    ).toBe(false);
    expect(focusTurn).toHaveBeenCalledTimes(1);

    // Resting/live mode: visible chip keeps focus; off-screen chip moves to new answer.
    expect(
      focusNewAnswerIfNeeded("live", "a-1", scroll, {
        activeElement: visibleChip as unknown as Element,
        body,
        documentElement: html,
      }),
    ).toBe(false);
    expect(
      focusNewAnswerIfNeeded("live", "a-1", scroll, {
        activeElement: offScreenChip as unknown as Element,
        body,
        documentElement: html,
      }),
    ).toBe(true);
    expect(focusTurn).toHaveBeenCalledTimes(2);
  });

  it("restores focus to the new answer when .visitor-resting-faq or .answer-suggestions scrolls off-screen on 375x667", () => {
    const body = {} as HTMLElement;
    const html = {} as HTMLElement;
    const focusTurn = vi.fn();
    const assistantTurn = {
      dataset: { turnId: "a-2" },
      focus: focusTurn,
    };
    // 375x667 layout: .visitor-layout is the scrolling viewport (60..667); .visitor-log__scroll stretches.
    const layoutRect = { top: 60, bottom: 667 } as DOMRect;
    let scrollRect = { top: -240, bottom: 560 } as DOMRect;
    const scroll = {
      closest: (selector: string) =>
        selector === ".visitor-layout"
          ? { getBoundingClientRect: () => layoutRect }
          : null,
      getBoundingClientRect: () => scrollRect,
      querySelectorAll: () =>
        [assistantTurn] as unknown as NodeListOf<HTMLElement>,
    };

    const offScreenRestingFaq = {
      isConnected: true,
      closest: (selector: string) =>
        selector === ".visitor-resting-faq" ? {} : null,
      getBoundingClientRect: () => ({ top: -90, bottom: -46 }) as DOMRect,
    };
    const visibleRestingFaqAboveLog = {
      isConnected: true,
      closest: (selector: string) =>
        selector === ".visitor-resting-faq" ? {} : null,
      getBoundingClientRect: () => ({ top: 180, bottom: 224 }) as DOMRect,
    };
    const offScreenAnswerSuggestion = {
      isConnected: true,
      closest: (selector: string) =>
        selector === ".answer-suggestions" ? {} : null,
      getBoundingClientRect: () => ({ top: -40, bottom: 4 }) as DOMRect,
    };
    const visibleAnswerSuggestion = {
      isConnected: true,
      closest: (selector: string) =>
        selector === ".answer-suggestions" ? {} : null,
      getBoundingClientRect: () => ({ top: 210, bottom: 254 }) as DOMRect,
    };

    // .visitor-resting-faq scrolled above .visitor-layout top -> moves focus to the new answer.
    expect(
      focusNewAnswerIfNeeded("live", "a-2", scroll, {
        activeElement: offScreenRestingFaq as unknown as Element,
        body,
        documentElement: html,
      }),
    ).toBe(true);
    expect(focusTurn).toHaveBeenCalledTimes(1);

    // .visitor-resting-faq still visible inside .visitor-layout (even above scrollRect.top) -> keeps focus.
    scrollRect = { top: 300, bottom: 600 } as DOMRect;
    expect(
      focusNewAnswerIfNeeded("live", "a-2", scroll, {
        activeElement: visibleRestingFaqAboveLog as unknown as Element,
        body,
        documentElement: html,
      }),
    ).toBe(false);
    expect(focusTurn).toHaveBeenCalledTimes(1);

    // .answer-suggestions scrolled out of view -> moves focus to the new answer.
    scrollRect = { top: -240, bottom: 560 } as DOMRect;
    expect(
      focusNewAnswerIfNeeded("live", "a-2", scroll, {
        activeElement: offScreenAnswerSuggestion as unknown as Element,
        body,
        documentElement: html,
      }),
    ).toBe(true);
    expect(focusTurn).toHaveBeenCalledTimes(2);

    // .answer-suggestions still visible -> keeps focus.
    expect(
      focusNewAnswerIfNeeded("live", "a-2", scroll, {
        activeElement: visibleAnswerSuggestion as unknown as Element,
        body,
        documentElement: html,
      }),
    ).toBe(false);
    expect(focusTurn).toHaveBeenCalledTimes(2);
  });

  it("focuses an error or status alert only when focus is lost and consumes the request", () => {
    const body = {} as HTMLElement;
    const html = {} as HTMLElement;
    const appearanceButton = { isConnected: true } as unknown as Element;
    const focus = vi.fn();
    const element = { focus, isConnected: true };

    const requested = { current: true };
    expect(
      focusElementIfLost(true, requested, element, {
        activeElement: appearanceButton,
        body,
        documentElement: html,
      }),
    ).toBe(false);
    expect(requested.current).toBe(false);
    expect(focus).not.toHaveBeenCalled();

    requested.current = true;
    expect(
      focusElementIfLost(
        true,
        requested,
        { focus, isConnected: false },
        { activeElement: body, body, documentElement: html },
      ),
    ).toBe(false);
    expect(focus).not.toHaveBeenCalled();

    requested.current = true;
    expect(
      focusElementIfLost(true, requested, element, {
        activeElement: body,
        body,
        documentElement: html,
      }),
    ).toBe(true);
    expect(requested.current).toBe(false);
    expect(focus).toHaveBeenCalledTimes(1);
  });

  it("detects touch-expanded citation disclosures without keyboard focus and tracks toggles cleanly", () => {
    const citationA = {
      open: false,
      matches: (selector: string) => selector === "details.citations",
    } as unknown as Element & { open: boolean };
    const processDetails = {
      open: true,
      matches: (selector: string) =>
        selector === "details.chat-process__details",
    } as unknown as Element;
    const openList: Element[] = [];
    const scroll = {
      querySelectorAll: (selector: string) =>
        (selector === "details.citations[open]"
          ? openList
          : []) as unknown as NodeListOf<Element>,
    };
    const knownOpen = new Set<Element>();

    expect(syncOpenedCitations(scroll, knownOpen)).toBe(false);

    // Touch expands citationA without moving document.activeElement: ResizeObserver catches it first.
    citationA.open = true;
    openList.push(citationA);
    expect(syncOpenedCitations(scroll, knownOpen)).toBe(true);
    // Subsequent resizes (or a later streaming turn) do not mistake an already-open citation for newly opened.
    expect(syncOpenedCitations(scroll, knownOpen)).toBe(false);

    // Non-citation disclosure toggles are ignored.
    expect(handleCitationToggle(processDetails, knownOpen)).toBe(false);

    // Closing removes it from knownOpen so re-expanding pauses auto-follow again.
    citationA.open = false;
    openList.length = 0;
    expect(handleCitationToggle(citationA, knownOpen)).toBe(false);
    expect(syncOpenedCitations(scroll, knownOpen)).toBe(false);

    // Toggle firing before ResizeObserver records citationA and pauses auto-follow immediately.
    citationA.open = true;
    openList.push(citationA);
    expect(handleCitationToggle(citationA, knownOpen)).toBe(true);
    expect(syncOpenedCitations(scroll, knownOpen)).toBe(false);
  });
});
