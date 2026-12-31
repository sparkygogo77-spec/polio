// Signed in with the GitHub key, a picture over 4 MB is skipped with the reason, and its site and the rest are saved.
// It was refused with "the server is down", so the whole site failed every sync and nothing said why.
// No network, no account: the server is the real upload route with a stand-in sign-in, reached through a stand-in fetch.
// Run: node tests/account-big-github.mjs
// Covers: src/features/account/sync.ts, src/app/api/account/upload/route.ts
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import ts from "typescript";

const require = createRequire(import.meta.url);
function load(path, imports) {
  const { outputText } = ts.transpileModule(readFileSync(new URL("../src/" + path, import.meta.url), "utf8"), { fileName: path, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  const exports = {};
  new Function("require", "exports", outputText)((id) => imports[id] ?? require(id), exports);
  return exports;
}
const box = new Map();
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v), removeItem: (k) => box.delete(k) } });

let kind = "github", handled = 0;
const json = (b, status = 200) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json" } });
const route = load("app/api/account/upload/route.ts", {
  "@vercel/blob/client": { handleUpload: async () => { handled++; return { type: "blob.generate-client-token", clientToken: "STANDIN" }; } },
  "../core": { dataPath: () => true, ITEM_MAX: 60 * 1024 * 1024 },
  "../guard": { answer: json, guard: async () => ({ who: {}, store: { kind } }), said: (h) => h },
});
const MB = 1024 * 1024;
const pic = (id, mb) => ({ id, type: "image/png", data: Buffer.alloc(mb * MB, 7).toString("base64") });
let backup, saved, uploads;
globalThis.fetch = async (url, init = {}) => {
  if (url === "/api/account/upload") return route.POST(new Request("http://localhost" + url, { method: "POST", headers: init.headers, body: init.body }));
  const u = new URL(url, "http://localhost"), path = u.searchParams.get("path");
  if (!path) return json({ items: [] });
  if (init.method === "PUT") { saved.push(path); return json({ etag: "e" + saved.length }); }
  return json({}, 404);
};
const project = { id: "site1", name: "Ponsstars", updatedAt: 5 };
const store = { getState: () => ({ projects: [project], activeId: "site1" }), persist: { rehydrate: async () => {} } };
const { syncAll, reportSays } = load("features/account/sync.ts", {
  "@vercel/blob/client": { upload: async (path, _b, o) => {
    /* As @vercel/blob 2.8.1: any refusal is one fixed sentence. */
    const r = await fetch(o.handleUploadUrl, { method: "POST", headers: o.headers, body: JSON.stringify({ type: "blob.generate-client-token", payload: { pathname: path } }) });
    if (!r.ok) throw new Error("Failed to  retrieve the client token");
    uploads.push(path); return { etag: "big" };
  } },
  "@/features/builds/store": { useBuilds: store },
  "@/features/studio/backup": { makeBackup: async () => structuredClone(backup), readBackup: () => null, loadBackup: async () => ({ ok: false }) },
  "@/features/studio/docStore": { flushDocs: async () => {}, writeDocNow: async () => {} },
  "@/features/studio/pictures": { keepAll: async () => {} },
  "@/features/studio/captureRuns": { keepAllRuns: () => {}, mergeRemembered: (a) => a, readRuns: () => ({ runs: [] }) },
  "@/features/studio/shelf/ui": { learnedNow: () => ({}), useLearned: { getState: () => ({}), setState() {} } },
  "@/features/studio/system/store": { libraryList: () => [], mergeLibrary: () => {} },
  "./gone": { mergeGone: (a) => a, readGone: () => [], writeGone: () => {} },
});
beforeEach(() => { box.clear(); saved = []; uploads = []; handled = 0; kind = "github"; backup = { site: { name: "Ponsstars" }, doc: {}, pictures: [pic("pic_big", 5), pic("pic_small", 1)] }; });

test("GitHub sign-in: the big picture is skipped in words, the site and the small one are saved", async () => {
  const r = await syncAll("ghp_STANDIN");
  assert.equal(r.up, 1);
  assert.deepEqual(r.failed, []);
  assert.deepEqual(r.skipped.map((k) => k.id), ["pic_big"]);
  assert.match(r.skipped[0].says, /over 4 MB/);
  assert.ok(saved.some((p) => p.includes("pic_small")) && saved.some((p) => p.startsWith("data/sites/")), saved.join());
});
test("a site whose own document is over 4 MB says why it was not saved", async () => {
  backup = { site: { name: "Ponsstars" }, doc: { words: "x".repeat(5 * MB) }, pictures: [] };
  const r = await syncAll("ghp_STANDIN");
  assert.equal(r.up, 0);
  assert.match(reportSays(r), /Could not save Ponsstars \(It is over 4 MB/);
});
test("the Blob store still takes a big one", async () => {
  kind = "blob";
  const r = await syncAll("polio_STANDIN");
  assert.equal(r.up, 1);
  assert.equal(r.skipped.length, 0);
  assert.equal(uploads.length, 1);
  assert.equal(handled, 1);
});
