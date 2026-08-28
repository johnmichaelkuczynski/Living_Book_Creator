import { chat as openai } from "../services/openai";
import { chat as anthropic } from "../services/anthropic";
import { chat as deepseek } from "../services/deepseek";
import { chat as perplexity } from "../services/perplexity";
import { chat as grok } from "../services/grok";

export type CoherenceProvider = "openai" | "anthropic" | "deepseek" | "perplexity" | "grok";
export type CoherenceChat = typeof routeChat;
export async function routeChat(provider: CoherenceProvider, system: string, prompt: string, maxTokens = 4000): Promise<string> {
  switch (provider) {
    case "openai": return openai(system, prompt, { max_tokens: maxTokens });
    case "anthropic": return anthropic(system, prompt);
    case "deepseek": return deepseek(system, prompt);
    case "perplexity": return perplexity(system, prompt);
    case "grok": return grok(system, prompt);
    default: throw new Error(`Unsupported coherence provider: ${provider}`);
  }
}