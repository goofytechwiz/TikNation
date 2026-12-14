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

const elementIds = [...html.matchAll(/\bid=["']([^"']+)["']/g)].map(match => match[1]);
const duplicateIds = elementIds.filter((id, index) => elementIds.indexOf(id) !== index);
assert.deepEqual([...new Set(duplicateIds)], [], "HTML element IDs must be unique");

const pageIds = new Set([...html.matchAll(/<section[^>]*\bid=["']page-([^"']+)["']/g)].map(match => match[1]));
const navigationTargets = [...html.matchAll(/\bdata-page=["']([^"']+)["']/g)].map(match => match[1]);
for (const target of navigationTargets) {
  assert.ok(pageIds.has(target), `Navigation points to a missing page: ${target}`);
}
assert.ok(pageIds.has("profile"), "Creator profile page must remain available");
assert.ok(html.includes('id="profile-stat-creations"') && html.includes('id="profile-stat-followers"') && html.includes('id="profile-stat-following"'), "Creator profile statistics must use data-bound elements");
const profileStats = html.match(/<div class="stats"[^>]*>[\s\S]*?<\/div>/)?.[0] || "";
assert.doesNotMatch(profileStats, /<strong>\s*\d+\s*<\/strong>/, "Profile statistics must not contain fabricated hardcoded numbers");

const app = await readFile(new URL("app.js", root), "utf8");
assert.ok(app.includes('else if (currentUser)') && app.includes('Profile unavailable'), "Signed-in users without a loaded profile must not be shown the demo profile");
assert.ok(app.includes('currentProfile.id === currentUser.id'), "Authenticated profile data must belong to the active user");
assert.ok(app.includes('authStateRevision'), "Startup session restoration must guard against stale auth events");
assert.ok(app.includes('creatorPortfolioError') && app.includes('"Unavailable"'), "Creator metrics must distinguish unavailable data from real zero counts");

const privacyMigration = await readFile(new URL("supabase/migrations/20261214213000_remove_legacy_public_follow_read_policy.sql", root), "utf8");
assert.match(privacyMigration, /drop policy if exists "Enable read access for all users" on public\.follows/i, "Follow privacy migration must remove the legacy unconditional public-read policy");

const profileGrantsMigration = await readFile(new URL("supabase/migrations/20261214213500_restrict_profiles_client_column_privileges.sql", root), "utf8");
assert.ok(profileGrantsMigration.includes("revoke select, insert, update on table public.profiles from anon, authenticated"), "Profile migration must remove broad client table privileges");
assert.ok(profileGrantsMigration.includes("grant select (id, username, display_name, bio, avatar_url)"), "Anonymous profile access must be limited to public fields");
assert.ok(profileGrantsMigration.includes("grant update (display_name, bio, avatar_url)"), "Signed-in profile updates must be limited to editable public fields");

const groupDiscussionMigration = await readFile(new URL("supabase/migrations/20261214221500_revoke_anon_group_discussion_access.sql", root), "utf8");
assert.ok(groupDiscussionMigration.includes("revoke all privileges on table public.community_discussion_posts from anon"), "Group discussion posts must not grant anonymous table access");
assert.ok(groupDiscussionMigration.includes("revoke all privileges on table public.community_discussion_comments from anon"), "Group discussion comments must not grant anonymous table access");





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
