import { useCallback, useEffect, useRef, useState } from "react";

import { type CharacterState } from "../features/character/CharacterRenderer";
import { resolveLocaleIn, storeLocale } from "../i18n/initialLocale";
import { isLanguageTag, type LanguageTag } from "../i18n/languages";
import { messages } from "../i18n/messages";
import {
  chatFailureCopyKey,
  collectValidatedReply,
  chatProgress,
  chatPublicSummary,
  requestPortfolioChat,
  retainSuccessfulExchanges,
  type SuccessfulExchange,
} from "./visitorChat";
import { focusQuestionAfterPendingClears } from "./visitorFocus";
import type { Citation, VisitorTurn } from "./VisitorConversation";
import { VisitorPage } from "./VisitorPage";
import { useOwnerTitle } from "./ownerTitle";
import type { PublicFaq, PublicProfile } from "./publicTypes";
import {
  readVisitorMode,
  readVisitorScheme,
  setVisitorMode,
  syncVisitorPolicy,
  type VisitorMode,
} from "./scene";
import { matchOfflineFaq } from "./offlineFaq";
import {
  fetchPublicFaq,
  fetchPublicProfile,
  fetchPublicStatus,
  isStaticExport,
  staticChatGateway,
} from "./visitorData";
import "../visitor.css";
import "./scene-fallback.generated.css";

export function VisitorApp() {
  const [requestedLocale, setLocale] = useState<LanguageTag>();
  const [question, setQuestion] = useState("");
  const [turns, setTurns] = useState<VisitorTurn[]>([]);
  const [exchanges, setExchanges] = useState<SuccessfulExchange[]>([]);
  const [chatStatusValue, setChatAvailable] = useState<boolean | null>(null);
  const chatAvailable = chatStatusValue === true;
  const [statusBundleMismatch, setStatusBundleMismatch] = useState(false);
  const [liveChatConfigured, setLiveChatConfigured] = useState(true);
  const observedFaq = useRef<Partial<Record<LanguageTag, PublicFaq | null>>>(
    {},
  );
  const [pending, setPending] = useState(false);
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const documentLocale = document.documentElement.lang;
  const locale =
    requestedLocale ??
    profile?.locale ??
    (isLanguageTag(documentLocale) ? documentLocale : "en");
  const [profileError, setProfileError] = useState(false);
  const [profileReload, setProfileReload] = useState(0);
  useOwnerTitle(profile?.profile.display_name);
  const [faq, setFaq] = useState<PublicFaq | null>(null);
  const [characterState, setCharacterState] = useState<CharacterState>("idle");
  const [visitorMode, setCurrentVisitorMode] = useState<VisitorMode>(() =>
    readVisitorMode(),
  );
  const [visitorScheme, setCurrentVisitorScheme] = useState(readVisitorScheme);
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window === "undefined"
      ? true
      : window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const questionInput = useRef<HTMLTextAreaElement>(null);
  const profileErrorAlert = useRef<HTMLParagraphElement>(null);
  const chatStatus = useRef<HTMLParagraphElement>(null);
  const statusController = useRef<AbortController | null>(null);
  const requestController = useRef<AbortController | null>(null);
  const focusQuestionWhenIdle = useRef(false);
  const characterTimer = useRef<number | null>(null);
  const copy = messages[locale];

  useEffect(() => {
    const updateMode = () => setCurrentVisitorMode(readVisitorMode());
    const updateScheme = () => setCurrentVisitorScheme(readVisitorScheme());
    window.addEventListener("reponpc:visitor-mode-change", updateMode);
    window.addEventListener("reponpc:visitor-scheme-change", updateScheme);
    return () => {
      window.removeEventListener("reponpc:visitor-mode-change", updateMode);
      window.removeEventListener("reponpc:visitor-scheme-change", updateScheme);
    };
  }, []);

  const transitionCharacter = useCallback((state: CharacterState) => {
    if (characterTimer.current !== null) {
      window.clearTimeout(characterTimer.current);
      characterTimer.current = null;
    }
    setCharacterState(state);
  }, []);

  function showCharacterSuccess() {
    transitionCharacter("success");
    characterTimer.current = window.setTimeout(() => {
      characterTimer.current = null;
      if (!requestController.current) setCharacterState("idle");
    }, 1200);
  }

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    return () => {
      requestController.current?.abort();
      requestController.current = null;
      statusController.current?.abort();
      if (characterTimer.current !== null) {
        window.clearTimeout(characterTimer.current);
        characterTimer.current = null;
      }
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    if (reducedMotion) return;
    transitionCharacter("walk");
    characterTimer.current = window.setTimeout(() => {
      characterTimer.current = null;
      if (!requestController.current) setCharacterState("idle");
    }, 900);
    return () => {
      if (characterTimer.current !== null) {
        window.clearTimeout(characterTimer.current);
        characterTimer.current = null;
      }
    };
  }, [reducedMotion, transitionCharacter]);

  const refreshStatus = useCallback(() => {
    statusController.current?.abort();
    const controller = new AbortController();
    statusController.current = controller;
    void fetchPublicStatus(controller.signal)
      .then((status) => {
        if (statusController.current !== controller) return;
        setChatAvailable(status.chat_available);
        setLiveChatConfigured(status.live_chat_configured !== false);
        setStatusBundleMismatch(status.bundle_mismatch === true);
        if (!requestController.current) {
          transitionCharacter(status.chat_available ? "idle" : "offline");
        }
      })
      .catch((error: unknown) => {
        if (!(error instanceof DOMException && error.name === "AbortError")) {
          if (statusController.current !== controller) return;
          setChatAvailable(false);
          if (!requestController.current) transitionCharacter("offline");
          window.setTimeout(() => chatStatus.current?.focus(), 0);
        }
      });
    return controller;
  }, [transitionCharacter]);

  useEffect(() => {
    const controller = refreshStatus();
    return () => controller.abort();
  }, [refreshStatus]);

  useEffect(() => {
    focusQuestionAfterPendingClears(
      pending,
      focusQuestionWhenIdle,
      questionInput.current,
    );
  }, [pending]);

  useEffect(() => {
    const controller = new AbortController();
    setProfile(null);
    setFaq(null);
    setProfileError(false);
    void fetchPublicProfile(requestedLocale, controller.signal)
      .then(async (initial) => {
        let value = initial;
        if (requestedLocale === undefined) {
          const resolved = resolveLocaleIn(
            initial.available_locales.map(({ tag }) => tag),
            initial.locale,
          );
          if (resolved !== initial.locale && !controller.signal.aborted)
            value = await fetchPublicProfile(resolved, controller.signal);
        }
        if (!controller.signal.aborted) {
          setProfile(value);
          const scene = value.character.scene;
          setCurrentVisitorMode(
            syncVisitorPolicy(
              scene?.color_mode ?? "system",
              scene?.visitor_mode_toggle ?? true,
              scene?.scheme.id,
              scene?.visitor_scheme_choice,
              scene?.schemes.map((scheme) => scheme.id),
            ),
          );
          setCurrentVisitorScheme(readVisitorScheme());
          try {
            const loadedFaq = await fetchPublicFaq(
              value.locale,
              controller.signal,
              fetch,
              observedFaq.current[value.locale],
            );
            if (!controller.signal.aborted) {
              observedFaq.current[value.locale] = loadedFaq;
              setFaq(loadedFaq);
            }
          } catch {
            if (!controller.signal.aborted) {
              observedFaq.current[value.locale] = null;
              setFaq(null);
            }
          }
        }
      })
      .catch((error: unknown) => {
        if (
          !controller.signal.aborted &&
          !(error instanceof DOMException && error.name === "AbortError")
        ) {
          setProfileError(true);
          window.setTimeout(() => profileErrorAlert.current?.focus(), 0);
        }
      });
    return () => controller.abort();
  }, [requestedLocale, profileReload]);

  async function submit(questionText: string) {
    const trimmed = questionText.trim();
    if (!trimmed || pending || requestController.current) return;
    if (!chatAvailable) {
      if (!offlineFaqAvailable || !faq || !liveChatConfigured) return;
      const matched = matchOfflineFaq(trimmed, faq);
      const requestId = createRequestId();
      setTurns((current) => [
        ...current,
        { id: requestId + "-user", role: "user", content: trimmed, locale },
        {
          id: requestId + "-assistant",
          role: "assistant",
          locale,
          content:
            matched.kind === "answer"
              ? matched.entry.answer_markdown
              : matched.questions.length > 0
                ? copy.offlineFaqNoMatch
                : copy.offlineFaqNoMatchWithoutSuggestions,
          contentKey:
            matched.kind === "answer"
              ? undefined
              : matched.questions.length > 0
                ? "offlineFaqNoMatch"
                : "offlineFaqNoMatchWithoutSuggestions",
          citations: matched.kind === "answer" ? matched.entry.citations : [],
          suggestedQuestions:
            matched.kind === "suggestions" ? matched.questions : undefined,
        },
      ]);
      setQuestion((current) => (current.trim() === trimmed ? "" : current));
      if (matched.kind === "answer") showCharacterSuccess();
      else transitionCharacter("idle");
      return;
    }
    const controller = new AbortController();
    requestController.current = controller;
    const requestId = createRequestId();
    const assistantId = requestId + "-assistant";
    const startedAt = performance.now();
    setTurns((current) => [
      ...current,
      { id: requestId + "-user", role: "user", content: trimmed, locale },
      {
        id: assistantId,
        role: "assistant",
        locale,
        content: "",
        citations: [],
        retryQuestion: trimmed,
        process: { startedAt, status: "pending", stages: [] },
      },
    ]);
    setQuestion("");
    setPending(true);
    transitionCharacter("think");
    try {
      const gateway = isStaticExport()
        ? await staticChatGateway(controller.signal)
        : null;
      const response = await requestPortfolioChat(
        trimmed,
        locale,
        exchanges,
        controller.signal,
        fetch,
        gateway?.origin,
      );
      if (!response.ok || !response.body) throw new Error("chat unavailable");
      let insufficientEvidence = false;
      let sourceProjects: string[] = [];
      const answer = await collectValidatedReply(response.body, (event) => {
        if (requestController.current !== controller) return;
        const progress = chatProgress(event);
        if (progress) {
          setTurns((current) =>
            current.map((turn) => {
              if (turn.id !== assistantId || !turn.process) return turn;
              return {
                ...turn,
                process: {
                  ...turn.process,
                  currentStage: progress.stage,
                  stages: turn.process.stages.includes(progress.stage)
                    ? turn.process.stages
                    : [...turn.process.stages, progress.stage],
                },
              };
            }),
          );
        } else if (event.name === "reasoning_summary") {
          const summary = chatPublicSummary(event)!;
          setTurns((current) =>
            current.map((turn) =>
              turn.id === assistantId && turn.process
                ? {
                    ...turn,
                    process: {
                      ...turn.process,
                      summaries: [...(turn.process.summaries ?? []), summary],
                    },
                  }
                : turn,
            ),
          );
        } else if (event.name === "token") {
          const delta = String(event.data.delta ?? "");
          if (delta) transitionCharacter("talk");
          setTurns((current) =>
            current.map((turn) =>
              turn.id === assistantId
                ? { ...turn, content: turn.content + delta }
                : turn,
            ),
          );
        } else if (event.name === "citations") {
          const citations = Array.isArray(event.data.items)
            ? (event.data.items as Citation[]).map((citation) => ({
                ...citation,
                url: gateway ? gateway.citationUrl(citation.url) : citation.url,
              }))
            : [];
          sourceProjects = [
            ...new Set(citations.map((item) => item.repository)),
          ];
          setTurns((current) =>
            current.map((turn) =>
              turn.id === assistantId ? { ...turn, citations } : turn,
            ),
          );
        } else if (event.name === "complete") {
          const answerLanguage = event.data.answer_language;
          if (isLanguageTag(answerLanguage)) {
            setTurns((current) =>
              current.map((turn) =>
                turn.id === assistantId ? { ...turn, answerLanguage } : turn,
              ),
            );
          }
          if (event.data.insufficient_evidence !== true) return;
          insufficientEvidence = true;
          const noMatchKind =
            event.data.no_match_kind === "temporary" ||
            event.data.no_match_kind === "scope_declined" ||
            event.data.no_match_kind === "no_content"
              ? event.data.no_match_kind
              : "no_content";
          const suggestedQuestions =
            noMatchKind === "temporary"
              ? []
              : Array.isArray(event.data.suggested_questions)
                ? event.data.suggested_questions.filter(
                    (item): item is string => typeof item === "string",
                  )
                : [];
          const projectLinks =
            noMatchKind === "scope_declined" &&
            Array.isArray(event.data.project_links)
              ? event.data.project_links.filter(
                  (link): link is { label: string; url: string } =>
                    link !== null &&
                    typeof link === "object" &&
                    typeof link.label === "string" &&
                    typeof link.url === "string" &&
                    /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/?$/.test(
                      link.url,
                    ),
                )
              : undefined;
          const link = event.data.contact_link;
          const contactLink =
            noMatchKind !== "temporary" &&
            link &&
            typeof link === "object" &&
            "label" in link &&
            "url" in link &&
            typeof link.label === "string" &&
            typeof link.url === "string"
              ? { label: link.label, url: link.url }
              : undefined;
          setTurns((current) =>
            current.map((turn, index) => {
              if (turn.id !== assistantId) return turn;
              const sameTemporaryFailure = (earlier?: VisitorTurn) =>
                earlier?.noMatchKind === "temporary" &&
                earlier.retryQuestion === trimmed;
              const repeatNoMatchHint =
                noMatchKind === "temporary" &&
                sameTemporaryFailure(current[index - 2]) &&
                !sameTemporaryFailure(current[index - 4]);
              return {
                ...turn,
                noMatchKind,
                repeatNoMatchHint,
                suggestedQuestions: repeatNoMatchHint
                  ? Array.from(
                      new Set(profile?.suggested_questions ?? []),
                    ).slice(0, 3)
                  : suggestedQuestions,
                contactLink,
                projectLinks,
              };
            }),
          );
        }
      });
      if (controller.signal.aborted || requestController.current !== controller)
        return;
      if (!insufficientEvidence)
        setExchanges((current) =>
          retainSuccessfulExchanges([
            ...current,
            {
              question: trimmed,
              answer: sourceProjects.length
                ? `${answer}\n\nSources: ${sourceProjects.join(", ")}`
                : answer,
            },
          ]),
        );
      setTurns((current) =>
        current.map((turn) =>
          turn.id === assistantId && turn.process
            ? {
                ...turn,
                process: {
                  ...turn.process,
                  status: insufficientEvidence
                    ? turn.noMatchKind === "temporary"
                      ? "unanswered"
                      : turn.noMatchKind === "scope_declined"
                        ? "outsideScope"
                        : "notInPortfolio"
                    : "complete",
                  elapsedMs: performance.now() - startedAt,
                },
              }
            : turn,
        ),
      );
      if (insufficientEvidence) transitionCharacter("idle");
      else showCharacterSuccess();
    } catch (error) {
      if (controller.signal.aborted || requestController.current !== controller)
        return;
      const failureKey = chatFailureCopyKey(error);
      setTurns((current) =>
        current.map((turn) =>
          turn.id === assistantId
            ? {
                ...turn,
                content: turn.content || copy[failureKey],
                contentKey: turn.content ? turn.contentKey : failureKey,
                failed: true,
                process: turn.process
                  ? {
                      ...turn.process,
                      status: "failed",
                      elapsedMs: performance.now() - startedAt,
                    }
                  : undefined,
              }
            : turn,
        ),
      );
      transitionCharacter("idle");
      refreshStatus();
      focusQuestionWhenIdle.current = true;
    } finally {
      if (requestController.current === controller) {
        requestController.current = null;
        setPending(false);
      }
    }
  }

  function cancelChat() {
    const controller = requestController.current;
    if (!controller) return;
    requestController.current = null;
    controller.abort();
    setTurns((current) =>
      current.map((turn) =>
        turn.process?.status === "pending"
          ? {
              ...turn,
              content: copy.processingCancelled,
              contentKey: "processingCancelled",
              process: {
                ...turn.process,
                status: "cancelled",
                elapsedMs: performance.now() - turn.process.startedAt,
              },
            }
          : turn,
      ),
    );
    setPending(false);
    transitionCharacter("idle");
    focusQuestionWhenIdle.current = true;
  }

  function canAskSuggestion(suggestion: string): boolean {
    if (chatAvailable) return true;
    const currentFaq = faq;
    return Boolean(
      offlineFaqAvailable &&
        currentFaq &&
        currentFaq.bundle_id === profile?.index.version &&
        currentFaq.entries.some((entry) => entry.question === suggestion),
    );
  }

  function selectSuggestion(suggestion: string) {
    const currentFaq = faq;
    const approved =
      currentFaq && currentFaq.bundle_id === profile?.index.version
        ? currentFaq.entries.find((entry) => entry.question === suggestion)
        : undefined;
    if (!approved) {
      setQuestion(suggestion);
      questionInput.current?.focus();
      return;
    }
    if (pending || requestController.current || statusBundleMismatch) return;
    const id = createRequestId();
    setTurns((current) => [
      ...current,
      { id: id + "-user", role: "user", content: suggestion, locale },
      {
        id: id + "-assistant",
        role: "assistant",
        locale,
        content: approved.answer_markdown,
        citations: approved.citations,
      },
    ]);
    if (chatAvailable)
      setExchanges((current) =>
        retainSuccessfulExchanges([
          ...current,
          { question: suggestion, answer: approved.answer_markdown },
        ]),
      );
    showCharacterSuccess();
  }

  // A published site without live chat offers approved answers, or only the work.
  const currentFaq =
    faq && faq.bundle_id === profile?.index.version ? faq : null;
  const askMode =
    liveChatConfigured || !currentFaq
      ? "live"
      : currentFaq.entries.length > 0
        ? "answers"
        : "showcase";

  const offlineFaqAvailable = Boolean(
    chatStatusValue === false && !statusBundleMismatch && currentFaq,
  );
  const latestSuggestions = new Set(
    [...turns]
      .reverse()
      .find((turn) => turn.role === "assistant")?.suggestedQuestions,
  );
  const suggestions = [
    ...new Set([
      ...(faq && faq.bundle_id === profile?.index.version
        ? faq.entries.map((entry) => entry.question)
        : []),
      ...(profile?.suggested_questions ?? copy.suggestionItems),
    ]),
  ].filter(
    (suggestion) =>
      !latestSuggestions.has(suggestion) &&
      (askMode !== "answers" || canAskSuggestion(suggestion)),
  );

  return (
    <VisitorPage
      askMode={askMode}
      canAskSuggestion={canAskSuggestion}
      chatAvailable={chatAvailable}
      chatStatusLoading={chatStatusValue === null}
      offlineFaqAvailable={offlineFaqAvailable && liveChatConfigured}
      chatStatusRef={chatStatus}
      characterState={
        // Nothing is broken on a site that never had live chat.
        askMode !== "live" && characterState === "offline"
          ? "idle"
          : characterState
      }
      locale={locale}
      onLocaleChange={(next) => {
        setLocale(next);
        storeLocale(next);
      }}
      onQuestionChange={(value) => {
        setQuestion(value);
        if (chatAvailable && !pending) {
          transitionCharacter(value ? "listen" : "idle");
        }
      }}
      onRecheckStatus={() => refreshStatus()}
      onRetry={(retryQuestion) => void submit(retryQuestion)}
      onRetryProfile={() => setProfileReload((value) => value + 1)}
      onSelectSuggestion={selectSuggestion}
      onSubmit={() => void submit(question)}
      onCancel={cancelChat}
      pending={pending}
      profile={profile}
      profileError={profileError}
      profileErrorRef={profileErrorAlert}
      question={question}
      questionInputRef={questionInput}
      reducedMotion={reducedMotion}
      suggestions={suggestions}
      turns={turns}
      visitorMode={visitorMode}
      visitorScheme={visitorScheme}
      onVisitorModeChange={(mode) => {
        if (setVisitorMode(mode)) setCurrentVisitorMode(readVisitorMode());
      }}
      onVisitorSchemeChange={(scheme) => {
        if (window.RepoNPCSceneMode?.setScheme(scheme)) {
          setCurrentVisitorScheme(readVisitorScheme());
        }
      }}
    />
  );
}

function createRequestId(): string {
  return (
    window.crypto?.randomUUID?.() ??
    "chat-" + Date.now() + "-" + Math.random().toString(16).slice(2)
  );
}
