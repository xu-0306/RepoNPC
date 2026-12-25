import {
  Children,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { deriveConverter, type LanguageTag } from "../../i18n/languages";
import { ConfirmButton } from "./ConfirmDialog";
import {
  ContributionTranslate,
  planContributionTranslation,
} from "./ContributionTranslate";
import type { ProfileTranslationItem } from "./profileTranslation";

const hooks = vi.hoisted(() => ({
  values: [] as unknown[],
  refs: [] as Array<{ current: unknown }>,
  effects: [] as Array<{
    dependencies: unknown[];
    cleanup: (() => void) | void;
  }>,
  stateIndex: 0,
  refIndex: 0,
  effectIndex: 0,
}));
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  useState(initial: unknown) {
    const index = hooks.stateIndex++;
    if (!(index in hooks.values)) hooks.values[index] = initial;
    return [
      hooks.values[index],
      (next: unknown) => {
        hooks.values[index] =
          typeof next === "function" ? next(hooks.values[index]) : next;
      },
    ];
  },
  useRef(initial: unknown) {
    const index = hooks.refIndex++;
    return (hooks.refs[index] ??= { current: initial });
  },
  useEffect(effect: () => (() => void) | void, dependencies: unknown[]) {
    const index = hooks.effectIndex++;
    const previous = hooks.effects[index];
    if (
      !previous ||
      dependencies.some(
        (value, at) => !Object.is(value, previous.dependencies[at]),
      )
    ) {
      previous?.cleanup?.();
      hooks.effects[index] = { dependencies, cleanup: effect() };
    }
  },
}));

beforeEach(() => {
  hooks.values = [];
  hooks.refs = [];
  hooks.effects = [];
});
afterEach(() => {
  hooks.effects.forEach(({ cleanup }) => cleanup?.());
  vi.unstubAllGlobals();
});

type Node = ReactElement<Record<string, unknown>>;

function elements(node: ReactNode): Node[] {
  return Children.toArray(node).flatMap((child) =>
    isValidElement<Record<string, unknown>>(child)
      ? [child, ...elements(child.props.children as ReactNode)]
      : [],
  );
}

function text(node: ReactNode): string {
  return Children.toArray(node)
    .map((child) =>
      isValidElement<Record<string, unknown>>(child)
        ? text(child.props.children as ReactNode)
        : String(child),
    )
    .join("");
}

function flush() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function deferred() {
  let resolve!: (value: unknown) => void;
  const promise = new Promise<unknown>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function answer(items: ProfileTranslationItem<string>[]) {
  return {
    items: items.map((item) => ({
      field: item.field,
      target_locale: item.target_locale,
      text: `Translated: ${item.text}`,
      method: deriveConverter(item.source_locale, item.target_locale)
        ? "converted"
        : "model",
      confirmed: false,
    })),
  };
}

function setup(
  overrides: Partial<Parameters<typeof ContributionTranslate>[0]> = {},
) {
  const onApply = vi.fn();
  const translate = vi.fn(async (items: ProfileTranslationItem<string>[]) =>
    answer(items),
  );
  const props: Parameters<typeof ContributionTranslate>[0] = {
    locale: "en",
    field: "summary",
    fieldLabel: "Summary",
    supported: ["zh-TW", "en"],
    defaultLocale: "zh-TW",
    lastEdited: undefined,
    texts: { "zh-TW": "中文描述", en: "" },
    busyReason: null,
    modelReason: null,
    translate,
    id: "translate-summary",
    sourceInputId: (tag) => `input-${tag}`,
    onApply,
    ...overrides,
  };
  return {
    props,
    onApply,
    translate,
    render() {
      hooks.stateIndex = hooks.refIndex = hooks.effectIndex = 0;
      return ContributionTranslate(props);
    },
  };
}

function action(tree: ReactNode) {
  return elements(tree).find(
    (element) => element.type === "button" || element.type === ConfirmButton,
  )!;
}

function status(tree: ReactNode) {
  return text(elements(tree).find((element) => element.type === "p")!);
}

describe("ContributionTranslate disabled reason", () => {
  it("shows the model reason in its own group and points a sibling group to it", () => {
    const first = setup({ modelReason: "Chat model not selected" });
    expect(status(first.render())).toBe("Chat model not selected");
    const sibling = setup({
      modelReason: "Chat model not selected",
      id: "translate-role",
      reasonShownIn: "translate-summary",
    });
    const tree = sibling.render();
    expect(status(tree)).toBe("");
    expect(action(tree).props["aria-describedby"]).toBe(
      "translate-role-status translate-summary-status",
    );
  });
});

describe("planContributionTranslation", () => {
  const texts = { "zh-TW": "中文", en: "", "zh-CN": "" };
  it.each([
    {
      name: "starts from the default language before any edit",
      input: { supported: ["zh-TW", "en"], lastEdited: undefined },
      expected: { source: "zh-TW", targets: ["en"], overwrite: false },
    },
    {
      name: "follows the column edited last",
      input: {
        supported: ["zh-TW", "en"],
        lastEdited: "en",
        texts: { "zh-TW": "中文", en: "English" },
      },
      expected: { source: "en", targets: ["zh-TW"], overwrite: true },
    },
    {
      name: "fills every other empty language and leaves filled ones alone",
      input: {
        supported: ["zh-TW", "en", "zh-CN"],
        lastEdited: undefined,
        texts: { "zh-TW": "中文", en: "", "zh-CN": "简体" },
      },
      expected: { source: "zh-TW", targets: ["en"], overwrite: false },
    },
    {
      name: "targets all other languages when none is empty",
      input: {
        supported: ["zh-TW", "en", "zh-CN"],
        lastEdited: "zh-CN",
        texts: { "zh-TW": "中文", en: "English", "zh-CN": "简体" },
      },
      expected: { source: "zh-CN", targets: ["zh-TW", "en"], overwrite: true },
    },
    {
      name: "falls back to a filled column when the default is empty",
      input: {
        supported: ["zh-TW", "en"],
        lastEdited: undefined,
        texts: { "zh-TW": " ", en: "English" },
      },
      expected: { source: "en", targets: ["zh-TW"], overwrite: false },
    },
    {
      name: "ignores a last-edited language the site no longer supports",
      input: { supported: ["zh-TW", "en"], lastEdited: "zh-CN" },
      expected: { source: "zh-TW", targets: ["en"], overwrite: false },
    },
  ])("$name", ({ input, expected }) => {
    expect(
      planContributionTranslation({
        defaultLocale: "zh-TW",
        texts,
        ...input,
      } as Parameters<typeof planContributionTranslation>[0]),
    ).toMatchObject(expected);
  });
});

describe("ContributionTranslate", () => {
  it("renders nothing for a single-language site", () => {
    expect(setup({ supported: ["en"] }).render()).toBeNull();
  });

  it("names both languages in the label and follows the last edit", () => {
    const zhFirst = setup({ locale: "zh-TW" });
    expect(text(action(zhFirst.render()))).toBe("把繁體中文翻成 English");
    const enLast = setup({
      locale: "zh-TW",
      lastEdited: "en",
      texts: { "zh-TW": "", en: "English" },
    });
    expect(text(action(enLast.render()))).toBe("把 English 翻成繁體中文");
    expect(text(action(setup().render()))).toBe(
      "Translate 繁體中文 to English",
    );
  });

  it("sends the source text once per empty language and applies the answers", async () => {
    const view = setup({
      supported: ["zh-TW", "en", "zh-CN"],
      texts: { "zh-TW": "中文描述", en: "", "zh-CN": "" },
    });
    expect(text(action(view.render()))).toBe(
      "Translate 繁體中文 to the empty languages",
    );
    (action(view.render()).props.onClick as () => void)();
    await flush();
    expect(view.translate).toHaveBeenCalledTimes(1);
    expect(view.translate.mock.calls[0][0]).toEqual(
      ["en", "zh-CN"].map((target) => ({
        field: "summary",
        source_locale: "zh-TW",
        target_locale: target,
        text: "中文描述",
      })),
    );
    expect(view.onApply).toHaveBeenCalledExactlyOnceWith([
      { locale: "en", text: "Translated: 中文描述" },
      { locale: "zh-CN", text: "Translated: 中文描述" },
    ]);
  });

  it("marks the result as unreviewed and restores the previous text", async () => {
    const view = setup();
    (action(view.render()).props.onClick as () => void)();
    await flush();
    view.props.texts = { "zh-TW": "中文描述", en: "Translated: 中文描述" };
    const tree = view.render();
    expect(status(tree)).toBe("Machine-translated, not reviewed yet: English");
    const restore = elements(tree).find(
      (element) => element.type === "button" && text(element) === "Restore",
    )!;
    expect(restore).toBeDefined();
    (restore.props.onClick as () => void)();
    expect(view.onApply).toHaveBeenLastCalledWith([{ locale: "en", text: "" }]);
    view.props.texts = { "zh-TW": "中文描述", en: "" };
    expect(status(view.render())).toBe("");
  });

  it("drops the unreviewed note once the owner edits the translation", async () => {
    const view = setup();
    (action(view.render()).props.onClick as () => void)();
    await flush();
    view.props.texts = { "zh-TW": "中文描述", en: "My own wording" };
    expect(status(view.render())).toBe("");
  });

  it("asks before replacing text and translates only after the confirmation", async () => {
    const view = setup({
      lastEdited: "en",
      texts: { "zh-TW": "舊的中文", en: "New English" },
    });
    const button = action(view.render());
    expect(button.type).toBe(ConfirmButton);
    const stop = vi.fn();
    (button.props.onClickCapture as (event: unknown) => void)({
      stopPropagation: stop,
    });
    expect(stop).not.toHaveBeenCalled();
    expect(view.translate).not.toHaveBeenCalled();
    (button.props.onConfirm as () => void)();
    await flush();
    expect(view.translate.mock.calls[0][0]).toEqual([
      {
        field: "summary",
        source_locale: "en",
        target_locale: "zh-TW",
        text: "New English",
      },
    ]);
    expect(view.onApply).toHaveBeenCalledExactlyOnceWith([
      { locale: "zh-TW", text: "Translated: New English" },
    ]);
  });

  it("does not call the model when the source column is empty", async () => {
    const focus = vi.fn();
    vi.stubGlobal("document", { getElementById: vi.fn(() => ({ focus })) });
    const view = setup({
      lastEdited: "zh-TW",
      texts: { "zh-TW": "  ", en: "English" },
    });
    const button = action(view.render());
    const stop = vi.fn();
    (button.props.onClickCapture as (event: unknown) => void)({
      stopPropagation: stop,
    });
    await flush();
    expect(stop).toHaveBeenCalled();
    expect(view.translate).not.toHaveBeenCalled();
    expect(focus).toHaveBeenCalled();
    expect(status(view.render())).toBe("Write the 繁體中文 text first.");
  });

  it("skips an answer when either side changed while it was running", async () => {
    const pending = deferred();
    const view = setup();
    view.translate.mockReturnValueOnce(pending.promise as never);
    (action(view.render()).props.onClick as () => void)();
    view.props.texts = { "zh-TW": "中文描述（已修改）", en: "" };
    view.render();
    pending.resolve(
      answer([
        {
          field: "summary",
          source_locale: "zh-TW",
          target_locale: "en",
          text: "中文描述",
        },
      ]),
    );
    await flush();
    expect(view.onApply).not.toHaveBeenCalled();
    expect(status(view.render())).toBe(
      "The text changed during translation, so the result was skipped.",
    );
  });

  it("sends one request at a time and says it is translating", async () => {
    const pending = deferred();
    const view = setup();
    view.translate.mockReturnValueOnce(pending.promise as never);
    (action(view.render()).props.onClick as () => void)();
    const tree = view.render();
    expect(status(tree)).toBe("Translating…");
    expect(action(tree).props["aria-disabled"]).toBe(true);
    (action(tree).props.onClick as () => void)();
    expect(view.translate).toHaveBeenCalledTimes(1);
    pending.resolve(answer([]));
    await flush();
  });

  it.each([
    ["a rejected request", () => Promise.reject(new Error("PROVIDER_ERROR"))],
    ["an answer with the wrong shape", () => Promise.resolve({ items: [] })],
  ])("leaves the text alone after %s", async (_name, reply) => {
    const view = setup();
    view.translate.mockImplementationOnce(reply as never);
    (action(view.render()).props.onClick as () => void)();
    await flush();
    expect(view.onApply).not.toHaveBeenCalled();
    expect(status(view.render())).toBe(
      "Translation failed. Your text is unchanged. Try again later.",
    );
  });

  it("explains why a model translation is unavailable and sends nothing", async () => {
    const view = setup({ modelReason: "Choose a chat model first." });
    const tree = view.render();
    expect(action(tree).props["aria-disabled"]).toBe(true);
    expect(status(tree)).toBe("Choose a chat model first.");
    (action(tree).props.onClick as () => void)();
    await flush();
    expect(view.translate).not.toHaveBeenCalled();
  });

  it("still converts between Traditional and Simplified without a model", async () => {
    const view = setup({
      supported: ["zh-TW", "zh-CN"] as LanguageTag[],
      texts: { "zh-TW": "繁體說明", "zh-CN": "" },
      modelReason: "Choose a chat model first.",
    });
    const tree = view.render();
    expect(action(tree).props["aria-disabled"]).toBe(false);
    (action(tree).props.onClick as () => void)();
    await flush();
    expect(view.translate).toHaveBeenCalledTimes(1);
    expect(view.onApply).toHaveBeenCalledTimes(1);
  });

  it("is blocked while the form is busy", async () => {
    const view = setup({ busyReason: "Wait for the current step." });
    const tree = view.render();
    expect(status(tree)).toBe("Wait for the current step.");
    (action(tree).props.onClick as () => void)();
    await flush();
    expect(view.translate).not.toHaveBeenCalled();
  });
});
