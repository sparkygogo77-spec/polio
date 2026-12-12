/**
 * 📝 NOTELINE's door in the Helper: the pictures each working chat opened.   node tests/helper-looks.mjs   (no server)
 *  1. only pictures opened from a file, named by file name: no path, no words, no browser or desktop screenshot;
 *  2. only chats seen in the last hour, and one picture by its id;
 *  3. over HTTP: the Builder only.
 * Covers: helper/server/looks.ts, helper/server/server.ts (/lanes/looks, /lanes/looks/pic)
 */
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
const K = await import("../helper/server/looks.ts");
const Sv = await import("../helper/server/server.ts");
const Pa = await import("../helper/server/pairing.ts");
const dir = mkdtempSync(join(tmpdir(), "looks-"));
try {
  const now = Date.now(), at = new Date(now - 60_000).toISOString();
  const use = (id, input) => JSON.stringify({ timestamp: at, message: { content: [{ type: "tool_use", id, input }] } });
  const pic = (id, data) => JSON.stringify({ timestamp: at, message: { content: [{ type: "tool_result", tool_use_id: id, content: [{ type: "text", text: "SECRET words" }, { type: "image", source: { media_type: "image/png", data } }] }] } });
  const lines = [use("t1", { file_path: "C:\\private\\place\\croc.png" }), pic("t1", "QUJD"), use("t2", { action: "screenshot" }), pic("t2", "U0NSRUVO")].join("\n");
  const sess = join(dir, "agents", "hooks", "sessions"), proj = join(dir, "projects");
  mkdirSync(sess, { recursive: true }); mkdirSync(join(proj, "p"), { recursive: true });
  const chat = (n, seen) => { writeFileSync(join(sess, `${n}.json`), JSON.stringify({ hostId: `row_${n}`, session_id: n, lastSeen: new Date(seen).toISOString() })); writeFileSync(join(proj, "p", `${n}.jsonl`), lines); };
  chat("live", now - 1000); chat("old", now - 2 * 3_600_000);
  const dirs = { pleo: dir, projects: proj }, r = K.readLooks(dirs, now);
  assert.deepEqual(Object.keys(r.chats), ["row_live"], "only chats seen in the last hour");
  assert.deepEqual(r.chats.row_live.map((l) => l.what), ["croc.png"], "the opened file, not the screenshot");
  assert.doesNotMatch(JSON.stringify(r), /private|SECRET|QUJD/);
  const one = K.readLook(dirs, "row_live", r.chats.row_live[0].id, now);
  assert.deepEqual([one.ok, one.mime, one.data], [true, "image/png", "QUJD"]);
  assert.equal(K.readLook(dirs, "row_live", "t2-1", now).ok, false, "a screenshot cannot be asked for by id");
  assert.equal(K.readLook(dirs, "../x", "t1-1", now).ok, false);

  const B = "http://builder.test", hand = join(dir, "handovers"); mkdirSync(hand); writeFileSync(join(hand, "lanes.json"), "{}");
  const runner = { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) };
  const h = await Sv.startHelperServer({ runner, pairing: new Pa.Pairing({ show: () => {} }), port: 0, builderOrigin: B, lanes: { file: join(hand, "lanes.json"), beats: join(dir, "agents", "lanes") } });
  const get = (path, origin) => new Promise((done, no) => { const q = request({ host: "127.0.0.1", port: h.port, path, headers: { host: `127.0.0.1:${h.port}`, ...(origin ? { origin } : {}) } }, (s) => { let t = ""; s.on("data", (c) => (t += c)); s.on("end", () => done({ status: s.statusCode, body: t })); }); q.on("error", no); q.end(); });
  try {
    const mine = await get("/lanes/looks", B);
    assert.equal(mine.status, 200); assert.equal(JSON.parse(mine.body).ok, true);
    assert.equal((await get("/lanes/looks/pic?chat=row_live&id=none", B)).status, 404);
    for (const p of ["/lanes/looks", "/lanes/looks/pic?chat=a&id=b"]) for (const o of ["https://evil.example", null]) assert.notEqual((await get(p, o)).status, 200, `${p} is the Builder's only (${o})`);
  } finally { await h.close(); }
  console.log("all passed");
} finally { rmSync(dir, { recursive: true, force: true }); }
