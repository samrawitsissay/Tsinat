// Compares the on-device engine and an AI provider on the held-out and blind sets.
//   GEMINI_API_KEY=...  npm run eval:ai            (Gemini, default)
//   ANTHROPIC_API_KEY=... npm run eval:ai -- claude
// Reads keys from .env if present. Makes one request per case (~70), paced
// for Gemini's free tier (15 requests/minute).
import { readFileSync, existsSync } from "node:fs";
import { analyzeLocal } from "../src/lib/detector.js";
import { analyzeWithAI } from "../src/lib/ai.js";
import * as holdout from "../test/holdout.mjs";
import * as blind from "../test/blind.mjs";
import * as blind3 from "../test/blind3.mjs";

if (existsSync(".env")) {
  for (const line of readFileSync(".env", "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}
const provider = process.argv[2] === "claude" ? "claude" : "gemini";
const apiKey = provider === "claude" ? process.env.ANTHROPIC_API_KEY : process.env.GEMINI_API_KEY;
if (!apiKey) { console.error(`Set ${provider === "claude" ? "ANTHROPIC_API_KEY" : "GEMINI_API_KEY"} (or put it in .env).`); process.exit(1); }
const pauseMs = provider === "gemini" ? 4500 : 0;

const only = process.argv.find((a) => a.startsWith("--set="))?.slice(6);
const sets = [["holdout", holdout], ["blind", blind], ["blind3", blind3]].filter(([n]) => !only || only.split(",").includes(n));
const cases = sets.flatMap(([set, m]) => [
  ...m.HARMFUL.map((text) => ({ set, text, harmful: true })),
  ...m.BENIGN.map((text) => ({ set, text, harmful: false })),
]);

const blank = () => ({ tp: 0, fp: 0, fn: 0, tn: 0 });
const score = { local: Object.fromEntries(sets.map(([n]) => [n, blank()])), ai: Object.fromEntries(sets.map(([n]) => [n, blank()])) };
const tally = (s, harmful, flagged) => { harmful ? (flagged ? s.tp++ : s.fn++) : (flagged ? s.fp++ : s.tn++); };
const models = {};
let aiErrors = 0;
const times = [];

for (const [i, c] of cases.entries()) {
  const local = analyzeLocal(c.text);
  tally(score.local[c.set], c.harmful, local.level !== "none");
  const t0 = Date.now();
  let ai;
  try {
    ai = await analyzeWithAI(c.text, [], { provider, apiKey });
    times.push(Date.now() - t0);
    models[ai.model] = (models[ai.model] ?? 0) + 1;
    tally(score.ai[c.set], c.harmful, ai.level !== "none");
  } catch (e) {
    aiErrors++;
    console.log(`  ! AI unavailable: ${e.message}`);
  }
  const wrong = ai && (ai.level !== "none") !== c.harmful;
  console.log(`${wrong ? "✗" : " "} ${String(i + 1).padStart(2)} ${c.harmful ? "HARM" : "OK  "} local=${local.level.padEnd(10)} ai=${(ai?.level ?? "error").padEnd(10)} ${c.text.slice(0, 64)}`);
  if (pauseMs && i < cases.length - 1) await new Promise((r) => setTimeout(r, pauseMs));
}

const fmt = (s) => {
  const recall = s.tp + s.fn ? `${(100 * s.tp / (s.tp + s.fn)).toFixed(0)}% (${s.tp}/${s.tp + s.fn})` : "-";
  const far = s.fp + s.tn ? `${(100 * s.fp / (s.fp + s.tn)).toFixed(0)}% (${s.fp}/${s.fp + s.tn})` : "-";
  return `recall ${recall.padEnd(13)} false alarms ${far}`;
};
console.log(`\nProvider: ${provider}  models used: ${JSON.stringify(models)}  AI errors: ${aiErrors}`);
if (times.length) console.log(`AI response time: median ${times.sort((a, b) => a - b)[Math.floor(times.length / 2)]} ms`);
for (const [set] of sets) {
  console.log(`${set.padEnd(8)} on-device ${fmt(score.local[set])}`);
  console.log(`${"".padEnd(8)} AI        ${fmt(score.ai[set])}`);
}
