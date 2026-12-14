import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const read = path => readFile(new URL(path, import.meta.url), "utf8");
const root = new URL("../", import.meta.url);
const [html, sw, manifestText] = await Promise.all([
  readFile(new URL("index.html", root), "utf8"),
  readFile(new URL("sw.js", root), "utf8"),
  readFile(new URL("manifest.json", root), "utf8")
]);

const localAssets = [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
  .map(match => match[1])
  .filter(value => value.startsWith("./") && !value.startsWith("./#"));
for (const asset of localAssets) {
  const cleanPath = decodeURIComponent(asset.split("?")[0].split("#")[0]);
  try {
    await readFile(new URL(cleanPath, root));
  } catch {
    assert.fail(`HTML references a missing local asset: ${asset}`);
  }
}

const elementIds = [...html.matchAll(/\\bid=["']([^"']+)["']/g)].map(match => match[1]);
const duplicateIds = elementIds.filter((id, index) => elementIds.indexOf(id) !== index);
assert.deepEqual([...new Set(duplicateIds)], [], "HTML element IDs must be unique");

const pageIds = new Set([...html.matchAll(/<section[^>]*\\bid=["']page-([^"']+)["']/g)].map(match => match[1]));
const navigationTargets = [...html.matchAll(/\\bdata-page=["']([^"']+)["']/g)].map(match => match[1]);
for (const target of navigationTargets) {
  assert.ok(pageIds.has(target), `Navigation points to a missing page: ${target}`);
}
assert.ok(pageIds.has("profile"), "Creator profile page must remain available");
assert.ok(html.includes('id="profile-stat-creations"') && html.includes('id="profile-stat-followers"') && html.includes('id="profile-stat-following"'), "Creator profile statistics must use data-bound elements");
const profileStats = html.match(/<div class="stats"[^>]*>[\\s\\S]*?<\\/div>/)?.[0] || "";
assert.doesNotMatch(profileStats, /<strong>\\s*\\d+\\s*<\\/strong>/, "Profile statistics must not contain fabricated hardcoded numbers");

const requiredIds = [
  "main-content",
  "connection-status",
  "app-update-status",
  "app-update-button",
  "notifications-dialog",
  "inbox-dialog",
  "auth-dialog"
];
for (const id of requiredIds) {
  assert.match(html, new RegExp(`id=["']${id}["']`), `Missing required app element: #${id}`);
}

const manifest = JSON.parse(manifestText);
assert.ok(manifest.name && manifest.short_name, "PWA manifest needs name and short_name");
assert.ok(manifest.start_url && manifest.display, "PWA manifest needs start_url and display mode");
assert.match(sw, /const CACHE = ["']tiknation-shell-v\d+["']/, "Service worker cache version is missing");
assert.match(sw, /SKIP_WAITING/, "Service worker update handoff is missing");

console.log(`TikNation smoke checks passed: ${localAssets.length} local asset references, ${requiredIds.length} core UI anchors, valid PWA manifest, and service-worker update hooks.`);
