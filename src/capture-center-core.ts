import { CAPTURE_NOTE_MARKER, READING_LINK_METHOD, safeCaptureFileName } from "./browser-capture-core";

export type DesktopRecordingState =
  | "idle"
  | "requesting"
  | "recording"
  | "interrupted"
  | "resuming"
  | "finalizing"
  | "completed"
  | "needs-attention";

export interface DesktopRecordingSegment {
  index: number;
  relativePath: string;
  startedAt: string;
  endedAt?: string;
  durationMilliseconds: number;
  fileSize: number;
  mimeType: string;
}

export interface DesktopRecordingInterruption {
  startedAt: string;
  endedAt?: string;
  reason: string;
  resumedAutomatically?: boolean;
}

export interface DesktopRecordingManifest {
  version: 1;
  id: string;
  title: string;
  state: DesktopRecordingState;
  createdAt: string;
  endedAt?: string;
  recordedMilliseconds: number;
  sessionMilliseconds: number;
  segments: DesktopRecordingSegment[];
  interruptions: DesktopRecordingInterruption[];
  outputPath?: string;
  notePath?: string;
  lastError?: string;
}

export interface DesktopRecordingSnapshot {
  state: DesktopRecordingState;
  sessionId?: string;
  title: string;
  startedAt?: string;
  recordedMilliseconds: number;
  interruptionCount: number;
  message: string;
  outputPath?: string;
  notePath?: string;
}

function localCalendarDate(date: Date): string {
  const valid = Number.isNaN(date.getTime()) ? new Date() : date;
  return [
    valid.getFullYear(),
    String(valid.getMonth() + 1).padStart(2, "0"),
    String(valid.getDate()).padStart(2, "0"),
  ].join("-");
}

export type LocalMediaImportType = "audio" | "video";

export interface LocalMediaImportProgress {
  id: string;
  title: string;
  notePath?: string;
  state: "copying" | "saved" | "queued" | "completed" | "failed";
  message: string;
}

export const LOCAL_MEDIA_IMPORT_AUDIO_EXTENSIONS = [
  "mp3", "m4a", "wav", "aac", "flac", "ogg", "opus", "webm",
] as const;

export const LOCAL_MEDIA_IMPORT_VIDEO_EXTENSIONS = [
  "mp4", "mov", "mkv", "m4v",
] as const;

export const LOCAL_MEDIA_IMPORT_ACCEPT = [
  ...LOCAL_MEDIA_IMPORT_AUDIO_EXTENSIONS,
  ...LOCAL_MEDIA_IMPORT_VIDEO_EXTENSIONS,
].map((extension) => `.${extension}`).join(",");

export const LOCAL_MEDIA_IMPORT_FORMAT_LABEL = [
  `音频：${LOCAL_MEDIA_IMPORT_AUDIO_EXTENSIONS.map((extension) => extension.toUpperCase()).join("、")}`,
  `视频：${LOCAL_MEDIA_IMPORT_VIDEO_EXTENSIONS.map((extension) => extension.toUpperCase()).join("、")}`,
].join("；");

export function localMediaImportType(fileName: string): LocalMediaImportType | undefined {
  const extension = /\.([^.\\/]+)$/.exec(fileName.trim())?.[1]?.toLowerCase();
  if (!extension) return undefined;
  if ((LOCAL_MEDIA_IMPORT_AUDIO_EXTENSIONS as readonly string[]).includes(extension)) return "audio";
  if ((LOCAL_MEDIA_IMPORT_VIDEO_EXTENSIONS as readonly string[]).includes(extension)) return "video";
  return undefined;
}

export function safeLocalMediaImportFileName(fileName: string): string {
  const pathParts = fileName.trim().split(/[\\/]/);
  const leafName = pathParts[pathParts.length - 1] ?? "";
  const match = /^(.*?)(\.[^.]+)$/.exec(leafName);
  const extension = match?.[2]?.toLowerCase() ?? "";
  const stem = Array.from((match?.[1] ?? leafName).normalize("NFKC"), (character) => (
    character.charCodeAt(0) <= 31 ? " " : character
  )).join("")
    .replace(/[<>:"/\\|?*]+/g, " ")
    .replace(/\s+/g, " ")
    .replace(/[. ]+$/g, "")
    .trim()
    .slice(0, 160) || "本地媒体";
  return `${stem}${extension}`;
}

export function localMediaImportTitle(fileName: string): string {
  return safeLocalMediaImportFileName(fileName).replace(/\.[^.]+$/, "");
}

export function buildLocalMediaImportNote(
  title: string,
  mediaPath: string,
  mediaType: LocalMediaImportType,
  importedAt: Date,
): string {
  const contentType = mediaType === "video" ? "视频" : "音频";
  return [
    "---",
    "类型: \"输入资料\"",
    "状态: \"待处理\"",
    `创建时间: ${JSON.stringify(localCalendarDate(importedAt))}`,
    `内容类型: ${JSON.stringify(contentType)}`,
    "---",
    "",
    CAPTURE_NOTE_MARKER,
    "",
    `![[${mediaPath}]]`,
    "",
  ].join("\n");
}

export const RECORDING_RESUME_DELAYS_MS = [0, 150, 300, 500, 800, 1_000, 2_000, 3_000, 5_000, 8_000] as const;

export function extractBatchCaptureUrls(input: string): string[] {
  const matches = input.match(/https?:\/\/[^\s<>"'`]+/gi) ?? [];
  const urls: string[] = [];
  const seen = new Set<string>();
  for (const match of matches) {
    const cleaned = match.replace(/[.,;:!?，。；：！？）】》\]}]+$/g, "");
    try {
      const parsed = new URL(cleaned);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") continue;
      const normalized = parsed.toString();
      if (seen.has(normalized)) continue;
      seen.add(normalized);
      urls.push(normalized);
    } catch {
      // Ignore malformed text while retaining all valid links in the same paste.
    }
  }
  return urls;
}

export function recordingMimeType(
  isSupported: (mimeType: string) => boolean,
): string {
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4;codecs=mp4a.40.2",
    "audio/mp4",
  ];
  return candidates.find((candidate) => isSupported(candidate)) ?? "";
}

export function recordingExtension(mimeType: string): "webm" | "m4a" {
  return /mp4|m4a/i.test(mimeType) ? "m4a" : "webm";
}

export function recordingStreamCopyExtension(
  segments: Pick<DesktopRecordingSegment, "mimeType">[],
): "webm" | "m4a" | undefined {
  if (!segments.length) return undefined;
  const extension = recordingExtension(segments[0]!.mimeType);
  return segments.every((segment) => recordingExtension(segment.mimeType) === extension)
    ? extension
    : undefined;
}

export function recordingFinalizationMode(
  segments: Pick<DesktopRecordingSegment, "mimeType">[],
): "direct-copy" | "stream-copy" | "transcode" {
  if (segments.length === 1) return "direct-copy";
  return recordingStreamCopyExtension(segments) ? "stream-copy" : "transcode";
}

export function recordingFinalizationMessage(
  segments: Pick<DesktopRecordingSegment, "mimeType">[],
): string {
  return segments.length > 1 ? "正在合并并保存录音" : "正在保存录音";
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export function localRecordingFileStem(date: Date): string {
  return [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate()),
  ].join("-") + ` ${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())} 语音记录`;
}

export function batchCaptureFileStem(date: Date, index: number, hostname: string): string {
  const safeHost = hostname.replace(/^www\./i, "").replace(/[^\p{L}\p{N}._-]+/gu, "-").slice(0, 48) || "链接";
  return `${localRecordingFileStem(date).replace(/ 语音记录$/, "")}-${String(index + 1).padStart(2, "0")}-${safeHost}`;
}

export function formatRecordingDuration(milliseconds: number): string {
  const seconds = Math.max(0, Math.floor(milliseconds / 1_000));
  const hours = Math.floor(seconds / 3_600);
  const minutes = Math.floor((seconds % 3_600) / 60);
  const remainder = seconds % 60;
  return hours > 0
    ? `${pad(hours)}:${pad(minutes)}:${pad(remainder)}`
    : `${pad(minutes)}:${pad(remainder)}`;
}

export function savedLinkFileStem(url: URL): string {
  const host = url.hostname.replace(/^www\./i, "");
  let name = url.pathname.split("/").filter(Boolean).pop() ?? "";
  try {
    name = decodeURIComponent(name);
  } catch {
    // A URL may contain a literal percent character in its path.
  }
  return safeCaptureFileName(name ? `${host} - ${name}` : host);
}

export function buildSavedReadingLink(url: string): string {
  return ["---", `收藏方式: ${READING_LINK_METHOD}`, `来源链接: ${JSON.stringify(url)}`, "---", "", url, ""].join("\n");
}

export function buildBatchLinkNote(url: string, title: string, capturedAt: Date): string {
  return [
    "---",
    "类型: \"输入资料\"",
    "状态: \"待处理\"",
    `创建时间: ${JSON.stringify(localCalendarDate(capturedAt))}`,
    "内容类型: \"网页文章\"",
    `来源链接: ${JSON.stringify(url)}`,
    "---",
    "",
    CAPTURE_NOTE_MARKER,
    "",
    url,
    "",
  ].join("\n");
}

export function buildDesktopRecordingNote(
  manifest: DesktopRecordingManifest,
  audioPath: string,
): string {
  const interruptions = manifest.interruptions.length
    ? manifest.interruptions.map((item) => {
      const resumed = item.resumedAutomatically === true
        ? "已自动续录"
        : item.resumedAutomatically === false
          ? "需要手动处理"
          : "等待恢复";
      return `- ${item.startedAt}${item.endedAt ? ` → ${item.endedAt}` : ""}：${item.reason}，${resumed}`;
    })
    : ["- 无"];
  return [
    "---",
    "类型: \"输入资料\"",
    "状态: \"待处理\"",
    `创建时间: ${JSON.stringify(localCalendarDate(new Date(manifest.createdAt)))}`,
    "内容类型: \"音频\"",
    "---",
    "",
    CAPTURE_NOTE_MARKER,
    "",
    `![[${audioPath}]]`,
    "",
    "## 中断记录",
    "",
    ...interruptions,
    "",
    "## 整理记录",
    "",
  ].join("\n");
}
