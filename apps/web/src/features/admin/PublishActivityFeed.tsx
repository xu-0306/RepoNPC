import { type CSSProperties, useEffect, useId, useRef } from "react";
import type { PublicationMessages } from "../../i18n/messages";

export interface PublicationActivity {
  seq: number;
  at: string;
  stage:
    | "repository"
    | "read"
    | "describe_batch"
    | "describe_retry"
    | "describe_done"
    | "embed"
    | "verify";
  slug?: string | null;
  path?: string | null;
  paths?: string[] | null;
  text?: string | null;
  done?: number | null;
  total?: number | null;
  count?: number | null;
  cached?: number | null;
  files?: number | null;
  described?: number | null;
  missing?: number | null;
}

interface DescriptionProgress {
  state: "unavailable" | "running" | "done";
  done_batches: number;
  total_batches: number;
}

// Fixed wording and numbers come from `copy`; names, paths and model text are
// shown as-is next to it so a language conversion never rewrites them.
function describeEntry(
  a: PublicationMessages["activity"],
  entry: PublicationActivity,
): { action: string; prefix?: string; suffix?: string } {
  const n = (value?: number | null) => value ?? 0;
  const { stage, done, total, count, files, described, cached, missing } =
    entry;
  switch (stage) {
    case "repository":
      return { action: a.repository };
    case "read":
      return { action: a.read(n(files), n(count)) };
    case "describe_batch":
      return a.describeBatch(n(done), n(total), n(count), n(files));
    case "describe_retry":
      return { action: a.describeRetry(n(count)) };
    case "describe_done":
      return {
        action: a.describeDone(
          n(done),
          n(total),
          n(described),
          n(cached),
          n(missing),
        ),
      };
    case "embed":
      return { action: a.embed(n(done), n(total)) };
    case "verify":
      return { action: a.verify };
  }
}

function projectName(entry: PublicationActivity) {
  if (entry.stage === "repository" || entry.stage === "read") return entry.slug;
}

function fileList(entry: PublicationActivity) {
  const paths = entry.paths ?? [];
  if (paths.length)
    return paths.join(", ") + ((entry.files ?? 0) > paths.length ? " …" : "");
}

function sampleQuote(entry: PublicationActivity, label?: string) {
  return (
    <blockquote className="publish-activity__sample px-panel px-panel--inset">
      {(label || entry.path) && (
        <p className="px-meta">
          {label}
          {label && entry.path && " · "}
          {entry.path && <code>{entry.path}</code>}
        </p>
      )}
      <p>
        <q>{entry.text}</q>
      </p>
    </blockquote>
  );
}

export function PublishActivityFeed({
  copy,
  locale,
  entries,
  running,
  elapsedSeconds,
  progress,
}: {
  copy: PublicationMessages;
  locale: string;
  entries: PublicationActivity[];
  running: boolean;
  elapsedSeconds: number | null;
  progress: DescriptionProgress | null;
}) {
  const id = useId();
  const list = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const followLatest = () => {
    const element = list.current;
    if (element && following.current) element.scrollTop = element.scrollHeight;
  };
  useEffect(followLatest, [entries]);

  const current = entries.at(-1);
  if (!current) return null;

  const newestFirst = [...entries].reverse();
  const project = newestFirst.find(projectName)?.slug;
  const name = project && <code>{project}</code>;
  const latestSample = newestFirst.find((entry) => entry.text);
  const recent = entries.slice(-6, -1);
  const earlier = entries.slice(0, entries.length - recent.length - 1);
  const elapsed = elapsedSeconds === null ? null : copy.elapsed(elapsedSeconds);
  const { prefix, action, suffix } = describeEntry(copy.activity, current);
  const files = fileList(current);

  const embedding = current.stage === "embed";
  const batch =
    progress?.state === "running" && current.stage.startsWith("describe_")
      ? progress
      : null;
  const total = (embedding ? current.total : batch?.total_batches) ?? 0;
  const rawDone = (embedding ? current.done : batch?.done_batches) ?? 0;
  const meter =
    Number.isFinite(total) && total > 0
      ? copy.activityMeter[embedding ? "embed" : "batch"]
      : null;
  const done = Math.min(
    total,
    Math.max(0, Number.isNaN(rawDone) ? 0 : rawDone),
  );
  const count = meter && copy.activityCount(done, total);
  const unit = meter?.unit(total);
  const barStyle = meter
    ? ({ "--px-progress": `${(done / total) * 100}%` } as CSSProperties)
    : undefined;
  const title = running ? name : copy.activityLastTitle;
  const currentLabel = `${id}-current`;

  const time = (entry: PublicationActivity) => (
    <time className="px-meta" dateTime={entry.at}>
      {new Date(entry.at).toLocaleTimeString(locale, { hour12: false })}
    </time>
  );
  const rows = (steps: PublicationActivity[]) => (
    <ol className="publish-activity__steps" role="list">
      {steps.map((entry) => {
        const { prefix, action, suffix } = describeEntry(copy.activity, entry);
        const detail = [projectName(entry), fileList(entry)]
          .filter(Boolean)
          .join(" · ");
        const line = (
          <>
            {time(entry)}{" "}
            <span>
              {prefix}
              {action}
              {suffix}
              {detail && " · "}
              {detail && <code>{detail}</code>}
            </span>
          </>
        );
        return (
          <li key={entry.seq}>
            {entry.text ? (
              <details className="publish-activity__step-details">
                <summary className="publish-activity__row">
                  {line}{" "}
                  <span className="publish-activity__sample-toggle">
                    {copy.activitySampleToggle}
                  </span>
                </summary>
                {sampleQuote(entry)}
              </details>
            ) : (
              <div className="publish-activity__row">{line}</div>
            )}
          </li>
        );
      })}
    </ol>
  );

  return (
    <details
      className="publish-activity px-panel px-panel--inset"
      open={running}
      onToggle={(event) => {
        if (event.target === event.currentTarget && event.currentTarget.open)
          followLatest();
      }}
    >
      <summary>
        <strong>{running ? copy.activityTitle : copy.activityLastTitle}</strong>
        {elapsed && <span className="px-meta">{elapsed}</span>}
      </summary>
      {running && <p className="px-meta">{copy.activityHint}</p>}
      <section
        className="publish-activity__now px-panel"
        aria-labelledby={currentLabel}
      >
        <div className="publish-activity__now-grid">
          <div>
            {running && (
              <span className="px-badge" id={title ? undefined : currentLabel}>
                {copy.activityNow}
              </span>
            )}
            {title && <h2 id={currentLabel}>{title}</h2>}
            {!running && name && <p>{name}</p>}
            <p className="publish-activity__current-step">
              {time(current)} · {prefix}
              <strong>{action}</strong>
              {suffix}
            </p>
            {files && (
              <p className="publish-activity__files">
                <code>{files}</code>
              </p>
            )}
          </div>
          {(meter || elapsed) && (
            <div className="publish-activity__meter">
              {meter && (
                <>
                  <p>
                    <span className="px-meta">{meter.label}</span>{" "}
                    <strong className="publish-activity__count">
                      <span className="px-display">{count}</span> {unit}
                    </strong>
                  </p>
                  <div
                    className="px-progress"
                    role="progressbar"
                    aria-label={meter.label}
                    aria-valuemin={0}
                    aria-valuemax={total}
                    aria-valuenow={done}
                    aria-valuetext={`${count} ${unit}`}
                    style={barStyle}
                  />
                </>
              )}
              {elapsed && <p className="px-meta">{elapsed}</p>}
            </div>
          )}
        </div>
        {latestSample && sampleQuote(latestSample, copy.sampleLabel)}
      </section>
      {recent.length > 0 && (
        <section
          className="publish-activity__history"
          aria-labelledby={`${id}-history`}
        >
          <div className="publish-activity__history-heading">
            <h2 id={`${id}-history`}>{copy.activityHistory}</h2>
            <span className="px-meta">
              {copy.activityRecent(recent.length)}
            </span>
          </div>
          {earlier.length > 0 && (
            <details className="publish-activity__earlier">
              <summary id={`${id}-earlier`}>
                {copy.activityEarlier(earlier.length)}
              </summary>
              <div
                className="publish-activity__scroll"
                role="region"
                aria-labelledby={`${id}-earlier`}
                tabIndex={0}
              >
                {rows(earlier)}
              </div>
            </details>
          )}
          <div
            ref={list}
            className="publish-activity__scroll"
            role="log"
            aria-live="off"
            aria-label={copy.activityLabel}
            tabIndex={0}
            onScroll={(event) => {
              const { scrollHeight, scrollTop, clientHeight } =
                event.currentTarget;
              following.current = scrollHeight - scrollTop - clientHeight < 24;
            }}
          >
            {rows(recent)}
          </div>
        </section>
      )}
    </details>
  );
}
