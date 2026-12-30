import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { CharacterAssetConverter } from "./CharacterAssetConverter";
import { DeleteSettingButton } from "./DeleteSettingButton";
import { EmbeddingProfilePanel } from "./EmbeddingProfilePanel";
import { GuidedOnboardingView } from "./GuidedOnboardingView";
import { initialGuidedOnboardingState } from "./guidedOnboarding";
import { MaintenancePanel } from "./MaintenancePanel";
import { ModelConnectionPanel } from "./ModelConnectionPanel";
import { ModelGuidancePanel } from "./ModelGuidancePanel";
import { ModelSetupWorkspace } from "./ModelSetupWorkspace";
import { ShareGuidePage } from "./ShareGuidePage";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

const pixelCss = read("../../pixel.css");
const stylesCss = read("../../styles.css");
const w1Css = read("../../p4-w1.css");
const w2Css = read("../../p4-w2.css");
const w3Css = read("../../p4-w3.css");
const w4Css = read("../../p4-w4.css");
const guidedAnalysisCss = read("./guidedAnalysis.css");
const shareGuideCss = read("./shareGuide.css");
const sceneCss = read("./scene.css");
const profileTranslationCss = read("./profileTranslation.css");

const noop = () => {};

const baseGuidedProps = {
  locale: "zh-TW",
  state: initialGuidedOnboardingState(),
  busy: false,
  errorCode: "",
  draft: "",
  validation: null,
  onOpenPublication: noop,
  analysisSelection: null,
  analysisSelectionPending: false,
  onAction: noop,
  onDiscover: noop,
  onResolve: noop,
  onAnalyze: noop,
  onRefreshAnalysisSelection: noop,
  onSuggestContribution: noop,
  onCreateDraft: noop,
  onCopyDraft: noop,
  onDownloadDraft: noop,
};

describe("Admin visual design system unification", () => {
  it("keeps visitor 14/15/13px baseline in pixel.css while scaling admin typography with data-admin-ui-scale", () => {
    expect(pixelCss).toContain("--px-text-body: 15px;");
    expect(pixelCss).toContain("--px-text-control: 14px;");
    expect(pixelCss).toContain("--px-text-field: 15px;");
    expect(pixelCss).toContain("--px-text-meta: 13px;");
    expect(pixelCss).toContain("font-size: var(--px-text-control, 14px);");
    expect(pixelCss).toContain("font-size: var(--px-text-field, 15px);");

    expect(stylesCss).toMatch(
      /html\.admin-route,\s*html\[data-admin-ui-scale\]\s*\{[^}]*--px-text-body:\s*max\(15px,\s*0\.9375rem\);[^}]*--px-text-control:\s*max\(14px,\s*0\.875rem\);[^}]*--px-text-field:\s*max\(15px,\s*0\.9375rem\);[^}]*--px-text-meta:\s*max\(13px,\s*0\.8125rem\);/s,
    );
    expect(sceneCss).toMatch(
      /\.scene-preview__logical-page\s*\{[^}]*--px-text-body:\s*15px;[^}]*--px-text-control:\s*14px;[^}]*--px-text-field:\s*15px;[^}]*--px-text-meta:\s*13px;/s,
    );
  });

  it("unifies button weight, hard shadows, and disabled states without legacy opacity overrides", () => {
    expect(stylesCss).toMatch(
      /(?:^|\n)button\s*\{[^}]*box-shadow:\s*4px 4px 0 var\(--px-shadow\);[^}]*font-size:\s*var\(--px-text-control\);[^}]*font-weight:\s*400;/s,
    );
    expect(stylesCss).toMatch(
      /(?:^|\n)button:disabled,\s*button\[aria-disabled="true"\]\s*\{[^}]*border-style:\s*dashed;[^}]*box-shadow:\s*none;[^}]*color:\s*var\(--px-muted\);[^}]*opacity:\s*1;/s,
    );
    expect(w1Css).toMatch(
      /box-shadow:\s*4px 4px 0 var\(--px-shadow\);[^}]*font-size:\s*var\(--px-text-control\);[^}]*font-weight:\s*400;/s,
    );
    expect(profileTranslationCss).not.toContain("opacity: 0.6");
  });

  it("gives disabled precedence over selected [aria-pressed='true'] across pixel and admin styles", () => {
    for (const [name, css] of [
      ["pixel.css", pixelCss],
      ["styles.css", stylesCss],
    ]) {
      const barePressed = [
        ...css.matchAll(/([^{}]*\[aria-pressed="true"\][^{}]*)\{/g),
      ]
        .map(([, selector]) => selector.trim())
        .filter(
          (selector) =>
            !selector.includes(":not(:disabled)") &&
            !selector.includes(":disabled") &&
            !selector.includes('[aria-disabled="true"]'),
        );
      expect(barePressed, name).toEqual([]);
    }
    expect(pixelCss).toContain(
      '.px-button.px-button[aria-pressed="true"]:disabled',
    );
    expect(stylesCss).toContain(
      '.character-converter__state-picker\n  .px-button[aria-pressed="true"]:not(:disabled):not([aria-disabled="true"])',
    );
  });

  it("keeps both refresh-status controls secondary and content-width on desktop", () => {
    expect(stylesCss).toMatch(
      /\.model-checklist__device\s*\{[^}]*align-items:\s*flex-start;/s,
    );
    const modelHtml = renderToStaticMarkup(
      <ModelSetupWorkspace
        locale="zh-TW"
        connections={[]}
        chatProfiles={[]}
        embeddingProfiles={[]}
        analysisSelection={null}
        analysisSelectionError=""
        analysisSelectionPending={false}
        busy={false}
        chatPending={false}
        chatConnectionPending={false}
        chatConnectionError=""
        chatError=""
        embeddingPending={false}
        embeddingError=""
        onSelectAnalysis={noop}
        onStartManual={noop}
        onSaveConnection={vi.fn(async () => null)}
        onLoadInstalled={vi.fn(async () => ({
          status: "loaded",
          models: [],
        }))}
        onSaveChatProfile={vi.fn(async () => null)}
        onProbeChatProfile={vi.fn(async () => null)}
        onProbeEmbeddingProfile={vi.fn(async () => null)}
        builtinOverride={{
          info: null,
          operation: null,
          gpuOperation: null,
          pending: false,
          error: "",
          deviceError: "",
          download: vi.fn(async () => {}),
          installGpu: vi.fn(async () => {}),
          cancel: vi.fn(async () => {}),
          refresh: vi.fn(async () => {}),
          changeDevice: vi.fn(async () => {}),
        }}
        chatConnectionView={null}
        embeddingConnectionView={null}
        chatView={null}
        embeddingView={null}
        guidanceView={null}
      />,
    );
    expect(modelHtml).toContain(
      '<button class="px-button px-button--secondary" type="button">更新狀態</button>',
    );

    const maintHtml = renderToStaticMarkup(
      <MaintenancePanel
        locale="zh-TW"
        status={{
          active_bundle_id: "b1",
          previous_bundle_id: null,
          pinned_bundle_id: null,
          last_backup_at: null,
          local_ready: true,
          gateway_configured: false,
          externally_verified: false,
        }}
        pending={false}
        restorePreview={null}
        onRefresh={noop}
        onBackup={noop}
        onInspect={noop}
        onRestore={noop}
        onCancelRestore={noop}
        onPinPrevious={noop}
        onUnpin={noop}
        onStopGateway={noop}
      />,
    );
    expect(maintHtml).toContain(
      '<button class="px-button px-button--secondary" type="button">更新狀態</button>',
    );
  });

  it("distinguishes secondary discovery actions from the primary repository confirmation CTA", () => {
    const html = renderToStaticMarkup(
      <GuidedOnboardingView
        {...baseGuidedProps}
        state={{ ...baseGuidedProps.state, step: "repositories" }}
      />,
    );
    expect(html).toMatch(
      /<button class="px-button px-button--secondary"[^>]*type="submit">探索專案<\/button>/,
    );
    expect(html).toMatch(
      /<button class="px-button px-button--secondary"[^>]*type="submit">加入專案<\/button>/,
    );
    expect(html).toMatch(
      /<footer class="p4-w1-confirm"><button class="px-button px-button--primary"/,
    );
  });

  it("uses quiet danger styling and separated card actions for destructive entry points", () => {
    expect(pixelCss).toMatch(
      /\.px-button\.px-button--danger-quiet\s*\{[^}]*border-color:\s*var\(--px-danger\);[^}]*box-shadow:\s*none;[^}]*color:\s*var\(--px-danger\);/s,
    );
    expect(stylesCss).toMatch(
      /\.model-card__actions > \.model-card__danger\s*\{\s*margin-inline-start:\s*auto;\s*\}/s,
    );

    const deleteHtml = renderToStaticMarkup(
      <DeleteSettingButton
        locale="zh-TW"
        name="Ollama"
        kind="connection"
        pending={false}
        onDelete={noop}
      />,
    );
    expect(deleteHtml).toContain(
      'class="px-button px-button--danger-quiet model-card__danger"',
    );

    const cardHtml = renderToStaticMarkup(
      <ModelConnectionPanel
        locale="zh-TW"
        connections={[
          {
            connection_id: "c1",
            display_name: "Local Ollama",
            provider: "ollama",
            source: "managed",
            revision: 1,
            endpoint_configured: true,
            key_configured: false,
            status: "ready",
          },
        ]}
        pending={false}
        error=""
        onRefresh={noop}
        onCreate={noop}
        onUpdate={noop}
        onDelete={noop}
      />,
    );
    expect(cardHtml).toContain('<div class="model-card__actions">');
    expect(cardHtml).toMatch(
      /<button aria-label="編輯 Local Ollama" class="px-button px-button--secondary"/,
    );
    expect(cardHtml).toContain(
      'class="px-button px-button--danger-quiet model-card__danger"',
    );
  });

  it("styles status badges with thin borders, no shadow, and aligned maintenance tables", () => {
    expect(pixelCss).toMatch(
      /\.px-badge\s*\{[^}]*border:\s*1px solid var\(--px-line\);[^}]*box-shadow:\s*none;/s,
    );
    expect(w4Css).toMatch(
      /\.admin-maintenance__status,\s*\.admin-maintenance__data\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*16rem\) minmax\(0,\s*1fr\);/s,
    );
    expect(w4Css).not.toMatch(
      /\.admin-maintenance__status\s*\{[^}]*grid-template-columns:/s,
    );
    expect(w4Css).toMatch(
      /\.admin-maintenance__status dd\.px-badge\s*\{[^}]*min-height:\s*0;/s,
    );

    const previewHtml = renderToStaticMarkup(
      <MaintenancePanel
        locale="zh-TW"
        status={{
          active_bundle_id: "b1",
          previous_bundle_id: null,
          pinned_bundle_id: null,
          last_backup_at: null,
          local_ready: true,
          gateway_configured: false,
          externally_verified: false,
        }}
        pending={false}
        restorePreview={{
          preview_id: "p1",
          created_at: "2026-10-01T00:00:00Z",
          application_version: "1.0.0",
          schema_version: 1,
          expires_at: "2099-10-01T00:00:00Z",
        }}
        onRefresh={noop}
        onBackup={noop}
        onInspect={noop}
        onRestore={noop}
        onCancelRestore={noop}
        onPinPrevious={noop}
        onUnpin={noop}
        onStopGateway={noop}
      />,
    );
    expect(previewHtml.match(/class="admin-maintenance__data"/g)).toHaveLength(
      2,
    );
  });

  it("unifies regular and compact form field density and scaling without fixed 44px clipping", () => {
    expect(pixelCss).toContain(".px-field.px-field--compact");
    expect(pixelCss).toMatch(
      /\.px-field\.px-field\[aria-invalid="true"\]\s*\{[^}]*border-color:\s*var\(--px-danger\);[^}]*border-style:\s*double;[^}]*border-width:\s*4px;/s,
    );
    expect(w1Css).not.toMatch(/(?:^|[;{\s])height:\s*44px;/);
    expect(stylesCss).toMatch(
      /\.admin-workspace\s+input:not\(\[type="checkbox"\]\)[^}]*font-size:\s*var\(--px-text-field\);[^}]*min-height:\s*44px;[^}]*padding:\s*var\(--px-field-pad-y\) var\(--px-field-pad-x\);/s,
    );
  });

  it("prevents mobile bottom bar occlusion on unselected repositories and analysis steps", () => {
    expect(w1Css).toContain("scroll-margin-block: 16px 200px;");
    const mobile = w1Css.slice(w1Css.indexOf("@media (max-width: 760px)"));
    // One mode at every width: the repository bar stays sticky.
    expect(w1Css).toMatch(
      /\.p4-w1-confirm,\s*\.guided-analysis__actions\s*\{[^}]*position:\s*sticky;/s,
    );
    expect(mobile).toMatch(
      /\.guided-analysis__actions\s*\{\s*position:\s*static;/s,
    );
    expect(mobile).not.toMatch(
      /\.p4-w1-confirm[^{}]*\{[^}]*position:\s*(?:static|fixed)/s,
    );
    expect(w1Css + w2Css).not.toContain("data-has-selection");
    expect(mobile).not.toMatch(
      /\.guided-analysis__actions\s*\{[^}]*position:\s*fixed;/s,
    );

    const unselectedHtml = renderToStaticMarkup(
      <GuidedOnboardingView
        {...baseGuidedProps}
        state={{ ...baseGuidedProps.state, step: "repositories" }}
      />,
    );
    expect(unselectedHtml).toContain('<footer class="p4-w1-confirm">');

    const selectedHtml = renderToStaticMarkup(
      <GuidedOnboardingView
        {...baseGuidedProps}
        state={{
          ...baseGuidedProps.state,
          step: "repositories",
          repositories: [
            {
              metadata: {
                slug: "owner/demo",
                name: "demo",
                description: null,
                primary_language: "TypeScript",
                default_branch: "main",
                is_fork: false,
                is_archived: false,
                updated_at: null,
                html_url: "https://github.com/owner/demo",
              },
              selected: true,
              ref: null,
              include: [],
              exclude: [],
              confirmedSelectionFingerprint: null,
              analysisStatus: "idle",
              analysis: null,
              ownerStatement: "",
              proposal: null,
              confirmedContribution: null,
              previousContribution: null,
            },
          ],
        }}
      />,
    );
    expect(selectedHtml).toContain('<footer class="p4-w1-confirm">');
  });

  it("keeps character controls first and the preview second in every state", () => {
    const html = renderToStaticMarkup(
      <CharacterAssetConverter
        locale="zh-TW"
        onConvert={vi.fn()}
        onValidate={vi.fn()}
      />,
    );
    const controls = html.indexOf('class="character-converter__source-result"');
    expect(controls).toBeGreaterThan(-1);
    expect(controls).toBeLessThan(
      html.indexOf('class="character-converter__animation-preview"'),
    );
    expect(html).not.toContain("data-has-result");
    expect(stylesCss).not.toContain("data-has-result");
    expect(stylesCss).not.toMatch(
      /\.character-converter__source-result\s*\{[^}]*\border:/,
    );
    expect(stylesCss).toMatch(
      /\.character-converter__editor\s*\{[^}]*grid-template-columns: minmax\(280px, 1fr\) minmax\(0, 1\.5fr\);/,
    );
  });

  it("keeps the contributions footer and its reason from moving the button", () => {
    const html = renderToStaticMarkup(
      <GuidedOnboardingView
        {...baseGuidedProps}
        state={{ ...baseGuidedProps.state, step: "contributions" }}
      />,
    );
    expect(html).not.toContain("p4-w2__next");
    expect(w2Css).not.toContain("p4-w2__next");
    expect(html).toMatch(
      /<footer class="p4-w2__confirm"><p class="guided-onboarding__disabled-reason" id="guided-contributions-continue-reason"[^>]*>[^<]*<\/p><button/,
    );
    expect(w2Css).toMatch(
      /\.p4-w2 \.p4-w2__confirm\s*\{[^}]*align-items: flex-end;/s,
    );
  });

  it("keeps the sticky action bars in place while a help box is open", () => {
    expect(w2Css).not.toMatch(/:has\(\.px-info\[open\]\)/);
  });

  it("shows one busy message out of flow and hides per-control busy reasons", () => {
    const html = renderToStaticMarkup(
      <GuidedOnboardingView
        {...baseGuidedProps}
        busy
        state={{ ...baseGuidedProps.state, step: "intro" }}
      />,
    );
    expect(html).toContain(
      '<p class="guided-onboarding__working" id="guided-onboarding-busy" role="status">目前操作進行中，請稍候。</p>',
    );
    expect(html).toContain(
      '<p class="visually-hidden" id="guided-start-reason">',
    );
    expect(stylesCss).toMatch(
      /\.guided-onboarding__working\s*\{\s*position: fixed;/s,
    );
  });

  it("leaves visitor chat rules out of the admin stylesheet", () => {
    expect(stylesCss).not.toMatch(/\.turn--(?:user|assistant)|\.citations/);
  });

  it("keeps GitHub share-guide illustration captions scalable and distinct while preserving mock controls", () => {
    const caption = shareGuideCss.match(
      /\.share-guide__picture figcaption\s*\{([^}]+)\}/,
    )?.[1];
    expect(caption).toBeDefined();
    expect(caption).not.toMatch(/font-size:\s*(?:[0-9]|1[0-2])px/);
    expect(caption).toContain("max(13px, var(--px-text-meta, 13px))");
    expect(shareGuideCss).toMatch(
      /\.share-guide summary\s*\{[^}]*font-size:\s*max\(18px,\s*1\.125rem\);/s,
    );
    expect(shareGuideCss).toContain(".share-guide__box");
    expect(shareGuideCss).toContain(".share-guide__go");

    const guideZh = renderToStaticMarkup(
      <ShareGuidePage
        locale="zh-TW"
        hash="#https%3A%2F%2Ffixture.github.io%2Fproject%2F"
      />,
    );
    expect(guideZh).toContain(
      "<figcaption>示意圖（僅供對照）：建立放網站的 repository</figcaption>",
    );
    const guideEn = renderToStaticMarkup(
      <ShareGuidePage
        locale="en"
        hash="#https%3A%2F%2Ffixture.github.io%2Fproject%2F"
      />,
    );
    expect(guideEn).toContain(
      "<figcaption>Drawing (for reference): Create the website repository</figcaption>",
    );
  });

  it("prevents global button hover, active, and disabled chrome from leaking onto flat tabs and text toggles", () => {
    expect(stylesCss).toMatch(
      /\.admin-workspace__modes\s+\.px-tab:hover:not\(:disabled\):not\(\[aria-disabled="true"\]\)\s*\{[^}]*box-shadow:\s*none;[^}]*transform:\s*none;/s,
    );
    expect(stylesCss).toMatch(
      /\.admin-workspace__modes\s+\.px-tab:active:not\(:disabled\):not\(\[aria-disabled="true"\]\)\s*\{[^}]*box-shadow:\s*none;[^}]*transform:\s*none;/s,
    );
    expect(stylesCss).toMatch(
      /button\.model-checklist__toggle:hover:not\(:disabled\):not\(\[aria-disabled="true"\]\),\s*button\.model-checklist__link:hover:not\(:disabled\):not\(\[aria-disabled="true"\]\)[^}]*box-shadow:\s*none;[^}]*transform:\s*none;/s,
    );
    expect(stylesCss).toMatch(
      /button\.model-checklist__toggle:active:not\(:disabled\):not\(\s*\[aria-disabled="true"\]\s*\),\s*button\.model-checklist__link:active:not\(:disabled\):not\(\[aria-disabled="true"\]\)\s*\{[^}]*box-shadow:\s*none;[^}]*transform:\s*none;/s,
    );
    expect(stylesCss).toMatch(
      /button\.model-checklist__toggle:disabled,\s*button\.model-checklist__toggle\[aria-disabled="true"\],\s*button\.model-checklist__link:disabled,\s*button\.model-checklist__link\[aria-disabled="true"\]\s*\{[^}]*background:\s*transparent;[^}]*border:\s*0;[^}]*box-shadow:\s*none;[^}]*color:\s*var\(--px-muted\);/s,
    );
    expect(guidedAnalysisCss).toMatch(
      /\.guided-analysis\s+\.guided-analysis__info:is\(:hover,\s*:active\):not\(:disabled\):not\(\s*\[aria-disabled="true"\]\s*\),\s*\.guided-analysis\s+\.guided-analysis__toggle:is\(:hover,\s*:active\):not\(:disabled\):not\(\s*\[aria-disabled="true"\]\s*\)\s*\{[^}]*box-shadow:\s*none;[^}]*transform:\s*none;/s,
    );
  });

  it("keeps native and pixel form fields at regular weight with unified disabled styles", () => {
    expect(pixelCss).toMatch(
      /\.px-field\.px-field\s*\{[^}]*font-weight:\s*400;/s,
    );
    expect(pixelCss).toMatch(
      /\.px-field\.px-field:disabled\s*\{[^}]*background:\s*var\(--px-surface-alt\);[^}]*border-style:\s*dashed;[^}]*box-shadow:\s*none;[^}]*color:\s*var\(--px-muted\);[^}]*cursor:\s*not-allowed;[^}]*opacity:\s*1;/s,
    );
    expect(stylesCss).toMatch(
      /input,\s*\.admin-workspace select,\s*\.admin-auth-shell select,\s*textarea\s*\{[^}]*font-weight:\s*400;/s,
    );
    expect(stylesCss).toMatch(
      /\.admin-workspace\s+:is\(\s*input:not\(\[type="checkbox"\]\):not\(\[type="radio"\]\):not\(\[type="range"\]\),\s*select,\s*textarea\s*\):disabled[\s\S]*?background:\s*var\(--px-surface-alt\);[\s\S]*?border-style:\s*dashed;[\s\S]*?color:\s*var\(--px-muted\);[\s\S]*?cursor:\s*not-allowed;/,
    );
    expect(w4Css).toMatch(
      /\.admin-auth-card \.admin-auth__field \.px-field:disabled\s*\{[^}]*background:\s*var\(--px-surface-alt\);[^}]*border-style:\s*dashed;/s,
    );
  });

  it("scales admin headings, labels, and hints under 125% large typography", () => {
    expect(w2Css).toMatch(
      /\.guided-onboarding \.guided-onboarding__step :is\(h1, h2, h3, h4, h5, h6\)\s*\{[^}]*font-size:\s*max\(18px,\s*1\.125rem\);/s,
    );
    expect(w1Css).not.toMatch(/font-size:\s*\d+px;/);
    expect(w4Css).not.toMatch(/font-size:\s*\d+px;/);
    expect(guidedAnalysisCss).not.toMatch(/font-size:\s*\d+px;/);
    expect(w3Css).toContain("font-size: var(--px-text-meta);");
    expect(w3Css).toMatch(
      /\.publication-local,[^{}]*\)\s+h2\s*\{[^}]*font-size:\s*max\(20px,\s*1\.25rem\)/,
    );
    expect(w3Css).toMatch(
      /\.scene-appearance__header h2\s*\{[^}]*font-size:\s*max\(20px,\s*1\.25rem\)/,
    );
    expect(w2Css).not.toMatch(
      /\.p4-w2__actions-icon\s*\{[^}]*\sheight:\s*\d+px/,
    );
    expect(stylesCss).toMatch(
      /\.admin-workspace__title\s*\{[^}]*font-size:\s*max\(18px,\s*1\.125rem\);/s,
    );
  });

  it("prevents character dropzone overlap on short viewports and adds scroll cues to mobile mode tabs", () => {
    const shortViewport = stylesCss.slice(
      stylesCss.indexOf("@media (max-height: 650px) and (min-width: 600px)"),
    );
    expect(shortViewport).toMatch(
      /\.character-converter__dropzone\s*\{[^}]*position:\s*static;/s,
    );
    expect(shortViewport).not.toMatch(
      /\.character-converter__dropzone\s*\{[^}]*position:\s*fixed;/s,
    );
    expect(shortViewport).not.toMatch(
      /\.publication-local__actions[^{}]*\{[^}]*position:\s*fixed;/,
    );

    const mobile = stylesCss.slice(
      stylesCss.lastIndexOf("@media (max-width: 760px)"),
    );
    expect(mobile).toMatch(
      /\.admin-workspace__modes\s*\{[^}]*background-attachment:\s*local, local, scroll, scroll;[^}]*overflow-x:\s*auto;[^}]*scrollbar-color:\s*var\(--px-line\) var\(--px-surface-alt\);/s,
    );
  });

  it("keeps danger disabled borders, model cards, header help, focus rings, and translation buttons consistent", () => {
    expect(pixelCss).toMatch(
      /\.px-button\.px-button--danger:disabled,\s*\.px-button\.px-button--danger\[aria-disabled="true"\]\s*\{[^}]*border-width:\s*2px;[^}]*padding:\s*8px 16px;/s,
    );
    expect(w4Css).toMatch(
      /\.admin-confirm-dialog\s+\.px-button--danger:not\(:disabled\):not\(\[aria-disabled="true"\]\)\s*\{\s*border-width:\s*4px;\s*\}/s,
    );
    expect(stylesCss).not.toMatch(/\.model-card button\s*\{/);
    expect(stylesCss).toMatch(/\.model-card > button\s*\{/);
    expect(stylesCss).toMatch(
      /\.model-card__actions > \.model-card__danger ~ \.model-card__danger\s*\{\s*margin-inline-start:\s*0;\s*\}/s,
    );
    expect(stylesCss).toMatch(
      /\.admin-workspace__help > summary\s*\{[^}]*border:\s*2px solid var\(--px-line\);[^}]*font-size:\s*var\(--px-text-control\);[^}]*line-height:\s*1\.8;[^}]*min-height:\s*44px;[^}]*padding:\s*8px 10px;/s,
    );
    expect(guidedAnalysisCss).toMatch(
      /\.guided-analysis button:focus-visible,[\s\S]*outline:\s*3px solid var\(--px-focus\);[^}]*outline-offset:\s*4px;/,
    );
    expect(guidedAnalysisCss).not.toContain(
      "var(--px-accent);\n  outline-offset",
    );
    expect(sceneCss).toMatch(
      /\.scene-preview__scheme-card:focus-within\s*\{[^}]*outline:\s*3px solid var\(--px-focus\);/s,
    );
    expect(profileTranslationCss).toMatch(
      /\.profile-translation__actions \.px-button,\s*\.profile-translation__tools \.px-button\s*\{[^}]*min-height:\s*44px;[^}]*min-width:\s*44px;/s,
    );

    const guidanceHtml = renderToStaticMarkup(
      <ModelGuidancePanel
        locale="zh-TW"
        pending={false}
        error=""
        hardware={null}
        onCheck={noop}
        onChoose={noop}
        models={[
          {
            model_id: "demo:4b",
            quantization_id: "q4",
            parameter_count: 4_000_000_000,
            bits_per_weight: 4,
            download_bytes: 2_000_000_000,
            memory_overhead_bytes: 1_000_000_000,
            last_reviewed: "2026-10-03",
            source_url: "https://example.org/model",
            license_id: "MIT",
            license_url: "https://example.org/license",
            envelope_evidence: {
              provider: "ollama",
              model_revision: "rev1",
              tested_on: "2026-10-03",
              tested_locales: ["zh-TW", "en"],
              cases_passed: 8,
              cases_total: 8,
            },
            suitability: {
              grade: "suitable",
              execution_target: "cpu",
              reason_codes: [],
              weight_bytes: 2_000_000_000,
              estimated_memory_bytes: 3_000_000_000,
              required_disk_bytes: 2_000_000_000,
              available_memory_bytes: 8_000_000_000,
              available_disk_bytes: 20_000_000_000,
              speed_estimate_tokens_per_second: null,
            },
          },
        ]}
      />,
    );
    expect(guidanceHtml).toContain('<div class="model-card__actions">');

    const embeddingHtml = renderToStaticMarkup(
      <EmbeddingProfilePanel
        locale="zh-TW"
        connections={[
          {
            connection_id: "c1",
            display_name: "Local Ollama",
            provider: "ollama",
            source: "managed",
            revision: 1,
            endpoint_configured: true,
            key_configured: false,
            status: "ready",
          },
        ]}
        catalog={[]}
        installedModels={[]}
        profiles={[
          {
            profile_id: "e1",
            provider: "ollama",
            model_id: "qwen3-embedding:0.6b",
            dimension: 1024,
            normalized: true,
            connection_reference: "c1",
            status: "ready",
            active: false,
            last_error_code: null,
            last_probed_at: "2026-10-03T00:00:00Z",
          },
        ]}
        pending={false}
        error=""
        onRefresh={noop}
        onCreate={noop}
        onProbe={noop}
        onActivate={noop}
        onDelete={noop}
        onOllamaPull={noop}
        onOllamaDelete={noop}
      />,
    );
    expect(
      embeddingHtml.match(
        /class="px-button px-button--danger-quiet model-card__danger"/g,
      ),
    ).toHaveLength(2);
  });
});
