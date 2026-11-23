type Item = { text: string; number?: number };
type Block = { kind: "paragraph" | "ol" | "ul"; items: Item[] };

function answerInline(text: string) {
  const parts = [];
  let offset = 0;
  for (const match of text.matchAll(
    /(?<!`)`([^`\r\n]+)`(?!`)|(?<!\*)\*\*([^*\r\n]+)\*\*(?!\*)/g,
  )) {
    parts.push(text.slice(offset, match.index));
    parts.push(
      match[1] === undefined ? (
        <strong key={match.index}>{match[2]}</strong>
      ) : (
        <code key={match.index}>{match[1]}</code>
      ),
    );
    offset = match.index + match[0].length;
  }
  parts.push(text.slice(offset));
  return parts;
}

/** Paragraphs, flat lists and two inline forms rendered as React text and elements. */
export function AnswerText({
  text,
  lang,
  inline = false,
}: {
  text: string;
  lang: string;
  inline?: boolean;
}) {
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
          {inline ? answerInline(block.items[0].text) : block.items[0].text}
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
        {inline ? answerInline(item.text) : item.text}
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
