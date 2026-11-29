import { App, type ButtonComponent, Modal, Notice, Setting } from "obsidian";
import { translateKnowGroveText as t } from "./i18n";
import { PLUGIN_RESET_SCOPES, type PluginResetCounts, type PluginResetScope } from "./plugin-reset";

const descriptions: Record<PluginResetScope, [string, string]> = {
  research: ["课题资料筛选", "清除旧候选、排除记录和失效的采纳路径。有效采纳记录保留，打开双窗格研究时重新查找候选。"],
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
    root.createEl("p", { text: t(confirming ? "确认重置所选范围。插件会先在本库的插件配置目录备份受影响的数据。" : "选择要重置的范围。笔记、附件、评论、引用和创作成果均会保留。") });

    if (confirming) {
      const list = root.createEl("ul");
      for (const scope of this.selected) {
        list.createEl("li", { text: this.scopeName(scope) });
      }
    }

    const actions = new Setting(root);
    let primary: HTMLButtonElement;
    let selectAll: ButtonComponent | undefined;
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
          .addToggle((toggle) => toggle.setDisabled(Boolean(this.unavailable[scope])).setValue(this.selected.has(scope)).onChange((checked) => {
            if (checked) this.selected.add(scope);
            else this.selected.delete(scope);
            primary.disabled = !this.selected.size;
            selectAll?.setButtonText(this.selectAllLabel());
          }));
      }
      root.appendChild(actions.settingEl);
    }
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
