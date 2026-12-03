#!/usr/bin/env node
/**
 * 🪶 SLIMMODELS: models are kept by the browser and asked for again on each open (FABLEVIEW measured `no-store`:
 * every open read the whole 22 MB titanoboa again).
 *
 *   1. a model comes back with an ETag (from the file's size and time) and `cache-control: no-cache`;
 *   2. asked again with that ETag, the Helper answers 304 with no body;
 *   3. a changed take (new bytes or a new time) gets a new ETag and comes back whole at once;
 *   4. a .blend download (back to .blend) gets the same treatment, and a wrong ETag gets the file.
 *
 *   node tests/slimmodels-etag.mjs
 *
 * Covers: helper/server/server.ts, helper/server/projects.ts
 */
import { mkdirSync, mkdtempSync, writeFileSync, rmSync, utimesSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

let failed = 0;
const ok = (cond, name, extra = "") => { console.log(`${cond ? "  ok  " : "  FAIL"} ${name}${cond || !extra ? "" : `  (${extra})`}`); if (!cond) failed++; };

const Sv = await import("../helper/server/server.ts");
const Pa = await import("../helper/server/pairing.ts");
const B = "https://builder.test";

const home = mkdtempSync(join(tmpdir(), "slimmodels-"));
const root = join(home, "Documents", "LanternLive");
const put = (rel, body, at) => { const f = join(root, rel); mkdirSync(join(f, ".."), { recursive: true }); writeFileSync(f, body); const t = at / 1000; utimesSync(f, t, t); };
put("creatures/croc/croc_r1_t1.glb", "glTF-take-1", Date.parse("2026-12-02T10:00:00Z"));
put("lanterns/dark.blend", "BLENDER-v1", Date.parse("2026-12-01T10:00:00Z"));
mkdirSync(join(home, "pleo", "handovers"), { recursive: true });
const lanesFile = join(home, "pleo", "handovers", "lanes.json");
writeFileSync(lanesFile, "{}");

const helper = await Sv.startHelperServer({ runner: { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) }, pairing: new Pa.Pairing({ show: () => {} }), port: 0, builderOrigin: B, lanes: { file: lanesFile, beats: join(home, "beats") }, modelHome: home, blender: null, modelCache: join(home, "cache"), blenderRun: async () => ({ code: 1, err: "no" }) });
const at = (p) => `http://127.0.0.1:${helper.port}${p}`;
const get = (p, extra = {}) => fetch(at(p), { headers: { origin: B, ...extra } });
const M = "/projects/model?project=lanterns&path=creatures/croc/croc_r1_t1.glb";
try {
  console.log("1. a model carries an ETag and no-cache");
  const r1 = await get(M);
  const tag = r1.headers.get("etag");
  ok(r1.status === 200 && (await r1.text()) === "glTF-take-1", "the model comes back whole");
  ok(!!tag && /^W\/"[0-9a-z]+-[0-9a-z]+"$/.test(tag), "it has an ETag from size and time", String(tag));
  ok(r1.headers.get("cache-control") === "no-cache", "cache-control is no-cache (kept, asked again each open)", String(r1.headers.get("cache-control")));

  console.log("2. asked again with the tag: 304, nothing read");
  const r2 = await get(M, { "if-none-match": tag ?? "" });
  ok(r2.status === 304 && (await r2.text()) === "", "304 with no body", String(r2.status));
  ok(r2.headers.get("etag") === tag && r2.headers.get("access-control-allow-origin") === B, "the 304 repeats the tag and the Builder's origin");
  const r2b = await get(M, { "if-none-match": `"other", ${tag}` });
  ok(r2b.status === 304, "a list holding the tag counts too");

  console.log("3. a changed take shows at once");
  put("creatures/croc/croc_r1_t1.glb", "glTF-take-2-slim", Date.parse("2026-12-02T16:00:00Z"));
  const r3 = await get(M, { "if-none-match": tag ?? "" });
  ok(r3.status === 200 && (await r3.text()) === "glTF-take-2-slim", "new bytes come back whole", String(r3.status));
  ok(r3.headers.get("etag") !== tag, "and a new ETag");
  put("creatures/croc/croc_r1_t1.glb", "glTF-take-2-slim", Date.parse("2026-12-02T16:05:00Z"));
  const r3b = await get(M, { "if-none-match": r3.headers.get("etag") ?? "" });
  ok(r3b.status === 200, "same size, new time: whole again", String(r3b.status));

  console.log("4. a .blend download, and a wrong tag");
  const d1 = await get("/projects/blend?project=lanterns&path=lanterns/dark.blend");
  const dt = d1.headers.get("etag");
  ok(d1.status === 200 && !!dt && (await d1.text()) === "BLENDER-v1", "the .blend has an ETag");
  ok((await get("/projects/blend?project=lanterns&path=lanterns/dark.blend", { "if-none-match": dt ?? "" })).status === 304, "and answers 304 to it");
  const w = await get(M, { "if-none-match": 'W/"nope-0"' });
  ok(w.status === 200 && (await w.text()) === "glTF-take-2-slim", "a wrong tag gets the file");
} finally {
  await helper.close?.();
  try { rmSync(home, { recursive: true, force: true }); } catch { /* temp */ }
}
console.log(failed ? `\n${failed} FAILED` : "\nall ok");
process.exit(failed ? 1 : 0);
