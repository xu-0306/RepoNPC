import { useEffect, useId, useRef, useState } from "react";
import type { CSSProperties, RefObject } from "react";

import { CharacterRenderer } from "../features/character/CharacterRenderer";
import { inspectStageSprite } from "../features/character/stageSprite";
import { chromeLocale, type LanguageTag } from "../i18n/languages";
import { messageLocale, messages } from "../i18n/messages";
import { VisitorConversation } from "./VisitorConversation";
import {
  focusNewAnswerIfNeeded,
  followsNewestEntry,
  handleCitationToggle,
  isFocusLost,
  isReadingCitationDetails,
  syncOpenedCitations,
} from "./visitorFocus";
import {
  linkUsesAccent,
  schemeLabelText,
  sceneSwatchStyle,
  sceneThemesForScheme,
  sceneThemeStyle,
  type VisitorMode,
} from "./scene";
import { isStaticExport, staticBackgroundAsset } from "./visitorData";
import type { PublicScene, VisitorPageProps } from "./publicTypes";

interface ExtendedProps extends VisitorPageProps {
  onCharacterReady?: () => void;
  onQuestionFocusChange?: (focused: boolean) => void;
  lastStaticAvatar?: string;
  visitorMode?: VisitorMode;
  visitorScheme?: string;
  onVisitorModeChange?: (mode: VisitorMode) => void;
  onVisitorSchemeChange?: (scheme: string) => void;
  backgroundUrlOverride?: string | null;
  compactPreview?: boolean;
  previewHeroRef?: RefObject<HTMLDivElement | null>;
}

export function VisitorPage(props: ExtendedProps) {
  const {
    locale,
    availableLocales: availableLocalesProp,
    onLocaleChange,
    profile,
    profileError,
    onRetryProfile,
    chatAvailable,
    chatStatusLoading = false,
    offlineFaqAvailable = false,
    askMode = "live",
    pending,
    onRecheckStatus,
    characterState,
    reducedMotion,
    turns,
    onRetry,
    question,
    onQuestionChange,
    onSubmit,
    onCancel,
    suggestions,
    canAskSuggestion,
    isApprovedSuggestion,
    onSelectSuggestion,
    profileErrorRef,
    chatStatusRef,
    questionInputRef,
    mode = "visitor",
    previewMode,
    visitorMode = "system",
    visitorScheme,
    onVisitorModeChange,
    onVisitorSchemeChange,
    sceneOverride,
    backgroundUrlOverride,
    previewHeroRef,
    sampleConversation = false,
    showFocusFrame = false,
    sampleContent = false,
    compactPreview = false,
  } = props;
  const copy = messages[locale];
  const spriteUrl = characterAssetUrl(profile, props.lastStaticAvatar);
  const [sheet, setSheet] = useState<{
    url: string;
    metrics: ReturnType<typeof inspectStageSprite>;
  }>();
  const metrics = sheet?.url === spriteUrl ? sheet.metrics : undefined;
  const availableLocales =
    availableLocalesProp ??
    (profileError ? [] : (profile?.available_locales ?? []));
  const generatedId = useId().replaceAll(":", "");
  const idPrefix = mode === "preview" ? `preview-${generatedId}` : generatedId;
  const [projectsOpen, setProjectsOpen] = useState(false);
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const languageSwitcherRef = useRef<HTMLElement>(null);
  const pendingLocaleFocusRef = useRef<LanguageTag | null>(null);
  const currentLocaleStateRef = useRef<{
    profileLocale?: LanguageTag;
    locale: LanguageTag;
    profileError: boolean;
  }>({ profileLocale: profile?.locale, locale, profileError });
  currentLocaleStateRef.current = {
    profileLocale: profile?.locale,
    locale,
    profileError,
  };
  const projectsTriggerRef = useRef<HTMLButtonElement>(null);
  const projectsDialogRef = useRef<HTMLDialogElement>(null);
  const appearanceTriggerRef = useRef<HTMLButtonElement>(null);
  const appearancePanelRef = useRef<HTMLElement>(null);
  const conversationScrollRef = useRef<HTMLDivElement>(null);
  const followingConversationRef = useRef(false);
  const lastTurnIdRef = useRef<string | undefined>(undefined);
  const openCitationsRef = useRef<Set<Element>>(new Set());
  const scene: PublicScene | null =
    sceneOverride === undefined
      ? (profile?.character.scene ?? null)
      : sceneOverride;
  const backgroundUrl =
    backgroundUrlOverride === undefined
      ? (scene?.background_url ?? null)
      : backgroundUrlOverride;
  const safeBackground =
    backgroundUrlOverride === undefined
      ? publicBackgroundUrl(backgroundUrl, scene?.revision)
      : previewBackgroundUrl(backgroundUrlOverride);
  const canChooseScheme =
    mode === "visitor" && scene?.visitor_scheme_choice === true;
  const chosenScheme = canChooseScheme
    ? scene.schemes.find((scheme) => scheme.id === visitorScheme)
    : undefined;
  const activeThemes = scene
    ? canChooseScheme
      ? sceneThemesForScheme(scene, visitorScheme ?? "")
      : scene.themes
    : null;
  const sceneStyle = sceneThemeStyle(
    scene && activeThemes ? { ...scene, themes: activeThemes } : scene,
  );
  const linkAccentLight = activeThemes
    ? linkUsesAccent(activeThemes.light)
    : false;
  const linkAccentDark = activeThemes
    ? linkUsesAccent(activeThemes.dark)
    : false;
  const npcPlate = chosenScheme?.npc_plate ?? scene?.npc_plate;
  const sceneDim =
    scene?.background_dim === "auto"
      ? "none"
      : (scene?.background_dim ?? "none");
  const heroStyle = {
    ...sceneStyle,
    "--scene-background-image": safeBackground
      ? `url("${safeBackground}")`
      : "none",
    "--scene-dim-opacity": `var(--scene-dim-opacity-${sceneDim})`,
    "--scene-focus-x": `${scene?.background_focus.x ?? 50}%`,
    "--scene-focus-y": `${scene?.background_focus.y ?? 50}%`,
    "--scene-background-scaling":
      scene?.background_scaling === "pixelated" ? "pixelated" : "auto",
  } as CSSProperties;
  const canToggleMode =
    mode === "visitor" && scene?.visitor_mode_toggle !== false;
  const showAppearance =
    mode === "visitor" && (canChooseScheme || canToggleMode);
  const visibleTurns = sampleConversation ? sampleTurns(locale) : turns;
  const latestTurn = visibleTurns.at(-1);
  const hasConversation =
    (askMode === "live" || askMode === "answers") && visibleTurns.length > 0;
  const hasRestingState =
    askMode === "live" && !chatAvailable && !chatStatusLoading;
  const uniqueSuggestions = [...new Set(suggestions)];
  const approvedPredicate =
    isApprovedSuggestion ?? (hasRestingState ? canAskSuggestion : undefined);
  const approvedSuggestions =
    askMode === "live" && approvedPredicate
      ? uniqueSuggestions.filter((suggestion) => approvedPredicate(suggestion))
      : [];
  const draftPool =
    askMode === "live"
      ? uniqueSuggestions.filter(
          (suggestion) => !approvedPredicate?.(suggestion),
        )
      : [];
  const draftSuggestions =
    askMode === "live"
      ? draftPool.slice(
          0,
          Math.max(0, 8 - (hasRestingState ? 0 : approvedSuggestions.length)),
        )
      : [];
  const suggestionsList =
    askMode === "answers"
      ? uniqueSuggestions
      : [...approvedSuggestions, ...draftSuggestions];
  const restingSuggestions = uniqueSuggestions
    .filter(canAskSuggestion)
    .slice(0, 3);
  const hasRestingFaq = offlineFaqAvailable || restingSuggestions.length > 0;
  const draftSuggestionsUnavailable =
    !chatAvailable &&
    draftSuggestions.every((suggestion) => !canAskSuggestion(suggestion));
  const draftGroupLabel = chatStatusLoading
    ? copy.statusLoading
    : draftSuggestionsUnavailable
      ? copy.suggestionActionUnavailable
      : copy.suggestionActionFill;
  const titleId = `${idPrefix}-profile-title`;
  const chatId = `${idPrefix}-chat-title`;
  const inputId = `${idPrefix}-portfolio-question`;
  const dialogId = `${idPrefix}-projects-dialog`;
  const appearanceId = `${idPrefix}-appearance-panel`;
  const PageRoot = mode === "preview" ? "div" : "main";
  const DialogueHeading = mode === "preview" ? "h2" : "h1";
  const dialogueTitle = profileError
    ? copy.dialogueUnavailable
    : pending || characterState === "think"
      ? copy.dialogueThinking
      : hasRestingState
        ? copy.dialogueResting
        : askMode !== "live"
          ? copy.dialogueAvailable
          : (profile?.profile.greeting ??
            (sampleContent ? sampleGreeting(locale) : copy.dialogueAvailable));
  // Without a loaded portfolio there is nothing to ask: no FAQ, chips or input.
  const nothingToAsk = Boolean(profileError);
  const dialogueBody = nothingToAsk
    ? ""
    : hasRestingState
      ? hasRestingFaq
        ? copy.dialogueFaq
        : copy.dialogueRestingNoFaq
      : askMode === "answers"
        ? copy.dialogueAnswers
        : askMode === "showcase"
          ? profile?.repositories.length
            ? copy.dialogueShowcase
            : ""
          : (profile?.profile.headline ?? copy.dialoguePrompt);

  useEffect(() => {
    if (profileError) {
      pendingLocaleFocusRef.current = null;
      return;
    }
    const target = pendingLocaleFocusRef.current;
    if (!target) return;
    const button =
      languageSwitcherRef.current?.querySelector<HTMLButtonElement>(
        `button[data-locale-tag="${target}"]`,
      );
    if (!button) return;
    const doc = typeof document === "undefined" ? undefined : document;
    const active = doc?.activeElement ?? null;
    if (isFocusLost(doc)) {
      button.focus();
    } else if (active && active !== button) {
      pendingLocaleFocusRef.current = null;
      return;
    }
    if (profile?.locale === target) {
      pendingLocaleFocusRef.current = null;
    }
  }, [locale, profile?.locale, profileError, availableLocales.length]);

  useEffect(() => {
    if (
      typeof document === "undefined" ||
      typeof document.addEventListener !== "function" ||
      !pendingLocaleFocusRef.current
    )
      return;
    const onFocusIn = (event: FocusEvent) => {
      const target = pendingLocaleFocusRef.current;
      if (!target) return;
      const button =
        languageSwitcherRef.current?.querySelector<HTMLButtonElement>(
          `button[data-locale-tag="${target}"]`,
        );
      if (event.target && event.target !== button) {
        pendingLocaleFocusRef.current = null;
      }
    };
    document.addEventListener("focusin", onFocusIn);
    return () => document.removeEventListener("focusin", onFocusIn);
  }, [locale, profileError, profile?.locale]);

  useEffect(() => {
    const dialog = projectsDialogRef.current;
    if (!dialog) return;
    if (projectsOpen) {
      if (!dialog.open) {
        if (typeof dialog.showModal === "function") dialog.showModal();
        else dialog.setAttribute("open", "");
      }
      dialog
        .querySelector<HTMLElement>(
          'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
        )
        ?.focus();
      return;
    }
    if (dialog.open) {
      if (typeof dialog.close === "function") dialog.close();
      else dialog.removeAttribute("open");
    }
  }, [projectsOpen]);

  useEffect(() => {
    if (!projectsOpen) return;
    const dialog = projectsDialogRef.current;
    if (!dialog) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeProjects();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
        ),
      );
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    dialog.addEventListener("keydown", onKeyDown);
    return () => dialog.removeEventListener("keydown", onKeyDown);
  }, [projectsOpen]);

  useEffect(() => {
    if (!appearanceOpen) return;
    const panel = appearancePanelRef.current;
    if (!panel) return;
    panel
      .querySelector<HTMLElement>(
        '[aria-pressed="true"], input:checked, button:not([disabled])',
      )
      ?.focus();
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (
        target &&
        !panel.contains(target) &&
        !appearanceTriggerRef.current?.contains(target)
      ) {
        setAppearanceOpen(false);
      }
    };
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target as Node | null;
      if (
        target &&
        !panel.contains(target) &&
        !appearanceTriggerRef.current?.contains(target)
      ) {
        setAppearanceOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeAppearance();
      }
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    const hasDocFocus =
      typeof document !== "undefined" &&
      typeof document.addEventListener === "function";
    if (hasDocFocus) document.addEventListener("focusin", onFocusIn);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
      if (hasDocFocus) document.removeEventListener("focusin", onFocusIn);
    };
  }, [appearanceOpen]);

  useEffect(() => {
    const scroll = conversationScrollRef.current;
    if (!scroll) {
      openCitationsRef.current.clear();
      return;
    }
    syncOpenedCitations(scroll, openCitationsRef.current);
    followingConversationRef.current = followsNewestEntry(
      askMode,
      scroll,
      hasConversation,
    );
    if (!followingConversationRef.current) return;
    const containers = [
      scroll,
      scroll.closest<HTMLElement>(".visitor-layout"),
    ].filter((element): element is HTMLElement => element !== null);
    const sizes = () =>
      containers.map((element) => [element.clientWidth, element.clientHeight]);
    let previousSizes = sizes();
    const onScroll = () => {
      // A resize can emit scroll before ResizeObserver; retain the pre-resize intent.
      if (
        sizes().some((size, index) =>
          size.some((value, axis) => value !== previousSizes[index][axis]),
        )
      )
        return;
      followingConversationRef.current = containers.every(
        (element) =>
          element.scrollHeight - element.scrollTop - element.clientHeight <= 44,
      );
    };
    const onToggle = (event: Event) => {
      if (handleCitationToggle(event.target, openCitationsRef.current)) {
        followingConversationRef.current = false;
      }
    };
    const observer = new ResizeObserver(() => {
      const citationOpened = syncOpenedCitations(
        scroll,
        openCitationsRef.current,
      );
      if (
        citationOpened ||
        isReadingCitationDetails(
          typeof document === "undefined" ? undefined : document,
          scroll,
        )
      ) {
        followingConversationRef.current = false;
      } else if (followingConversationRef.current) {
        for (const element of containers)
          element.scrollTop = element.scrollHeight;
      }
      previousSizes = sizes();
    });
    scroll.addEventListener("toggle", onToggle, true);
    for (const element of containers) {
      element.addEventListener("scroll", onScroll);
      observer.observe(element);
    }
    return () => {
      observer.disconnect();
      scroll.removeEventListener("toggle", onToggle, true);
      for (const element of containers)
        element.removeEventListener("scroll", onScroll);
    };
  }, [askMode, hasConversation]);

  useEffect(() => {
    const isNewTurn = latestTurn?.id !== lastTurnIdRef.current;
    lastTurnIdRef.current = latestTurn?.id;
    if (!hasConversation) return;
    const scroll = conversationScrollRef.current;
    const citationOpened = syncOpenedCitations(
      scroll,
      openCitationsRef.current,
    );
    if (isNewTurn) followingConversationRef.current = true;
    else if (citationOpened) followingConversationRef.current = false;
    if (!followingConversationRef.current) return;
    // On short phones the page scrolls instead of the log (visitor.css), so move both.
    for (const el of [scroll, scroll?.closest(".visitor-layout")]) {
      if (el) el.scrollTop = el.scrollHeight;
    }
    if (
      isNewTurn &&
      !pending &&
      latestTurn?.role === "assistant" &&
      !latestTurn.process
    ) {
      focusNewAnswerIfNeeded(askMode, latestTurn.id, scroll);
    }
  }, [
    askMode,
    hasConversation,
    latestTurn?.content,
    latestTurn?.id,
    latestTurn?.process,
    latestTurn?.role,
    visibleTurns.length,
    pending,
  ]);

  function closeProjects() {
    setProjectsOpen(false);
    projectsTriggerRef.current?.focus();
  }

  function closeAppearance() {
    setAppearanceOpen(false);
    appearanceTriggerRef.current?.focus();
  }

  function projectCards() {
    if (profileError) {
      return (
        <p role="alert" lang={messageLocale(locale)}>
          {copy.profileUnavailable}
        </p>
      );
    }
    if (!profile && !sampleContent) {
      return (
        <p
          className="visitor-loading"
          role="status"
          lang={messageLocale(locale)}
        >
          {copy.profileLoading}
        </p>
      );
    }
    if (!profile?.repositories.length) {
      return (
        <p lang={sampleContent ? chromeLocale(locale) : messageLocale(locale)}>
          {sampleContent ? sampleProject(locale) : copy.noProjects}
        </p>
      );
    }
    return (
      <ul className="visitor-project-list">
        {profile.repositories.map((repository) => (
          <li
            className="visitor-project-card"
            key={repository.slug}
            lang={profile.locale}
          >
            <h3 className="px-display">{repository.slug}</h3>
            <p>{repository.summary}</p>
            <p className="visitor-project-card__role">{repository.role}</p>
            {(repository.language ||
              repository.stars != null ||
              repository.forks != null) && (
              <dl
                className="visitor-repo-metadata"
                lang={messageLocale(locale)}
              >
                {repository.language && (
                  <MetadataPair
                    label={copy.languageMetadata}
                    value={repository.language}
                  />
                )}
                {repository.stars != null && (
                  <MetadataPair
                    label={copy.starsMetadata}
                    value={repository.stars.toLocaleString(locale)}
                  />
                )}
                {repository.forks != null && (
                  <MetadataPair
                    label={copy.forksMetadata}
                    value={repository.forks.toLocaleString(locale)}
                  />
                )}
              </dl>
            )}
            {repository.tags.length > 0 && (
              <ul aria-label={copy.tagsLabel} className="visitor-tags">
                {repository.tags.map((tag) => (
                  <li key={tag}>{tag}</li>
                ))}
              </ul>
            )}
            <a
              href={`https://github.com/${repository.slug.split("/").map(encodeURIComponent).join("/")}`}
              lang={messageLocale(locale)}
              rel="noopener noreferrer"
              target="_blank"
            >
              {copy.githubLink}
            </a>{" "}
            {repository.demo_url && (
              <a
                href={repository.demo_url}
                lang={messageLocale(locale)}
                rel="noopener noreferrer"
                target="_blank"
              >
                {copy.demoLink}
              </a>
            )}
          </li>
        ))}
      </ul>
    );
  }

  return (
    <PageRoot
      className="visitor-page px-body"
      data-compact-preview={compactPreview ? "true" : undefined}
      data-preview={mode === "preview" ? "true" : undefined}
      data-preview-mode={mode === "preview" ? previewMode : undefined}
      data-npc-plate-light={npcPlate?.light}
      data-npc-plate-dark={npcPlate?.dark}
      data-link-accent-light={linkAccentLight ? "true" : "false"}
      data-link-accent-dark={linkAccentDark ? "true" : "false"}
      lang={messageLocale(locale)}
      style={heroStyle}
    >
      {mode === "preview" && (
        <p className="visitor-preview-banner" role="note">
          {copy.visitorPreview}
        </p>
      )}
      <header className="visitor-topbar">
        <div className="visitor-topbar__brand-group">
          <a
            className="visitor-brand px-display"
            href={isStaticExport() ? "./" : "/"}
            aria-label="RepoNPC"
          >
            <span aria-hidden="true" className="visitor-brand__mark">
              R
            </span>
            <span>RepoNPC</span>
          </a>
          <button
            aria-expanded={projectsOpen}
            aria-controls={dialogId}
            className="visitor-projects-trigger px-button px-button--secondary"
            ref={projectsTriggerRef}
            onClick={() => setProjectsOpen((open) => !open)}
            type="button"
          >
            {copy.projectsButton}
          </button>
        </div>
        <div className="visitor-topbar__controls">
          {availableLocales.length > 1 && (
            <nav
              aria-label={copy.languageLabel}
              className="visitor-language-switcher"
              ref={languageSwitcherRef}
            >
              {availableLocales.map(({ tag, endonym }) => (
                <button
                  aria-pressed={locale === tag}
                  className="px-chip"
                  data-locale-tag={tag}
                  key={tag}
                  lang={tag}
                  onClick={() => {
                    const current = currentLocaleStateRef.current;
                    pendingLocaleFocusRef.current =
                      !current.profileLocale ||
                      current.profileError ||
                      tag !== current.profileLocale ||
                      tag !== current.locale
                        ? tag
                        : null;
                    onLocaleChange(tag);
                  }}
                  type="button"
                >
                  {endonym}
                </button>
              ))}
            </nav>
          )}
          {showAppearance && (
            <button
              aria-controls={appearanceId}
              aria-expanded={appearanceOpen}
              aria-label={copy.appearance}
              className="visitor-appearance-trigger px-button px-button--secondary"
              ref={appearanceTriggerRef}
              onClick={() => setAppearanceOpen((open) => !open)}
              type="button"
            >
              <span aria-hidden="true">✦</span>
              <span>{copy.appearance}</span>
            </button>
          )}
        </div>
      </header>

      {showAppearance && appearanceOpen && (
        <section
          aria-labelledby={`${appearanceId}-title`}
          aria-modal="false"
          className="visitor-appearance-panel px-panel"
          id={appearanceId}
          ref={appearancePanelRef}
          role="dialog"
        >
          <div className="visitor-appearance-panel__heading">
            <h2 className="px-display" id={`${appearanceId}-title`}>
              {copy.appearance}
            </h2>
            <button
              aria-label={copy.appearanceClose}
              className="px-button px-button--quiet"
              onClick={closeAppearance}
              type="button"
            >
              ×
            </button>
          </div>
          {canToggleMode && (
            <fieldset className="visitor-mode-control">
              <legend className="px-label">{copy.modeLabel}</legend>
              <div className="visitor-mode-control__choices">
                {(["system", "light", "dark"] as const).map((option) => (
                  <button
                    aria-pressed={visitorMode === option}
                    className="px-chip"
                    key={option}
                    onClick={() => {
                      if (onVisitorModeChange) onVisitorModeChange(option);
                      else window.RepoNPCSceneMode?.set(option);
                    }}
                    type="button"
                  >
                    {option === "system"
                      ? copy.modeSystem
                      : option === "light"
                        ? copy.modeLight
                        : copy.modeDark}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          {canChooseScheme && scene && (
            <fieldset className="visitor-scheme-choices">
              <legend className="px-label">{copy.schemeChoiceLabel}</legend>
              <div className="visitor-scheme-choices__grid">
                {scene.schemes.map((scheme) => (
                  <button
                    aria-pressed={
                      scheme.id === (visitorScheme ?? scene.scheme.id)
                    }
                    className="visitor-scheme-choice px-chip"
                    key={scheme.id}
                    onClick={() => {
                      if (onVisitorSchemeChange)
                        onVisitorSchemeChange(scheme.id);
                      else window.RepoNPCSceneMode?.setScheme(scheme.id);
                    }}
                    style={sceneSwatchStyle(scheme)}
                    type="button"
                  >
                    <span
                      aria-hidden="true"
                      className="visitor-scheme-swatch"
                    />
                    <span lang={messageLocale(locale)}>
                      {schemeLabelText(scheme.label, locale)}
                    </span>
                  </button>
                ))}
              </div>
            </fieldset>
          )}
        </section>
      )}

      <div className="visitor-layout">
        <section aria-label={copy.sceneTitle} className="visitor-adventure">
          <div
            className={`px-scene visitor-stage${safeBackground ? " visitor-stage--image" : ""}`}
            ref={previewHeroRef}
          >
            <div aria-hidden="true" className="px-scene__stars" />
            <div aria-hidden="true" className="px-scene__celestial" />
            <div aria-hidden="true" className="px-scene__horizon" />
            <div aria-hidden="true" className="px-scene__hill-far" />
            <div aria-hidden="true" className="px-scene__hill-near" />
            <div aria-hidden="true" className="px-scene__grass" />
            <div aria-hidden="true" className="px-scene__ground" />
            <div aria-hidden="true" className="px-scene__sign" />
            <div
              className="visitor-stage__npc"
              data-still={metrics?.still.includes(characterState) || undefined}
              style={
                {
                  "--resting-offset": `${metrics?.offset ?? 0}px`,
                } as CSSProperties
              }
            >
              {!profileError && spriteUrl && (profile || !isStaticExport()) && (
                <CharacterRenderer
                  assetUrl={spriteUrl}
                  className="visitor-stage__character"
                  frameDurationMs={profile?.character.frame_duration_ms}
                  onSheetLoad={(image) => {
                    if (sheet?.url !== spriteUrl) {
                      setSheet({
                        url: spriteUrl,
                        metrics: inspectStageSprite(image),
                      });
                    }
                    if (profile) props.onCharacterReady?.();
                  }}
                  movement={profile?.character.movement}
                  reducedMotion={reducedMotion}
                  state={characterState}
                  stateLabel={
                    characterState === "offline"
                      ? copy.npcResting
                      : (copy[
                          `character${capitalize(characterState)}` as keyof typeof copy
                        ] as string)
                  }
                />
              )}
            </div>
            {mode === "preview" && showFocusFrame && (
              <div aria-hidden="true" className="visitor-focus-frame">
                <span />
              </div>
            )}
          </div>
          <section
            aria-labelledby={`${idPrefix}-dialogue-title`}
            className="px-dialog visitor-dialog"
          >
            <div className="px-tab px-display">
              RepoNPC
              {!chatStatusLoading && askMode === "live" && !profileError && (
                <>
                  {" "}
                  <span className="px-badge">
                    {stateBadge(copy, characterState, hasRestingState)}
                  </span>
                </>
              )}
            </div>
            <DialogueHeading
              id={`${idPrefix}-dialogue-title`}
              lang={
                profileError ||
                askMode !== "live" ||
                pending ||
                characterState === "think" ||
                hasRestingState
                  ? messageLocale(locale)
                  : (profile?.locale ??
                    (sampleContent
                      ? chromeLocale(locale)
                      : messageLocale(locale)))
              }
            >
              {dialogueTitle}
            </DialogueHeading>
            {dialogueBody && (
              <p
                lang={
                  askMode === "live" && !hasRestingState && profile
                    ? profile.locale
                    : messageLocale(locale)
                }
              >
                {dialogueBody}
              </p>
            )}
            {!nothingToAsk &&
              hasRestingState &&
              restingSuggestions.length > 0 && (
                <div className="visitor-resting-faq">
                  <span className="px-label">{copy.dialogueFaqLabel}</span>
                  <div>
                    {restingSuggestions.map((suggestion) => (
                      <button
                        className="px-chip"
                        disabled={pending || !canAskSuggestion(suggestion)}
                        key={suggestion}
                        lang={locale}
                        onClick={() => onSelectSuggestion(suggestion)}
                        type="button"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                </div>
              )}
          </section>
        </section>

        <section aria-labelledby={chatId} className="visitor-log px-panel">
          <header className="visitor-log__heading">
            <div>
              {askMode === "live" && (
                <p className="visitor-eyebrow">{copy.sceneTitle}</p>
              )}
              <h2 className="px-display" id={chatId}>
                {askMode === "showcase"
                  ? copy.projectsTitle
                  : askMode === "answers"
                    ? copy.questionsTitle
                    : copy.chatTitle}
              </h2>
            </div>
            {askMode !== "live" && !profileError && (
              <div className="visitor-chat-status">
                <p role="status">{copy.statusNoLiveChat}</p>
              </div>
            )}
            {askMode === "live" && !profileError && (
              <div className="visitor-chat-status">
                <p
                  ref={chatStatusRef}
                  role="status"
                  tabIndex={hasRestingState ? -1 : undefined}
                >
                  {chatStatusLoading
                    ? copy.statusLoading
                    : chatAvailable
                      ? copy.statusReady
                      : copy.statusUnavailable}
                </p>
                {hasRestingState && (
                  <button
                    className="px-button px-button--quiet"
                    onClick={onRecheckStatus}
                    type="button"
                  >
                    {copy.recheckStatus}
                  </button>
                )}
              </div>
            )}
          </header>
          <div className="visitor-log__scroll" ref={conversationScrollRef}>
            {profileError && (
              <div className="visitor-alert">
                <p ref={profileErrorRef} role="alert" tabIndex={-1}>
                  {copy.profileUnavailable}
                </p>
                <button
                  className="px-button px-button--secondary"
                  onClick={onRetryProfile}
                  type="button"
                >
                  {copy.retryProfile}
                </button>
              </div>
            )}
            {!profile && !profileError && (
              <p className="visitor-loading" role="status">
                {copy.profileLoading}
              </p>
            )}
            {askMode === "showcase" && profile && projectCards()}
            {!nothingToAsk &&
              askMode !== "showcase" &&
              suggestionsList.length > 0 && (
                <div
                  className="visitor-suggestions"
                  aria-label={
                    askMode === "answers" ? copy.questionsTitle : copy.suggested
                  }
                >
                  <h3 className="px-label">
                    {askMode === "answers"
                      ? copy.clickOnlyNote
                      : copy.suggested}
                  </h3>
                  {askMode === "answers" ? (
                    <div className="visitor-suggestion-list">
                      {suggestionsList.map((suggestion) => (
                        <button
                          className="px-chip"
                          data-suggestion-action="approved"
                          disabled={pending || !canAskSuggestion(suggestion)}
                          key={suggestion}
                          lang={locale}
                          onClick={() => onSelectSuggestion(suggestion)}
                          type="button"
                        >
                          {suggestion}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="visitor-suggestion-groups">
                      {approvedSuggestions.length > 0 && (
                        <div
                          aria-labelledby={`${idPrefix}-suggestions-approved`}
                          className="visitor-suggestion-group"
                          role="group"
                        >
                          <p
                            className="visitor-suggestion-group__label px-meta"
                            id={`${idPrefix}-suggestions-approved`}
                          >
                            {copy.suggestionActionApproved}
                          </p>
                          <div className="visitor-suggestion-list">
                            {approvedSuggestions.map((suggestion) => (
                              <button
                                className="px-chip"
                                data-suggestion-action="approved"
                                disabled={
                                  pending || !canAskSuggestion(suggestion)
                                }
                                key={suggestion}
                                lang={locale}
                                onClick={() => onSelectSuggestion(suggestion)}
                                type="button"
                              >
                                {suggestion}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                      {draftSuggestions.length > 0 && (
                        <div
                          aria-labelledby={`${idPrefix}-suggestions-fill`}
                          className="visitor-suggestion-group"
                          role="group"
                        >
                          <p
                            className="visitor-suggestion-group__label px-meta"
                            id={`${idPrefix}-suggestions-fill`}
                          >
                            {draftGroupLabel}
                          </p>
                          <div className="visitor-suggestion-list">
                            {draftSuggestions.map((suggestion) => (
                              <button
                                className="px-chip"
                                data-suggestion-action={
                                  draftSuggestionsUnavailable
                                    ? "unavailable"
                                    : "fill"
                                }
                                disabled={
                                  pending || !canAskSuggestion(suggestion)
                                }
                                key={suggestion}
                                lang={locale}
                                onClick={() => onSelectSuggestion(suggestion)}
                                type="button"
                              >
                                {suggestion}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            <VisitorConversation
              chatAvailable={chatAvailable}
              locale={locale}
              ownerName={profile?.profile.display_name}
              onCitationJump={() => {
                followingConversationRef.current = false;
              }}
              onRetry={onRetry}
              canAskSuggestion={canAskSuggestion}
              pending={pending}
              showOriginLanguage={mode !== "preview"}
              turns={visibleTurns}
              characterAssetUrl={spriteUrl}
              characterFrameDurationMs={profile?.character.frame_duration_ms}
              characterMovement={profile?.character.movement}
              characterState={characterState}
              reducedMotion={reducedMotion}
            />
            {!nothingToAsk &&
              askMode === "live" &&
              visibleTurns.length === 0 && (
                <div className="visitor-welcome-card px-panel--inset">
                  <h3 className="px-label">{copy.visitorWelcome}</h3>
                  <p>
                    {hasRestingState
                      ? hasRestingFaq
                        ? copy.visitorWelcomeRestingFaq
                        : copy.visitorWelcomeRestingNoFaq
                      : copy.visitorWelcomeText}
                  </p>
                </div>
              )}
          </div>
          {!nothingToAsk && askMode === "live" && (
            <form
              className="visitor-question-form"
              onSubmit={(event) => {
                event.preventDefault();
                onSubmit();
              }}
            >
              <label className="px-label" htmlFor={inputId}>
                {copy.inputLabel}
              </label>
              <div className="visitor-question-form__input">
                <textarea
                  className="px-field"
                  aria-describedby={
                    mode === "visitor"
                      ? `${inputId}-hint ${inputId}-keyboard-hint`
                      : undefined
                  }
                  disabled={
                    (!chatAvailable && !offlineFaqAvailable) ||
                    pending ||
                    mode === "preview"
                  }
                  id={inputId}
                  lang={locale}
                  maxLength={4000}
                  onChange={(event) => onQuestionChange(event.target.value)}
                  onFocus={() => props.onQuestionFocusChange?.(true)}
                  onBlur={() => props.onQuestionFocusChange?.(false)}
                  onKeyDown={(event) => {
                    if (
                      event.key !== "Enter" ||
                      event.shiftKey ||
                      event.defaultPrevented ||
                      event.nativeEvent.isComposing ||
                      event.nativeEvent.keyCode === 229
                    )
                      return;
                    event.preventDefault();
                    if (
                      question.trim() &&
                      (chatAvailable || offlineFaqAvailable) &&
                      !pending &&
                      mode !== "preview"
                    ) {
                      event.currentTarget.form?.requestSubmit();
                    }
                  }}
                  placeholder={
                    hasRestingState
                      ? hasRestingFaq
                        ? copy.inputPlaceholderRestingFaq
                        : copy.inputPlaceholderRestingUnavailable
                      : copy.inputPlaceholder
                  }
                  ref={questionInputRef}
                  rows={2}
                  value={question}
                />
                <button
                  className="px-button px-button--primary"
                  disabled={
                    !question.trim() ||
                    (!chatAvailable && !offlineFaqAvailable) ||
                    pending ||
                    mode === "preview"
                  }
                  type="submit"
                >
                  {pending ? copy.processingSending : copy.send}
                </button>
                {pending && onCancel && (
                  <button
                    className="px-button px-button--secondary"
                    onClick={onCancel}
                    type="button"
                  >
                    {copy.processingCancel}
                  </button>
                )}
              </div>
              <p className="visitor-question-hint px-meta">
                {mode === "visitor" ? (
                  <>
                    <span id={`${inputId}-hint`}>
                      {copy.questionEvidenceHint}
                    </span>{" "}
                    <span id={`${inputId}-keyboard-hint`}>
                      {copy.questionKeyboardHint}
                    </span>
                  </>
                ) : (
                  copy.questionEvidenceHint
                )}
              </p>
            </form>
          )}
        </section>
      </div>

      <dialog
        aria-labelledby={titleId}
        className="visitor-projects-dialog"
        id={dialogId}
        onCancel={(event) => {
          event.preventDefault();
          closeProjects();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) closeProjects();
        }}
        ref={projectsDialogRef}
      >
        <div className="visitor-projects-dialog__inner">
          <div className="visitor-projects-dialog__heading">
            <h2 className="px-display" id={titleId}>
              {copy.projectsButton}
            </h2>
            <button
              aria-label={copy.projectsClose}
              className="px-button px-button--quiet"
              onClick={closeProjects}
              type="button"
            >
              ×
            </button>
          </div>
          {profileError ? (
            <div className="visitor-alert">
              <p role="alert">{copy.profileUnavailable}</p>
              <button
                className="px-button px-button--secondary"
                onClick={onRetryProfile}
                type="button"
              >
                {copy.retryProfile}
              </button>
            </div>
          ) : (
            <>
              <section
                className="visitor-profile-card"
                lang={profile?.locale ?? messageLocale(locale)}
              >
                <h3 className="px-display">
                  {profile?.profile.display_name ?? "RepoNPC"}
                </h3>
                <p className="visitor-profile-card__headline">
                  {profile?.profile.headline ?? copy.subtitle}
                </p>
                {profile?.profile.bio !== "" && (
                  <p
                    lang={
                      !profile && sampleContent
                        ? chromeLocale(locale)
                        : undefined
                    }
                  >
                    {profile?.profile.bio ??
                      (sampleContent
                        ? sampleAbout(locale)
                        : copy.profileLoading)}
                  </p>
                )}
                {profile?.profile.location && <p>{profile.profile.location}</p>}
                {profile?.profile.links.length ? (
                  <nav
                    aria-label={copy.linksTitle}
                    lang={messageLocale(locale)}
                    className="visitor-profile-links"
                  >
                    {profile.profile.links.map((link) => (
                      <a
                        href={link.url}
                        lang={profile.locale}
                        key={link.url}
                        rel="noopener noreferrer"
                        target="_blank"
                      >
                        {link.label}
                      </a>
                    ))}
                  </nav>
                ) : null}
              </section>
              <section
                aria-labelledby={`${idPrefix}-projects-title`}
                className="visitor-projects"
              >
                <h3 className="px-display" id={`${idPrefix}-projects-title`}>
                  {copy.projectsTitle}
                </h3>
                {projectCards()}
              </section>
            </>
          )}
        </div>
      </dialog>
    </PageRoot>
  );
}

function MetadataPair({ label, value }: { label: string; value: string }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </>
  );
}

function stateBadge(
  copy: (typeof messages)[keyof typeof messages],
  state: string,
  resting: boolean,
) {
  if (resting) return copy.restingBadge;
  if (state === "think") return copy.statusThinking;
  return copy.statusAvailable;
}

function publicBackgroundUrl(
  value: string | null,
  revision?: number,
): string | null {
  if (!value || typeof window === "undefined") return null;
  if (isStaticExport()) return staticBackgroundAsset(value) ? value : null;
  try {
    const url = new URL(value, window.location.origin);
    if (
      url.origin !== window.location.origin ||
      url.pathname !== "/api/public/scene-background" ||
      url.searchParams.get("rev") !== String(revision) ||
      [...url.searchParams.keys()].some((key) => key !== "rev")
    )
      return null;
    return `${url.pathname}?rev=${encodeURIComponent(String(revision))}`;
  } catch {
    return null;
  }
}

function characterAssetUrl(
  profile: VisitorPageProps["profile"],
  lastStaticAvatar?: string,
): string | null {
  if (isStaticExport()) {
    const url = profile?.character.asset_url ?? lastStaticAvatar;
    return url && /^\.\/character\.png\?v=[0-9a-f]{64}$/.test(url) ? url : null;
  }
  return profile
    ? `/api/public/character.png?rev=${profile.character.revision}`
    : "/api/public/character.png";
}

function previewBackgroundUrl(value: string | null): string | null {
  if (!value || typeof window === "undefined") return null;
  try {
    const url = new URL(value, window.location.origin);
    if (url.origin !== window.location.origin) return null;
    if (
      url.pathname.startsWith("/api/public/scene-background") &&
      /^\d+$/.test(url.searchParams.get("rev") ?? "") &&
      [...url.searchParams.keys()].every((key) => key === "rev")
    )
      return `${url.pathname}?rev=${encodeURIComponent(url.searchParams.get("rev") ?? "")}`;
    if (
      /^\/api\/admin\/assets\/scene\/background-drafts\/[A-Za-z0-9_-]{32,64}$/.test(
        url.pathname,
      ) &&
      !url.search
    )
      return url.pathname;
    return null;
  } catch {
    return null;
  }
}

function sampleGreeting(locale: LanguageTag): string {
  return chromeLocale(locale) === "zh-TW"
    ? "我是你的作品導覽員，可以依照已發布的資料回答問題。"
    : "I’m your portfolio guide. Ask me about the verified project information.";
}

function sampleAbout(locale: LanguageTag): string {
  return chromeLocale(locale) === "zh-TW"
    ? "這裡會介紹作品背景、興趣與作品方向。"
    : "This space introduces the owner’s background, interests and portfolio focus.";
}

function sampleProject(locale: LanguageTag): string {
  return chromeLocale(locale) === "zh-TW"
    ? "作品摘要會顯示在這裡。"
    : "Project summaries appear here.";
}

function sampleTurns(locale: LanguageTag): VisitorPageProps["turns"] {
  const turns: VisitorPageProps["turns"] =
    chromeLocale(locale) === "zh-TW"
      ? [
          {
            id: "sample-user",
            role: "user",
            content: "這個作品解決什麼問題？",
          },
          {
            id: "sample-assistant",
            role: "assistant",
            content: "我可以依照已發布的資料，帶你了解作品的重點。",
            citations: [],
          },
        ]
      : [
          {
            id: "sample-user",
            role: "user",
            content: "What are the portfolio highlights?",
          },
          {
            id: "sample-assistant",
            role: "assistant",
            content:
              "I can guide you through the published project information.",
            citations: [],
          },
        ];
  return turns.map((turn) => ({ ...turn, locale: chromeLocale(locale) }));
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
