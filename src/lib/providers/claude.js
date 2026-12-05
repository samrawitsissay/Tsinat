// Claude provider (Anthropic SDK).
import Anthropic from "@anthropic-ai/sdk";
import { SYSTEM_PROMPT, OUTPUT_SCHEMA, AIUnavailableError } from "../prompt.js";

export const CLAUDE_MODEL = "claude-opus-5-5";

export async function analyzeWithClaude(userContent, apiKey, clientOptions = {}) {
  // The key belongs to the user, is stored only in this browser and is used
  // only from the extension's service worker (never from web pages).
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 2, timeout: 60_000, ...clientOptions });

  let response;
  try {
    response = await client.beta.messages.create({
      model: CLAUDE_MODEL,
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: { type: "json_schema", schema: OUTPUT_SCHEMA } },
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: userContent }],
    });
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) throw new AIUnavailableError("The API key was rejected. Check it in SafeHer settings.");
    if (error instanceof Anthropic.PermissionDeniedError) throw new AIUnavailableError("This API key doesn't have access to the model.");
    if (error instanceof Anthropic.RateLimitError) throw new AIUnavailableError("AI rate limit reached. Try again in a minute.");
    if (error instanceof Anthropic.APIConnectionError) throw new AIUnavailableError("Couldn't reach the AI service (offline?).");
    if (error instanceof Anthropic.APIError) throw new AIUnavailableError(`AI service error (${error.status ?? "unknown"}).`);
    throw error;
  }

  if (response.stop_reason === "refusal") throw new AIUnavailableError("The AI declined to analyse this message.");
  if (response.stop_reason === "max_tokens") throw new AIUnavailableError("The AI response was cut off.");
  const textBlock = response.content.find((b) => b.type === "text");
  if (!textBlock) throw new AIUnavailableError("Empty AI response.");
  return { raw: JSON.parse(textBlock.text), model: response.model };
}
