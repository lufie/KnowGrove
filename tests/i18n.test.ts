import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { imageTextConfirmationTranslation } from "../src/image-text-confirmation-copy";
import {
  formatImageTextElapsedLabel,
  formatImageTextTaskCounts,
  formatKnowGroveText,
  isKnowGroveUiElement,
  KNOWGROVE_UI_ROOT_SELECTOR,
  knowGroveDisplayName,
  knownEnglishTranslation,
  normalizeKnowGroveLocale,
  SUPPORTED_LOCALES,
  translateKnowGroveText,
} from "../src/i18n";

function elementWithClosest(match: string | null): Element {
  return { closest: () => match ? ({ className: match } as unknown as Element) : null } as unknown as Element;
}

test("locale normalization follows Obsidian language variants and falls back to English", () => {
  assert.equal(normalizeKnowGroveLocale("zh"), "zh-CN");
  assert.equal(normalizeKnowGroveLocale("zh-Hant"), "zh-TW");
  for (const language of ["zh-Hant-TW", "zh_Hant_HK", "zh-MO"]) {
    assert.equal(normalizeKnowGroveLocale(language), "zh-TW", language);
  }
  assert.equal(normalizeKnowGroveLocale("zh-Hans-HK"), "zh-CN");
  assert.equal(normalizeKnowGroveLocale("pt-PT"), "pt-BR");
  assert.equal(normalizeKnowGroveLocale("it"), "en");
});

test("brand name follows Obsidian UI language without changing stable identifiers", () => {
  for (const locale of ["zh-CN", "zh-TW", "zh-HK", "zh_Hans"] as const) {
    assert.equal(knowGroveDisplayName(normalizeKnowGroveLocale(locale)), "言续");
  }
  for (const locale of ["en-US", "ja-JP", "", "invalid"] as const) {
    assert.equal(knowGroveDisplayName(normalizeKnowGroveLocale(locale)), "KnowGrove");
  }
  assert.equal(translateKnowGroveText("言续", "zh-TW"), "言续");
  assert.equal(translateKnowGroveText("言续", "en"), "KnowGrove");
  assert.equal(translateKnowGroveText("连接 KnowGrove 与言序", "zh-CN"), "连接 言续 与言续");
  assert.equal(translateKnowGroveText("连接 言续 与言序", "en"), "连接 KnowGrove 与KnowGrove");
});

test("localized UI uses native labels and English fallback for untranslated details", () => {
  assert.equal(translateKnowGroveText("阅读列表", "ja"), "リーディングリスト");
  assert.equal(translateKnowGroveText("增强功能", "de"), "Erweiterungen");
  assert.equal(
    translateKnowGroveText("默认显示 8 篇，可设置为 3–20 篇。", "fr"),
    "Shows 8 notes by default. Choose between 3 and 20.",
  );
  assert.equal(translateKnowGroveText("14 篇", "es"), "14 notas");
  assert.equal(knownEnglishTranslation("模型选择"), "Model provider");
  assert.equal(translateKnowGroveText("删除选中内容的空行", "en"), "Remove blank lines from selection");
  assert.equal(translateKnowGroveText("删除选中内容的空行", "zh-TW"), "刪除所選內容的空行");
  assert.equal(translateKnowGroveText("转换本文全部图片", "en"), "Convert all images in this note");
  assert.equal(translateKnowGroveText("AI 图片转文字", "ja"), "AI画像をテキスト化");
  assert.equal(formatImageTextElapsedLabel("1:05", "zh-TW"), "已耗時 1:05");
  assert.equal(formatImageTextElapsedLabel("1:05", "en"), "Elapsed 1:05");
  assert.equal(
    formatImageTextTaskCounts(2, 4, 1, 0, 1, "ja"),
    "2/4 枚目 · 完了 1 · スキップ 0 · 失敗 1",
  );
  assert.equal(
    formatImageTextTaskCounts(2, 4, 1, 0, 1, "en"),
    "Image 2/4 · Completed 1 · Skipped 0 · Failed 1",
  );
});

test("Russian counts in reading and topic lists use the correct plural form", () => {
  const counts = [
    [1, "заметка", "тема"],
    [2, "заметки", "темы"],
    [5, "заметок", "тем"],
    [11, "заметок", "тем"],
    [21, "заметка", "тема"],
    [22, "заметки", "темы"],
  ] as const;
  for (const [count, notes, topics] of counts) {
    assert.equal(translateKnowGroveText(`${count} 篇`, "ru"), `${count} ${notes}`);
    assert.equal(translateKnowGroveText(`${count} 个主题`, "ru"), `${count} ${topics}`);
  }
});

test("user content without a catalog entry is never machine-translated", () => {
  assert.equal(translateKnowGroveText("我的金融研究", "en"), "我的金融研究");
});

test("automatic localization recognizes plugin-owned roots and excludes Obsidian content surfaces", () => {
  assert.equal(isKnowGroveUiElement(elementWithClosest("knowgrove-settings")), true);
  assert.equal(isKnowGroveUiElement(elementWithClosest(null)), false);
  assert.match(KNOWGROVE_UI_ROOT_SELECTOR, /\.knowgrove-settings/);
  assert.doesNotMatch(KNOWGROVE_UI_ROOT_SELECTOR, /markdown|workspace|document/);

  const source = readFileSync("src/i18n.ts", "utf8");
  assert.doesNotMatch(source, /localizeKnowGroveElement\(document\.body/);
  assert.match(source, /observer\.observe\(root, \{ subtree: true, childList: true, characterData: true \}\)/);
});

test("every static settings label, description, placeholder, button, and notice has an English baseline", () => {
  const source = readFileSync("src/settings.ts", "utf8");
  const patterns = [
    /\.set(?:Name|Desc|ButtonText|Placeholder|Tooltip)\(\s*"([^"]*[\u4e00-\u9fff][^"]*)"/g,
    /createEl\([^\n]*?text:\s*"([^"]*[\u4e00-\u9fff][^"]*)"/g,
    /new Notice\(\s*"([^"]*[\u4e00-\u9fff][^"]*)"/g,
  ];
  const phrases = new Set<string>();
  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) phrases.add(match[1]!);
  }
  const missing = Array.from(phrases).filter((phrase) => !knownEnglishTranslation(phrase));
  assert.deepEqual(missing, []);
});

test("settings module titles and descriptions have translations across supported locales", () => {
  const settings = readFileSync("src/settings.ts", "utf8");
  const modules = Array.from(settings.matchAll(
    /this\.renderSettingsModule\(\s*containerEl,\s*"[^"]+",\s*"\d+",\s*"([^"]+)",\s*"([^"]+)"/g,
  ));
  assert.equal(modules.length, 5);
  for (const [, title, description] of modules) {
    for (const phrase of [title!, description!]) {
      const english = knownEnglishTranslation(phrase);
      assert.ok(english, phrase);
      for (const locale of SUPPORTED_LOCALES) {
        if (locale === "en" || locale === "zh-CN") continue;
        assert.notEqual(translateKnowGroveText(phrase, locale), english, `${locale}: ${phrase}`);
      }
    }
  }
});

test("the first-save journey and on-demand setup have native instructions for each supported language", () => {
  const uiText = [
    "言续设置",
    "把想稍后读的链接存进 Obsidian",
    "粘贴网页链接，每行一条",
    "请粘贴以 http:// 或 https:// 开头的链接。",
    "保存链接可直接使用。总结或转文字时会引导你连接所需服务。",
    "提取的来源内容会交给所选服务生成摘要。",
    "选择支持图片输入的服务，然后确认要转换的图片。",
    "音视频在本机转录，转录文本会交给所选服务整理。",
    "本机需要转录组件才能处理这个文件。",
    "默认连接本机 Ollama。使用其他服务时，可展开自定义连接填写地址。",
    "服务未返回模型列表，请填写模型 ID 后重新检查。",
    "连接信息已更改，请重新检查。",
    "来源：远程图片（图片内容将发送给所选模型）",
    "来源：Vault 本地图片（图片内容将发送给所选模型）",
    "识别结果会写入或更新在这张图片下方。",
    "发送范围：逐张发送图片本身与固定识别指令，不发送整篇笔记",
    "处理方式：按文档顺序串行执行；失败项会跳过，已完成结果立即保留",
  ];
  for (const source of uiText) {
    const english = translateKnowGroveText(source, "en");
    assert.notEqual(english, source, source);
    for (const locale of SUPPORTED_LOCALES) {
      if (locale === "en" || locale === "zh-CN") continue;
      const result = translateKnowGroveText(source, locale);
      assert.notEqual(result, english, `${locale}: ${source}`);
      assert.notEqual(result, source, `${locale}: ${source}`);
    }
  }
});

test("community links and sharing feedback use the current UI language", () => {
  const invitation = "如果言续对你有帮助，欢迎在 GitHub 上点个 Star。";
  const labels = [
    "参与开源", invitation, "GitHub 项目", "反馈问题或建议", "参与开发",
    "复制安装链接", "已复制安装链接", "打开安装页面",
  ];
  for (const locale of SUPPORTED_LOCALES) {
    for (const label of labels) {
      const english = knownEnglishTranslation(label);
      assert.ok(english, label);
      const translation = translateKnowGroveText(label, locale);
      if (locale !== "zh-CN") assert.notEqual(translation, label, `${locale}: ${label}`);
      if (locale !== "en") assert.notEqual(translation, english, `${locale}: ${label}`);
    }
    assert.ok(translateKnowGroveText(invitation, locale).includes(knowGroveDisplayName(locale)), locale);
  }
});

test("reading card actions localize their instructions while preserving the note name verbatim", () => {
  const name = "言续 $& {name} / 読書  1";
  const templates = ["打开 {name}", "标记 {name} 为已读", "已读：{name}，点击标记为未读", "更多：{name}", "无法为文件生成唯一名称：{name}"];
  for (const locale of SUPPORTED_LOCALES) {
    for (const template of templates) {
      const result = formatKnowGroveText(template, { name }, locale);
      assert.equal(result.split(name).length, 2, `${locale}: ${template}`);
      if (locale === "zh-CN") assert.equal(result, template.replace("{name}", () => name));
      if (locale !== "zh-CN" && locale !== "zh-TW") {
        assert.notEqual(result, template.replace("{name}", () => name), locale);
      }
    }
  }
});

test("image consent templates preserve every filename, model and local or remote count", () => {
  const values = { model: "模型 $& {file}", file: "言续/{model} $'.png", total: "137", local: "108", remote: "29" };
  const templates = ["模型：{model}", "图片：{file}", "图片：{total} 张（本地 {local}，远程 {remote}）"];
  const countTemplate = templates[2]!;
  for (const locale of SUPPORTED_LOCALES) {
    for (const template of templates) {
      const translation = locale === "zh-CN" ? template : imageTextConfirmationTranslation(template, locale);
      assert.ok(translation, `${locale}: ${template}`);
      assert.deepEqual(translation.match(/\{\w+\}/g)?.sort(), template.match(/\{\w+\}/g)?.sort());
      const formatted = formatKnowGroveText(template, values, locale);
      const expected = translation.replace(/\{(\w+)\}/g, (_, key: keyof typeof values) => values[key]);
      assert.equal(formatted, expected);
    }
    const counts = formatKnowGroveText(countTemplate, values, locale);
    for (const number of [values.total, values.local, values.remote]) assert.ok(counts.includes(number));
    const remote = translateKnowGroveText("来源：远程图片（图片内容将发送给所选模型）", locale);
    const local = translateKnowGroveText("来源：Vault 本地图片（图片内容将发送给所选模型）", locale);
    assert.notEqual(remote, local, locale);
  }
});

test("primary workflows use native labels in every supported non-Chinese locale", () => {
  for (const locale of ["ja", "ko", "de", "fr", "es", "pt-BR", "ru"] as const) {
    assert.notEqual(translateKnowGroveText("阅读列表", locale), "阅读列表");
    assert.notEqual(translateKnowGroveText("主题列表", locale), "主题列表");
    assert.notEqual(translateKnowGroveText("知识工作台", locale), "知识工作台");
  }
});

test("document anchor locate action has a native accessible label in every locale", () => {
  const sourceLabel = "在文件列表中定位此文档";
  for (const locale of SUPPORTED_LOCALES) {
    const label = translateKnowGroveText(sourceLabel, locale);
    assert.ok(label.length > 0);
    if (locale !== "zh-CN" && locale !== "zh-TW") {
      assert.notEqual(label, sourceLabel, `${locale} should not expose the untranslated Chinese label`);
    }
  }
});

test("image-to-text progress and recovery controls have native labels in every locale", () => {
  const labels = [
    "图片转文字后台任务",
    "正在安全停止当前图片…",
    "正在调用模型识别",
    "正在写入图片下方",
    "正在回读验证结果",
    "定位转换位置",
    "转到后台",
  ];
  for (const locale of ["ja", "ko", "de", "fr", "es", "pt-BR", "ru"] as const) {
    for (const sourceLabel of labels) {
      const label = translateKnowGroveText(sourceLabel, locale);
      assert.ok(label.length > 0);
      assert.notEqual(label, sourceLabel, `${locale} should not expose the untranslated Chinese label`);
      assert.notEqual(label, knownEnglishTranslation(sourceLabel), `${locale} should not fall back to English`);
    }
  }
});

test("inherited object property names are never interpreted as UI translations", () => {
  for (const label of ["constructor", "toString", "__proto__"]) {
    assert.equal(knownEnglishTranslation(label), undefined);
    for (const locale of SUPPORTED_LOCALES) {
      assert.equal(translateKnowGroveText(label, locale), label);
      assert.equal(imageTextConfirmationTranslation(label, locale), undefined);
    }
  }
});
