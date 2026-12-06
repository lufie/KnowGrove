import { buildKnowledgeThemeNote } from "./knowledge-cycle";
import type { KnowledgeThemeSummary } from "./types";

export const LEGACY_IMAGE_TEXT_QA = "_KnowGrove/验收/图片转文本-2.8.27";

// The original release fixtures contain synthetic examples. If a file differs,
// leave the whole folder in place so that user-added or edited assets stay safe.
export const LEGACY_IMAGE_TEXT_QA_HASHES: Record<string, string> = {
  "Markdown图片定位验收.md": "1e0e749673b34285c75753e1edc332690b2752f5e3cf865de8e056da3c218c8b",
  "assets/中文段落.png": "7634c5d6d25f706f95e17bfa9253be3e33aeed517c1e441a3d27e799311224fe",
  "assets/损坏图片-审查验收.png": "a5f7269e07642a5461d5972d27e8518e797dfd49818e829b8f81dbfe8ca3d66e",
  "assets/经营指标表格.png": "4586efc38e77cc22f6e2bcbb39c185eed162fb092f388a175e9abd917a04a4b6",
  "取消验收.md": "40586ca77b7b9ac102055527322be0eacb76195ef9e8fbfc79023f5f952ea732",
  "同一行双图审查验收.md": "9fa74c64756bcd517cce808fff79e1efe9716d37ffa27a6714236f96662c736e",
  "损坏图片失败详情验收.md": "8f657895081fac620012338cd38ac6705d90299d9c47beab30eefc0b4a875afc",
  "移除确认竞态验收.md": "2979d2919b167f0fd4789cf7bf4eab95879c3aa9918563d92938ce6fbe5864b4",
  "跨行同图审查验收.md": "ac930438b431ac72308b96a2d966490b43c2d3ff9d90d9c5ce5e115cd5644750",
  "重新生成回读验收.md": "66a4f8c029eba3a427fb5bdff01f606f64e0a2cc524dbee04b70c4ae8e4b8faa",
  "重跑与移除验收.md": "d5d8fffb89b7b852fc5ce5af88b2e0cfbc2b7541175ee2f1718b9c5b7632739c",
  "验收.md": "3c678c78f89d561d57dfd4266f507749de65d142f66554de70af3818e1b96709",
};

export interface WorkspaceResetArchive {
  path: string;
  folder: boolean;
  files: Array<{ path: string; sha256: string }>;
}

export interface WorkspaceResetPreview {
  archive: WorkspaceResetArchive[];
  rebuild: string[];
}

export function isUntouchedThemeWorkspace(
  content: string,
  metadata: Record<string, unknown>,
  theme: KnowledgeThemeSummary,
): boolean {
  const knownFields = new Set([
    "文件名", "类型", "状态", "领域", "主题名称", "固定主题", "研究课题",
    "当前阶段", "循环轮次", "创建时间", "knowgrove_topic_workspace",
  ]);
  if (!Object.keys(metadata).every((key) => knownFields.has(key))
    || metadata.knowgrove_topic_workspace !== true || metadata.类型 !== "主题空间"
    || metadata.状态 !== "进行中" || metadata.当前阶段 !== "P" || metadata.循环轮次 !== 1
    || (metadata.固定主题 !== undefined && metadata.固定主题 !== true)
    || (metadata.研究课题 !== undefined && (!Array.isArray(metadata.研究课题) || metadata.研究课题.length > 0))) return false;

  const lines = (note: string): string[] => note.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "")
    .replaceAll("![[_KnowGrove/主题空间/", "![[")
    .split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const current = lines(buildKnowledgeThemeNote(theme));
  const legacyOnly = new Set([
    "- 也可以从工作台的主题设置中直接添加自己的研究课题",
    "### 本次研究资料",
    `![[${theme.basePath.split("/").pop() ?? ""}#研究资料]]`,
    "主题设置中可以选择 1 篇或多篇资料。AI 只分析这里选中的资料，并在结论后保留来源链接。",
  ]);
  const actual = JSON.stringify(lines(content));
  return actual === JSON.stringify(current)
    || actual === JSON.stringify(current.filter((line) => !legacyOnly.has(line)));
}

function record(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}

function generatedPathFilter(value: unknown): boolean {
  const filePath = (expression: unknown): boolean => typeof expression === "string"
    && /^file\.path == "(?:[^"\\]|\\.)+"$/.test(expression);
  if (value === false || value === "false" || filePath(value)) return true;
  const group = record(value);
  return Boolean(group && Object.keys(group).length === 1 && Array.isArray(group.or)
    && group.or.length && group.or.every(filePath));
}

function sortedJson(value: unknown): string {
  return JSON.stringify(value, (_key, item: unknown) => {
    const object = record(item);
    return object ? Object.fromEntries(Object.keys(object).sort().map((name) => [name, object[name]])) : item;
  });
}

export function matchesGeneratedThemeBase(stored: unknown, generated: unknown): boolean {
  const base = record(stored);
  const expected = record(generated);
  if (!base || !expected || !Array.isArray(base.views) || !Array.isArray(expected.views)) return false;
  const version = record(base.formulas)?.knowgrove_topic_base;
  if (typeof version !== "string" || !['"0.7.0"', '"0.8.0"', '"1.2.0"'].includes(version)) return false;
  const views = base.views.map(record);
  if (views.some((view) => !view || !generatedPathFilter(view.filters))) return false;
  const shape = (view: Record<string, unknown> | undefined) => {
    if (!view) return undefined;
    const { filters: _filters, ...rest } = view;
    return rest;
  };
  const raw = { ...base, formulas: { ...record(base.formulas), knowgrove_topic_base: '"1.2.0"' }, views: views.map(shape) };
  const currentViews = expected.views.map(record);
  const wanted = version === '"0.7.0"' && views.length === currentViews.length - 1
    ? currentViews.filter((view) => view?.name !== "研究资料")
    : currentViews;
  return sortedJson(raw) === sortedJson({ ...expected, views: wanted.map(shape) });
}
