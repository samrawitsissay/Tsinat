// Tests the AI providers against a mock fetch: request shape, parsing,
// model fallback and error -> on-device fallback. No key or network needed.
import { analyzeWithAI, AIUnavailableError } from "../src/lib/ai.js";

let failed = 0;
const check = (cond, label) => { console.log(`${cond ? "PASS" : "FAIL"}  ${label}`); if (!cond) failed++; };
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "request-id": "req_test" } });
const expectFallback = async (label, fn) => {
  try { await fn(); check(false, label); } catch (e) { check(e instanceof AIUnavailableError, label); return e; }
};

const RESULT = {
  level: "high", categories: [{ id: "stalking", confidence: 0.92 }, { id: "bogus", confidence: 1 }],
  explanation: "Claims to know your home location.", suggestions: ["Tell someone you trust."],
};

// ===================== Gemini =====================
console.log("-- Gemini");
const geminiOk = (text, model = "gemini-3.1-flash-lite") => json(200, {
  candidates: [{ content: { role: "model", parts: [{ text, thoughtSignature: "x" }] }, finishReason: "STOP" }], modelVersion: model,
});

{
  const calls = [];
  const r = await analyzeWithAI("I know where you live", ["hi", "why are you ignoring me"], {
    provider: "gemini", apiKey: "g-test",
    fetch: async (url, init) => { calls.push({ url: String(url), init, body: JSON.parse(init.body) }); return geminiOk(JSON.stringify(RESULT)); },
  });
  const c = calls[0];
  check(calls.length === 1 && c.url.endsWith("/models/gemini-3.1-flash-lite:generateContent"), "calls Gemini 3.1 Flash Lite first");
  check(new Headers(c.init.headers).get("x-goog-api-key") === "g-test", "sends the user's key in a header (not the URL)");
  check(c.body.generationConfig.responseMimeType === "application/json" && c.body.generationConfig.responseJsonSchema?.properties?.level, "requests structured JSON output");
  check(c.body.safetySettings.every((s) => s.threshold === "BLOCK_NONE"), "content filters relaxed so abusive messages can be analysed");
  check(c.body.contents[0].parts[0].text.includes("why are you ignoring me"), "includes conversation context");
  check(/SafeHer/.test(c.body.systemInstruction.parts[0].text), "sends the SafeHer instructions");
  check(r.level === "high" && r.provider === "gemini" && r.categories.length === 1, "parses result and drops unknown categories");
}

{
  const tried = [];
  const r = await analyzeWithAI("x", [], {
    provider: "gemini", apiKey: "g", fetch: async (url) => {
      tried.push(String(url).match(/models\/([^:]+)/)[1]);
      return tried.length === 1 ? json(429, { error: { code: 429, status: "RESOURCE_EXHAUSTED" } })
        : geminiOk("```json\n" + JSON.stringify(RESULT) + "\n```", "gemma-4-31b-it");
    },
  });
  check(tried.join(",") === "gemini-3.1-flash-lite,gemma-4-31b-it" && r.model === "gemma-4-31b-it", "Flash Lite rate-limited -> switches to Gemma");
  check(r.level === "high", "handles JSON wrapped in ``` fences");
}

{
  let n = 0;
  await expectFallback("bad key -> stops at once, falls back to on-device", () => analyzeWithAI("x", [], {
    provider: "gemini", apiKey: "bad",
    fetch: async () => { n++; return json(401, { error: { code: 401, message: "API key not valid.", status: "UNAUTHENTICATED" } }); },
  }));
  check(n === 1, "bad key doesn't waste calls on other models");
}

{
  const e = await expectFallback("all models busy -> falls back to on-device", () => analyzeWithAI("x", [], {
    provider: "gemini", apiKey: "g", fetch: async () => json(503, { error: { code: 503, status: "UNAVAILABLE" } }),
  }));
  check(/quota|busy/.test(e?.message), "explains that the free quota is busy or used up");
}

await expectFallback("safety block on every model -> on-device", () => analyzeWithAI("x", [], {
  provider: "gemini", apiKey: "g", fetch: async () => json(200, { promptFeedback: { blockReason: "OTHER" } }),
}));
await expectFallback("offline -> on-device", () => analyzeWithAI("x", [], {
  provider: "gemini", apiKey: "g", fetch: async () => { throw new TypeError("Failed to fetch"); },
}));

// ===================== Claude =====================
console.log("-- Claude");
const claudeOk = (payload, extra = {}) => json(200, {
  id: "msg_test", type: "message", role: "assistant", model: "claude-opus-5-5", stop_reason: "end_turn",
  content: [{ type: "text", text: JSON.stringify(payload) }], usage: { input_tokens: 10, output_tokens: 10 }, ...extra,
});
{
  const cap = {};
  const r = await analyzeWithAI("I know where you live", ["why are you ignoring me"], {
    provider: "claude", apiKey: "sk-test", maxRetries: 0,
    fetch: async (url, init) => { cap.url = String(url); cap.body = JSON.parse(init.body); cap.headers = new Headers(init.headers); return claudeOk(RESULT); },
  });
  check(new URL(cap.url).pathname === "/v1/messages", "calls the Messages API");
  check(cap.body.model === "claude-opus-5-5", "uses claude-opus-5-5");
  check(cap.body.output_config?.format?.type === "json_schema" && cap.body.output_config?.effort === "low", "structured JSON output, low effort");
  check(cap.body.fallbacks === "default" && (cap.headers.get("anthropic-beta") || "").includes("server-side-fallback-2026-07-01"), "refusal fallback enabled");
  check(cap.headers.get("authorization") === "Bearer sk-test", "sends the user's key");
  check(!("temperature" in cap.body) && !("thinking" in cap.body), "no sampling params or thinking config");
  check(r.level === "high" && r.provider === "claude", "parses result");
}
for (const [status, label] of [[401, "bad key"], [429, "rate limit"], [500, "server error"]]) {
  await expectFallback(`${label} (${status}) -> on-device`, () => analyzeWithAI("x", [], {
    provider: "claude", apiKey: "sk", maxRetries: 0, fetch: async () => json(status, { type: "error", error: { type: "error", message: "nope" } }),
  }));
}
await expectFallback("refusal -> on-device", () => analyzeWithAI("x", [], {
  provider: "claude", apiKey: "sk", maxRetries: 0, fetch: async () => claudeOk({}, { stop_reason: "refusal", content: [] }),
}));

// ===================== Shared =====================
console.log("-- Shared");
await expectFallback("no key -> on-device", () => analyzeWithAI("x", [], { provider: "gemini", apiKey: "" }));
await expectFallback("unknown provider -> on-device", () => analyzeWithAI("x", [], { provider: "nope", apiKey: "k" }));

console.log(failed ? `\n${failed} failed` : "\nAll AI engine checks passed");
process.exit(failed ? 1 : 0);
