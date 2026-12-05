// Gemini provider (Google AI Studio / Gemini API, REST).
//
// Tries each model in GEMINI_MODELS in turn: if one is busy, rate-limited or
// times out, the next one is used. If all fail, the caller falls back to the
// on-device engine. A bad key stops immediately (no point trying others).

import { SYSTEM_PROMPT, OUTPUT_SCHEMA, AIUnavailableError } from "../prompt.js";

// Chosen from the free-tier limits: Flash Lite is fast with 15 requests/min
// and 500/day; Gemma 4 31B has a much larger daily allowance as a backup.
export const GEMINI_MODELS = [
  { id: "gemini-3.1-flash-lite", timeoutMs: 15_000, structured: true },
  { id: "gemma-4-31b-it", timeoutMs: 20_000, structured: true },
];

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";

// SafeHer exists to analyse abusive messages, so Google's content filters are
// relaxed; otherwise the very messages users need help with would be blocked.
const SAFETY = ["HARM_CATEGORY_HARASSMENT", "HARM_CATEGORY_HATE_SPEECH", "HARM_CATEGORY_SEXUALLY_EXPLICIT", "HARM_CATEGORY_DANGEROUS_CONTENT"]
  .map((category) => ({ category, threshold: "BLOCK_NONE" }));

class TryNextModel extends Error {}

export async function analyzeWithGemini(userContent, apiKey, { fetch: fetchImpl = fetch, models = GEMINI_MODELS } = {}) {
  const problems = [];
  for (const model of models) {
    try {
      return await callModel(model, userContent, apiKey, fetchImpl);
    } catch (e) {
      if (e instanceof TryNextModel) { problems.push(`${model.id}: ${e.message}`); continue; }
      throw e;
    }
  }
  if (problems.every((p) => /network error/.test(p))) throw new AIUnavailableError("Couldn't reach the AI service (offline?).");
  const busy = problems.some((p) => /limit|busy|timed out/.test(p));
  throw new AIUnavailableError(busy
    ? "The free Gemini quota is used up or busy right now."
    : `Gemini couldn't analyse this message (${problems.join("; ")}).`);
}

async function callModel(model, userContent, apiKey, fetchImpl) {
  const body = {
    systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
    contents: [{ role: "user", parts: [{ text: userContent }] }],
    safetySettings: SAFETY,
    generationConfig: {
      responseMimeType: "application/json",
      responseJsonSchema: OUTPUT_SCHEMA,
      ...(model.id.startsWith("gemini-") ? { thinkingConfig: { thinkingLevel: "minimal" } } : {}),
    },
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), model.timeoutMs);
  let res;
  try {
    res = await fetchImpl(`${ENDPOINT}/${model.id}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (e) {
    if (e?.name === "AbortError") throw new TryNextModel("timed out");
    throw new TryNextModel("network error"); // a blip: try the next model before giving up
  } finally {
    clearTimeout(timer);
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const status = data?.error?.status;
    if (res.status === 401 || /API_KEY_INVALID|API key not valid/.test(JSON.stringify(data))) {
      throw new AIUnavailableError("The API key was rejected. Check it in SafeHer settings.");
    }
    if (res.status === 403) throw new AIUnavailableError("This API key doesn't have access to Gemini.");
    if (res.status === 429 || status === "RESOURCE_EXHAUSTED") throw new TryNextModel("rate limit reached");
    if (res.status >= 500) throw new TryNextModel("busy");
    if (res.status === 404 || res.status === 400) throw new TryNextModel(data?.error?.message || `HTTP ${res.status}`);
    throw new TryNextModel(`HTTP ${res.status}`);
  }

  if (data?.promptFeedback?.blockReason) throw new TryNextModel(`blocked (${data.promptFeedback.blockReason})`);
  const cand = data?.candidates?.[0];
  if (!cand) throw new TryNextModel("empty response");
  if (cand.finishReason && cand.finishReason !== "STOP") throw new TryNextModel(`stopped: ${cand.finishReason}`);
  const text = (cand.content?.parts ?? []).filter((p) => p.text && !p.thought).map((p) => p.text).join("");
  try {
    return { raw: JSON.parse(stripFences(text)), model: data.modelVersion || model.id };
  } catch {
    throw new TryNextModel("invalid JSON");
  }
}

// Some open models wrap JSON in ```json fences even in JSON mode.
const stripFences = (s) => s.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
