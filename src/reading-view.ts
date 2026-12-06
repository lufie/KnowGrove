import { FileSystemAdapter, ItemView, Menu, Notice, TFile, WorkspaceLeaf, setIcon } from "obsidian";
import type KnowGrovePlugin from "./main";
import type { ReadingFilter } from "./types";
import {
  KNOWGROVE_READING_VIEW_TYPE,
} from "./brand-migration";
import { extractBatchCaptureUrls } from "./capture-center-core";
import { currentKnowGroveLocale, formatKnowGroveText, translateKnowGroveText } from "./i18n";
import { READING_AI_PARSE_MENU_ITEM } from "./reading-menu";

export const READING_VIEW_TYPE = KNOWGROVE_READING_VIEW_TYPE;

interface StatusSummary {
  unread: number;
  finished: number;
}

interface DesktopWindow extends Window {
  electron?: {
    shell?: {
      showItemInFolder(path: string): void;
    };
  };
}

const FILTERS: Array<{ value: ReadingFilter; label: string }> = [
  { value: "unread", label: "未读" },
  { value: "finished", label: "已读" },
];

export class ReadingListView extends ItemView {
  private filter: ReadingFilter | "recent";
  private homeList?: HTMLElement;
  private query = "";

  constructor(
    leaf: WorkspaceLeaf,
    private readonly plugin: KnowGrovePlugin,
    private readonly viewType = READING_VIEW_TYPE,
  ) {
    super(leaf);
    this.filter = plugin.usesSimpleHome() ? "recent" : "unread";
  }

  getViewType(): string {
    return this.viewType;
  }

  getDisplayText(): string {
    return translateKnowGroveText(this.plugin.usesSimpleHome() ? "言续" : "阅读列表");
  }

  getIcon(): string {
    return "library-big";
  }

  async onOpen(): Promise<void> {
    this.registerEvent(this.app.workspace.on("file-open", () => this.updateActiveFileHighlight()));
    this.registerEvent(this.app.workspace.on("active-leaf-change", () => this.updateActiveFileHighlight()));
    this.render();
  }

  refresh(): void {
    this.render();
  }

  private summarize(files: TFile[]): StatusSummary {
    const summary: StatusSummary = { unread: 0, finished: 0 };
    for (const file of files) {
      const status = this.plugin.classifyStatus(file);
      summary[status === "finished" ? "finished" : "unread"] += 1;
    }
    return summary;
  }

  private matches(file: TFile): boolean {
    const status = this.plugin.classifyStatus(file);
    const category: ReadingFilter = status === "finished" ? "finished" : "unread";
    if (this.filter !== "recent" && category !== this.filter) return false;
    if (!this.query) return true;
    const haystack = `${file.basename} ${file.path}`.toLocaleLowerCase();
    return haystack.includes(this.query.toLocaleLowerCase());
  }

  private render(): void {
    this.contentEl.addClass("knowgrove-view");
    const simple = this.plugin.usesSimpleHome();
    if (simple && !this.homeList) {
      this.contentEl.empty();
      this.renderSaveForm(this.contentEl);
      this.homeList = this.contentEl.createDiv();
    } else if (!simple) {
      this.homeList = undefined;
    }
    const root = this.homeList ?? this.contentEl;
    root.empty();

    const files = this.plugin.getTrackedMarkdownFiles();
    if (simple && !files.length) return;
    const summary = this.summarize(files);

    const header = root.createDiv("knowgrove-header");
    const categoryGrid = header.createDiv("knowgrove-categories");
    const filters = simple ? [{ value: "recent" as const, label: "最近保存" }, ...FILTERS] : FILTERS;
    if (simple) categoryGrid.addClass("knowgrove-home-filters");
    for (const item of filters) {
      const button = categoryGrid.createEl("button", {
        cls: `knowgrove-category${this.filter === item.value ? " is-active" : ""}`,
        attr: {
          "aria-pressed": String(this.filter === item.value),
        },
      });
      if (!simple) {
        const icon = button.createSpan("knowgrove-category-icon");
        setIcon(icon, item.value === "finished" ? "circle-check-big" : "book-open");
      }
      const text = button.createSpan("knowgrove-category-text");
      text.createSpan({ cls: "knowgrove-category-label", text: item.label });
      if (item.value !== "recent" && !simple) {
        text.createSpan({ cls: "knowgrove-category-count", text: `${summary[item.value]} 篇` });
      }
      button.addEventListener("click", () => {
        this.filter = item.value;
        this.render();
      });
    }
    const refreshButton = header.createEl("button", {
      cls: "clickable-icon knowgrove-icon-button",
      attr: { "aria-label": "刷新阅读列表" },
    });
    setIcon(refreshButton, "refresh-cw");
    refreshButton.addEventListener("click", () => this.render());

    const controls = root.createDiv("knowgrove-controls");
    const searchWrap = controls.createDiv("knowgrove-search");
    const searchIcon = searchWrap.createSpan("knowgrove-search-icon");
    setIcon(searchIcon, "search");
    const search = searchWrap.createEl("input", {
      type: "search",
      placeholder: "搜索标题或路径…",
      value: this.query,
      attr: { "aria-label": "搜索阅读列表" },
    });
    search.addEventListener("input", () => {
      this.query = search.value;
      this.renderList(list, files);
    });

    const list = root.createDiv("knowgrove-list");
    this.renderList(list, files);
    this.updateActiveFileHighlight();
  }

  private renderSaveForm(root: HTMLElement): void {
    const form = root.createEl("form", { cls: "knowgrove-save-links" });
    const row = form.createDiv("knowgrove-save-heading");
    const label = row.createEl("label", { text: translateKnowGroveText("把想稍后读的链接存进 Obsidian") });
    const tools = row.createEl("button", {
      cls: "clickable-icon",
      attr: { type: "button", "aria-label": translateKnowGroveText("更多工具"), "aria-haspopup": "menu" },
    });
    setIcon(tools, "ellipsis");
    tools.addEventListener("click", (event) => this.showHomeTools(event));
    const input = form.createEl("textarea", {
      cls: "knowgrove-save-input",
      attr: { placeholder: translateKnowGroveText("粘贴网页链接，每行一条"), "aria-label": translateKnowGroveText("粘贴网页链接，每行一条"), rows: "2" },
    });
    label.htmlFor = input.id = `knowgrove-save-link-${crypto.randomUUID()}`;
    const save = form.createEl("button", { cls: "mod-cta", text: translateKnowGroveText("保存到阅读列表"), attr: { type: "submit" } });
    save.disabled = true;
    const status = form.createDiv({ cls: "knowgrove-save-feedback", attr: { "aria-live": "polite" } });
    input.addEventListener("input", () => { save.disabled = !input.value.trim(); });
    input.addEventListener("keydown", (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
        event.preventDefault();
        form.requestSubmit();
      }
    });
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!input.readOnly && input.value.trim()) void submit();
    });
    const submit = async (): Promise<void> => {
      input.readOnly = true;
      save.disabled = true;
      save.setText(translateKnowGroveText("正在保存…"));
      status.empty();
      const urls = extractBatchCaptureUrls(input.value);
      const remaining = input.value.split(/\r?\n/).filter((line) => line.trim() && !extractBatchCaptureUrls(line).length);
      if (remaining.length) status.createDiv({ text: translateKnowGroveText("请粘贴以 http:// 或 https:// 开头的链接。") });
      try {
        for (const url of urls) {
          try {
            const file = await this.plugin.saveReadingListLink(url);
            this.renderSavedLink(status, file);
          } catch (error) {
            remaining.push(url);
            const failure = status.createDiv("knowgrove-save-error");
            failure.createSpan({ text: translateKnowGroveText("保存失败") });
            failure.createSpan({ text: ` · ${url} · `, attr: { "data-knowgrove-user-content": "" } });
            failure.createSpan({ text: translateKnowGroveText(error instanceof Error ? error.message : String(error)) });
          }
        }
        input.value = remaining.join("\n");
        if (urls.length) {
          this.filter = "recent";
          this.query = "";
          this.refresh();
        }
      } finally {
        input.readOnly = false;
        save.setText(translateKnowGroveText("保存到阅读列表"));
        save.disabled = !input.value.trim();
      }
    };
  }

  private renderSavedLink(status: HTMLElement, file: TFile): void {
    const result = status.createDiv("knowgrove-saved-link");
    const location = result.createDiv();
    location.createSpan({ text: translateKnowGroveText("链接已存到") });
    location.createSpan({ text: ` ${file.path}`, attr: { "data-knowgrove-user-content": "" } });
    const actions = result.createDiv("knowgrove-saved-actions");
    const open = actions.createEl("button", { text: translateKnowGroveText("打开笔记"), attr: { type: "button" } });
    open.addEventListener("click", () => void this.plugin.openVaultFile(file.path));
    const summarize = actions.createEl("button", { text: translateKnowGroveText("总结这篇"), attr: { type: "button" } });
    summarize.addEventListener("click", () => void this.plugin.summarizeSavedLink(file));
  }

  private showHomeTools(event: MouseEvent): void {
    const menu = new Menu();
    menu.addItem((item) => item.setTitle(translateKnowGroveText("打开主题")).setIcon("list-tree").onClick(() => void this.plugin.activateTopicIndex()));
    menu.addItem((item) => item.setTitle(translateKnowGroveText("打开工作台")).setIcon("database-zap").onClick(() => void this.plugin.activatePropertyWorkbench()));
    menu.addItem((item) => item.setTitle(translateKnowGroveText("录音与转文字")).setIcon("mic").onClick(() => void this.plugin.activateDesktopRecorder()));
    menu.addSeparator();
    menu.addItem((item) => item.setTitle(translateKnowGroveText("言续设置")).setIcon("settings").onClick(() => this.plugin.openKnowGroveSettings()));
    menu.showAtMouseEvent(event);
  }

  private updateActiveFileHighlight(): void {
    const activePath = this.app.workspace.getActiveFile()?.path;
    this.contentEl.querySelectorAll<HTMLElement>(".knowgrove-note[data-knowgrove-path]").forEach((card) => {
      card.toggleClass("is-active-document", Boolean(activePath) && card.dataset.knowgrovePath === activePath);
    });
  }

  private renderList(container: HTMLElement, allFiles: TFile[]): void {
    container.empty();
    const files = allFiles
      .filter((file) => this.matches(file))
      .sort((a, b) => b.stat.ctime - a.stat.ctime || a.path.localeCompare(b.path, currentKnowGroveLocale()));

    if (!files.length) {
      const empty = container.createDiv("knowgrove-empty");
      const icon = empty.createDiv("knowgrove-empty-icon");
      setIcon(icon, this.query ? "search-x" : "book-dashed");
      empty.createEl("strong", { text: this.query ? "没有匹配的笔记" : "这里还没有笔记" });
      if (this.query || !this.plugin.usesSimpleHome()) {
        empty.createEl("p", {
          text: this.query ? "换个关键词试试。" : "把 Markdown 文档加入跟踪文件夹后，它会自动出现在这里。",
        });
      }
      return;
    }

    for (const file of files) this.renderFile(container, file);
  }

  private renderFile(container: HTMLElement, file: TFile): void {
    const classification = this.plugin.classifyStatus(file);
    const card = container.createDiv("knowgrove-note");
    card.dataset.knowgrovePath = file.path;
    card.tabIndex = 0;
    card.setAttribute("role", "button");
    card.setAttribute("data-knowgrove-user-label", "");
    card.setAttribute("aria-label", formatKnowGroveText("打开 {name}", { name: file.basename }));

    const main = card.createDiv("knowgrove-note-main");
    const body = main.createDiv("knowgrove-note-body");
    body.createDiv({ cls: "knowgrove-note-title", text: file.basename });
    const relativePath = file.parent?.path && file.parent.path !== "/" ? file.parent.path : translateKnowGroveText("仓库根目录");
    body.createDiv({ cls: "knowgrove-note-meta", text: relativePath });

    const actions = card.createDiv("knowgrove-note-actions");
    const statusButton = actions.createEl("button", {
      cls: `clickable-icon knowgrove-status-action is-${classification}`,
      attr: {
        "data-knowgrove-user-label": "",
        "aria-label": formatKnowGroveText(
          classification === "finished" ? "已读：{name}，点击标记为未读" : "标记 {name} 为已读",
          { name: file.basename },
        ),
      },
    });
    setIcon(statusButton, "check");
    statusButton.addEventListener("click", (event) => {
      event.stopPropagation();
      const nextStatus = classification === "finished"
        ? this.plugin.settings.readingStatus
        : this.plugin.settings.finishedStatus;
      void this.plugin.setReadingStatus(file, nextStatus);
    });

    const more = actions.createEl("button", {
      cls: "clickable-icon knowgrove-more",
      attr: { "data-knowgrove-user-label": "", "aria-label": formatKnowGroveText("更多：{name}", { name: file.basename }) },
    });
    setIcon(more, "ellipsis");
    more.addEventListener("click", (event) => {
      event.stopPropagation();
      this.showFileMenu(event, file);
    });

    const open = async (): Promise<void> => {
      if (this.plugin.usesSimpleHome()) await this.plugin.openVaultFile(file.path);
      else await this.app.workspace.getLeaf(false).openFile(file);
    };
    card.addEventListener("click", () => void open());
    card.addEventListener("keydown", (event) => {
      if (event.target === card && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault();
        void open();
      }
    });
  }

  private showFileMenu(event: MouseEvent, file: TFile): void {
    const menu = new Menu();
    const simple = this.plugin.usesSimpleHome();
    menu.addItem((item) => item
      .setTitle(translateKnowGroveText(simple ? "总结这篇" : READING_AI_PARSE_MENU_ITEM.label))
      .setIcon(READING_AI_PARSE_MENU_ITEM.icon)
      .onClick(() => void (simple ? this.plugin.summarizeSavedLink(file) : this.plugin.parseLinkNoteManually(file))));
    menu.addSeparator();
    menu.addItem((item) => item.setTitle(translateKnowGroveText("定位到原始目录")).setIcon("folder-open").onClick(() => {
      this.revealInFileSystem(file);
    }));
    menu.addSeparator();
    menu.addItem((item) => item.setTitle(translateKnowGroveText("复制绝对路径")).setIcon("copy").onClick(async () => {
      const adapter = this.app.vault.adapter;
      if (!(adapter instanceof FileSystemAdapter)) {
        new Notice(translateKnowGroveText("当前设备不支持获取绝对路径"));
        return;
      }
      await this.copyPath(adapter.getFullPath(file.path), "绝对路径");
    }));
    menu.addItem((item) => item.setTitle(translateKnowGroveText("复制相对路径")).setIcon("copy").onClick(async () => {
      await this.copyPath(file.path, "相对路径");
    }));
    menu.showAtMouseEvent(event);
  }

  private revealInFileSystem(file: TFile): void {
    const adapter = this.app.vault.adapter;
    const desktopWindow = window as DesktopWindow;
    if (!(adapter instanceof FileSystemAdapter) || !desktopWindow.electron?.shell?.showItemInFolder) {
      new Notice(translateKnowGroveText("当前设备不支持在系统文件管理器中定位"));
      return;
    }
    desktopWindow.electron.shell.showItemInFolder(adapter.getFullPath(file.path));
  }

  private async copyPath(path: string, label: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(path);
      new Notice(translateKnowGroveText(`已复制${label}`));
    } catch {
      new Notice(translateKnowGroveText(`${label}复制失败`));
    }
  }
}
