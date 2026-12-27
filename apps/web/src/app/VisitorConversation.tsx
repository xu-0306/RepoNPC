import { messageLocale, messages } from "../i18n/messages";
import { endonym, type LanguageTag } from "../i18n/languages";
import { useEffect, useState } from "react";
import { AnswerText } from "./AnswerText";
import type { ChatProcess } from "./visitorChat";
import { focusCitationInTurn } from "./visitorFocus";
import {
  CharacterRenderer,
  type CharacterMovement,
  type CharacterState,
} from "../features/character/CharacterRenderer";

export interface Citation {
  id: string;
  evidence_class: string;
  repository: string;
  commit_sha: string;
  path: string;
  start_line: number;
  end_line: number;
  title: string;
  excerpt: string;
  url: string;
}

export function citationExcerpt({ path, excerpt }: Citation): string {
  if (!/\.(?:md|markdown|mdown|mkd)$/i.test(path)) return excerpt;
  const code: string[] = [];
  let marker = "\0";
  while (excerpt.includes(marker)) marker += "\0";
  // Keep a line boundary after each masked fence for the prose cleanup.
  const keepCode = (content: string, fenced = false) =>
    `${marker}${code.push(content) - 1}${fenced ? "f" + marker + "\n" : marker}`;
  const inlineCode = (prose: string) =>
    prose.replace(
      /(?<!`)(`+)(?!`)([\s\S]*?)(?<!`)\1(?!`)/g,
      (_, _ticks, content: string) => keepCode(content),
    );
  const openingFence =
    /^ {0,3}(`{3,})([^`\r\n]*)(?:\r?\n|$)|^ {0,3}(~{3,})([^\r\n]*)(?:\r?\n|$)/gm;
  let offset = 0;
  let prose = "";
  for (let open; (open = openingFence.exec(excerpt)); ) {
    const fence = open[1] ?? open[3];
    const info = open[2] ?? open[4];
    const bodyStart = openingFence.lastIndex;
    const closingFence = new RegExp(
      `^ {0,3}${fence[0]}{${fence.length},}[ \\t]*(\\r?\\n|$)`,
      "gm",
    );
    closingFence.lastIndex = bodyStart;
    const close = closingFence.exec(excerpt);
    prose += inlineCode(excerpt.slice(offset, open.index));
    const language = info.trim().split(/\s+/, 1)[0].toLowerCase();
    prose += /^(?:mermaid|plantuml|graphviz|dot|nomnoml|d2)$/.test(language)
      ? (close?.[1] ?? "")
      : keepCode(excerpt.slice(bodyStart, close?.index), true);
    offset = close ? closingFence.lastIndex : excerpt.length;
    openingFence.lastIndex = offset;
  }
  prose += inlineCode(excerpt.slice(offset));

  // Bare hyphenated names are ambiguous placeholders. Strip plain ASCII tag names
  // with structurally valid attributes, plus closed comments, outside code.
  return prose
    .replace(
      /<!--[\s\S]*?-->|<\/[a-z][a-z0-9]*\s*>|<[a-z][a-z0-9]*(?:\s+[a-z_:][\w:.-]*(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=`<>]+))?)*\s*\/?>/gi,
      "",
    )
    .replace(/^ {0,3}(?:#{1,6}|>|[-+*]|\d+[.)])[ \t]+/gm, "")
    .replace(/^ {0,3}[-=_*]{3,}[ \t]*$/gm, "")
    .replace(/!?\[([^\]\n]*)\]\([^\n)]*\)/g, "$1")
    .replace(
      /(?<![\p{L}\p{N}\p{M}_*\\])(\*{1,3}|_{1,3}|~~)(\S(?:[^\n]*?\S)?)\1(?![\p{L}\p{N}\p{M}_*])/gu,
      "$2",
    )
    .trim()
    .replace(
      new RegExp(`${marker}(\\d+)(?:f${marker}\\n?|${marker})`, "g"),
      (_, index: string) => code[Number(index)],
    );
}

export interface VisitorTurn {
  id: string;
  role: "user" | "assistant";
  content: string;
  locale?: LanguageTag;
  answerLanguage?: LanguageTag;
  contentKey?:
    | "offlineFaqNoMatch"
    | "offlineFaqNoMatchWithoutSuggestions"
    | "genericError"
    | "visitorLimit"
    | "dailyBudget"
    | "processingCancelled";
  citations?: Citation[];
  failed?: boolean;
  noMatchKind?: "no_content" | "temporary" | "scope_declined";
  repeatNoMatchHint?: boolean;
  retryQuestion?: string;
  suggestedQuestions?: string[];
  contactLink?: { label: string; url: string };
  projectLinks?: { label: string; url: string }[];
  process?: ChatProcess;
}

interface Props {
  chatAvailable: boolean;
  locale: LanguageTag;
  ownerName?: string;
  onRetry: (question: string) => void;
  canAskSuggestion?: (question: string) => boolean;
  pending: boolean;
  turns: VisitorTurn[];
  characterAssetUrl?: string | null;
  characterFrameDurationMs?: number;
  characterMovement?: CharacterMovement;
  characterState?: CharacterState;
  reducedMotion?: boolean;
  showOriginLanguage?: boolean;
  onCitationJump?: () => void;
}

type MessageCopy = (typeof messages)[LanguageTag];

function citationLabel(
  evidenceClass: string,
  ownerName: string | undefined,
  copy: MessageCopy,
) {
  switch (evidenceClass) {
    case "OWNER_ASSERTION":
      return copy.citationOwner(
        ownerName?.trim() || copy.citationOwnerFallback,
      );
    case "PARTICIPATION":
      return copy.citationParticipation;
    case "REPOSITORY_FACT":
      return copy.citationProject;
    case "REPOSITORY_METADATA":
      return copy.citationProjectSummary;
    case "MODEL_INFERENCE":
      return copy.citationInference;
    default:
      return copy.citationOther;
  }
}

export function VisitorConversation({
  chatAvailable,
  locale,
  ownerName,
  onRetry,
  canAskSuggestion,
  pending,
  turns,
  characterAssetUrl = "/api/public/character.png",
  characterFrameDurationMs,
  characterMovement,
  characterState = "idle",
  reducedMotion = false,
  showOriginLanguage = true,
  onCitationJump,
}: Props) {
  const copy = messages[locale];
  if (turns.length === 0) return null;
  const latestAssistantId = [...turns]
    .reverse()
    .find((turn) => turn.role === "assistant")?.id;

  return (
    <ol
      aria-live="polite"
      className="conversation"
      lang={messageLocale(locale)}
    >
      {turns.map((turn) => {
        const turnOriginLocale = turn.answerLanguage ?? turn.locale;
        const turnCitationIds =
          turn.role === "assistant" && turn.citations?.length
            ? new Set(turn.citations.map((citation) => citation.id))
            : undefined;
        return (
          <li
            className={`turn turn--${turn.role}`}
            data-turn-id={turn.id}
            key={turn.id}
            tabIndex={turn.role === "assistant" ? -1 : undefined}
          >
            {turn.role === "assistant" && characterAssetUrl && (
              <ConversationAvatar
                assetUrl={characterAssetUrl}
                frameDurationMs={characterFrameDurationMs}
                movement={characterMovement}
                characterState={characterState}
                copy={copy}
                isLatest={turn.id === latestAssistantId}
                reducedMotion={reducedMotion}
              />
            )}
            {turn.process && (
              <ProcessingDetails
                process={turn.process}
                locale={locale}
                contentLocale={turn.locale ?? locale}
              />
            )}
            {showOriginLanguage &&
              turn.role === "assistant" &&
              !turn.contentKey &&
              turnOriginLocale &&
              turnOriginLocale !== locale && (
                <p className="turn__origin-lang px-meta">
                  {copy.turnOriginalLanguage(endonym(turnOriginLocale))}
                </p>
              )}
            <div
              className="turn__body"
              lang={
                turn.contentKey
                  ? messageLocale(locale)
                  : (turn.answerLanguage ?? turn.locale ?? locale)
              }
            >
              <AnswerText
                citationIds={turnCitationIds}
                citationMarkerLabel={copy.citationJump}
                inline={turn.role === "assistant"}
                lang={
                  turn.contentKey
                    ? messageLocale(locale)
                    : (turn.answerLanguage ?? turn.locale ?? locale)
                }
                onSelectCitation={(citationId, trigger) => {
                  focusCitationInTurn(citationId, trigger, onCitationJump);
                }}
                text={
                  turn.contentKey
                    ? copy[turn.contentKey]
                    : turn.content ||
                      (turn.role === "assistant" && pending && !turn.process
                        ? copy.streamingAnswer
                        : "")
                }
              />
            </div>
            {turn.repeatNoMatchHint && <p>{copy.rephraseQuestion}</p>}
            {turn.suggestedQuestions &&
              turn.suggestedQuestions.length > 0 &&
              (() => {
                const uniqueTurnSuggestions = [
                  ...new Set(turn.suggestedQuestions),
                ];
                const hasAskableOffline =
                  !chatAvailable &&
                  uniqueTurnSuggestions.some((suggestion) =>
                    Boolean(canAskSuggestion?.(suggestion)),
                  );
                const suggestionGroupLabel = chatAvailable
                  ? copy.suggestionActionAsk
                  : hasAskableOffline
                    ? copy.suggestionActionApproved
                    : copy.suggestionActionUnavailable;
                return (
                  <div className="answer-suggestions-group">
                    <p className="answer-suggestions__label px-meta">
                      {suggestionGroupLabel}
                    </p>
                    <ul
                      aria-label={suggestionGroupLabel}
                      className="answer-suggestions"
                    >
                      {uniqueTurnSuggestions.map((suggestion) => {
                        const askable =
                          canAskSuggestion?.(suggestion) ?? chatAvailable;
                        const action = chatAvailable
                          ? "ask"
                          : askable
                            ? "approved"
                            : "unavailable";
                        return (
                          <li key={suggestion}>
                            <button
                              className="px-chip"
                              data-suggestion-action={action}
                              disabled={pending || !askable}
                              onClick={() => onRetry(suggestion)}
                              lang={turn.locale ?? locale}
                              type="button"
                            >
                              {suggestion}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })()}
            {turn.projectLinks && turn.projectLinks.length > 0 && (
              <ul>
                {turn.projectLinks.map(({ label, url }) => (
                  <li key={label}>
                    <a href={url} rel="noopener noreferrer" target="_blank">
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            )}
            {turn.contactLink && (
              <p>
                <a
                  href={turn.contactLink.url}
                  lang={turn.locale ?? locale}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  {turn.contactLink.label}
                </a>
              </p>
            )}
            {(turn.failed || turn.noMatchKind === "temporary") &&
              turn.retryQuestion && (
                <button
                  className="px-button px-button--secondary"
                  disabled={pending || !chatAvailable}
                  onClick={() => onRetry(turn.retryQuestion ?? "")}
                  type="button"
                >
                  {turn.noMatchKind === "temporary"
                    ? copy.askAgain
                    : copy.retry}
                </button>
              )}
            {turn.citations && turn.citations.length > 0 && (
              <details className="citations">
                <summary>{copy.citations}</summary>
                <ul>
                  {turn.citations.map((citation) => (
                    <li key={citation.id}>
                      <a
                        data-citation-id={citation.id}
                        href={citation.url}
                        lang={turn.locale ?? locale}
                        rel="noopener noreferrer"
                        target="_blank"
                      >
                        {citation.id}: {citation.title}
                      </a>
                      <p
                        className="citation-excerpt"
                        lang={turn.locale ?? locale}
                      >
                        {citationExcerpt(citation)}
                      </p>
                      <dl>
                        <dt>{copy.citationClass}</dt>
                        <dd>
                          {citationLabel(
                            citation.evidence_class,
                            ownerName,
                            copy,
                          )}
                        </dd>
                        <dt>{copy.citationLocation}</dt>
                        <dd>
                          {citation.evidence_class === "REPOSITORY_METADATA"
                            ? citation.repository
                            : `${citation.repository} / ${citation.path}:${citation.start_line}-${citation.end_line}`}{" "}
                          @ {citation.commit_sha.slice(0, 12)}
                        </dd>
                      </dl>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function ProcessingDetails({
  process,
  locale,
  contentLocale,
}: {
  process: ChatProcess;
  locale: LanguageTag;
  contentLocale: LanguageTag;
}) {
  const copy = messages[locale];
  const [, tick] = useState(0);
  const active = process.status === "pending";
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => tick((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [active]);
  const elapsed = active
    ? performance.now() - process.startedAt
    : (process.elapsedMs ?? 0);
  const seconds = Math.max(0, Math.floor(elapsed / 1000));
  const duration = copy.processingDuration(
    Math.floor(seconds / 60),
    seconds % 60,
  );
  const latest = process.currentStage ?? process.stages.at(-1);
  return (
    <div className="chat-process" aria-live="off" lang={messageLocale(locale)}>
      <p className="chat-process__status" role="status" aria-live="polite">
        {process.status === "pending"
          ? latest
            ? copy.processingStages[latest]
            : copy.processingConnecting
          : copy.processingStatus[process.status]}
      </p>
      <details className="chat-process__details">
        <summary aria-label={copy.processingDetails}>
          {active ? copy.processingFor(duration) : copy.processedFor(duration)}
        </summary>
        <ol>
          {process.stages.map((stage) => (
            <li key={stage}>{copy.processingStages[stage]}</li>
          ))}
        </ol>
        <p className="chat-process__note">{copy.processingPrivacy}</p>
        {Boolean(process.summaries?.length) && (
          <section aria-label={copy.processingSummary}>
            <h3>{copy.processingSummary}</h3>
            <p className="chat-process__note">{copy.processingSummaryNote}</p>
            {process.summaries?.map((text, index) => (
              <p
                className="chat-process__summary"
                key={index}
                lang={contentLocale}
              >
                {text}
              </p>
            ))}
          </section>
        )}
      </details>
    </div>
  );
}

function ConversationAvatar({
  assetUrl,
  frameDurationMs,
  movement,
  characterState,
  copy,
  isLatest,
  reducedMotion,
}: {
  assetUrl: string;
  frameDurationMs?: number;
  movement?: CharacterMovement;
  characterState: CharacterState;
  copy: MessageCopy;
  isLatest: boolean;
  reducedMotion: boolean;
}) {
  const state = isLatest ? characterState : "idle";
  const stateName = state.charAt(0).toUpperCase() + state.slice(1);
  const labelKey = `character${stateName}` as keyof MessageCopy;
  return (
    <CharacterRenderer
      assetUrl={assetUrl}
      className="visitor-turn__avatar"
      frameDurationMs={frameDurationMs}
      movement={movement}
      reducedMotion={isLatest ? reducedMotion : true}
      state={state}
      stateLabel={String(copy[labelKey])}
    />
  );
}
