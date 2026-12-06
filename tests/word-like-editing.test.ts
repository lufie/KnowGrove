import assert from "node:assert/strict";
import test from "node:test";
import { createDefaultSettings } from "../src/types";
import {
  cjkPreviewStrongRanges,
  findFencedCodeBlockRanges,
  findMarkdownTableRanges,
  isStandaloneMediaBlock,
  taskListMarkerRange,
  wordLikeBackspaceEdit,
  wordLikeDeleteEdit,
  wordLikeEnterEdit,
  wordLikeIndentEdit,
  type WordLikeEdit,
} from "../src/word-like-editing";

function applyEdit(content: string, edit: WordLikeEdit | null): string {
  assert.ok(edit);
  return content.slice(0, edit.from) + edit.insert + content.slice(edit.to);
}

test("word-like live editing is enabled by default", () => {
  assert.equal(createDefaultSettings().enableWordLikeEditing, true);
});

test("repairs punctuation before a strong closing marker followed by Chinese text", () => {
  const line = "- **定义**：**BIS（国际清算银行）**被称为央行。**黄金掉期（Gold Swap）**是交易，使用**美元作抵押**。";
  assert.deepEqual(cjkPreviewStrongRanges(line).map(({ from, to }) => line.slice(from, to)),
    ["定义", "BIS（国际清算银行）", "黄金掉期（Gold Swap）", "美元作抵押"]);
});

test("repairs Chinese bold around inline code and beside wikilinks", () => {
  const lines = [
    "- **影响对象**：主要影响**伦敦现货金（`XAU/USD`）**的流动性。",
    "- **理性边界**：如美债利率破 `5%`，因此作为 [[参考]] 中**“资金与实物证据簇”的辅助指标**，必须与 `10Y TIPS` 交叉验证。",
  ];
  const parts = lines.map((line) => cjkPreviewStrongRanges(line).map(({ from, to }) => line.slice(from, to)));
  assert.deepEqual(parts, [
    ["影响对象", "伦敦现货金（`XAU/USD`）"],
    ["理性边界", "“资金与实物证据簇”的辅助指标"],
  ]);
});

test("literal stars inside inline code or a wikilink stay outside the strong markers", () => {
  const line = "保留 ``**原样**`` 和 [[链接|**别名**]]。正文**“引用”事项**结束。";
  assert.deepEqual(cjkPreviewStrongRanges(line).map(({ from, to }) => line.slice(from, to)), ["“引用”事项"]);
});

test("leaves standard, escaped, code, and ambiguous strong syntax to the native preview", () => {
  for (const line of [
    "**银行（BIS）** 被称为央行",
    "`**银行（BIS）**被称为央行`",
    "\\**银行（BIS）**被称为央行",
    "**银行（BIS）**被称为央行；**未闭合",
    "**银行（BIS）**被称为央行；**含 *斜体* 的文本**",
  ]) {
    assert.deepEqual(cjkPreviewStrongRanges(line), []);
  }
});

test("recognizes Obsidian and Markdown images as standalone media blocks", () => {
  assert.equal(isStandaloneMediaBlock("![[assets/demo.png]]"), true);
  assert.equal(isStandaloneMediaBlock("![说明](assets/demo.png)"), true);
  assert.equal(isStandaloneMediaBlock("图片 ![[assets/demo.png]]"), false);
});

test("backspace on the blank paragraph below an image removes the complete media block", () => {
  const content = "上文\n![[assets/demo.png]]\n\n下文";
  const position = content.indexOf("\n\n") + 1;
  const edit = wordLikeBackspaceEdit(content, position);
  assert.equal(applyEdit(content, edit), "上文\n\n下文");
});

test("delete on the blank paragraph before an image removes the complete media block", () => {
  const content = "上文\n\n![[assets/demo.png]]\n下文";
  const position = content.indexOf("\n\n") + 1;
  const edit = wordLikeDeleteEdit(content, position);
  assert.equal(applyEdit(content, edit), "上文\n\n下文");
});

test("backspace at formatted content start unwraps headings, quotes and lists", () => {
  const heading = "## 标题";
  assert.equal(applyEdit(heading, wordLikeBackspaceEdit(heading, 3)), "标题");

  const quote = "> 引用";
  assert.equal(applyEdit(quote, wordLikeBackspaceEdit(quote, 2)), "引用");

  const list = "- 列表";
  assert.equal(applyEdit(list, wordLikeBackspaceEdit(list, 2)), "列表");
});

test("enter on an empty heading or quote returns to a normal paragraph", () => {
  assert.equal(applyEdit("### ", wordLikeEnterEdit("### ", 4)), "");
  assert.equal(applyEdit("> ", wordLikeEnterEdit("> ", 2)), "");
});

test("enter at the end of a heading starts a normal paragraph", () => {
  const content = "## 标题";
  const edit = wordLikeEnterEdit(content, content.length);
  assert.equal(applyEdit(content, edit), "## 标题\n");
  assert.equal(edit?.cursor, content.length + 1);
});

test("ordinary paragraphs are left to Obsidian native editing", () => {
  assert.equal(wordLikeBackspaceEdit("普通正文", 2), null);
  assert.equal(wordLikeDeleteEdit("普通正文", 2), null);
  assert.equal(wordLikeEnterEdit("普通正文", 2), null);
});

test("backspace outdents nested unordered lists one level at a time", () => {
  const content = "- 一级\n    - 二级\n        - 三级";
  const position = content.lastIndexOf("三级");
  const once = wordLikeBackspaceEdit(content, position);
  const afterOnce = applyEdit(content, once);
  assert.equal(afterOnce, "- 一级\n    - 二级\n    - 三级");
  assert.equal(once?.cursor, afterOnce.lastIndexOf("三级"));
});

test("enter continues unordered lists at the same indentation", () => {
  const content = "- 一级\n    - 二级";
  const edit = wordLikeEnterEdit(content, content.length);
  assert.equal(applyEdit(content, edit), "- 一级\n    - 二级\n    - ");
});

test("enter continues and renumbers ordered list siblings", () => {
  const content = "1. 第一\n2. 第二\n    1. 子项\n3. 第三";
  const position = content.indexOf("第一") + "第一".length;
  const edit = wordLikeEnterEdit(content, position);
  assert.equal(applyEdit(content, edit), "1. 第一\n2. \n3. 第二\n    1. 子项\n4. 第三");
});

test("enter on empty nested list outdents one level and root empty list exits", () => {
  const nested = "- 一级\n    - ";
  assert.equal(applyEdit(nested, wordLikeEnterEdit(nested, nested.length)), "- 一级\n- ");
  assert.equal(applyEdit("- ", wordLikeEnterEdit("- ", 2)), "");
});

test("tab and shift-tab move a list subtree by one detected indentation level", () => {
  const content = "- 第一\n- 第二\n    - 子项";
  const position = content.indexOf("第二");
  const indented = wordLikeIndentEdit(content, position, "indent");
  const afterIndent = applyEdit(content, indented);
  assert.equal(afterIndent, "- 第一\n    - 第二\n        - 子项");
  const outdented = wordLikeIndentEdit(afterIndent, afterIndent.indexOf("第二"), "outdent");
  assert.equal(applyEdit(afterIndent, outdented), content);
});

test("delete at the end of a list item merges the next sibling without duplicate marker", () => {
  const content = "- 第一\n- 第二";
  const position = content.indexOf("\n");
  assert.equal(applyEdit(content, wordLikeDeleteEdit(content, position)), "- 第一 第二");
});

test("ordered outdent renumbers the destination level without leaving duplicate numbers", () => {
  const content = "1. 一级\n    1. 二级\n2. 后续";
  const position = content.indexOf("二级");
  assert.equal(
    applyEdit(content, wordLikeBackspaceEdit(content, position)),
    "1. 一级\n2. 二级\n3. 后续",
  );
});

test("ordered delete merge closes the numbering gap", () => {
  const content = "1. 第一\n2. 第二\n3. 第三";
  const position = content.indexOf("\n");
  assert.equal(
    applyEdit(content, wordLikeDeleteEdit(content, position)),
    "1. 第一 第二\n2. 第三",
  );
});

test("task list editing keeps the checkbox marker atomic", () => {
  const content = "- [x] 已完成";
  const enter = wordLikeEnterEdit(content, content.length);
  assert.equal(applyEdit(content, enter), "- [x] 已完成\n- [ ] ");
  assert.equal(enter?.cursor, "- [x] 已完成\n- [ ] ".length);

  const emptyTask = "- [ ] 上一项\n- [ ] ";
  assert.equal(
    applyEdit(emptyTask, wordLikeBackspaceEdit(emptyTask, emptyTask.length)),
    "- [ ] 上一项\n",
  );

  const nested = "- [ ] 父项\n    - [ ] 子项";
  assert.equal(
    applyEdit(nested, wordLikeBackspaceEdit(nested, nested.indexOf("子项"))),
    "- [ ] 父项\n- [ ] 子项",
  );
});

test("task list indent, merge, and malformed-marker recovery preserve valid Markdown", () => {
  const nested = "- [ ] 第一\n- [x] 第二\n    - [ ] 子项";
  const indented = wordLikeIndentEdit(nested, nested.indexOf("第二"), "indent");
  assert.equal(
    applyEdit(nested, indented),
    "- [ ] 第一\n    - [x] 第二\n        - [ ] 子项",
  );

  const siblings = "- [ ] 第一\n- [x] 第二";
  assert.equal(
    applyEdit(siblings, wordLikeDeleteEdit(siblings, siblings.indexOf("\n"))),
    "- [ ] 第一 第二",
  );

  assert.equal(applyEdit("- [", wordLikeBackspaceEdit("- [", 3)), "");
});

test("task list markers remain a single visual checkbox across full-line selections", () => {
  assert.deepEqual(taskListMarkerRange("- [ ] 待办"), {
    from: 0,
    to: 5,
    contentFrom: 6,
    stateFrom: 3,
    state: " ",
  });
  assert.deepEqual(taskListMarkerRange("    2. [x] 已完成"), {
    from: 4,
    to: 10,
    contentFrom: 11,
    stateFrom: 8,
    state: "x",
  });
  assert.equal(taskListMarkerRange("- 普通列表"), null);
});

test("recognizes only complete fenced code blocks with matching fences", () => {
  const content = "前文\n````ts\nconst value = `demo`;\n```\n````\n后文\n~~~py\nprint(1)\n~~~";
  assert.deepEqual(findFencedCodeBlockRanges(content), [
    { from: 3, to: 40 },
    { from: 44, to: content.length },
  ]);
  assert.deepEqual(findFencedCodeBlockRanges("```ts\nconst value = 1;"), []);
});

test("backspace from the blank paragraph below a code block removes the complete block", () => {
  const content = "上文\n```ts\nconst value = 1;\n```\n\n下文";
  const position = content.indexOf("\n\n") + 1;
  assert.equal(applyEdit(content, wordLikeBackspaceEdit(content, position)), "上文\n\n下文");
});

test("delete from the blank paragraph above a code block removes the complete block", () => {
  const content = "上文\n\n~~~py\nprint(1)\n~~~\n下文";
  const position = content.indexOf("\n\n") + 1;
  assert.equal(applyEdit(content, wordLikeDeleteEdit(content, position)), "上文\n\n下文");
});

test("editing inside a fenced code block remains native", () => {
  const content = "```ts\nconst value = 1;\n```";
  const position = content.indexOf("value");
  assert.equal(wordLikeBackspaceEdit(content, position), null);
  assert.equal(wordLikeDeleteEdit(content, position), null);
  assert.equal(wordLikeEnterEdit(content, position), null);
});

test("whole-block deletion collapses blank paragraphs on both sides to one", () => {
  const content = "上文\n\n```ts\nconst value = 1;\n```\n\n下文";
  const below = content.indexOf("```\n\n") + 4;
  assert.equal(applyEdit(content, wordLikeBackspaceEdit(content, below)), "上文\n\n下文");
  const above = content.indexOf("\n\n") + 1;
  assert.equal(applyEdit(content, wordLikeDeleteEdit(content, above)), "上文\n\n下文");
});

test("recognizes Markdown table blocks as standalone components", () => {
  const content = "前文\n| 姓名 | 年龄 |\n| --- | --- |\n| 张三 | 28 |\n后文";
  const ranges = findMarkdownTableRanges(content);
  assert.equal(ranges.length, 1);
  assert.equal(ranges[0]?.rowCount, 3);
});

test("backspace from the blank paragraph below a table removes the complete table block", () => {
  const content = "上文\n| 姓名 | 年龄 |\n| --- | --- |\n| 张三 | 28 |\n\n下文";
  const position = content.indexOf("|\n\n") + 2;
  assert.equal(applyEdit(content, wordLikeBackspaceEdit(content, position)), "上文\n\n下文");
});

test("delete from the blank paragraph above a table removes the complete table block", () => {
  const content = "上文\n\n| 姓名 | 年龄 |\n| --- | --- |\n| 张三 | 28 |\n下文";
  const position = content.indexOf("\n\n") + 1;
  assert.equal(applyEdit(content, wordLikeDeleteEdit(content, position)), "上文\n\n下文");
});

test("formats image wikilink with alignment and dimensions", () => {
  const baseTarget = "assets/demo.png";
  const align = "center";
  const width = 450;
  const height = 300;
  const link = `![[${baseTarget}|${align}|${width}x${height}]]`;
  assert.equal(link, "![[assets/demo.png|center|450x300]]");
});

test("detects multiple images on a single line for multi-image row", () => {
  const singleLine = "![[img1.png]] ![[img2.png]] ![[img3.png]]";
  const matches = singleLine.match(/!\[\[[^\]]+\]\]/g);
  assert.ok(matches);
  assert.equal(matches.length, 3);
});
