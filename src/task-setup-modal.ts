import { Modal, Setting } from "obsidian";
import type KnowGrovePlugin from "./main";
import { createAIExecutionPlan, type AIExecutionPlan } from "./ai-execution-plan";
import { taskCompletionEndpoint } from "./ai-provider-utils";
import { translateKnowGroveText } from "./i18n";
import { listTaskAPIModels, providerName } from "./ai-provider";
import { supportsAIImageProvider } from "./image-provider-core";
import { detectWhisperImplementation } from "./browser-capture-core";
import { formatRuntimeBytes, type KnowGroveRuntimeAudit } from "./runtime-core";
import type { AIProviderAvailability } from "./types";

type Task = "summary" | "image" | "transcription";

const taskLabels = {
  summary: { title: "总结这篇笔记", scope: "提取的来源内容会交给所选服务生成摘要。", action: "开始总结" },
  image: { title: "图片转文字", scope: "选择支持图片输入的服务，然后确认要转换的图片。", action: "选择图片并确认" },
  transcription: { title: "音视频转文字", scope: "音视频在本机转录，转录文本会交给所选服务整理。", action: "开始转录和整理" },
};

function localTranscriptionReady(audit: KnowGroveRuntimeAudit): boolean {
  const { ffmpeg, whisper } = audit.tools;
  return Boolean(ffmpeg && whisper && (detectWhisperImplementation(whisper) !== "whisper-cpp" || audit.tools["whisper-model"]));
}

class TaskSetupModal extends Modal {
  private openTask = true;
  private confirmed?: AIExecutionPlan;
  private providers: AIProviderAvailability[] = [];
  private audit?: KnowGroveRuntimeAudit;
  private status!: HTMLElement;

  constructor(
    private readonly plugin: KnowGrovePlugin,
    private readonly task: Task,
    private readonly subject: string,
    private readonly finish: (plan?: AIExecutionPlan) => void,
  ) { super(plugin.app); }

  onOpen(): void {
    this.modalEl.addClass("knowgrove-modal", "knowgrove-task-setup");
    this.titleEl.setText(taskLabels[this.task].title);
    this.contentEl.createEl("p", { text: this.subject, attr: { "data-knowgrove-user-content": "" } });
    this.contentEl.createEl("p", { text: taskLabels[this.task].scope });
    this.status = this.contentEl.createDiv({ attr: { role: "status" } });
    const controls = this.contentEl.createDiv();
    this.contentEl.createEl("button", { text: "稍后再说" }).onclick = () => this.close();
    void this.check(controls);
  }

  onClose(): void {
    this.openTask = false;
    this.finish(this.confirmed);
    this.contentEl.empty();
  }

  private async check(controls: HTMLElement): Promise<void> {
    controls.empty();
    this.status.setText("正在检查所需服务…");
    try {
      const [providers, audit] = await Promise.all([
        this.plugin.getAIProviders(true),
        this.task === "transcription" ? this.plugin.auditTaskRuntime() : undefined,
      ]);
      if (!this.openTask) return;
      this.audit = audit;
      this.providers = providers.filter((p) => p.available && (this.task !== "image" || supportsAIImageProvider(p.id)));
      this.renderChoices(controls);
    } catch (error) {
      if (!this.openTask) return;
      this.status.setText(error instanceof Error ? error.message : String(error));
      controls.createEl("button", { text: "重新检测" }).onclick = () => void this.check(controls);
    }
  }

  private renderChoices(controls: HTMLElement): void {
    controls.empty();
    const audit = this.audit;
    if (audit && !localTranscriptionReady(audit)) {
      this.status.setText("本机需要转录组件才能处理这个文件。");
      if (audit.packageSizeBytes) controls.createEl("p", { text: formatRuntimeBytes(audit.packageSizeBytes) });
      const install = controls.createEl("button", { cls: "mod-cta", text: "安装转录组件" });
      install.onclick = async () => {
        install.disabled = true;
        try {
          await this.plugin.installRuntimeEnvironment((progress) => {
            if (this.openTask) this.status.setText(progress.message);
          });
          if (this.openTask) await this.check(controls);
        } catch (error) {
          if (this.openTask) this.status.setText(error instanceof Error ? error.message : String(error));
          install.disabled = false;
        }
      };
      return;
    }
    const configured = this.plugin.settings.aiProperties.provider;
    let selected = this.providers.find((provider) => provider.id === configured) ?? this.providers[0];
    if (selected) {
      this.status.setText("选择处理这份资料的服务");
      // Freeze these at display time; another task may change the global selection.
      const plans = new Map(this.providers.map((provider) => {
        const current = this.plugin.settings.aiProperties;
        const settings = provider.id === current.provider ? current
          : { ...current, provider: provider.id, model: "", executablePath: "", endpoint: "" };
        return [provider.id, createAIExecutionPlan(settings, [provider], this.plugin.getAISecret(provider.id, settings.endpoint))];
      }));
      const service = new Setting(controls).setName("模型服务");
      const showDestination = (provider: AIProviderAvailability) => {
        const settings = plans.get(provider.id)!.settings;
        const details = [settings.model || provider.configuredModel];
        if (provider.id === "anthropic-api" || provider.id === "openai-compatible") {
          const fallback = provider.id === "anthropic-api" ? "https://api.anthropic.com" : "http://127.0.0.1:11434";
          try { details.push(new URL(settings.endpoint || fallback).host); } catch { /* The service check reports invalid addresses. */ }
        }
        service.descEl.setAttribute("data-knowgrove-user-content", "");
        service.setDesc(details.filter(Boolean).join(" · "));
      };
      showDestination(selected);
      service.addDropdown(drop => {
        for (const provider of this.providers) drop.addOption(provider.id, translateKnowGroveText(provider.name));
        drop.setValue(selected!.id).onChange(id => {
          selected = this.providers.find(p => p.id === id);
          if (selected) showDestination(selected);
        });
      });
      const start = controls.createEl("button", { cls: "mod-cta", text: taskLabels[this.task].action });
      start.onclick = async () => {
        if (!selected || start.disabled) return;
        start.disabled = true;
        try {
          const plan = plans.get(selected.id)!;
          if (selected.id !== this.plugin.settings.aiProperties.provider) await this.plugin.rememberTaskService(plan);
          if (this.openTask) { this.confirmed = plan; this.close(); }
        } catch (error) {
          this.status.setText(error instanceof Error ? error.message : String(error));
          start.disabled = false;
        }
      };
      controls.createEl("button", { text: "连接其他服务" }).onclick = () => this.renderConnection(controls);
    } else {
      this.renderConnection(controls);
    }
  }

  private renderConnection(controls: HTMLElement): void {
    controls.empty();
    this.status.setText("连接一个模型服务即可继续当前任务。");
    const settings = this.plugin.settings.aiProperties;
    let provider: "anthropic-api" | "openai-compatible" = settings.provider === "anthropic-api" ? settings.provider : "openai-compatible";
    new Setting(controls).setName("模型服务").addDropdown(drop => {
      drop.addOption("openai-compatible", translateKnowGroveText("本机 Ollama 或兼容服务")).addOption("anthropic-api", providerName("anthropic-api"));
      drop.setValue(provider).onChange(value => { provider = value as typeof provider; drawFields(); });
    });
    const fields = controls.createDiv();
    const drawFields = () => {
      fields.empty();
      const same = provider === settings.provider;
      const originalEndpoint = same ? settings.endpoint : "";
      let endpoint = originalEndpoint;
      let model = same ? settings.model : "";
      let key = "";
      if (provider === "openai-compatible" && !endpoint) fields.createEl("p", { text: translateKnowGroveText("默认连接本机 Ollama。使用其他服务时，可展开自定义连接填写地址。") });
      const advanced = fields.createEl("details");
      advanced.open = Boolean(endpoint);
      advanced.createEl("summary", { text: "自定义连接" });
      const standardEndpoint = provider === "anthropic-api" ? "https://api.anthropic.com/v1" : "http://127.0.0.1:11434/v1";
      new Setting(advanced).setName("接口地址").addText(input => input.setValue(endpoint)
        .setPlaceholder(standardEndpoint).onChange(value => { endpoint = value.trim(); }));
      new Setting(advanced).setName("自定义模型 ID").addText(input => input.setValue(model).onChange(value => { model = value.trim(); }));
      const keyField = new Setting(provider === "anthropic-api" ? fields : advanced).setName("API key");
      if (provider === "openai-compatible") keyField.setDesc("本地接口可留空。");
      keyField.addText(input => {
        input.inputEl.type = "password";
        input.inputEl.autocomplete = "off";
        if (same && this.plugin.getAISecret(provider, originalEndpoint)) input.setPlaceholder("已保存");
        input.onChange(value => { key = value.trim(); });
      });
      const connect = fields.createEl("button", { cls: "mod-cta", text: "检查连接" });
      connect.onclick = async () => {
        connect.disabled = true;
        const target = { provider, endpoint, model, key };
        const token = key || (same && endpoint === originalEndpoint ? this.plugin.getAISecret(provider, originalEndpoint) : undefined);
        try {
          this.status.setText("正在检查所需服务…");
          if (token && !this.plugin.supportsAISecretStorage()) throw new Error("当前 Obsidian 版本不支持安全密钥存储");
          const models = await listTaskAPIModels(target.provider, target.endpoint, token);
          if (!this.openTask || !connect.isConnected) return;
          if (target.provider !== provider || target.endpoint !== endpoint || target.model !== model || target.key !== key) {
            this.status.setText("连接信息已更改，请重新检查。");
            return;
          }
          if (model && !models.includes(model)) models.unshift(model);
          if (!models.length) {
            advanced.open = true;
            this.status.setText("服务未返回模型列表，请填写模型 ID 后重新检查。");
            return;
          }
          fields.empty();
          this.status.setText("已连接，选择本次使用的模型。");
          const selectedModel = new Setting(fields).setName("模型名称");
          selectedModel.addDropdown(drop => {
            drop.selectEl.setAttribute("data-knowgrove-user-content", "");
            for (const id of models) drop.addOption(id, id);
            model = model || models[0]!;
            drop.setValue(model).onChange(value => { model = value; });
          });
          const useModel = fields.createEl("button", { cls: "mod-cta", text: taskLabels[this.task].action });
          useModel.onclick = async () => {
            useModel.disabled = true;
            try {
              const apiSettings = { ...settings, provider: target.provider, model,
                endpoint: taskCompletionEndpoint(target.provider, target.endpoint), executablePath: "" };
              const plan = createAIExecutionPlan(apiSettings, [{ id: target.provider, name: providerName(target.provider), available: true, detail: model }], token);
              await this.plugin.rememberTaskService(plan);
              if (this.openTask && useModel.isConnected) { this.confirmed = plan; this.close(); }
            } catch (error) {
              if (this.openTask) this.status.setText(error instanceof Error ? error.message : String(error));
              useModel.disabled = false;
            }
          };
        } catch (error) {
          if (this.openTask && connect.isConnected) this.status.setText(error instanceof Error ? error.message : String(error));
        } finally { connect.disabled = false; }
      };
    };
    drawFields();
    controls.createEl("button", { text: "重新检测本机服务" }).onclick = () => void this.check(controls);
  }
}

export function prepareNoteTask(plugin: KnowGrovePlugin, task: Task, subject: string): Promise<AIExecutionPlan | undefined> {
  return new Promise((resolve) => new TaskSetupModal(plugin, task, subject, resolve).open());
}
