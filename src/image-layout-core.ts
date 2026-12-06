export type ImageAlignment = "left" | "center" | "right";
export type ImageSyntaxKind = "wiki" | "markdown";

export interface ImageOccurrence {
  kind: ImageSyntaxKind;
  from: number;
  to: number;
  unitFrom: number;
  unitTo: number;
  raw: string;
  unitRaw: string;
  target: string;
  reference?: string;
  alignment?: ImageAlignment;
  width?: number;
  height?: number;
  tableCell?: boolean;
}

export interface ImageSyntaxUpdate {
  alignment?: ImageAlignment;
  width?: number;
  height?: number;
  reset?: boolean;
}

export interface TextChange {
  from: number;
  to: number;
  insert: string;
}

interface ProtectedRange {
  from: number;
  to: number;
}

const ALIGNMENTS = new Set<ImageAlignment>(["left", "center", "right"]);
const SIZE_TOKEN = /^\d+(?:x\d+)?$/i;
const META_PREFIX = "<!-- knowgrove:image";
const WIKI_IMAGE_EXTENSIONS = new Set(["png", "jpg", "jpeg", "webp", "gif", "svg", "heic", "heif", "bmp", "avif"]);

function fencedMarkdownRanges(content: string): ProtectedRange[] {
  const ranges: ProtectedRange[] = [];
  let active: { from: number; char: "`" | "~"; length: number } | undefined;
  let lineFrom = 0;
  while (lineFrom < content.length) {
    const newline = content.indexOf("\n", lineFrom);
    const lineTo = newline < 0 ? content.length : newline + 1;
    const rawLine = content.slice(lineFrom, newline < 0 ? content.length : newline).replace(/\r$/, "");
    if (!active) {
      const opening = rawLine.match(/^ {0,3}(`{3,}|~{3,})/);
      if (opening?.[1]) {
        active = {
          from: lineFrom,
          char: opening[1][0] as "`" | "~",
          length: opening[1].length,
        };
      }
    } else {
      const closing = rawLine.match(/^ {0,3}(`{3,}|~{3,})[ \t]*$/)?.[1];
      if (closing && closing[0] === active.char && closing.length >= active.length) {
        ranges.push({ from: active.from, to: lineTo });
        active = undefined;
      }
    }
    lineFrom = lineTo;
  }
  if (active) ranges.push({ from: active.from, to: content.length });
  return ranges;
}

function delimitedMarkdownRanges(content: string, opening: string, closing: string): ProtectedRange[] {
  const ranges: ProtectedRange[] = [];
  let cursor = 0;
  while (cursor < content.length) {
    const from = content.indexOf(opening, cursor);
    if (from < 0) break;
    const closeAt = content.indexOf(closing, from + opening.length);
    const to = closeAt < 0 ? content.length : closeAt + closing.length;
    ranges.push({ from, to });
    if (closeAt < 0) break;
    cursor = to;
  }
  return ranges;
}

function inlineCodeRanges(content: string): ProtectedRange[] {
  const ranges: ProtectedRange[] = [];
  let cursor = 0;
  while (cursor < content.length) {
    const opening = content.indexOf("`", cursor);
    if (opening < 0) break;
    if (isEscaped(content, opening)) {
      cursor = opening + 1;
      continue;
    }
    let openingLength = 1;
    while (content[opening + openingLength] === "`") openingLength += 1;
    let search = opening + openingLength;
    let closing = -1;
    while (search < content.length) {
      const candidate = content.indexOf("`", search);
      if (candidate < 0) break;
      let candidateLength = 1;
      while (content[candidate + candidateLength] === "`") candidateLength += 1;
      if (!isEscaped(content, candidate) && candidateLength === openingLength) {
        closing = candidate + candidateLength;
        break;
      }
      search = candidate + candidateLength;
    }
    if (closing < 0) {
      cursor = opening + openingLength;
      continue;
    }
    ranges.push({ from: opening, to: closing });
    cursor = closing;
  }
  return ranges;
}

function isWikiImageTarget(target: string): boolean {
  const clean = target.split(/[?#]/, 1)[0] ?? target;
  const extension = clean.split(".").pop()?.toLowerCase() ?? "";
  return WIKI_IMAGE_EXTENSIONS.has(extension);
}

function protectedMarkdownRanges(content: string): ProtectedRange[] {
  const ranges: ProtectedRange[] = [];
  const frontmatterEnd = frontmatterEndOffset(content);
  if (frontmatterEnd > 0) ranges.push({ from: 0, to: frontmatterEnd });
  ranges.push(...fencedMarkdownRanges(content));
  ranges.push(...delimitedMarkdownRanges(content, "<!-- knowgrove:image-text v=1 -->", "<!-- /knowgrove:image-text -->"));
  ranges.push(...delimitedMarkdownRanges(content, "%%", "%%"));
  ranges.push(...delimitedMarkdownRanges(content, "<!--", "-->"));
  ranges.push(...inlineCodeRanges(content));
  const patterns = [
    /\$\$[\s\S]*?\$\$/g,
    /<(?:pre|code|script|style)\b[^>]*>[\s\S]*?<\/(?:pre|code|script|style)>/gi,
    /(^|[^\\])\$[^$\n]+\$/gm,
  ];
  for (const pattern of patterns) {
    for (const match of content.matchAll(pattern)) {
      if (match.index === undefined) continue;
      ranges.push({ from: match.index, to: match.index + match[0].length });
    }
  }
  return ranges.sort((left, right) => left.from - right.from || left.to - right.to);
}

function isProtectedOffset(ranges: ProtectedRange[], offset: number): boolean {
  return ranges.some((range) => offset >= range.from && offset < range.to);
}

function isEscaped(text: string, index: number): boolean {
  let slashes = 0;
  for (let i = index - 1; i >= 0 && text[i] === "\\"; i -= 1) slashes += 1;
  return slashes % 2 === 1;
}

function stripLegacyAlignment(target: string): { target: string; alignment?: ImageAlignment } {
  const match = target.match(/#(left|center|right)$/i);
  if (!match) return { target };
  const alignment = match[1]?.toLowerCase() as ImageAlignment;
  return { target: target.slice(0, Math.max(0, target.length - match[0].length)), alignment };
}

function parseSize(value: string): { width?: number; height?: number } {
  const token = value.trim();
  if (!SIZE_TOKEN.test(token)) return {};
  const [widthRaw, heightRaw] = token.toLowerCase().split("x");
  const width = Number.parseInt(widthRaw ?? "", 10);
  const height = heightRaw !== undefined ? Number.parseInt(heightRaw, 10) : undefined;
  return {
    width: typeof width === "number" && Number.isFinite(width) && width > 0 ? width : undefined,
    height: typeof height === "number" && Number.isFinite(height) && height > 0 ? height : undefined,
  };
}

function parseMetadataAfter(content: string, imageTo: number): {
  unitTo: number;
  alignment?: ImageAlignment;
  reference?: string;
} {
  let cursor = imageTo;
  while (cursor < content.length && (content[cursor] === " " || content[cursor] === "\t")) cursor += 1;
  if (!content.startsWith(META_PREFIX, cursor)) return { unitTo: imageTo };
  const end = content.indexOf("-->", cursor + META_PREFIX.length);
  if (end < 0) return { unitTo: imageTo };
  const raw = content.slice(cursor, end + 3);
  const match = raw.match(/\balign=(left|center|right)\b/i);
  const reference = raw.match(/\bref=([a-z0-9-]+)\b/i)?.[1];
  return {
    unitTo: end + 3,
    alignment: match?.[1]?.toLowerCase() as ImageAlignment | undefined,
    reference,
  };
}

function parseWikiImages(content: string): ImageOccurrence[] {
  const results: ImageOccurrence[] = [];
  const regex = /!\[\[([^\]\n]+)\]\]/g;
  for (const match of content.matchAll(regex)) {
    if (match.index === undefined) continue;
    const raw = match[0];
    const inner = match[1] ?? "";
    const parts = inner.split(/\\?\|/);
    const targetPart = parts.shift() ?? "";
    const legacy = stripLegacyAlignment(targetPart);
    if (!isWikiImageTarget(legacy.target)) continue;
    let alignment = legacy.alignment;
    let width: number | undefined;
    let height: number | undefined;
    for (const rawPart of parts) {
      const part = rawPart.trim();
      const lower = part.toLowerCase();
      if (ALIGNMENTS.has(lower as ImageAlignment)) {
        alignment = lower as ImageAlignment;
        continue;
      }
      const size = parseSize(part);
      if (size.width) {
        width = size.width;
        height = size.height;
      }
    }
    const from = match.index;
    const to = from + raw.length;
    const metadata = parseMetadataAfter(content, to);
    results.push({
      kind: "wiki",
      from,
      to,
      unitFrom: from,
      unitTo: metadata.unitTo,
      raw,
      unitRaw: content.slice(from, metadata.unitTo),
      target: legacy.target,
      reference: metadata.reference,
      alignment: metadata.alignment ?? alignment,
      width,
      height,
    });
  }
  return results;
}

function findMarkdownImageEnd(content: string, start: number): number {
  const altEndStart = start + 2;
  let altEnd = -1;
  for (let i = altEndStart; i < content.length; i += 1) {
    if (content[i] === "\n") return -1;
    if (content[i] === "]" && !isEscaped(content, i)) {
      altEnd = i;
      break;
    }
  }
  if (altEnd < 0 || content[altEnd + 1] !== "(") return -1;
  let depth = 1;
  let inAngle = false;
  for (let i = altEnd + 2; i < content.length; i += 1) {
    const ch = content[i];
    if (ch === "\n") return -1;
    if (ch === "<" && !isEscaped(content, i)) inAngle = true;
    else if (ch === ">" && inAngle && !isEscaped(content, i)) inAngle = false;
    else if (!inAngle && ch === "(" && !isEscaped(content, i)) depth += 1;
    else if (!inAngle && ch === ")" && !isEscaped(content, i)) {
      depth -= 1;
      if (depth === 0) return i + 1;
    }
  }
  return -1;
}

function markdownTarget(raw: string): string {
  const altEnd = raw.indexOf("](");
  if (altEnd < 0) return "";
  const inside = raw.slice(altEnd + 2, -1).trim();
  if (!inside) return "";
  if (inside.startsWith("<")) {
    const close = inside.indexOf(">");
    return close >= 0 ? inside.slice(1, close) : inside.slice(1);
  }
  let escaped = false;
  for (let i = 0; i < inside.length; i += 1) {
    const ch = inside[i];
    if (!ch) continue;
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === "\\") {
      escaped = true;
      continue;
    }
    if (/\s/.test(ch)) return inside.slice(0, i);
  }
  return inside;
}

function parseMarkdownImages(content: string): ImageOccurrence[] {
  const results: ImageOccurrence[] = [];
  for (let cursor = 0; cursor < content.length - 3; cursor += 1) {
    if (content[cursor] !== "!" || content[cursor + 1] !== "[") continue;
    if (content[cursor + 2] === "[") continue;
    const end = findMarkdownImageEnd(content, cursor);
    if (end < 0) continue;
    const raw = content.slice(cursor, end);
    const altEnd = raw.indexOf("](");
    const alt = altEnd >= 0 ? raw.slice(2, altEnd) : "";
    const altParts = alt.split(/\\?\|/);
    let alignment: ImageAlignment | undefined;
    let width: number | undefined;
    let height: number | undefined;
    for (const rawPart of altParts.slice(1)) {
      const part = rawPart.trim().toLowerCase();
      if (ALIGNMENTS.has(part as ImageAlignment)) {
        alignment = part as ImageAlignment;
        continue;
      }
      const size = parseSize(part);
      if (size.width) {
        width = size.width;
        height = size.height;
      }
    }
    const targetLegacy = stripLegacyAlignment(markdownTarget(raw));
    alignment = targetLegacy.alignment ?? alignment;
    const metadata = parseMetadataAfter(content, end);
    results.push({
      kind: "markdown",
      from: cursor,
      to: end,
      unitFrom: cursor,
      unitTo: metadata.unitTo,
      raw,
      unitRaw: content.slice(cursor, metadata.unitTo),
      target: targetLegacy.target,
      reference: metadata.reference,
      alignment: metadata.alignment ?? alignment,
      width,
      height,
    });
    cursor = end - 1;
  }
  return results;
}

export function parseImageOccurrences(content: string): ImageOccurrence[] {
  const protectedRanges = protectedMarkdownRanges(content);
  return [...parseWikiImages(content), ...parseMarkdownImages(content)]
    .filter((occurrence) => !isProtectedOffset(protectedRanges, occurrence.from))
    .sort((left, right) => left.from - right.from || left.to - right.to);
}

function normalizeTargetForComparison(value: string): string {
  let normalized = value.trim().replace(/\\/g, "/");
  try {
    normalized = decodeURIComponent(normalized);
  } catch {
    // Keep undecoded form.
  }
  normalized = normalized.replace(/^app:\/\/local\//i, "");
  normalized = normalized.split("?")[0] ?? normalized;
  normalized = normalized.split("#")[0] ?? normalized;
  return normalized.toLowerCase();
}

export function imageTargetMatches(occurrence: ImageOccurrence, sourceHint: string): boolean {
  const a = normalizeTargetForComparison(occurrence.target);
  const b = normalizeTargetForComparison(sourceHint);
  if (!a || !b) return false;
  if (a === b || a.endsWith(`/${b}`) || b.endsWith(`/${a}`)) return true;
  const aName = a.split("/").pop();
  const bName = b.split("/").pop();
  return Boolean(aName && bName && aName === bName);
}

export function findImageOccurrence(
  content: string,
  hintOffset: number,
  sourceHint = "",
): ImageOccurrence | null {
  return findImageOccurrenceIn(parseImageOccurrences(content), hintOffset, sourceHint);
}

export function findImageOccurrenceIn(
  candidates: readonly ImageOccurrence[],
  hintOffset: number,
  sourceHint: string,
): ImageOccurrence | null {
  const pool = sourceHint ? candidates.filter((candidate) => imageTargetMatches(candidate, sourceHint)) : candidates;
  let best: ImageOccurrence | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const candidate of pool) {
    if (candidate.from <= hintOffset && hintOffset < candidate.to) return candidate;
    const distance = hintOffset < candidate.from
      ? candidate.from - hintOffset
      : hintOffset > candidate.to
        ? hintOffset - candidate.to
        : 0;
    if (distance < bestDistance) {
      best = candidate;
      bestDistance = distance;
    }
  }
  return best;
}

function metadata(alignment?: ImageAlignment, reference?: string): string {
  const values = [alignment ? `align=${alignment}` : "", reference ? `ref=${reference}` : ""].filter(Boolean);
  return values.length ? ` <!-- knowgrove:image ${values.join(" ")} -->` : "";
}

function cleanMarkdownAlt(alt: string): string[] {
  const parts = alt.split(/\\?\|/);
  const retained = [parts[0] ?? ""];
  for (const rawPart of parts.slice(1)) {
    const part = rawPart.trim().toLowerCase();
    if (ALIGNMENTS.has(part as ImageAlignment) || SIZE_TOKEN.test(part)) continue;
    retained.push(rawPart);
  }
  return retained;
}

function stripAlignmentFragmentFromMarkdownRaw(raw: string): string {
  const marker = raw.indexOf("](");
  if (marker < 0) return raw;
  const prefix = raw.slice(0, marker + 2);
  const inside = raw.slice(marker + 2, -1);
  const replaced = inside.replace(/#(?:left|center|right)(?=(?:\s+["'(]|\s*$))/i, "");
  return `${prefix}${replaced})`;
}

export function updateImageSyntax(occurrence: ImageOccurrence, update: ImageSyntaxUpdate): string {
  if (occurrence.kind === "wiki") {
    const inner = occurrence.raw.slice(3, -2);
    const parts = inner.split(/\\?\|/);
    const separator = occurrence.tableCell || inner.includes("\\|") ? "\\|" : "|";
    const base = stripLegacyAlignment(parts.shift() ?? occurrence.target).target;
    const retained = parts.filter((part) => {
      const normalized = part.trim().toLowerCase();
      return !ALIGNMENTS.has(normalized as ImageAlignment) && !SIZE_TOKEN.test(normalized);
    });
    const nextParts = [base, ...retained];
    if (!update.reset && update.width) {
      nextParts.push(update.height ? `${Math.round(update.width)}x${Math.round(update.height)}` : `${Math.round(update.width)}`);
    } else if (!update.reset && occurrence.width) {
      nextParts.push(occurrence.height ? `${occurrence.width}x${occurrence.height}` : `${occurrence.width}`);
    }
    const alignment = update.reset ? undefined : (update.alignment ?? occurrence.alignment);
    return `![[${nextParts.join(separator)}]]${metadata(alignment, occurrence.reference)}`;
  }

  const marker = occurrence.raw.indexOf("](");
  if (marker < 0) return occurrence.unitRaw;
  const currentAlt = occurrence.raw.slice(2, marker);
  const separator = occurrence.tableCell || currentAlt.includes("\\|") ? "\\|" : "|";
  const nextAlt = cleanMarkdownAlt(currentAlt);
  const rawWithoutLegacyFragment = stripAlignmentFragmentFromMarkdownRaw(occurrence.raw);
  const currentMarker = rawWithoutLegacyFragment.indexOf("](");
  const destination = rawWithoutLegacyFragment.slice(currentMarker + 2, -1);
  if (!update.reset && update.width) {
    nextAlt.push(`${Math.round(update.width)}${update.height ? `x${Math.round(update.height)}` : ""}`);
  } else if (!update.reset && occurrence.width) {
    nextAlt.push(`${occurrence.width}${occurrence.height ? `x${occurrence.height}` : ""}`);
  }
  const alignment = update.reset ? undefined : (update.alignment ?? occurrence.alignment);
  return `![${nextAlt.join(separator)}](${destination})${metadata(alignment, occurrence.reference)}`;
}

/** Return source offsets within a table row without counting escaped pipes as cell boundaries. */
export function imageTableCellBounds(text: string, column: number): { from: number; to: number } | null {
  const first = text.search(/\S/);
  if (first < 0) return null;
  let from = text[first] === "|" ? first + 1 : first;
  let currentColumn = 0;
  for (let i = from; i < text.length; i += 1) {
    if (text[i] !== "|" || isEscaped(text, i)) continue;
    if (currentColumn === column) return { from, to: i };
    from = i + 1;
    currentColumn += 1;
  }
  return currentColumn === column && text.slice(from).trim()
    ? { from, to: text.length }
    : null;
}

function lineBounds(content: string, offset: number): { from: number; to: number; text: string } {
  const safe = Math.max(0, Math.min(offset, content.length));
  const from = content.lastIndexOf("\n", Math.max(0, safe - 1)) + 1;
  const newline = content.indexOf("\n", safe);
  const to = newline < 0 ? content.length : newline;
  return { from, to, text: content.slice(from, to) };
}

export function frontmatterEndOffset(content: string): number {
  const openingEnd = content.indexOf("\n");
  if (openingEnd < 0 || content.slice(0, openingEnd).replace(/\r$/, "") !== "---") return 0;
  let lineStart = openingEnd + 1;
  while (lineStart <= content.length) {
    const newline = content.indexOf("\n", lineStart);
    const lineEnd = newline < 0 ? content.length : newline;
    if (content.slice(lineStart, lineEnd).replace(/\r$/, "") === "---") {
      return newline < 0 ? lineEnd : newline + 1;
    }
    if (newline < 0) break;
    lineStart = newline + 1;
  }
  return 0;
}

export function isOffsetInsideFencedCode(content: string, offset: number): boolean {
  const safe = Math.max(0, Math.min(offset, content.length));
  const prefix = content.slice(0, safe);
  const lines = prefix.split("\n");
  let fence: { char: "`" | "~"; length: number } | null = null;
  for (const line of lines) {
    const match = line.match(/^\s*(`{3,}|~{3,})/);
    if (!match) continue;
    const token = match[1] ?? "";
    const char = token[0] as "`" | "~";
    if (!fence) {
      fence = { char, length: token.length };
    } else if (fence.char === char && token.length >= fence.length) {
      fence = null;
    }
  }
  return fence !== null;
}

function sourceRemovalRange(content: string, occurrence: ImageOccurrence): { from: number; to: number } {
  const line = lineBounds(content, occurrence.unitFrom);
  const before = content.slice(line.from, occurrence.unitFrom);
  const after = content.slice(occurrence.unitTo, line.to);
  if (!before.trim() && !after.trim()) {
    if (line.to < content.length) return { from: line.from, to: line.to + 1 };
    if (line.from > 0) return { from: line.from - 1, to: line.to };
    return { from: line.from, to: line.to };
  }
  let from = occurrence.unitFrom;
  let to = occurrence.unitTo;
  if (to < line.to && /[ \t]/.test(content[to] ?? "")) {
    while (to < line.to && /[ \t]/.test(content[to] ?? "")) to += 1;
  } else if (from > line.from && /[ \t]/.test(content[from - 1] ?? "")) {
    while (from > line.from && /[ \t]/.test(content[from - 1] ?? "")) from -= 1;
  }
  return { from, to };
}

export function buildImageMoveChanges(
  content: string,
  source: ImageOccurrence,
  targetOffset: number,
  placement: "line-before" | "line-after" | "image-before" | "image-after",
  targetImage?: ImageOccurrence | null,
): TextChange[] | null {
  const minimum = frontmatterEndOffset(content);
  if (targetOffset < minimum || isOffsetInsideFencedCode(content, targetOffset)) return null;
  const removal = sourceRemovalRange(content, source);
  const sourceText = source.unitRaw.trim();
  let insertAt = targetOffset;
  let insert = sourceText;

  if ((placement === "image-before" || placement === "image-after") && targetImage) {
    if (targetImage.unitFrom >= removal.from && targetImage.unitTo <= removal.to) return null;
    insertAt = placement === "image-before" ? targetImage.unitFrom : targetImage.unitTo;
    insert = placement === "image-before" ? `${sourceText} ` : ` ${sourceText}`;
  } else {
    const line = lineBounds(content, targetOffset);
    insertAt = placement === "line-before" ? line.from : line.to;
    insert = placement === "line-before" ? `${sourceText}\n` : `\n${sourceText}`;
  }

  if (insertAt >= removal.from && insertAt <= removal.to) return null;
  const changes: TextChange[] = [
    { from: removal.from, to: removal.to, insert: "" },
    { from: insertAt, to: insertAt, insert },
  ];
  return changes.sort((left, right) => left.from - right.from || left.to - right.to);
}

export function applyTextChanges(content: string, changes: TextChange[]): string {
  let result = content;
  for (const change of [...changes].sort((left, right) => right.from - left.from || right.to - left.to)) {
    result = result.slice(0, change.from) + change.insert + result.slice(change.to);
  }
  return result;
}

export function clampResize(
  width: number,
  height: number,
  maxWidth: number,
  minWidth = 60,
  minHeight = 40,
): { width: number; height: number } {
  const safeMax = Math.max(minWidth, maxWidth);
  const nextWidth = Math.max(minWidth, Math.min(Math.round(width), safeMax));
  const nextHeight = Math.max(minHeight, Math.round(height));
  return { width: nextWidth, height: nextHeight };
}
