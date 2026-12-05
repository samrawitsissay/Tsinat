// Builds the unpacked extension into dist/.  Usage: npm run build
import { build } from "esbuild";
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const out = "dist";
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

// Static files
for (const p of ["manifest.json", "ui.css", "icons", "popup/popup.html", "popup/popup.css", "options/options.html", "options/options.css"]) {
  cpSync(`src/${p}`, `${out}/${p}`, { recursive: true });
}

const common = { bundle: true, target: "chrome116", minify: false, sourcemap: false, logLevel: "warning", legalComments: "none" };

await build({ ...common, entryPoints: { background: "src/background.js" }, format: "esm", outdir: out });
await build({ ...common, entryPoints: { content: "src/content/content.js" }, format: "iife", outdir: out,
  define: { __SAFEHER_BUILD__: JSON.stringify(new Date().toISOString().slice(0, 16).replace("T", " ")) } });
await build({ ...common, entryPoints: { "popup/popup": "src/popup/popup.js", "options/options": "src/options/options.js" }, format: "iife", outdir: out });

const manifest = JSON.parse(readFileSync(`${out}/manifest.json`, "utf8"));
console.log(`Built SafeHer ${manifest.version} -> ${out}/`);
writeFileSync(`${out}/BUILD_INFO.txt`, `SafeHer ${manifest.version}\nBuilt ${new Date().toISOString()}\nLoad this folder via chrome://extensions > Developer mode > Load unpacked.\n`);
