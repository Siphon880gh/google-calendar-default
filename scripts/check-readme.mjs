// Checks README.md follows Weng's format and that every image it embeds exists.
// Usage: node scripts/check-readme.mjs   (exit code 1 on any problem)
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];
let readme = "";
try {
  readme = readFileSync(join(root, "README.md"), "utf8");
} catch {
  console.error("README.md is missing");
  process.exit(1);
}

const lines = readme.split("\n").filter((l) => l.trim() !== "");
if (lines[0] !== "By Weng (Weng Fei Fung)") errors.push('first line must be "By Weng (Weng Fei Fung)"');

const badges = [
  "https://img.shields.io/github/last-commit/Siphon880gh/google-calendar-default/main",
  "https://github.com/Siphon880gh",
  "https://www.linkedin.com/in/weng-fung/",
  "https://www.youtube.com/@WengTeachesCode/",
];
badges.forEach((url, i) => {
  if (!lines[i + 1] || !lines[i + 1].includes(url)) errors.push(`badge line ${i + 2} should contain ${url}`);
});
if (readme.includes("REPO_NAME")) errors.push("REPO_NAME placeholder should be replaced");

const images = [...readme.matchAll(/!\[[^\]]*\]\(([^)\s]+)\)/g)]
  .map((m) => m[1])
  .filter((src) => !/^https?:/.test(src));
if (images.length < 4) errors.push(`expected at least 4 local screenshots, found ${images.length}`);
for (const src of images) {
  if (!existsSync(join(root, src))) errors.push(`image not found: ${src}`);
}

for (const section of ["## Features", "## Install", "## Usage", '## "@time" notifications', "## Development & testing", "## Limitations"]) {
  if (!readme.includes(section)) errors.push(`missing section: ${section}`);
}

if (errors.length) {
  console.error("README check failed:\n- " + errors.join("\n- "));
  process.exit(1);
}
console.log(`README check passed (${images.length} screenshots).`);
