import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { messages } from "../i18n/messages";
import { CHAT_STAGES } from "./visitorChat";

import {
  VisitorConversation,
  citationExcerpt,
  type Citation,
  type VisitorTurn,
} from "./VisitorConversation";

const failedTurn: VisitorTurn = {
  id: "assistant-1",
  role: "assistant",
  content: "Partial answer",
  failed: true,
  retryQuestion: "Which project uses retrieval?",
  citations: [
    {
      id: "ev-1",
      evidence_class: "REPOSITORY_FACT",
      repository: "owner/repo",
      commit_sha: "0123456789abcdef",
      path: "src/search.py",
      start_line: 10,
      end_line: 12,
      title: "Search implementation",
      excerpt: "Hybrid retrieval is configured here.",
      url: "https://github.com/owner/repo/blob/0123456789abcdef/src/search.py#L10-L12",
    },
  ],
};

function citationWithClass(id: string, evidence_class: string): Citation {
  return { ...failedTurn.citations![0], evidence_class, id };
}

const friendlyTurn: VisitorTurn = {
  ...failedTurn,
  citations: [
    citationWithClass("ev-owner", "OWNER_ASSERTION"),
    citationWithClass("ev-participation", "PARTICIPATION"),
    citationWithClass("ev-project", "REPOSITORY_FACT"),
  ],
};

describe("VisitorConversation", () => {
  it("cleans Markdown excerpts as text and preserves code excerpts and citation links", () => {
    const excerpt =
      '# Heading\n<section title="1 > 0">**Readable** [guide](https://example.com)</section>\n~~~ mermaid\ngraph TD\n~~~\n`command`';
    const code = { ...failedTurn.citations![0], excerpt };
    const markdown = { ...code, path: "docs/usage.MARKDOWN" };
    expect(citationExcerpt(code)).toBe(excerpt);
    expect(citationExcerpt(markdown)).toBe(
      "Heading\nReadable guide\n\ncommand",
    );
    expect(
      citationExcerpt({ ...markdown, excerpt: "Text\n```plantuml\n@startuml" }),
    ).toBe("Text");
    const markup = renderToStaticMarkup(
      <VisitorConversation
        chatAvailable
        locale="en"
        pending={false}
        onRetry={vi.fn()}
        turns={[{ ...failedTurn, citations: [markdown] }]}
      />,
    );
    expect(markup).toContain(`href="${markdown.url}"`);
    expect(markup).not.toContain('title="1 > 0"');
  });

  it("keeps line breaks and indentation in a quoted code excerpt", () => {
    const excerpt = "def run():\n    return 1 < 2";
    const markup = renderToStaticMarkup(
      <VisitorConversation
        chatAvailable
        locale="en"
        pending={false}
        onRetry={vi.fn()}
        turns={[
          {
            ...failedTurn,
            citations: [{ ...failedTurn.citations![0], path: "a.py", excerpt }],
          },
        ]}
      />,
    );
    expect(markup).toContain('class="citation-excerpt"');
    expect(markup).toContain("def run():\n    return 1 &lt; 2");
  });

  it("keeps inline code and identifiers while cleaning prose markup", () => {
    const excerpt = [
      '<div align="center">**bold** and _emphasis_</div>',
      "Run `python <skill-dir>/scripts/check_readme_assets.py README.md`.",
      "snake_case_name, `snake_case_name`, word*part*rest, <skill-dir>.",
      "`` <path>/`file` **flags** ``",
      "</details>",
      '<div invalid="unterminated>',
    ].join("\n");
    expect(
      citationExcerpt({
        ...failedTurn.citations![0],
        path: "SKILL.md",
        excerpt,
      }),
    ).toBe(
      [
        "bold and emphasis",
        "Run python <skill-dir>/scripts/check_readme_assets.py README.md.",
        "snake_case_name, snake_case_name, word*part*rest, <skill-dir>.",
        " <path>/`file` **flags** ",
        "",
        '<div invalid="unterminated>',
      ].join("\n"),
    );
  });

  it("preserves non-diagram fence content including indentation and nested markers", () => {
    const code = "  # comment\n  <path>/snake_case **literals**  \n~~~\n";
    const excerpt = [
      "~~~~ shell\n",
      code,
      "~~~~\n",
      "## Run again\n",
      "```mermaid\ngraph TD\n```\n",
      "```mermaid-example\n",
      code,
      "```\n",
    ].join("");
    const citation = { ...failedTurn.citations![0], excerpt };
    expect(citationExcerpt(citation)).toBe(excerpt);
    expect(citationExcerpt({ ...citation, path: "guide.md" })).toBe(
      `${code}Run again\n\n${code}`,
    );
    expect(
      citationExcerpt({
        ...citation,
        path: "guide.md",
        excerpt: "```sh\n" + code,
      }),
    ).toBe(code);
  });

  it.each([
    ["zh-TW", "這次沒有答出來", "作品集裡沒有這項資訊"],
    ["zh-CN", "这次没有答出来", "作品集里没有这项信息"],
    ["en", "No answer this time", "Not in this portfolio"],
  ] as const)(
    "keeps the approved result texts in %s",
    (locale, temporary, absent) => {
      const copy = messages[locale].processingStatus;
      expect(copy.unanswered).toBe(temporary);
      expect(copy.notInPortfolio).toBe(absent);
      expect(
        new Set([
          copy.complete,
          copy.unanswered,
          copy.notInPortfolio,
          copy.outsideScope,
        ]).size,
      ).toBe(4);
    },
  );
  it.each(["zh-TW", "zh-CN", "en"] as const)(
    "announces exactly the visible terminal status in %s",
    (locale) => {
      for (const status of [
        "complete",
        "unanswered",
        "notInPortfolio",
        "outsideScope",
        "failed",
        "cancelled",
      ] as const) {
        const markup = renderToStaticMarkup(
          <VisitorConversation
            chatAvailable
            locale={locale}
            onRetry={() => undefined}
            pending={false}
            turns={[
              {
                id: "result",
                role: "assistant",
                content: "Synthetic result",
                process: { startedAt: 0, elapsedMs: 1000, status, stages: [] },
              },
            ]}
          />,
        );
        expect(markup).toContain(
          `<p class="chat-process__status" role="status" aria-live="polite">${messages[locale].processingStatus[status]}</p>`,
        );
        expect(messages[locale].processingStatus.unanswered).not.toBe(
          messages[locale].processingStatus.complete,
        );
      }
    },
  );
  it.each(["zh-TW", "zh-CN", "en"] as const)(
    "announces exactly the visible pending stage in %s",
    (locale) => {
      for (const stage of [undefined, ...CHAT_STAGES]) {
        const markup = renderToStaticMarkup(
          <VisitorConversation
            chatAvailable
            locale={locale}
            onRetry={() => undefined}
            pending
            turns={[
              {
                id: "pending",
                role: "assistant",
                content: "",
                process: {
                  startedAt: 0,
                  status: "pending",
                  stages: stage ? [stage] : [],
                },
              },
            ]}
          />,
        );
        const copy = messages[locale];
        expect(markup).toContain(
          `<p class="chat-process__status" role="status" aria-live="polite">${stage ? copy.processingStages[stage] : copy.processingConnecting}</p>`,
        );
      }
    },
  );

  it.each(["zh-TW", "en"] as const)(
    "reuses the accessible retry button and its disabled rules for temporary turns in %s",
    (locale) => {
      for (const [pending, chatAvailable] of [
        [false, true],
        [true, true],
        [false, false],
        [true, false],
      ]) {
        const onRetry = vi.fn();
        const props = {
          chatAvailable,
          locale,
          onRetry,
          pending,
          turns: [
            {
              id: "temporary",
              role: "assistant" as const,
              content: "Temporary answer",
              noMatchKind: "temporary" as const,
              retryQuestion: "Original question?",
            },
          ],
        };
        const markup = renderToStaticMarkup(<VisitorConversation {...props} />);
        expect(markup).toContain(`>${messages[locale].askAgain}</button>`);
        expect(markup).not.toContain(messages[locale].retry);
        expect(markup.match(/<button/g)).toHaveLength(1);
        const conversation = VisitorConversation(props);
        const button = conversation!.props.children[0].props.children.find(
          (child: { type?: string } | null | false) =>
            child && child.type === "button",
        );
        expect(button.props.type).toBe("button");
        expect(button.props.children).toBe(messages[locale].askAgain);
        expect(button.props.disabled).toBe(pending || !chatAvailable);
        if (!button.props.disabled) {
          button.props.onClick();
          expect(onRetry).toHaveBeenCalledExactlyOnceWith("Original question?");
        }
      }
    },
  );

  it.each(["zh-TW", "en"] as const)(
    "deduplicates each turn while preserving older buttons and admission in %s",
    (locale) => {
      const markup = renderToStaticMarkup(
        <VisitorConversation
          chatAvailable={false}
          canAskSuggestion={(question) => question === "Approved?"}
          locale={locale}
          onRetry={vi.fn()}
          pending={false}
          turns={["older", "latest"].map((id) => ({
            id,
            role: "assistant",
            content: "No match",
            suggestedQuestions: ["Approved?", "Approved?", "Stale?", "Stale?"],
          }))}
        />,
      );
      const lists = markup.match(
        /<ul[^>]*class="answer-suggestions"[^>]*>.*?<\/ul>/g,
      );
      expect(lists).toHaveLength(2);
      for (const list of lists!) {
        expect(list.match(/<button/g)).toHaveLength(2);
        expect(list).toContain(
          `aria-label="${messages[locale].suggestionActionApproved}"`,
        );
        expect(list).toContain(
          `<button class="px-chip" data-suggestion-action="approved" lang="${locale}" type="button">Approved?</button>`,
        );
        expect(list).toContain(
          `<button class="px-chip" data-suggestion-action="unavailable" disabled="" lang="${locale}" type="button">Stale?</button>`,
        );
      }
    },
  );

  it("renders validated citation metadata and a usable English retry", () => {
    const markup = renderToStaticMarkup(
      <VisitorConversation
        chatAvailable
        locale="en"
        ownerName="Ada Lovelace"
        onRetry={vi.fn()}
        pending={false}
        turns={[friendlyTurn]}
      />,
    );

    expect(markup).toContain('aria-live="polite"');
    expect(markup).toContain('<details class="citations">');
    expect(markup).toContain("<summary>Sources</summary>");
    expect(markup).toContain("Source type");
    expect(markup).toContain("Ada Lovelace");
    expect(markup).toContain("own words");
    expect(markup).toContain("GitHub participation");
    expect(markup).toContain("Project documents and code");
    expect(markup).not.toContain("OWNER_ASSERTION");
    expect(markup).not.toContain("PARTICIPATION");
    expect(markup).not.toContain("REPOSITORY_FACT");
    expect(markup).toContain("owner/repo / src/search.py:10-12 @ 0123456789ab");
    expect(markup).toContain("Retry this question");
    expect(markup).not.toMatch(/<button[^>]*disabled/);
  });

  it("shows a project summary citation as the project, not a file path", () => {
    const summary = {
      ...citationWithClass("ev-summary", "REPOSITORY_METADATA"),
      path: ".reponpc/project-summary",
    };
    for (const [locale, label] of [
      ["en", "Project summary"],
      ["zh-TW", "專案簡介"],
    ] as const) {
      const markup = renderToStaticMarkup(
        <VisitorConversation
          chatAvailable
          locale={locale}
          onRetry={vi.fn()}
          pending={false}
          turns={[{ ...failedTurn, citations: [summary] }]}
        />,
      );
      expect(markup).toContain(label);
      expect(markup).toContain("owner/repo @ 0123456789ab");
      expect(markup).not.toContain(".reponpc/project-summary");
      expect(markup).not.toContain("REPOSITORY_METADATA");
    }
  });

  it("localizes citation labels and disables retry during another request", () => {
    const markup = renderToStaticMarkup(
      <VisitorConversation
        chatAvailable
        locale="zh-TW"
        ownerName="艾達"
        onRetry={vi.fn()}
        pending
        turns={[failedTurn]}
      />,
    );

    expect(markup).toContain("來源類型");
    expect(markup).toContain("來源位置");
    expect(markup).toMatch(/<button[^>]*disabled/);
  });

  it("offers no-match suggestions and the profile contact link", () => {
    const markup = renderToStaticMarkup(
      <VisitorConversation
        chatAvailable
        locale="en"
        onRetry={vi.fn()}
        pending={false}
        turns={[
          {
            id: "no-match",
            role: "assistant",
            content: "Try one of these questions.",
            suggestedQuestions: ["Which project uses retrieval?"],
            contactLink: {
              label: "Portfolio contact",
              url: "https://example.com/contact",
            },
          },
        ]}
      />,
    );

    expect(markup).toContain("Which project uses retrieval?");
    expect(markup).toContain('href="https://example.com/contact"');
    expect(markup).toContain("Portfolio contact");
    expect(markup).toMatch(
      /<ul aria-label="Ask directly" class="answer-suggestions"><li><button class="px-chip" data-suggestion-action="ask" lang="en" type="button">Which project uses retrieval\?<\/button>/,
    );
  });

  it.each(["en", "zh-TW"] as const)(
    "%s allows a current approved suggestion offline while keeping failed live retry disabled",
    (locale) => {
      const markup = renderToStaticMarkup(
        <VisitorConversation
          canAskSuggestion={(question) => question === "Approved FAQ"}
          chatAvailable={false}
          locale={locale}
          onRetry={vi.fn()}
          pending={false}
          turns={[
            {
              ...failedTurn,
              suggestedQuestions: ["Approved FAQ"],
            },
          ]}
        />,
      );

      expect(markup).toMatch(
        new RegExp(
          `<ul aria-label="${messages[locale].suggestionActionApproved}" class="answer-suggestions"><li><button class="px-chip" data-suggestion-action="approved" lang="${locale}" type="button">Approved FAQ<\\/button>`,
        ),
      );
      expect(markup).not.toContain(messages[locale].suggestionActionAsk);
      expect(markup).toMatch(
        /<button class="px-button px-button--secondary" disabled="" type="button">(?:Retry this question|重試這個問題)<\/button>/,
      );
    },
  );

  it.each(["zh-TW", "zh-CN", "en"] as const)(
    "keeps stale suggestions disabled offline with unavailable label in %s",
    (locale) => {
      const markup = renderToStaticMarkup(
        <VisitorConversation
          canAskSuggestion={() => false}
          chatAvailable={false}
          locale={locale}
          onRetry={vi.fn()}
          pending={false}
          turns={[
            {
              ...failedTurn,
              suggestedQuestions: ["Stale FAQ"],
            },
          ]}
        />,
      );

      expect(markup).toMatch(
        new RegExp(
          `<ul aria-label="${messages[locale].suggestionActionUnavailable}" class="answer-suggestions"><li><button class="px-chip" data-suggestion-action="unavailable" disabled="" lang="${locale}" type="button">Stale FAQ<\\/button>`,
        ),
      );
      expect(markup).not.toContain(messages[locale].suggestionActionAsk);
    },
  );

  it.each(["zh-TW", "zh-CN", "en"] as const)(
    "localizes offlineFaqNoMatchWithoutSuggestions turns in %s",
    (locale) => {
      const markup = renderToStaticMarkup(
        <VisitorConversation
          chatAvailable={false}
          locale={locale}
          onRetry={vi.fn()}
          pending={false}
          turns={[
            {
              id: "offline-empty",
              role: "assistant",
              content: "ignored",
              contentKey: "offlineFaqNoMatchWithoutSuggestions",
            },
          ]}
        />,
      );
      expect(markup).toContain(
        messages[locale].offlineFaqNoMatchWithoutSuggestions,
      );
    },
  );

  it("renders interactive markers only for verified citations and preserves immutable GitHub links", () => {
    const s1 = citationWithClass("S1", "REPOSITORY_FACT");
    const s2 = {
      ...citationWithClass("S2", "OWNER_ASSERTION"),
      url: "https://github.com/owner/repo/blob/0123456789abcdef/README.md#L1-L5",
    };
    const markup = renderToStaticMarkup(
      <VisitorConversation
        chatAvailable
        locale="zh-TW"
        onRetry={vi.fn()}
        pending={false}
        turns={[
          {
            id: "verified-citations",
            role: "assistant",
            content:
              "先看實作 [S1]，以及 **重點 [S2]**；忽略 `[S1]` 和未核對 [S99]。",
            citations: [s1, s2],
          },
        ]}
      />,
    );
    expect(markup).toContain(
      '<button aria-label="查看來源 S1" class="citation-marker" data-citation-id="S1" type="button">[S1]</button>',
    );
    expect(markup).toContain(
      '<strong>重點 <button aria-label="查看來源 S2" class="citation-marker" data-citation-id="S2" type="button">[S2]</button></strong>',
    );
    expect(markup).toContain("<code>[S1]</code>");
    expect(markup).toContain("未核對 [S99]");
    expect(markup).not.toContain('data-citation-id="S99"');
    expect(markup).toContain(
      `<a data-citation-id="S1" href="${s1.url}" lang="zh-TW" rel="noopener noreferrer" target="_blank">`,
    );
    expect(markup).toContain(
      `<a data-citation-id="S2" href="${s2.url}" lang="zh-TW" rel="noopener noreferrer" target="_blank">`,
    );
  });
});
