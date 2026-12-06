# KnowGrove

> Turn articles, images, recordings, videos, and notes into searchable, connected knowledge—without giving up control of your vault.

[简体中文](https://github.com/lufie/KnowGrove/blob/main/docs/locales/README.zh-CN.md) · [繁體中文](https://github.com/lufie/KnowGrove/blob/main/docs/locales/README.zh-TW.md) · **English** · [日本語](https://github.com/lufie/KnowGrove/blob/main/docs/locales/README.ja.md) · [한국어](https://github.com/lufie/KnowGrove/blob/main/docs/locales/README.ko.md) · [Deutsch](https://github.com/lufie/KnowGrove/blob/main/docs/locales/README.de.md) · [Français](https://github.com/lufie/KnowGrove/blob/main/docs/locales/README.fr.md) · [Español](https://github.com/lufie/KnowGrove/blob/main/docs/locales/README.es.md) · [Português (Brasil)](https://github.com/lufie/KnowGrove/blob/main/docs/locales/README.pt-BR.md) · [Русский](https://github.com/lufie/KnowGrove/blob/main/docs/locales/README.ru.md)

KnowGrove (言续 in Chinese) is a local-first knowledge workflow for people who collect more than they can organize. It keeps the original material in your Obsidian vault, helps extract useful structure, connects it to topics and evidence, and turns it into work you can reuse.

[Install in Obsidian](https://community.obsidian.md/plugins/knowgrove) · Paste a link to save it as a note. No AI setup needed.

Current source version: `2.9.4`. Obsidian community updates follow the matching GitHub release.

## One workflow from source to output

| Capture | Process | Organize | Create |
| --- | --- | --- | --- |
| Save articles, links, local audio/video, recordings, and images. | Extract article content, convert images to structured Markdown, and transcribe audio/video. | Read later, manage properties, connect topics, comments, block references, and evidence. | Build outlines, reports, long-form drafts, and channel-ready versions from selected sources. |

Your vault remains the source of truth. KnowGrove has no client telemetry; AI work runs only through the local tools or compatible providers you choose.

## What KnowGrove does

- **Read it later:** collect notes in one inbox, switch between unread and read, and optionally mark a note as read when you reach the end.
- **Browser and mobile capture:** send articles, videos, links, and lightweight voice notes to your vault.
- **Mac link capture and recording:** save one or many links as individual notes, record audio into crash-recoverable local segments, or drop existing local audio and video files into the recorder workspace for background transcription and processing; every saved result includes a direct note shortcut.
- **Open external Markdown on Mac:** optional for new installations, with a configurable vault import folder. When the opener is enabled, KnowGrove installs its Mac opener in the background, attempts the `.md` and `.markdown` association, and verifies the result without delaying plugin startup. If macOS requires confirmation, one localized action opens the exact Finder flow. Later user-selected defaults are never silently reclaimed. External sources move to Trash only after the vault copy is verified; vault files are never removed by this setting.
- **Content processing:** preserve article images, prefer video subtitles, and fall back to local audio transcription when subtitles are unavailable. Audio and video transcripts keep the language actually spoken, while generated summaries and analysis follow the local system language.
- **Readable full transcripts:** restore missing punctuation and natural paragraphs with strict original-word verification and a folded original-text backup. Use **Repair current transcript punctuation** for an existing note; other sections and concurrent edits remain protected. A working selected AI provider is required.
- Recording, local audio/video imports, standalone media links, saved-raw retries and newly collected web-page embedded media share the same automatic readability stage. Ordinary article prose is not rewritten; legacy unmarked embedded items require recapture rather than guessed editing.
- **AI image to text:** convert one image or every image in a note through a confirmed multimodal provider, keep tables and document structure as Markdown below the source image, continue with truthful background progress, cancel safely, and locate the current or completed result.
- **Word-like Live Preview:** edit headings, lists, tasks, media, code blocks, and tables without exposing avoidable Markdown markers. Removing selected blank lines preserves or repairs the structural spacing around GFM tables, including image-to-text blocks, so tables keep rendering in Live Preview and Reading View.
- **Fast, recoverable capture:** browser captures create and read back an openable minimal Markdown note before entering the processing queue; long AI or media work continues in the background without delaying the initial handoff.
- **Long-document navigation:** an overflow-safe heading rail keeps the first and last headings reachable and the file-location action visible without taking over document scrolling.
- **Property management:** keep notes on one compact property standard—type, lifecycle status, domain, topic, and traceable source facts—then audit, preview, and confirm migrations without overwriting unknown fields or user content.
- **Topics and research:** browse all topics, find related source notes, and organize domains, topics, and research questions.
- **Comments and block references:** comment on selected text and reuse a complete source block through native Obsidian block embeds.
- **Evidence-based creation:** turn selected source material into outlines, reports, long-form drafts, and channel-specific versions.
- **Safe attachment cleanup:** track attachments that were previously referenced and ask before moving an orphaned file to the Obsidian trash.
- **Scoped reset:** preview and reset research screening, pending property reviews, attachment history, or preferences in KnowGrove settings. The plugin saves a backup first. If a vault-wide attachment check finds historical orphans, you can select which files to move to the trash from the same check.

## Language support

KnowGrove follows the language selected in Obsidian. It supports Simplified Chinese, Traditional Chinese, English, Japanese, Korean, German, French, Spanish, Brazilian Portuguese, and Russian.

User content is never translated. Note titles, paths, comments, domains, topics, property values, frontmatter, Base files, and Markdown content stay exactly as stored in the vault. Text that has not yet completed native-language review falls back to English instead of Chinese.

## Installation

### Community plugins

KnowGrove is available in the Obsidian community directory:

1. Open **Settings → Community plugins** in Obsidian.
2. Select **Browse**, search for **KnowGrove**, and choose **Install**.
3. Enable KnowGrove. On first use, the reading list opens so you can save a link.

### Manual installation

1. Download `main.js`, `manifest.json`, and `styles.css` from the latest GitHub Release.
2. Create `<vault>/.obsidian/plugins/knowgrove/`.
3. Copy the three files into that folder.
4. Reload Obsidian and enable **KnowGrove** under Community plugins.

Never copy another user's `data.json` into your vault.

## Save your first link

1. Enable KnowGrove. The reading list opens. Paste a link and save it to your vault.
2. Open the saved note from the confirmation. To find it again, click **KnowGrove** in the left ribbon.
3. When you want a summary or transcription, choose that action and follow its setup steps. Saving links works offline without an AI account.

Existing vaults keep their configured tools, folders, and ribbon actions after upgrading.

KnowGrove prefers compatible tools already installed on the computer. Missing signed runtime components can be installed for macOS Apple Silicon, macOS Intel, and Windows x64. Desktop-only processing features are guarded so the plugin can still load on mobile.

## Browser capture

The browser extension submits the current page to the local KnowGrove receiver:

```text
Chrome / Safari
  → KnowGrove local receiver
  → article extraction or subtitle / local transcription
  → the AI provider selected by the user
  → Obsidian vault
```

The local receiver listens only on `127.0.0.1:47831` and requires confirmation in Obsidian before pairing. The companion browser extension is distributed and versioned separately; its closed-source implementation is maintained outside this public Obsidian plugin repository.

## Privacy and safety

- The vault remains the source of truth.
- Existing note values and unknown properties are preserved by default.
- Batch property changes require preview and confirmation.
- The plugin has no client telemetry or usage analytics.
- API keys use Obsidian SecretStorage when available.
- Local CLIs run without a shell and in isolated temporary directories.
- Local process execution is limited to the provider or media tools selected by the user; executable arguments are passed directly rather than through a command shell.
- Direct filesystem access is limited to user-selected external media, external Markdown explicitly opened with the optional Mac opener, and KnowGrove runtime files outside the vault. Normal note writes use Obsidian's Vault APIs.
- Whole-vault enumeration is reserved for explicit property, topic, or attachment checks. Attachment checks do not rebuild the vault index at startup.
- Clipboard access occurs only after a user clicks a copy action.
- KnowGrove does not bypass paywalls, login restrictions, DRM, or platform permissions.
- The separately distributed browser extension and desktop application are closed-source companion products. This public release mirror contains the complete reviewed source for each published Obsidian Plugin version and its local bridge contract, but not those companion implementations or the private total PRD.
- Attachment cleanup moves confirmed candidates to the Obsidian trash; it does not permanently delete them.

See [PRIVACY.md](PRIVACY.md) and [SECURITY.md](SECURITY.md) for the complete boundaries.

## Development

```bash
pnpm install --frozen-lockfile
pnpm check
pnpm test
pnpm build
```

The production build creates `main.js` in the repository root. Release tags must match `manifest.json` exactly and must not use a `v` prefix.

## Release status

Find the latest published version in [GitHub Releases](https://github.com/lufie/KnowGrove/releases/latest). For the version available in the community directory, check the [KnowGrove listing](https://community.obsidian.md/plugins/knowgrove).

## Contribute

- If KnowGrove is useful to you, you can give the [project a star on GitHub](https://github.com/lufie/KnowGrove). To recommend it to someone, share the [Obsidian installation page](https://community.obsidian.md/plugins/knowgrove).
- Have a suggestion or found a bug? Tell us what you were trying to do in [GitHub Issues](https://github.com/lufie/KnowGrove/issues). Steps to reproduce a problem are especially helpful.
- [Fork the plugin](https://github.com/lufie/KnowGrove/fork) to make your own version. To contribute a translation, fix or feature back, build it locally and open a pull request. [Development instructions](https://github.com/lufie/KnowGrove#development)

## License

[MIT](LICENSE)
