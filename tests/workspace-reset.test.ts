import assert from "node:assert/strict";
import test from "node:test";
import { buildKnowledgeThemeNote } from "../src/knowledge-cycle";
import { isUntouchedThemeWorkspace, matchesGeneratedThemeBase } from "../src/workspace-reset";
import type { KnowledgeThemeSummary } from "../src/types";

test("workspace cleanup requires an untouched theme template", () => {
  const theme = {
    name: "示例", domains: [], researchQuestions: [], basePath: "_KnowGrove/主题空间/示例.base",
  } as unknown as KnowledgeThemeSummary;
  const content = buildKnowledgeThemeNote(theme);
  const metadata = {
    knowgrove_topic_workspace: true, 类型: "主题空间", 状态: "进行中", 当前阶段: "P", 循环轮次: 1, 研究课题: [],
  };
  assert.equal(isUntouchedThemeWorkspace(content, metadata, theme), true);
  assert.equal(isUntouchedThemeWorkspace(content + "\n用户写下的结论。", metadata, theme), false);
  assert.equal(isUntouchedThemeWorkspace(content, { ...metadata, 自定义字段: "保留" }, theme), false);
  assert.equal(isUntouchedThemeWorkspace(content, { ...metadata, 研究课题: ["已有课题"] }, theme), false);
  assert.equal(isUntouchedThemeWorkspace(content, { ...metadata, 当前阶段: "S" }, theme), false);
});

test("Base cleanup allows stale generated paths and protects custom filters and views", () => {
  const generated = {
    filters: { and: ['file.ext == "md"'] },
    formulas: { knowgrove_topic_base: '"1.2.0"' },
    views: [{ name: "研究资料", type: "table", filters: "false", order: ["file.name"] }],
  };
  const stored = structuredClone(generated) as Record<string, unknown>;
  stored.views = [{ ...generated.views[0], filters: { or: ['file.path == "old/path.md"'] } }];
  assert.equal(matchesGeneratedThemeBase(stored, generated), true);
  stored.views = [{ ...generated.views[0], filters: 'file.hasTag("important")' }];
  assert.equal(matchesGeneratedThemeBase(stored, generated), false);
  stored.views = [{ ...generated.views[0], order: ["file.name", "自定义字段"] }];
  assert.equal(matchesGeneratedThemeBase(stored, generated), false);
});
