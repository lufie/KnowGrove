import { App, type ButtonComponent, Modal, Notice, Setting, type ToggleComponent } from "obsidian";
import { translateKnowGroveText as t } from "./i18n";
import { PLUGIN_RESET_SCOPES, type PluginResetCounts, type PluginResetScope } from "./plugin-reset";
import type { WorkspaceResetPreview } from "./workspace-reset";

const descriptions: Record<PluginResetScope, [string, string]> = {
  research: ["课题资料筛选", "清除旧候选、排除记录和失效的采纳路径。有效采纳记录保留，打开双窗格研究时重新查找候选。"],
  "workspace-cleanup": ["主题工作区与旧验收", "将无引用的空主题模板和已识别的旧验收样本移入库内回收站，重建过时的插件 Base。选择课题资料筛选时会一并选中，可取消。"],
  "property-reviews": ["属性待复核", "清空待复核建议。已经写入笔记的属性保留。"],
  "attachment-history": ["附件引用历史", "清空历史引用记录和旧检查报告。下次检查以当前引用为起点，旧失联附件将不再列为候选。"],
  settings: ["插件设置与偏好", "恢复界面、阅读和功能偏好及属性规则默认值。保留连接、自动处理开关、治理范围和系统关联。"],
};

export class PluginResetModal extends Modal {
  private readonly selected = new Set<PluginResetScope>();
  private applying = false;

  constructor(
    app: App,
    private readonly counts: PluginResetCounts,
    private readonly unavailable: Partial<Record<PluginResetScope, string>>,
    private readonly workspace: WorkspaceResetPreview,
    private readonly apply: (scopes: ReadonlySet<PluginResetScope>) => Promise<string>,
  ) {
    super(app);
  }

  onOpen(): void {
    this.setTitle(t("重置插件数据"));
    this.render(false);
  }

  private render(confirming: boolean): void {
    const root = this.contentEl;
    root.empty();
    root.createEl("p", { text: t(confirming ? "确认重置所选范围。插件会先在本库的插件配置目录备份受影响的数据。" : "选择要重置的范围。工作区清理会显示可回收的模板和测试材料，以及要重建的视图。") });

    if (confirming) {
      const list = root.createEl("ul");
      for (const scope of this.selected) {
        list.createEl("li", { text: this.scopeName(scope) });
      }
      if (this.selected.has("workspace-cleanup")) {
        this.renderWorkspaceActions(root, "将移入库内回收站", this.workspace.archive.map((group) => group.path));
        this.renderWorkspaceActions(root, "将重建的 Base 视图", this.workspace.rebuild);
      }
    }

    const actions = new Setting(root);
    let primary: HTMLButtonElement;
    let selectAll: ButtonComponent | undefined;
    const toggles = new Map<PluginResetScope, ToggleComponent>();
    if (!confirming) {
      actions.addButton((button) => {
        selectAll = button.setButtonText(this.selectAllLabel());
        button.buttonEl.addEventListener("click", () => {
          if (this.selected.size === this.availableScopes().length) this.selected.clear();
          else for (const scope of this.availableScopes()) this.selected.add(scope);
          this.render(false);
        });
      });
    }
    actions
      .addButton((button) => {
        button.setButtonText(t(confirming ? "返回" : "取消"));
        button.buttonEl.addEventListener("click", () => {
          if (confirming) this.render(false);
          else this.close();
        });
      })
      .addButton((button) => {
        primary = button.buttonEl;
        button.setButtonText(t(confirming ? "确认重置" : "预览重置"));
        button.setDisabled(!this.selected.size);
        if (confirming) button.buttonEl.addClass("mod-warning");
        else button.setCta();
        button.buttonEl.addEventListener("click", () => {
          if (confirming) void this.commit();
          else this.render(true);
        });
      });

    if (!confirming) {
      for (const scope of PLUGIN_RESET_SCOPES) {
        new Setting(root)
          .setName(this.scopeName(scope))
          .setDesc(this.unavailable[scope] ?? t(descriptions[scope][1]))
          .addToggle((toggle) => {
            toggles.set(scope, toggle);
            toggle.setDisabled(Boolean(this.unavailable[scope])).setValue(this.selected.has(scope)).onChange((checked) => {
              if (checked) this.selected.add(scope);
              else this.selected.delete(scope);
              if (checked && scope === "research" && !this.unavailable["workspace-cleanup"] && this.counts["workspace-cleanup"]) {
                this.selected.add("workspace-cleanup");
                toggles.get("workspace-cleanup")?.setValue(true);
              }
              primary.disabled = !this.selected.size;
              selectAll?.setButtonText(this.selectAllLabel());
            });
          });
      }
      root.appendChild(actions.settingEl);
    }
  }

  private renderWorkspaceActions(root: HTMLElement, title: string, paths: string[]): void {
    if (!paths.length) return;
    root.createEl("p", { text: t(title) });
    const list = root.createEl("ul");
    for (const path of paths) list.createEl("li").createEl("code", { text: path });
  }

  private availableScopes(): PluginResetScope[] {
    return PLUGIN_RESET_SCOPES.filter((scope) => !this.unavailable[scope]);
  }

  private selectAllLabel(): string {
    return t(this.selected.size === this.availableScopes().length ? "取消全选" : "全选");
  }

  private scopeName(scope: PluginResetScope): string {
    const label = t(descriptions[scope][0]);
    return scope === "settings" || this.unavailable[scope] ? label : `${label} · ${this.counts[scope] ?? 0}`;
  }

  private async commit(): Promise<void> {
    if (this.applying || !this.selected.size) return;
    this.applying = true;
    this.contentEl.empty();
    this.contentEl.createEl("p", { text: t("正在备份并重置…") });
    try {
      const backup = await this.apply(this.selected);
      this.close();
      new Notice(`${t("重置完成，备份位置")}: ${backup}`, 12_000);
    } catch (error) {
      new Notice(`${t("重置失败")}: ${error instanceof Error ? error.message : String(error)}`, 12_000);
      this.render(false);
    } finally {
      this.applying = false;
    }
  }
}
