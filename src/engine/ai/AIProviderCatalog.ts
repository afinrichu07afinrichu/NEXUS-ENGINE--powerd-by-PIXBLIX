export interface AIProviderPreset {
  id: string;
  label: string;
  endpoint: string;
  modelPlaceholder: string;
  apiKeyRequired: boolean;
  note: string;
}

/**
 * Presets use the OpenAI Chat Completions-compatible protocol.
 * Providers with a different protocol need a dedicated adapter and are not
 * listed as directly supported until that adapter is implemented and tested.
 */
export const AI_PROVIDER_PRESETS: readonly AIProviderPreset[] = [
  { id: "openai", label: "OpenAI", endpoint: "https://api.openai.com/v1/chat/completions", modelPlaceholder: "Enter an available OpenAI model ID", apiKeyRequired: true, note: "Uses your OpenAI API account and billing." },
  { id: "deepseek", label: "DeepSeek", endpoint: "https://api.deepseek.com/chat/completions", modelPlaceholder: "Enter an available DeepSeek model ID", apiKeyRequired: true, note: "Uses your DeepSeek API account and billing." },
  { id: "openrouter", label: "OpenRouter", endpoint: "https://openrouter.ai/api/v1/chat/completions", modelPlaceholder: "Enter an OpenRouter model slug", apiKeyRequired: true, note: "Routes requests to the model selected in your OpenRouter account." },
  { id: "groq", label: "Groq", endpoint: "https://api.groq.com/openai/v1/chat/completions", modelPlaceholder: "Enter an available Groq model ID", apiKeyRequired: true, note: "Uses your Groq API account and billing." },
  { id: "mistral", label: "Mistral", endpoint: "https://api.mistral.ai/v1/chat/completions", modelPlaceholder: "Enter an available Mistral model ID", apiKeyRequired: true, note: "Uses your Mistral API account and billing." },
  { id: "xai", label: "xAI", endpoint: "https://api.x.ai/v1/chat/completions", modelPlaceholder: "Enter an available xAI model ID", apiKeyRequired: true, note: "Uses your xAI API account and billing." },
  { id: "together", label: "Together AI", endpoint: "https://api.together.xyz/v1/chat/completions", modelPlaceholder: "Enter a Together model ID", apiKeyRequired: true, note: "Uses your Together AI API account and billing." },
  { id: "fireworks", label: "Fireworks AI", endpoint: "https://api.fireworks.ai/inference/v1/chat/completions", modelPlaceholder: "Enter a Fireworks model ID", apiKeyRequired: true, note: "Uses your Fireworks API account and billing." },
  { id: "ollama", label: "Ollama (local)", endpoint: "http://localhost:11434/v1/chat/completions", modelPlaceholder: "Enter the locally installed Ollama model name", apiKeyRequired: false, note: "Requires Ollama running on this same device; browser access may need CORS configuration." },
  { id: "lm-studio", label: "LM Studio (local)", endpoint: "http://localhost:1234/v1/chat/completions", modelPlaceholder: "Enter the model identifier shown by LM Studio", apiKeyRequired: false, note: "Requires LM Studio's local server; browser access may need CORS configuration." }
] as const;

export function getAIProviderPreset(id: string): AIProviderPreset | undefined {
  return AI_PROVIDER_PRESETS.find((preset) => preset.id === id);
}
