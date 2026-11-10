import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { VisitorConversation } from "./VisitorConversation";
import { AnswerText } from "./AnswerText";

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
});
