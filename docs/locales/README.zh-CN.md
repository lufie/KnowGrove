# 言续

[返回 English README](https://github.com/lufie/KnowGrove/blob/main/README.md) · **简体中文** · [繁體中文](https://github.com/lufie/KnowGrove/blob/main/docs/locales/README.zh-TW.md) · [日本語](https://github.com/lufie/KnowGrove/blob/main/docs/locales/README.ja.md) · [한국어](https://github.com/lufie/KnowGrove/blob/main/docs/locales/README.ko.md) · [Deutsch](https://github.com/lufie/KnowGrove/blob/main/docs/locales/README.de.md) · [Français](https://github.com/lufie/KnowGrove/blob/main/docs/locales/README.fr.md) · [Español](https://github.com/lufie/KnowGrove/blob/main/docs/locales/README.es.md) · [Português (Brasil)](https://github.com/lufie/KnowGrove/blob/main/docs/locales/README.pt-BR.md) · [Русский](https://github.com/lufie/KnowGrove/blob/main/docs/locales/README.ru.md)

言续是一套本地优先的 Obsidian 知识工作流，面向“收集速度快于整理速度”的用户。它保留原始资料，提取有用结构，把内容连接到主题与证据，再沉淀成可复用的成果。

[在 Obsidian 中安装](https://community.obsidian.md/plugins/knowgrove) · 粘贴一条链接就能存成笔记，无需先配置 AI。

当前源码版本：`2.9.4`

完整逐字稿会在保留原词、数字和术语的前提下补全标点与自然段，并保留可校验的折叠原稿备份。旧笔记可运行“修复当前逐字稿标点”，只处理逐字稿，不改摘要、正文或时间轴；需当前选择的 AI 服务可用。

## 从资料到成果的一条工作流

| 收集 | 处理 | 组织 | 创作 |
| --- | --- | --- | --- |
| 保存文章、链接、本地音视频、录音与图片。 | 提取网页正文，把图片转成结构化 Markdown，转录音频与视频。 | 稍后阅读，管理属性，连接主题、评论、块引用与证据。 | 基于选定资料生成大纲、报告、长文和渠道版本。 |

Vault 始终是唯一事实源。言续不收集客户端遥测；只有你选择的本地工具或兼容模型服务才会处理相应内容。

## 主要能力

- **稍后阅读**：统一收集箱、未读/已读筛选，以及读到文末自动标记。
- **浏览器与手机剪藏**：收集网页、视频、链接和轻量语音笔记。
- **Mac 双击 Markdown**：在设置中启用此功能后，在后台安装打开器并尝试把 `.md`、`.markdown` 关联到 Obsidian，完成后系统回读验证；仅在 macOS 拒绝自动变更时提示一次确认，之后不会静默抢回用户主动选择的其他默认应用。
- **自动整理**：保留文章正文图片；视频优先使用字幕，没有字幕时再执行本地语音转录。
- **AI 图片转文字**：支持单张或整篇图片转换，把表格和结构化文字写在原图下方；后台展示真实阶段，可取消并定位处理结果。
- **类 Word 实时编辑**：标题、列表、任务、图片、代码块和表格保持排版编辑；删除选区空行时会保留并修复 GFM 表格边界，确保实时预览和阅读视图继续渲染。
- **快速且可恢复的剪藏**：浏览器任务进入耗时队列前先创建并回读可打开的最小 Markdown，后续 AI 或媒体处理在后台继续。
- **超长文档导航**：标题索引首尾始终可达，文件定位按钮保持可见，同时不接管正文滚动。
- **属性治理**：用“类型、状态、领域、主题”和可追溯来源事实组成一套精简规范；检查、预览并确认迁移时，不覆盖未知字段或用户正文。
- **主题与研究**：浏览全部主题、聚合相关资料，并组织领域、主题和研究课题。
- **评论与块引用**：评论选中文字，通过 Obsidian 原生块引用复用完整内容区块。
- **证据创作**：基于选定资料生成大纲、报告、长文和渠道版本。
- **安全附件清理**：只跟踪曾经被引用的附件，失去最后引用时先询问，再移入 Obsidian 回收站。
- **按范围重置**：在「设置 → 言续 → 重置插件数据」中预览并选择课题资料筛选、属性待复核、附件引用历史或插件设置与偏好。确认后先备份，再执行重置。全库附件检查发现历史失联附件时，可直接勾选并确认清理。

## 语言与数据

插件自动跟随 Obsidian 的界面语言。切换语言不会翻译或修改用户的笔记标题、路径、评论、领域、主题、属性值、frontmatter、Base 或 Markdown 正文。

## 安装

KnowGrove 已进入 Obsidian 社区插件目录，可在 **设置 → 第三方插件 → 浏览** 中搜索并安装。

手动安装：

1. 从最新 GitHub Release 下载 `main.js`、`manifest.json` 和 `styles.css`。
2. 放入 `<仓库>/.obsidian/plugins/knowgrove/`。
3. 重新加载 Obsidian，并在第三方插件中启用 KnowGrove。

不要复制其他用户的 `data.json`。

## 首次使用

1. 首次启用后，在阅读列表粘贴链接并保存。链接会写成本库的一篇笔记，无需配置 AI。
2. 点击「打开笔记」查看结果。之后从左侧「言续」就能找回。
3. 想总结或转文字时，再按该功能的提示连接服务或准备组件。

已有用户升级后沿用原有的入口、路径和设置。

## 隐私与安全

- Vault 始终是用户数据的最终来源。
- 已有属性和未知字段默认保留。
- 批量修改必须先预览、再确认。
- 插件不包含客户端遥测或使用分析。
- API Key 优先使用 Obsidian SecretStorage。
- 不绕过付费墙、登录限制、DRM 或平台权限。

完整说明见 [隐私政策](../../PRIVACY.md) 和 [安全说明](../../SECURITY.md)。

## 开发

```bash
pnpm install --frozen-lockfile
pnpm check
pnpm test
pnpm build
```

## 参与开源

- 如果言续对你有帮助，欢迎到 [GitHub 项目页](https://github.com/lufie/KnowGrove) 点个 Star。想推荐给朋友，可以直接分享 [Obsidian 安装页](https://community.obsidian.md/plugins/knowgrove)。
- 遇到问题，或有哪个步骤用起来不顺手？欢迎在 [GitHub Issues](https://github.com/lufie/KnowGrove/issues) 说说你当时想做什么。如果能附上复现步骤就更好了。
- 想做自己的版本，可以 [Fork 插件源码](https://github.com/lufie/KnowGrove/fork)。本地改好后，也欢迎提交 Pull Request，把翻译、修复或新功能贡献回来。[开发说明](https://github.com/lufie/KnowGrove#development)

## 许可证

[MIT](../../LICENSE)
