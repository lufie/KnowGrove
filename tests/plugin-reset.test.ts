import assert from "node:assert/strict";
import test from "node:test";
import { resetPluginPreferences, resetResearchSourceHistory } from "../src/plugin-reset";
import { createDefaultSettings } from "../src/types";

test("resetting research history keeps adopted sources that still exist and makes a fresh scan possible", () => {
  const state = {
    version: 1,
    adopted: ["current.md", "missing.md"],
    candidates: ["previous.md"],
    rejected: ["excluded.md"],
    scannedAt: "2026-11-29T00:00:00.000Z",
  };
  assert.deepEqual(resetResearchSourceHistory(state, (path) => path === "current.md"), {
    version: 1,
    adopted: ["current.md"],
    candidates: [],
    rejected: [],
  });
  assert.deepEqual(state.candidates, ["previous.md"]);
  assert.deepEqual(state.adopted, ["current.md", "missing.md"]);
});

test("preference reset restores visible defaults and retains connection and automation controls", () => {
  const settings = createDefaultSettings();
  settings.recentFileLimit = 31;
  settings.autoMarkNewNotes = false;
  settings.autoMarkFinishedAtEnd = false;
  settings.lastAttachmentCleanupScanAt = 42;
  settings.autoOrganizeAttachments = true;
  settings.browserCapture.port = 49181;
  settings.browserCapture.accessToken = "test-pairing";
  settings.browserCapture.savedDomainSessions = {
    "test.invalid": { domain: "test.invalid", cookies: [], updatedAt: 0 },
  };
  settings.browserCapture.autoProcessLinkNotes = false;
  settings.runtime.mode = "existing";
  settings.desktopCapture.externalMarkdownOpenerSetupAttempted = true;
  settings.desktopCapture.externalMarkdownDeleteSourceAfterImport = false;
  settings.aiProperties.endpoint = "http://localhost:49182";
  settings.propertySystem.scopeFolder = "Notes";
  settings.propertySystem.excludedFolders = ["Notes/Private"];
  settings.propertySystem.initializeTrackedNotes = false;
  const reset = resetPluginPreferences(settings);
  assert.equal(reset.recentFileLimit, createDefaultSettings().recentFileLimit);
  assert.equal(reset.autoOrganizeAttachments, false);
  assert.equal(reset.lastAttachmentCleanupScanAt, 42);
  assert.equal(reset.autoMarkNewNotes, false);
  assert.equal(reset.autoMarkFinishedAtEnd, false);
  assert.equal(reset.runtime.mode, "existing");
  assert.equal(reset.browserCapture.port, 49181);
  assert.equal(reset.browserCapture.accessToken, "test-pairing");
  assert.deepEqual(reset.browserCapture.savedDomainSessions, settings.browserCapture.savedDomainSessions);
  assert.equal(reset.browserCapture.autoProcessLinkNotes, false);
  assert.equal(reset.desktopCapture.externalMarkdownOpenerSetupAttempted, true);
  assert.equal(reset.desktopCapture.externalMarkdownDeleteSourceAfterImport, false);
  assert.equal(reset.aiProperties.endpoint, "http://localhost:49182");
  assert.equal(reset.propertySystem.scopeFolder, "Notes");
  assert.deepEqual(reset.propertySystem.excludedFolders, ["Notes/Private"]);
  assert.equal(reset.propertySystem.initializeTrackedNotes, false);
});
