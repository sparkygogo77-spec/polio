/**
 * 🔄 TOPUPDATE (J, 13 Dec 2026: "my button isnt letting me know for some reason and it should be in the top bar").
 *   node tests/topupdate.mjs        (no server, no browser)
 *  1. what the Helper key says: quiet when the Helper has nothing new, glowing only when one of its own files changed;
 *  2. the Helper counts its own changed files, from the real repository, and says "not known" rather than "nothing";
 *  3. no words in the Builder use an emoji Windows 10 draws as an empty box, and a chat's own is swapped for an older one.
 * Covers: src/features/home/helperRules.ts, helper/server/liveLag.ts, helper/server/ownFiles.ts, src/core/lib/oldEmoji.ts
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = await import("../src/features/home/helperRules.ts");
const L = await import("../helper/server/liveLag.ts");
const O = await import("../helper/server/ownFiles.ts");
const E = await import("../src/core/lib/oldEmoji.ts");

/* 1 */
const h = (commit, doors = ["helper/update", "live/lag"]) => ({ commit, doors });
const lag = (x) => ({ late: false, merges: 0, since: null, live: "B", vercel: null, error: null, ...x });
const k = (...a) => { const s = R.lookAt(...a); return s.k + (s.k === "current" ? (s.same ? "" : "/nothing new") : s.k === "behind" ? `/${s.files}` : ""); };
assert.equal(k(null, "B", null), "none");
assert.equal(k(h("A"), null, null), "nolive");
assert.equal(k(h("B"), "B", lag({ helperNew: 0 })), "current");
assert.equal(k(h("A"), "B", lag({ helperNew: 0 })), "current/nothing new", "a Builder-only merge is no Helper update");
assert.equal(k(h("A"), "B", lag({ helperNew: 4 })), "behind/4");
assert.equal(k(h("A"), "B", lag({ helperNew: null })), "behind/null", "not known is never hidden");
assert.equal(k(h("A"), "B", lag({ helperNew: 0, error: "GitHub said 401" })), "behind/0", "a look that failed cannot say nothing is new");
assert.equal(k(h("A"), "C", lag({ helperNew: 2 })), "current/nothing new", "the site went live a moment ago: wait for the Helper's next look");
assert.equal(k(h("A"), "B", lag({})), "behind/null", "a Helper from before the count");
assert.equal(k(h("A", ["lanes"]), "B", null), "old");
assert.match(R.lagWords(lag({ late: true, merges: 1, since: 5, vercel: "limited" }), () => "3:00"), /^1 change is merged .* since 3:00\. Vercel says: limited$/);
assert.equal(R.lagWords(lag({}), () => ""), null);
console.log("1. what the key says: ok");

/* 2 */
const own = O.ownFiles(ROOT);
assert.ok(own.has("helper/server/main.ts") && own.has("src/features/agents/lanes.ts") && own.has("src/features/feed/feedData.ts"), "its own files and the Builder's it loads");
assert.ok(own.has("src/features/agents/kinds/kinds.ts"), "followed to the end");
assert.ok(!own.has("src/features/home/HomeLayer.tsx") && own.size < 400, `the Builder's pages are not the Helper's (${own.size})`);
assert.equal(O.countOwn(own, ["src/features/home/HomeLayer.tsx", "tests/x.mjs"]), 0);
assert.equal(O.countOwn(own, ["helper/install/update.ps1", "src/features/agents/lanes.ts", "package-lock.json"]), 3);
let cmp = { status: "ahead", files: [] }, fail = false;
const f = async (url) => {
  if (fail && url.includes("/compare/mine")) return { ok: false, status: 502, json: async () => ({}) };
  return { ok: true, status: 200, json: async () => url.endsWith("/api/version") ? { commit: "live" } : url.includes("/compare/mine...live") ? cmp : { commits: [] } };
};
const tick = (commit = "mine") => new L.LiveLag({ branch: "base", token: async () => "t", fetch: f, repo: "o/r", own: { commit, count: (x) => O.countOwn(own, x) } }).tick();
cmp.files = [{ filename: "src/features/home/HomeLayer.tsx" }];
assert.equal((await tick()).helperNew, 0);
cmp.files = [{ filename: "src/x.ts", previous_filename: "helper/server/x.ts" }];
assert.equal((await tick()).helperNew, 1, "a file moved away counts");
cmp.files = Array.from({ length: 300 }, (_, i) => ({ filename: `src/a${i}.ts` }));
assert.equal((await tick()).helperNew, null, "GitHub cuts the list at 300");
cmp = { status: "behind", files: [] };
assert.equal((await tick()).helperNew, 0);
assert.equal((await tick("live")).helperNew, 0);
fail = true; const bad = await tick(); assert.ok(bad.error && bad.helperNew === null);
console.log(`2. the Helper counts its own (${own.size} files): ok`);

/* 3 */
const bad3 = [];
const walk = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.(tsx?|json)$/.test(e.name)) look(p); } };
const look = (p) => {
  const text = readFileSync(p, "utf8");
  if (!E.tooNew(text).length || /oldEmoji\.ts$/.test(p)) return;
  if (p.endsWith(".json")) { if (/whats-new/.test(p)) bad3.push(`${p}: ${E.tooNew(text).join("")}`); return; }
  const s = ts.createSourceFile(p, text, ts.ScriptTarget.Latest, true, p.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const v = (n) => { if ((ts.isStringLiteralLike(n) || ts.isTemplateHead(n) || ts.isTemplateMiddleOrTemplateTail(n) || ts.isJsxText(n)) && E.tooNew(n.text).length) bad3.push(`${p}:${s.getLineAndCharacterOfPosition(n.getStart()).line + 1} ${E.tooNew(n.text).join("")}`); ts.forEachChild(n, v); };
  v(s);
};
walk(join(ROOT, "src"));
assert.deepEqual(bad3, [], "emoji J's PC draws as an empty box (src/core/lib/oldEmoji.ts names older ones)");
assert.equal(E.shown("🪟"), "🖥️"); assert.equal(E.shown("🧭"), "🧭"); assert.equal(E.shown("🪮"), "🔹"); assert.equal(E.shown(""), "");
for (const ok of ["🪐", "🪁", "🪓", "🧿", "🟪", "🩸", "🛠", "🥱", "🧸", "🪀", "🦾", "🪂", "🛕", "🦩"]) assert.deepEqual(E.tooNew(ok), [], `${ok} is drawn on Windows 10`);
console.log("3. no empty boxes: ok\n\nall passed");
