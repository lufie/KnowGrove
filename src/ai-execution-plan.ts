import type { AIPropertySettings, AIProviderAvailability } from "./types";

export interface AIExecutionPlan {
  settings: AIPropertySettings;
  availability: AIProviderAvailability[];
  apiKey?: string;
}

export function createAIExecutionPlan(
  settings: AIPropertySettings,
  availability: AIProviderAvailability[],
  apiKey?: string,
): AIExecutionPlan {
  const frozenAvailability = availability.map((provider) => ({
    ...provider,
    models: provider.models ? [...provider.models] : undefined,
  }));
  const selected = frozenAvailability.find((provider) => provider.id === settings.provider);
  return {
    settings: {
      ...settings,
      model: settings.model.trim() || selected?.configuredModel || settings.model,
      executablePath: settings.executablePath.trim() || selected?.executablePath || settings.executablePath,
    },
    availability: frozenAvailability,
    apiKey,
  };
}
