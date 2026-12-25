import type { CSSProperties } from "react";
import { chromeLocale, type LanguageTag } from "../i18n/languages";
import type { PublicScene, SceneTokens } from "./publicTypes";

export const VISITOR_MODE_STORAGE_KEY = "reponpc.visitor.mode";
export const VISITOR_SCHEME_STORAGE_KEY = "reponpc.visitor.scheme";
export type VisitorMode = "system" | "light" | "dark";

declare global {
  interface Window {
    RepoNPCSceneMode?: {
      get: () => VisitorMode;
      set: (mode: VisitorMode) => boolean;
      getScheme: () => string;
      setScheme: (id: string | null) => boolean;
      configure: (
        ownerMode: VisitorMode,
        visitorToggle: boolean,
        defaultScheme?: string,
        visitorSchemeChoice?: boolean,
        schemeIds?: string[],
      ) => VisitorMode;
    };
  }
}

/** Closed role mapping: do not turn profile keys into arbitrary CSS properties. */
export function sceneThemeStyle(
  scene: PublicScene | null | undefined,
): CSSProperties {
  if (!scene) return {};
  return {
    "--scene-light-background": scene.themes.light.background,
    "--scene-light-surface": scene.themes.light.surface,
    "--scene-light-surface_alt": scene.themes.light.surface_alt,
    "--scene-light-ink": scene.themes.light.ink,
    "--scene-light-muted_ink": scene.themes.light.muted_ink,
    "--scene-light-accent": scene.themes.light.accent,
    "--scene-light-accent_ink": scene.themes.light.accent_ink,
    "--scene-light-border": scene.themes.light.border,
    "--scene-light-stage": scene.themes.light.stage,
    "--scene-light-focus": scene.themes.light.focus,
    "--scene-light-sky": scene.themes.light.sky,
    "--scene-light-horizon": scene.themes.light.horizon,
    "--scene-light-hill_far": scene.themes.light.hill_far,
    "--scene-light-hill_near": scene.themes.light.hill_near,
    "--scene-light-grass": scene.themes.light.grass,
    "--scene-light-ground": scene.themes.light.ground,
    "--scene-light-wood": scene.themes.light.wood,
    "--scene-light-celestial": scene.themes.light.celestial,
    "--scene-dark-background": scene.themes.dark.background,
    "--scene-dark-surface": scene.themes.dark.surface,
    "--scene-dark-surface_alt": scene.themes.dark.surface_alt,
    "--scene-dark-ink": scene.themes.dark.ink,
    "--scene-dark-muted_ink": scene.themes.dark.muted_ink,
    "--scene-dark-accent": scene.themes.dark.accent,
    "--scene-dark-accent_ink": scene.themes.dark.accent_ink,
    "--scene-dark-border": scene.themes.dark.border,
    "--scene-dark-stage": scene.themes.dark.stage,
    "--scene-dark-focus": scene.themes.dark.focus,
    "--scene-dark-sky": scene.themes.dark.sky,
    "--scene-dark-horizon": scene.themes.dark.horizon,
    "--scene-dark-hill_far": scene.themes.dark.hill_far,
    "--scene-dark-hill_near": scene.themes.dark.hill_near,
    "--scene-dark-grass": scene.themes.dark.grass,
    "--scene-dark-ground": scene.themes.dark.ground,
    "--scene-dark-wood": scene.themes.dark.wood,
    "--scene-dark-celestial": scene.themes.dark.celestial,
  } as CSSProperties;
}

export function sceneThemesForScheme(
  scene: PublicScene,
  schemeId: string,
): PublicScene["themes"] {
  return (
    scene.schemes.find((scheme) => scheme.id === schemeId)?.themes ??
    scene.themes
  );
}

const SCHEME_LABEL_ZH_CN_CHARS: Record<string, string> = {
  黃: "黄",
  櫻: "樱",
  預: "预",
  設: "设",
  測: "测",
  試: "试",
  藍: "蓝",
  綠: "绿",
  紅: "红",
  雲: "云",
  風: "风",
  葉: "叶",
  樹: "树",
  霧: "雾",
  陽: "阳",
  陰: "阴",
  淺: "浅",
  晝: "昼",
  夢: "梦",
  繪: "绘",
  點: "点",
  鮮: "鲜",
  溫: "温",
};

/** Localize a scheme label for the active visitor locale without embedding scheme IDs. */
export function schemeLabelText(
  label: PublicScene["schemes"][number]["label"],
  locale: LanguageTag,
): string {
  if (locale === "zh-CN") {
    if (label["zh-CN"]) return label["zh-CN"];
    return Array.from(
      label["zh-TW"],
      (char) => SCHEME_LABEL_ZH_CN_CHARS[char] ?? char,
    ).join("");
  }
  return label[chromeLocale(locale)];
}

/** Maps payload tokens to the closed set used by visitor scheme swatches. */
export function sceneSwatchStyle(
  scheme: PublicScene["schemes"][number],
): CSSProperties {
  return {
    "--scene-swatch-light-sky": scheme.themes.light.sky,
    "--scene-swatch-light-hill-near": scheme.themes.light.hill_near,
    "--scene-swatch-light-grass": scheme.themes.light.grass,
    "--scene-swatch-dark-sky": scheme.themes.dark.sky,
    "--scene-swatch-dark-hill-near": scheme.themes.dark.hill_near,
    "--scene-swatch-dark-grass": scheme.themes.dark.grass,
  } as CSSProperties;
}

function isSixDigitHex(hex: string): boolean {
  if (hex.length !== 7 || hex[0] !== "#") return false;
  for (let index = 1; index < 7; index += 1) {
    const code = hex.charCodeAt(index);
    const digit = code >= 48 && code <= 57;
    const upper = code >= 65 && code <= 70;
    const lower = code >= 97 && code <= 102;
    if (!digit && !upper && !lower) return false;
  }
  return true;
}

function hexChannel(hex: string, offset: number): number {
  const value = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance(hex: string): number {
  if (!isSixDigitHex(hex)) return 0;
  return (
    0.2126 * hexChannel(hex, 1) +
    0.7152 * hexChannel(hex, 3) +
    0.0722 * hexChannel(hex, 5)
  );
}

/** WCAG 2.1 contrast ratio for validated six-digit hex colours. */
export function contrastRatio(foreground: string, background: string): number {
  const first = relativeLuminance(foreground);
  const second = relativeLuminance(background);
  const lighter = Math.max(first, second);
  const darker = Math.min(first, second);
  return (lighter + 0.05) / (darker + 0.05);
}

/** Use accent text for links only when it meets 4.5:1 on every link surface. */
export function linkUsesAccent(tokens: SceneTokens): boolean {
  return [tokens.background, tokens.surface, tokens.surface_alt].every(
    (surface) => contrastRatio(tokens.accent, surface) >= 4.5,
  );
}

export function readVisitorMode(): VisitorMode {
  if (typeof document === "undefined") return "system";
  const scripted = window.RepoNPCSceneMode?.get();
  if (scripted) return scripted;
  const root = document.documentElement;
  const ownerMode = root.dataset.ownerMode;
  if (root.dataset.visitorToggle !== "true") {
    return ownerMode === "light" || ownerMode === "dark" ? ownerMode : "system";
  }
  const selectedMode = root.dataset.visitorMode;
  if (selectedMode === "light" || selectedMode === "dark") return selectedMode;
  return ownerMode === "light" || ownerMode === "dark" ? ownerMode : "system";
}

export function setVisitorMode(mode: VisitorMode): boolean {
  return window.RepoNPCSceneMode?.set(mode) ?? false;
}

export function readVisitorScheme(): string {
  if (typeof document === "undefined") return "";
  const scripted = window.RepoNPCSceneMode?.getScheme();
  if (scripted) return scripted;
  const root = document.documentElement;
  const selected = root.dataset.visitorScheme;
  return root.dataset.visitorSchemeChoice === "true" &&
    selected &&
    /^[a-z0-9_]{1,64}$/.test(selected)
    ? selected
    : (root.dataset.defaultScheme ?? "");
}

export function syncVisitorPolicy(
  ownerMode: VisitorMode,
  visitorToggle: boolean,
  defaultScheme?: string,
  visitorSchemeChoice?: boolean,
  schemeIds?: string[],
): VisitorMode {
  if (typeof document === "undefined") return ownerMode;
  const root = document.documentElement;
  root.dataset.ownerMode = ownerMode;
  root.dataset.visitorToggle = String(visitorToggle);
  if (defaultScheme !== undefined) {
    root.dataset.defaultScheme = defaultScheme;
    root.dataset.visitorSchemeChoice = String(visitorSchemeChoice === true);
    if (!visitorSchemeChoice || !schemeIds?.includes(readVisitorScheme())) {
      root.removeAttribute("data-visitor-scheme");
    }
  }
  const current = window.RepoNPCSceneMode?.configure(
    ownerMode,
    visitorToggle,
    defaultScheme,
    visitorSchemeChoice,
    schemeIds,
  );
  if (current) return current;
  if (!visitorToggle) {
    if (ownerMode === "system") root.removeAttribute("data-visitor-mode");
    else root.dataset.visitorMode = ownerMode;
  }
  return readVisitorMode();
}
