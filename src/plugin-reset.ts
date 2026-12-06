import { normalizeResearchSourceState, type ResearchSourceState } from "./research-sources";
import { createDefaultSettings, type KnowGroveSettings } from "./types";

export const PLUGIN_RESET_SCOPES = [
  "research",
  "workspace-cleanup",
  "property-reviews",
  "attachment-history",
  "settings",
] as const;

export type PluginResetScope = typeof PLUGIN_RESET_SCOPES[number];
export type PluginResetCounts = Partial<Record<PluginResetScope, number>>;

export function resetResearchSourceHistory(
  state: unknown,
  sourceExists: (path: string) => boolean,
): ResearchSourceState {
  const { version, adopted } = normalizeResearchSourceState(state);
  return { version, adopted: adopted.filter(sourceExists), candidates: [], rejected: [] };
}

export function resetPluginPreferences(current: KnowGroveSettings): KnowGroveSettings {
  const defaults = createDefaultSettings();
  const browser = current.browserCapture;
  const desktop = current.desktopCapture;
  const ai = current.aiProperties;
  return {
    ...defaults,
    autoMarkNewNotes: current.autoMarkNewNotes,
    autoMarkFinishedAtEnd: current.autoMarkFinishedAtEnd,
    lastAttachmentCleanupScanAt: current.lastAttachmentCleanupScanAt,
    runtime: current.runtime,
    browserCapture: {
      ...defaults.browserCapture,
      enabled: browser.enabled,
      port: browser.port,
      autoProcessLinkNotes: browser.autoProcessLinkNotes,
      watchFolder: browser.watchFolder,
      defuddlePath: browser.defuddlePath,
      videoDownloaderPath: browser.videoDownloaderPath,
      ffmpegPath: browser.ffmpegPath,
      whisperPath: browser.whisperPath,
      accessToken: browser.accessToken,
      savedDomainSessions: browser.savedDomainSessions,
      browserCookieSource: browser.browserCookieSource,
    },
    desktopCapture: {
      ...defaults.desktopCapture,
      externalMarkdownOpenerEnabled: desktop.externalMarkdownOpenerEnabled,
      externalMarkdownOpenerSetupAttempted: desktop.externalMarkdownOpenerSetupAttempted,
      externalMarkdownOpenerWasDefault: desktop.externalMarkdownOpenerWasDefault,
      externalMarkdownDeleteSourceAfterImport: desktop.externalMarkdownDeleteSourceAfterImport,
    },
    aiProperties: {
      ...ai,
      maxContentCharacters: defaults.aiProperties.maxContentCharacters,
      timeoutSeconds: defaults.aiProperties.timeoutSeconds,
    },
    propertySystem: {
      ...defaults.propertySystem,
      scopeFolder: current.propertySystem.scopeFolder,
      excludedFolders: current.propertySystem.excludedFolders,
      initializeTrackedNotes: current.propertySystem.initializeTrackedNotes,
    },
  };
}
