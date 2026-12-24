import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import parity from "../../i18n/adminChromeParity.fixture.json";
import { AdminStatusCards } from "./AdminStatusCards";
import { AdminWorkspace } from "./AdminWorkspace";
import { formatBundleDisplay } from "./bundleDisplay";
import { ContributionTranslate } from "./ContributionTranslate";
import { initialGuidedOnboardingState } from "./guidedOnboarding";
import { GUIDED_PROGRESS_COPY } from "./GuidedOnboardingView";
import { MaintenancePanel } from "./MaintenancePanel";
import { TailscaleLivePanel } from "./TailscaleLivePanel";

describe("Stage E: website data ID local date formatting", () => {
  const sampleId = "20261210T171937Z-a1b2c3d4";

  it.each(["zh-TW", "en"] as const)(
    "formats UTC bundle IDs into local date/time in %s and keeps the raw ID reachable",
    (locale) => {
      const display = formatBundleDisplay(sampleId, locale);
      const expected = new Intl.DateTimeFormat(locale, {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date("2026-12-10T17:19:37Z"));
      expect(display).toEqual({
        label: expected,
        iso: "2026-12-10T17:19:37.000Z",
        raw: sampleId,
        formatted: true,
      });

      const maintenance = renderToStaticMarkup(
        <MaintenancePanel
          locale={locale}
          status={{
            active_bundle_id: sampleId,
            previous_bundle_id: "20261209T080000Z-prev0001",
            pinned_bundle_id: null,
            last_backup_at: null,
            local_ready: true,
            gateway_configured: false,
            externally_verified: false,
          }}
          pending={false}
          restorePreview={null}
          onRefresh={vi.fn()}
          onBackup={vi.fn()}
          onInspect={vi.fn()}
          onRestore={vi.fn()}
          onCancelRestore={vi.fn()}
          onPinPrevious={vi.fn()}
          onUnpin={vi.fn()}
          onStopGateway={vi.fn()}
        />,
      );
      expect(maintenance).toContain(
        `<time dateTime="2026-12-10T17:19:37.000Z" title="${sampleId}">${expected}</time>`,
      );
      expect(maintenance).toContain(
        `<details class="admin-maintenance__bundle-id"><summary>${locale === "zh-TW" ? "版本編號" : "Version ID"}</summary><code>${sampleId}</code></details>`,
      );

      const cards = renderToStaticMarkup(
        <AdminStatusCards
          locale={locale}
          state={initialGuidedOnboardingState()}
          status={{
            chat: {
              model: null,
              connection: null,
              provider: null,
              state: "unconfigured",
            },
            embedding: {
              model: null,
              connection: null,
              provider: null,
              state: "unconfigured",
            },
            publicBundleId: sampleId,
          }}
        />,
      );
      expect(cards).toContain(
        `<time class="admin-status-card__detail" dateTime="2026-12-10T17:19:37.000Z" title="${sampleId}">${expected}</time>`,
      );
    },
  );

  it.each([
    "current-website-data",
    "20260230T120000Z-invalid-day",
    "20261301T120000Z-invalid-month",
    "not-a-timestamp",
  ])("falls back to the raw ID for unknown or invalid format %s", (raw) => {
    const display = formatBundleDisplay(raw, "en");
    expect(display).toEqual({
      label: raw,
      iso: null,
      raw,
      formatted: false,
    });
  });
});

describe("Stage E: Maintenance and Share page agree on Tailscale Funnel", () => {
  it.each([
    ["zh-TW", "關閉即時聊天", "預覽與分享"],
    ["en", "Turn off live chat", "Preview &amp; share"],
  ] as const)(
    "points %s Maintenance copy to the live-chat stop control on the share page",
    (locale, stopLabel, shareTab) => {
      const maintenance = renderToStaticMarkup(
        <MaintenancePanel
          locale={locale}
          status={{
            active_bundle_id: null,
            previous_bundle_id: null,
            pinned_bundle_id: null,
            last_backup_at: null,
            local_ready: true,
            gateway_configured: true,
            externally_verified: false,
          }}
          pending={false}
          restorePreview={null}
          onRefresh={vi.fn()}
          onBackup={vi.fn()}
          onInspect={vi.fn()}
          onRestore={vi.fn()}
          onCancelRestore={vi.fn()}
          onPinPrevious={vi.fn()}
          onUnpin={vi.fn()}
          onStopGateway={vi.fn()}
        />,
      );
      expect(maintenance).toContain(stopLabel);
      expect(maintenance).toContain(shareTab);
      expect(maintenance).not.toContain("RepoNPC 不會操作 Tailscale");
      expect(maintenance).not.toContain("RepoNPC does not operate Tailscale");
      expect(typeof TailscaleLivePanel).toBe("function");
    },
  );
});

describe("Stage E: no 您 or 只讀 (except 只讀取) in admin copy or zh-CN fixture", () => {
  it("contains zero 您 and zero 只讀 (other than 只讀取) across all extracted admin copy", () => {
    const forbidden = /您|只讀(?!取)/;
    const hits = Object.entries(parity).filter(
      ([zhTw, zhCn]) => forbidden.test(zhTw) || forbidden.test(zhCn),
    );
    expect(hits).toEqual([]);
  });
});

describe("Stage E: header help disclosure lists current route steps and share guide link", () => {
  it.each(["zh-TW", "en"] as const)(
    "lists all five AI route steps in order and ends with the sharing picture guide in %s",
    (locale) => {
      const markup = renderToStaticMarkup(
        <AdminWorkspace
          authenticated
          busy={false}
          draft=""
          guidedRoute="ai"
          locale={locale}
          notice=""
          onCopy={vi.fn()}
          onDraftChange={vi.fn()}
          onLogout={vi.fn()}
          onPreview={vi.fn()}
          onValidate={vi.fn()}
          preview={null}
          snippet={null}
          status={null}
          validation={null}
        />,
      );
      const help = markup.slice(
        markup.indexOf('<details class="admin-workspace__help">'),
        markup.indexOf(
          "</details>",
          markup.indexOf('<details class="admin-workspace__help">'),
        ),
      );
      const stepCopy = GUIDED_PROGRESS_COPY[locale].steps;
      const expectedOrder = [
        stepCopy.models,
        stepCopy.repositories,
        stepCopy.analysis,
        stepCopy.contributions,
        stepCopy.profile,
      ];
      const positions = expectedOrder.map((name) =>
        help.indexOf(`<strong>${name}</strong>`),
      );
      for (const pos of positions) expect(pos).toBeGreaterThan(-1);
      for (let i = 1; i < positions.length; i += 1) {
        expect(positions[i]).toBeGreaterThan(positions[i - 1]);
      }
      const guidePos = help.indexOf('href="/admin/share-guide"');
      expect(guidePos).toBeGreaterThan(positions[positions.length - 1]);
    },
  );

  it("lists the three manual route steps in order when guidedRoute is manual", () => {
    const markup = renderToStaticMarkup(
      <AdminWorkspace
        authenticated
        busy={false}
        draft=""
        guidedRoute="manual"
        locale="zh-TW"
        notice=""
        onCopy={vi.fn()}
        onDraftChange={vi.fn()}
        onLogout={vi.fn()}
        onPreview={vi.fn()}
        onValidate={vi.fn()}
        preview={null}
        snippet={null}
        status={null}
        validation={null}
      />,
    );
    const help = markup.slice(
      markup.indexOf('<details class="admin-workspace__help">'),
      markup.indexOf(
        "</details>",
        markup.indexOf('<details class="admin-workspace__help">'),
      ),
    );
    expect(help.match(/<li>/g)).toHaveLength(3);
    expect(help).not.toContain("<strong>準備 AI</strong>");
    expect(help).not.toContain("<strong>分析</strong>");
    expect(help).toContain('href="/admin/share-guide"');
  });
});

describe("Stage E: visual defects", () => {
  it("places ContributionTranslate under the target column it fills", () => {
    const toEnglish = renderToStaticMarkup(
      <ContributionTranslate
        busyReason={null}
        defaultLocale="zh-TW"
        field="role"
        fieldLabel="角色"
        id="translate-role"
        lastEdited={undefined}
        locale="zh-TW"
        modelReason={null}
        onApply={vi.fn()}
        sourceInputId={(tag) => `in-${tag}`}
        supported={["zh-TW", "en"]}
        texts={{ "zh-TW": "作者", en: "" }}
        translate={vi.fn()}
      />,
    );
    expect(toEnglish).toContain('data-target-column="2"');
    expect(toEnglish).toContain("把繁體中文翻成 English");

    const toZh = renderToStaticMarkup(
      <ContributionTranslate
        busyReason={null}
        defaultLocale="zh-TW"
        field="role"
        fieldLabel="角色"
        id="translate-role"
        lastEdited="en"
        locale="zh-TW"
        modelReason={null}
        onApply={vi.fn()}
        sourceInputId={(tag) => `in-${tag}`}
        supported={["zh-TW", "en"]}
        texts={{ "zh-TW": "", en: "Author" }}
        translate={vi.fn()}
      />,
    );
    expect(toZh).toContain('data-target-column="1"');
    expect(toZh).toContain("把 English 翻成繁體中文");
  });
});
