// Pure helpers for the chat answer settings (ADR-102).

export interface ChatAnswerSettings {
  chunk_count: number;
  tools_enabled: boolean;
}

export interface ChatAnswerSettingsView {
  settings: ChatAnswerSettings;
}

export interface ChatAnswerDraft {
  chunkCount: string;
  toolsEnabled: boolean;
}

export const CHUNK_COUNT_MIN = 1;
export const CHUNK_COUNT_MAX = 20;

export function draftFromAnswerSettings(
  settings: ChatAnswerSettings,
): ChatAnswerDraft {
  return {
    chunkCount: String(settings.chunk_count),
    toolsEnabled: settings.tools_enabled,
  };
}

/** The request body, or null when the chunk count is not a whole number 1-20. */
export function parseChatAnswerDraft(
  draft: ChatAnswerDraft,
): ChatAnswerSettings | null {
  const trimmed = draft.chunkCount.trim();
  if (!/^[0-9]{1,2}$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  if (parsed < CHUNK_COUNT_MIN || parsed > CHUNK_COUNT_MAX) return null;
  return { chunk_count: parsed, tools_enabled: draft.toolsEnabled };
}
