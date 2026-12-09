// Validates extension/manifest.json for the Google Calendar Default extension.
// Usage: node scripts/check-manifest.mjs   (exit code 1 on any problem)
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const extDir = join(root, "extension");
const errors = [];
const fail = (msg) => errors.push(msg);

let manifest;
try {
  manifest = JSON.parse(readFileSync(join(extDir, "manifest.json"), "utf8"));
} catch (err) {
  console.error(`manifest.json is missing or not valid JSON: ${err.message}`);
  process.exit(1);
}

const fileExists = (rel, what) => {
  if (!rel || !existsSync(join(extDir, rel))) fail(`${what} not found: ${rel}`);
};

if (manifest.manifest_version !== 3) fail("manifest_version must be 3");
if (manifest.name !== "Google Calendar Default") fail('name must be "Google Calendar Default"');
if (!manifest.version) fail("version is required");
if (!Array.isArray(manifest.permissions) || !manifest.permissions.includes("storage")) {
  fail('permissions must include "storage"');
}

const broad = ["<all_urls>", "*://*/*", "http://*/*", "https://*/*"];
for (const p of [...(manifest.permissions || []), ...(manifest.host_permissions || [])]) {
  if (broad.includes(p)) fail(`broad permission not allowed: ${p}`);
}

fileExists(manifest.action && manifest.action.default_popup, "action.default_popup");
if (manifest.background) fileExists(manifest.background.service_worker, "background.service_worker");

const scripts = manifest.content_scripts || [];
if (!scripts.some((cs) => (cs.matches || []).includes("https://calendar.google.com/*"))) {
  fail("a content script must match https://calendar.google.com/*");
}
for (const cs of scripts) {
  for (const m of cs.matches || []) {
    if (broad.includes(m)) fail(`content script match too broad: ${m}`);
  }
  for (const f of [...(cs.js || []), ...(cs.css || [])]) fileExists(f, "content script file");
}

if (errors.length) {
  console.error("Manifest check failed:\n- " + errors.join("\n- "));
  process.exit(1);
}
console.log("Manifest check passed.");
