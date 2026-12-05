// Builds the unpacked extension into dist/.  Usage: npm run build
//
// Optional settings (environment variables, or a .env file in the project root):
//   SAFEHER_SUPABASE_URL, SAFEHER_SUPABASE_ANON_KEY  where "Get help from Tsinat"
//     sends cases (see supabase/schema.sql). Without them that option says it
//     isn't set up and sends nothing.
//   SAFEHER_OUT  output folder (default dist), used by the tests.
import { build } from "esbuild";
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";

if (existsSync(".env")) process.loadEnvFile(".env");
const out = process.env.SAFEHER_OUT || "dist";
const cases = process.env.SAFEHER_SUPABASE_URL && process.env.SAFEHER_SUPABASE_ANON_KEY
  ? { url: process.env.SAFEHER_SUPABASE_URL.trim(), key: process.env.SAFEHER_SUPABASE_ANON_KEY.trim() }
  : null;
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

// Static files
for (const p of ["manifest.json", "ui.css", "icons", "popup/popup.html", "popup/popup.css", "options/options.html", "options/options.css", "help/help.html", "help/help.css"]) {
  cpSync(`src/${p}`, `${out}/${p}`, { recursive: true });
}

const common = { bundle: true, target: "chrome116", minify: false, sourcemap: false, logLevel: "warning", legalComments: "none" };

await build({ ...common, entryPoints: { background: "src/background.js" }, format: "esm", outdir: out,
  define: { __SAFEHER_CASES__: JSON.stringify(cases) } });
await build({ ...common, entryPoints: { content: "src/content/content.js" }, format: "iife", outdir: out,
  define: { __SAFEHER_BUILD__: JSON.stringify(new Date().toISOString().slice(0, 16).replace("T", " ")) } });
await build({ ...common, entryPoints: { "popup/popup": "src/popup/popup.js", "options/options": "src/options/options.js", "help/help": "src/help/help.js" }, format: "iife", outdir: out });

const manifest = JSON.parse(readFileSync(`${out}/manifest.json`, "utf8"));
console.log(`Built SafeHer ${manifest.version} -> ${out}/` + (cases ? ` (cases go to ${new URL(cases.url).host})` : " (Tsinat cases not configured)"));
writeFileSync(`${out}/BUILD_INFO.txt`, `SafeHer ${manifest.version}\nBuilt ${new Date().toISOString()}\nLoad this folder via chrome://extensions > Developer mode > Load unpacked.\n`);
