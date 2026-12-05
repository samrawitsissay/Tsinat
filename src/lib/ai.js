// SafeHer AI engine: context-aware analysis with a large language model.
// Runs only when the user has turned AI on and added their own API key.
// Only the message (plus, if allowed, a few earlier messages from the same
// conversation) is sent. Nothing else from the page is ever included.
//
// Providers (src/lib/providers/*) share the prompt, the output schema and the
// result format defined here, so they are interchangeable.

import { CATEGORIES, suggestionsFor } from "./categories.js";
import { AIUnavailableError } from "./prompt.js";
export { AIUnavailableError };
import { analyzeWithGemini, GEMINI_MODELS } from "./providers/gemini.js";
import { analyzeWithClaude, CLAUDE_MODEL } from "./providers/claude.js";

export const PROVIDERS = {
  gemini: { name: "Google Gemini", keyField: "geminiKey", models: GEMINI_MODELS, run: analyzeWithGemini,
            keyHelp: "Free key at aistudio.google.com" },
  claude: { name: "Anthropic Claude", keyField: "claudeKey", models: [CLAUDE_MODEL], run: analyzeWithClaude,
            keyHelp: "Key at console.anthropic.com" },
};

export function buildUserContent(text, context) {
  const ctx = (context || []).filter(Boolean).slice(-5);
  return (ctx.length ? `<context>\n${ctx.map((c, i) => `[${i + 1}] ${c}`).join("\n")}\n</context>\n\n` : "") +
    `<message>\n${text}\n</message>`;
}

/**
 * Analyse a message with the chosen provider.
 * options: { provider: "gemini" | "claude", apiKey, fetch? (tests) }
 */
export async function analyzeWithAI(text, context, { provider = "gemini", apiKey, ...rest } = {}) {
  const p = PROVIDERS[provider];
  if (!p) throw new AIUnavailableError(`Unknown AI provider "${provider}".`);
  if (!apiKey) throw new AIUnavailableError(`No ${p.name} API key configured.`);
  const { raw, model } = await p.run(buildUserContent(text, context), apiKey, rest);
  return normalizeAIResult(raw, model, provider);
}

/** Validate and clean the model's JSON into SafeHer's result shape. */
export function normalizeAIResult(raw, model, provider) {
  const level = ["none", "concerning", "high"].includes(raw?.level) ? raw.level : "concerning";
  const categories = (Array.isArray(raw?.categories) ? raw.categories : [])
    .filter((c) => CATEGORIES[c?.id])
    .map((c) => ({ id: c.id, label: CATEGORIES[c.id].label, score: clamp(Number(c.confidence) || 0.5) }))
    .sort((a, b) => b.score - a.score);
  const suggestions = (Array.isArray(raw?.suggestions) ? raw.suggestions : []).filter((s) => typeof s === "string" && s.trim()).slice(0, 4);
  return {
    level,
    confidence: level === "none" ? 0.9 : categories[0]?.score ?? 0.7,
    categories: level === "none" ? [] : categories,
    explanation: String(raw?.explanation || "").trim() || "No explanation provided.",
    suggestions: level === "none" ? [] : suggestions.length ? suggestions : suggestionsFor(categories.map((c) => c.id), level),
    engine: "ai",
    provider,
    model,
  };
}

const clamp = (n) => Math.max(0, Math.min(1, Math.round(n * 100) / 100));
