import type { ReactNode } from "react";

type Item = { text: string; number?: number };
type Block = { kind: "paragraph" | "ol" | "ul"; items: Item[] };

interface CitationMarkerOptions {
  citationIds?: ReadonlySet<string>;
  onSelectCitation?: (citationId: string, trigger: HTMLButtonElement) => void;
  citationMarkerLabel?: (citationId: string) => string;
}

function renderWithCitations(
  text: string,
  keyPrefix: string,
  options: CitationMarkerOptions,
): ReactNode {
  const { citationIds, onSelectCitation, citationMarkerLabel } = options;
  if (!citationIds || citationIds.size === 0 || !text.includes("["))
    return text;
  const parts: ReactNode[] = [];
  let offset = 0;
  for (const match of text.matchAll(/\[([A-Za-z0-9_-]+)\]/g)) {
    const id = match[1];
    if (!citationIds.has(id)) continue;
    const index = match.index ?? 0;
    if (index > offset) parts.push(text.slice(offset, index));
    parts.push(
      <button
        aria-label={citationMarkerLabel ? citationMarkerLabel(id) : `[${id}]`}
        className="citation-marker"
        data-citation-id={id}
        key={`${keyPrefix}-cite-${index}-${id}`}
        onClick={(event) => onSelectCitation?.(id, event.currentTarget)}
        type="button"
      >
        [{id}]
      </button>,
    );
    offset = index + match[0].length;
  }
  if (offset === 0) return text;
  if (offset < text.length) parts.push(text.slice(offset));
  return parts;
}

function answerInline(
  text: string,
  keyPrefix: string,
  options: CitationMarkerOptions,
) {
  const parts: ReactNode[] = [];
  let offset = 0;
  for (const match of text.matchAll(
    /(?<!`)`([^`\r\n]+)`(?!`)|(?<!\*)\*\*([^*\r\n]+)\*\*(?!\*)/g,
  )) {
    const index = match.index ?? 0;
    if (index > offset) {
      parts.push(
        renderWithCitations(
          text.slice(offset, index),
          `${keyPrefix}-p-${offset}`,
          options,
        ),
      );
    }
    parts.push(
      match[1] === undefined ? (
        <strong key={`${keyPrefix}-b-${index}`}>
          {renderWithCitations(match[2], `${keyPrefix}-b-${index}`, options)}
        </strong>
      ) : (
        <code key={`${keyPrefix}-c-${index}`}>{match[1]}</code>
      ),
    );
    offset = index + match[0].length;
  }
  if (offset < text.length) {
    parts.push(
      renderWithCitations(
        text.slice(offset),
        `${keyPrefix}-t-${offset}`,
        options,
      ),
    );
  }
  return parts;
}

/** Paragraphs, flat lists and two inline forms rendered as React text and elements. */
export function AnswerText({
  text,
  lang,
  inline = false,
  citationIds,
  onSelectCitation,
  citationMarkerLabel,
}: {
  text: string;
  lang: string;
  inline?: boolean;
  citationIds?: ReadonlySet<string>;
  onSelectCitation?: (citationId: string, trigger: HTMLButtonElement) => void;
  citationMarkerLabel?: (citationId: string) => string;
}) {
  const options: CitationMarkerOptions = {
    citationIds,
    onSelectCitation,
    citationMarkerLabel,
  };
  const blocks: Block[] = [];
  let current: Block | undefined;
  for (const line of text.replace(/\r\n?/g, "\n").split("\n")) {
    if (!line.trim()) {
      current = undefined;
      continue;
    }
    const ordered = /^(\d{1,9})[.)]\s+(.+)$/.exec(line);
    const unordered = /^[-*+]\s+(.+)$/.exec(line);
    const kind = ordered ? "ol" : unordered ? "ul" : "paragraph";
    if (
      kind === "paragraph" &&
      current &&
      current.kind !== "paragraph" &&
      /^\s{2,}\S/.test(line)
    ) {
      current.items[current.items.length - 1].text += `\n${line.trimStart()}`;
      continue;
    }
    if (!current || current.kind !== kind) {
      current = { kind, items: [] };
      blocks.push(current);
    }
    if (kind === "paragraph" && current.items.length) {
      current.items[0].text += `\n${line}`;
    } else {
      current.items.push({
        text: ordered?.[2] ?? unordered?.[1] ?? line,
        number: ordered ? Number(ordered[1]) : undefined,
      });
    }
  }
  return blocks.map((block, index) => {
    if (block.kind === "paragraph")
      return (
        <p key={index} lang={lang}>
          {inline
            ? answerInline(block.items[0].text, `b${index}`, options)
            : block.items[0].text}
        </p>
      );
    const items = block.items.map((item, position) => (
      <li
        key={position}
        value={
          item.number !== undefined &&
          item.number !== (block.items[0].number ?? 0) + position
            ? item.number
            : undefined
        }
      >
        {inline
          ? answerInline(item.text, `b${index}-i${position}`, options)
          : item.text}
      </li>
    ));
    return block.kind === "ol" ? (
      <ol key={index} start={block.items[0].number}>
        {items}
      </ol>
    ) : (
      <ul key={index}>{items}</ul>
    );
  });
}
