import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { adminCopy } from "../../i18n/adminChrome";
import { LANGUAGES, type LanguageTag } from "../../i18n/languages";
import {
  publicationMessages,
  type PublicationMessages,
} from "../../i18n/messages";
import {
  PublishActivityFeed,
  type PublicationActivity,
} from "./PublishActivityFeed";

const entries: PublicationActivity[] = [
  {
    seq: 1,
    at: "2026-11-20T08:00:00+00:00",
    stage: "repository",
    slug: "你好/專案",
  },
  {
    seq: 2,
    at: "2026-11-20T08:00:05+00:00",
    stage: "read",
    slug: "你好/專案",
    files: 12,
    count: 340,
  },
  {
    seq: 3,
    at: "2026-11-20T08:00:09+00:00",
    stage: "describe_batch",
    done: 4,
    total: 160,
    count: 30,
    cached: 0,
    files: 5,
    paths: ["src/設定.py", "src/b.py", "src/c.py"],
  },
  {
    seq: 4,
    at: "2026-11-20T08:00:40+00:00",
    stage: "describe_retry",
    done: 4,
    total: 160,
    count: 2,
  },
  {
    seq: 5,
    at: "2026-11-20T08:00:55+00:00",
    stage: "describe_done",
    done: 4,
    total: 160,
    described: 28,
    cached: 0,
    missing: 2,
    path: "src/設定.py",
    text: "讓訪客找到設定頁，並說明資料儲存規則 <b>x</b>",
  },
  {
    seq: 6,
    at: "2026-11-20T08:01:00+00:00",
    stage: "embed",
    done: 50,
    total: 400,
  },
  { seq: 7, at: "2026-11-20T08:01:30+00:00", stage: "verify" },
];

const current: PublicationActivity = {
  ...entries[2],
  seq: 8,
  slug: "example/current",
  at: "2026-11-20T08:01:40+00:00",
  done: 5,
  count: 30,
  paths: ["src/設定.py", "src/目前檔案.py"],
};

function render(
  locale: LanguageTag,
  running: boolean,
  overrides?: Partial<ComponentProps<typeof PublishActivityFeed>>,
) {
  const copy =
    locale === "zh-CN"
      ? adminCopy(locale, publicationMessages)
      : publicationMessages[locale];
  return renderToStaticMarkup(
    <PublishActivityFeed
      copy={copy}
      locale={locale}
      entries={[...entries, current]}
      running={running}
      elapsedSeconds={125}
      progress={{ state: "running", done_batches: 4, total_batches: 160 }}
      {...overrides}
    />,
  );
}

function recentRows(markup: string) {
  const recent = markup.match(/role="log"[^>]*><ol[^>]*>(.*?)<\/ol>/s)?.[1];
  return recent?.match(/<li>.*?<\/li>/gs) ?? [];
}

function inlineStyles(markup: string) {
  return Array.from(
    markup.matchAll(/\sstyle="([^"]*)"/g),
    ([, style]) => style,
  );
}

describe("PublishActivityFeed", () => {
  it.each(LANGUAGES.map(({ tag }) => tag))(
    "names what is happening, keeps untrusted text as plain text and stays labelled in %s",
    (locale) => {
      const markup = render(locale, true);
      const copy = publicationMessages[locale];
      const { batch, embed } = copy.activityMeter;
      const count = copy.activityCount(4, 160);
      const value = `${count} ${batch.unit(160)}`;
      const now = markup.match(
        /<section[^>]*publish-activity__now[^>]*>(.*?)<\/section>/s,
      )?.[1];
      const batchLine = copy.activity.describeBatch(5, 160, 30, 5);
      expect(markup).toContain(' open=""');
      expect(markup).toContain(
        `<div class="publish-activity__scroll" role="log" aria-live="off" aria-label="${copy.activityLabel}" tabindex="0"><ol class="publish-activity__steps" role="list">`,
      );
      expect(markup).toContain(
        `<div class="px-progress" role="progressbar" aria-label="${batch.label}" aria-valuemin="0" aria-valuemax="160" aria-valuenow="4" aria-valuetext="${value}" style="--px-progress:2.5%">`,
      );
      expect(now).toContain(`<span class="px-meta">${batch.label}</span>`);
      expect(now).toContain(
        `<span class="px-display">${count}</span> ${batch.unit(160)}`,
      );
      expect(inlineStyles(markup)).toEqual(["--px-progress:2.5%"]);
      expect(now).toContain(`class="px-badge">${copy.activityNow}</span>`);
      expect(now).toContain(`<time class="px-meta" dateTime="${current.at}">`);
      expect(now).toContain(
        `${batchLine.prefix}<strong>${batchLine.action}</strong>${batchLine.suffix}`,
      );
      expect(now).toContain(`<code>${current.slug}</code>`);
      expect(now).not.toContain(`<code>${entries[1].slug}</code>`);
      expect(now).toContain("<code>src/設定.py, src/目前檔案.py …</code>");
      expect(now).toContain(`${copy.sampleLabel} · <code>src/設定.py</code>`);
      expect(now).toContain(copy.elapsed(125));
      expect(markup).toContain(`>${copy.activityHistory}</h2>`);
      expect(markup).toContain(`>${copy.activityRecent(5)}</span>`);
      expect(markup).toContain(`>${copy.activityEarlier(2)}</summary>`);
      expect(markup).toContain(
        `>${copy.activitySampleToggle}</span></summary>`,
      );

      const a = copy.activity;
      const earlierBatch = a.describeBatch(4, 160, 30, 5);
      const sentences = [
        a.repository,
        a.read(12, 340),
        earlierBatch.prefix + earlierBatch.action + earlierBatch.suffix,
        a.describeRetry(2),
        a.describeDone(4, 160, 28, 0, 2),
        a.embed(50, 400),
        a.verify,
      ];
      const rows = markup.match(/<li>.*?<\/li>/gs) ?? [];
      expect(rows).toHaveLength(entries.length);
      for (const [index, entry] of entries.entries()) {
        const row = rows[index];
        expect(row).toContain(`<time class="px-meta" dateTime="${entry.at}">`);
        expect(row).toContain(sentences[index]);
      }
      expect(recentRows(markup)).toEqual(rows.slice(-5));
      expect(markup.split(`dateTime="${current.at}"`)).toHaveLength(2);
      expect(rows[0]).toContain("<code>你好/專案</code>");
      expect(rows[2]).toContain(
        "<code>src/設定.py, src/b.py, src/c.py …</code>",
      );
      // Model-written text is escaped, not interpreted, and not language-converted.
      const escaped =
        "<q>讓訪客找到設定頁，並說明資料儲存規則 &lt;b&gt;x&lt;/b&gt;</q>";
      expect(now).toContain(escaped);
      expect(rows[4]).toMatch(
        /<details[^>]*><summary.*?<\/summary><blockquote/s,
      );
      expect(rows[4]).toContain(escaped);
      expect(markup).not.toContain("<b>x</b>");
      expect(markup).not.toContain("undefined");

      const embedding = render(locale, true, { entries: entries.slice(0, 6) });
      const embedCount = copy.activityCount(50, 400);
      expect(embedding).toContain(
        `<span class="px-meta">${embed.label}</span>`,
      );
      expect(embedding).toContain(
        `aria-label="${embed.label}" aria-valuemin="0" aria-valuemax="400" aria-valuenow="50" aria-valuetext="${embedCount} ${embed.unit(400)}"`,
      );
      expect(inlineStyles(embedding)).toEqual(["--px-progress:12.5%"]);
    },
  );

  it("collapses the log once preparation has finished", () => {
    const finished = render("en", false, { entries, progress: null });
    expect(finished).not.toContain(' open=""');
    expect(finished).toMatch(/<h2[^>]*>Last preparation progress<\/h2>/);
    expect(finished).not.toContain('class="px-badge"');
    expect(finished).not.toContain(publicationMessages.en.activityHint);
    expect(finished).toContain(
      `<strong>${publicationMessages.en.activity.verify}</strong>`,
    );
    expect(finished).toContain("Elapsed 2 min 5 s");
    expect(finished).toContain("Latest description · <code>src/設定.py</code>");
    expect(render("en", true)).toContain("Preparation progress (live)");
    expect(render("en", true)).toContain("Elapsed 2 min 5 s");
  });

  it.each([0, 4, 5])(
    "omits the earlier disclosure with %i preceding steps",
    (length) => {
      const markup = render("en", true, {
        entries: [...entries.slice(0, length), current],
      });
      expect(recentRows(markup)).toHaveLength(length);
      expect(markup).not.toContain("publish-activity__earlier");
    },
  );

  it.each([
    [170, 160, 100],
    [Infinity, 160, 100],
    [-1, 0, 0],
    [NaN, 0, 0],
  ])("clamps out-of-range batch progress %s", (done, now, percent) => {
    const markup = render("en", true, {
      progress: { state: "running", done_batches: done, total_batches: 160 },
    });
    expect(markup).toContain(
      `aria-valuenow="${now}" aria-valuetext="${now}/160 batches"`,
    );
    expect(inlineStyles(markup)).toEqual([`--px-progress:${percent}%`]);
  });

  it.each([
    [current, null],
    [current, { state: "running", done_batches: 1, total_batches: 0 }],
    [current, { state: "running", done_batches: 1, total_batches: Infinity }],
    [current, { state: "unavailable", done_batches: 0, total_batches: 0 }],
    [current, { state: "done", done_batches: 4, total_batches: 160 }],
    [entries[1], { state: "running", done_batches: 4, total_batches: 160 }],
    [entries[6], { state: "running", done_batches: 4, total_batches: 160 }],
  ] satisfies [
    PublicationActivity,
    ComponentProps<typeof PublishActivityFeed>["progress"],
  ][])(
    "shows elapsed time when there is no active meter",
    (entry, progress) => {
      const markup = render("en", true, { entries: [entry], progress });
      expect(markup).not.toContain('role="progressbar"');
      expect(markup).toContain(
        '<div class="publish-activity__meter"><p class="px-meta">Elapsed 2 min 5 s',
      );
      expect(inlineStyles(markup)).toEqual([]);
    },
  );

  it("omits a project line once its event has aged out of the feed", () => {
    const markup = render("en", true, {
      entries: [{ ...current, slug: null }],
    });
    expect(markup).not.toContain("<h2");
    const label = markup.match(/<section[^>]*aria-labelledby="([^"]+)"/)?.[1];
    expect(label).toBeDefined();
    expect(markup).toContain(`id="${label}">In progress</span>`);
  });

  it("uses the latest project and sample while retaining a single earlier step", () => {
    const markup = render("en", true, {
      entries: [
        ...entries.slice(0, 5),
        {
          ...entries[0],
          seq: 6,
          at: "2026-11-20T08:01:00+00:00",
          slug: "New/Project",
        },
        {
          ...current,
          stage: "describe_done",
          slug: "New/Project",
          path: "src/new.ts",
          text: "Newest sample",
        },
      ],
    });
    const now = markup.match(
      /<section[^>]*publish-activity__now[^>]*>(.*?)<\/section>/s,
    )?.[1];
    expect(now).toContain("<code>New/Project</code>");
    expect(now).toContain("Latest description · <code>src/new.ts</code>");
    expect(now).toContain("<q>Newest sample</q>");
    expect(now).not.toContain("讓訪客找到設定頁");
    expect(markup).toContain(">Show 1 earlier step</summary>");
    expect(recentRows(markup)).toHaveLength(5);
  });

  it("shows the fixed wording in Simplified Chinese without rewriting owner or model text", () => {
    const markup = render("zh-CN", true);
    expect(markup).toContain("请模型替 30 段代码写说明");
    expect(markup).toContain("<code>src/設定.py, src/b.py, src/c.py …</code>");
    expect(markup).toContain("<code>你好/專案</code>");
    expect(markup).toContain("讓訪客找到設定頁");
  });

  it("keeps the registered Simplified Chinese strings identical to the converted Traditional copy", () => {
    const converted = adminCopy("zh-CN", publicationMessages);
    const explicit = publicationMessages["zh-CN"];
    const sample = (copy: PublicationMessages) => ({
      title: [copy.activityTitle, copy.activityLastTitle, copy.activityHint],
      label: [copy.activityLabel, copy.sampleLabel, copy.elapsed(125)],
      history: [
        copy.activityNow,
        copy.activityHistory,
        copy.activitySampleToggle,
        copy.activityRecent(1),
        copy.activityRecent(5),
        copy.activityEarlier(1),
        copy.activityEarlier(2),
      ],
      meters: Object.values(copy.activityMeter).map(({ label, unit }) => [
        label,
        copy.activityCount(4, 160),
        unit(1),
        unit(160),
      ]),
      lines: [
        copy.activity.repository,
        copy.activity.read(12, 340),
        copy.activity.describeBatch(4, 160, 30, 5),
        copy.activity.describeRetry(2),
        copy.activity.describeDone(4, 160, 28, 3, 2),
        copy.activity.describeDone(4, 160, 28, 3, 0),
        copy.activity.embed(50, 400),
        copy.activity.verify,
      ],
    });
    expect(sample(explicit)).toEqual(sample(converted));
  });
});
