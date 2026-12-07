import "server-only";
import { GeminiProvider } from "./gemini";
import { MockProvider } from "./mock";
import { AIError, type MarginAIProvider } from "./provider";

/** Lite first: ~1s latency and highest free-tier reliability (proven in sibling project Staple). */
export const DEFAULT_GEMINI_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.5-flash",
  "gemini-3.8-flash",
] as const;

export function parseModelList(value: string | undefined): string[] {
  const list = (value ?? "")
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
  return list.length > 0 ? list : [...DEFAULT_GEMINI_MODELS];
}

export function isMockAIEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.AI_PROVIDER === "mock") return true;
  if (!env.GEMINI_API_KEY?.trim() && env.NODE_ENV !== "production") return true;
  return false;
}

export function getAIProvider(env: NodeJS.ProcessEnv = process.env): MarginAIProvider {
  if (env.AI_PROVIDER === "mock") return new MockProvider();
  const key = env.GEMINI_API_KEY?.trim();
  if (key) return new GeminiProvider(key, parseModelList(env.GEMINI_MODEL));
  if (env.NODE_ENV !== "production") return new MockProvider();
  throw new AIError("config", "GEMINI_API_KEY is not configured");
}

export { AIError, toKoreanAIErrorMessage } from "./provider";
export type { AIImage, MarginAIProvider, OcrExtraction, VocabExplanation } from "./provider";
