// Runs the labeled dataset through the on-device detector and reports
// accuracy. Exit code 1 if any case fails.  Usage: npm test
import { analyzeLocal } from "../src/lib/detector.js";
import { CASES } from "./dataset.mjs";

let tp = 0, fp = 0, tn = 0, fn = 0, catMiss = 0;
const failures = [];

for (const c of CASES) {
  const r = analyzeLocal(c.text);
  const flagged = r.level !== "none";
  const ids = r.categories.map((x) => x.id);
  if (c.expect === "flag-ok") continue;
  const shouldFlag = c.expect !== "none";

  if (shouldFlag && flagged) tp++;
  else if (shouldFlag) fn++;
  else if (flagged) fp++;
  else tn++;

  let ok = shouldFlag === flagged;
  if (ok && c.expect === "high" && r.level !== "high") ok = false;
  if (ok && c.cats) {
    const missing = c.cats.filter((x) => !ids.includes(x));
    if (missing.length) { ok = false; catMiss++; }
  }
  if (!ok) failures.push({ text: c.text, expected: c.expect, cats: c.cats, got: r.level, gotCats: ids });
}

const total = tp + fp + tn + fn;
const precision = tp / (tp + fp || 1);
const recall = tp / (tp + fn || 1);
console.log(`Cases: ${total}  TP ${tp}  FP ${fp}  TN ${tn}  FN ${fn}`);
console.log(`Precision ${(precision * 100).toFixed(1)}%  Recall ${(recall * 100).toFixed(1)}%  Accuracy ${(((tp + tn) / total) * 100).toFixed(1)}%`);
console.log(`Strict passes (level + categories): ${CASES.filter((c) => c.expect !== "flag-ok").length - failures.length}/${CASES.filter((c) => c.expect !== "flag-ok").length}`);
if (failures.length) {
  console.log("\nFailures:");
  for (const f of failures) console.log(" -", JSON.stringify(f));
  process.exit(1);
}
