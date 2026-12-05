// Zips dist/ into safeher-<version>.zip (for sharing or the Chrome Web Store).
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, rmSync } from "node:fs";

const { version } = JSON.parse(readFileSync("dist/manifest.json", "utf8"));
const out = `safeher-${version}.zip`;
rmSync(out, { force: true });
// bsdtar (built into Windows 10+ and macOS) writes a zip with -a. On Windows,
// call it by full path: Git Bash puts GNU tar first on PATH, and GNU tar
// ignores -a and writes a tar file with a .zip name.
const tar = process.platform === "win32" ? `${process.env.SystemRoot ?? "C:/Windows"}/System32/tar.exe` : "tar";
try {
  // List top-level entries (not ".") so manifest.json sits at the zip root.
  execFileSync(tar, ["-a", "-c", "-f", out, "-C", "dist", ...readdirSync("dist")], { stdio: "inherit" });
} catch {
  execFileSync("zip", ["-r", `../${out}`, "."], { cwd: "dist", stdio: "inherit" });
}
console.log(`Packaged ${out}`);
