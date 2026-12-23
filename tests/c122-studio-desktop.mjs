// Covers: helper/desktop/{keep.ts,update.tsx,panel.tsx,versions.mjs,bundle.mjs,build.mjs,host.mjs,app.mjs,launch.mjs,client.js}, helper/studio/{host,build,launch}.mjs, helper/studio/{studio,IdeasTab,ModelsTab}.tsx, helper/studio/{stage,data}.ts, helper/mcp/studio.ts, helper/feeds/ideasAnswer.ts, helper/server/server.ts
// 🪟 C122 (J, 23 Dec 2026: "build both"): the C Panel never goes away on a blink and never reloads by itself; Polio Studio;
// one tool server for every chat. Everything is a throwaway folder or a stand-in Helper: J's own notes are never written.
//
//   node tests/c122-studio-desktop.mjs            all of it, about a minute (needs the browser of tests/lib)
//   node tests/c122-studio-desktop.mjs --no-browser
import "./lib/ts-resolve.mjs";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { createServer, request as httpRequest } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url)), LIVE = "https://polio-two.vercel.app";
const src = (p) => readFileSync(join(ROOT, p), "utf8").replaceAll("\r\n", "\n");
const tmp = mkdtempSync(join(tmpdir(), "c122-studio-"));
let n = 0;
const only = process.argv.find((a) => a.startsWith("--only="))?.slice(7); // --only=7b: that one check, while working on it
const ok = async (name, f) => { if (only && !name.startsWith(only)) return; try { await f(); n++; console.log("  ok  " + name); } catch (e) { console.log(" FAIL " + name); throw e; } };
const until = async (f, what, ms = 15000) => { const end = Date.now() + ms; for (;;) { const v = await f(); if (v) return v; if (Date.now() > end) throw new Error(`Waited ${ms} ms for ${what}`); await new Promise((r) => setTimeout(r, 100)); } };

/* ---- stand-ins: a notes folder, a models folder, a Helper */
const T = (s) => `2026-12-22T10:00:${String(s).padStart(2, "0")}.000Z`;
function notesFolder(name) {
  const at = join(tmp, name, "handovers"); mkdirSync(at, { recursive: true });
  writeFileSync(join(at, "lanes.json"), JSON.stringify({ coordinators: [] }));
  writeFileSync(join(at, "console-presses.json"), JSON.stringify([
    { at: T(1), kind: "say", text: "first, finished" }, { at: T(2), kind: "say", text: "queued one" }, { at: T(3), kind: "say", text: "the lost one" }, { at: T(4), kind: "markup", note: "another lost one" }]));
  writeFileSync(join(at, "note-answers.json"), JSON.stringify({ about: "kept", notes: [{ n: 7, at: T(1), answer: "made", done: true }, { n: 8, at: T(2), answer: "queued", done: false }], [T(9)]: { text: "beside the list" } }, null, 1) + "\n");
  writeFileSync(join(at, "seats.json"), JSON.stringify({ updated: "u", seats: [{ seat: "green", id: "antigravity-neon-1", name: "Neon Test", number: 1, conversationId: "private" }] }));
  return at;
}
/** A box that turns, as a .glb: two clips, so it has an "idle". */
function boxGlb(size) {
  const s = size / 2, pos = new Float32Array([-s, -s, -s, s, -s, -s, s, s, -s, -s, s, -s, -s, -s, s, s, -s, s, s, s, s, -s, s, s]);
  const idx = new Uint16Array([0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 3, 6, 2, 3, 7, 6, 1, 2, 6, 1, 6, 5, 0, 7, 3, 0, 4, 7]);
  const times = new Float32Array([0, 1]), turn = new Float32Array([0, 0, 0, 1, 0, 1, 0, 0]);
  const parts = [pos, idx, times, turn].map((a) => Buffer.from(a.buffer)), bin = Buffer.concat(parts);
  let at = 0; const views = parts.map((p) => { const v = { buffer: 0, byteOffset: at, byteLength: p.length }; at += p.length; return v; });
  const anim = (name) => ({ name, samplers: [{ input: 2, output: 3 }], channels: [{ sampler: 0, target: { node: 0, path: "rotation" } }] });
  const json = Buffer.from(JSON.stringify({ asset: { version: "2.0" }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }], meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1, material: 0 }] }], materials: [{ pbrMetallicRoughness: { baseColorFactor: [1, 0.5, 0.2, 1], metallicFactor: 0 } }],
    buffers: [{ byteLength: bin.length }], bufferViews: views, animations: [anim("fire"), anim("idle")],
    accessors: [{ bufferView: 0, componentType: 5126, count: 8, type: "VEC3", min: [-s, -s, -s], max: [s, s, s] }, { bufferView: 1, componentType: 5123, count: 36, type: "SCALAR" }, { bufferView: 2, componentType: 5126, count: 2, type: "SCALAR", min: [0], max: [1] }, { bufferView: 3, componentType: 5126, count: 2, type: "VEC4" }] }));
  const pad = (b, c) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4, c)]), chunk = (b, type) => { const h = Buffer.alloc(8); h.writeUInt32LE(b.length, 0); h.writeUInt32LE(type, 4); return Buffer.concat([h, b]); };
  const body = Buffer.concat([chunk(pad(json, 0x20), 0x4e4f534a), chunk(pad(bin, 0), 0x004e4942)]), head = Buffer.alloc(12);
  head.write("glTF", 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + body.length, 8);
  return Buffer.concat([head, body]);
}
const home = join(tmp, "home"), live = join(home, "Documents", "LanternLive");
mkdirSync(join(live, "guns"), { recursive: true });
for (const [i, name] of ["gun_old", "gun_mid", "gun_new"].entries()) { const f = join(live, "guns", `${name}.glb`); writeFileSync(f, boxGlb(i + 1)); utimesSync(f, 1.7e9 + i * 1000, 1.7e9 + i * 1000); }
writeFileSync(join(live, "guns", "scene.blend"), "x");
/** `now.mode`: "new" serves the notes, "old" refuses them as today's installed Helper does. */
async function standIn(hand) {
  const { answerIdea } = await import("../helper/feeds/ideasAnswer.ts"), { readIdeas, ideasAsk } = await import("../helper/feeds/ideasLedger.ts"), { listProjects, readModelProjects } = await import("../helper/server/projects.ts");
  const now = { mode: "new", asked: [], drop: false };
  const s = createServer((req, res) => {
    let t = ""; req.on("data", (c) => (t += c)); req.on("end", () => {
      now.asked.push(`${req.method} ${req.url}`);
      const say = (c, v) => { res.writeHead(c, { "content-type": "application/json" }); res.end(JSON.stringify(v)); };
      if (req.url === "/health") return say(200, { helper: true, version: "test", commit: "c", paired: true });
      if (req.url.startsWith("/projects/models")) return say(200, listProjects(readModelProjects(null, home), null));
      if (now.mode === "old") return req.method === "POST" ? say(400, { ok: false, error: "it is {id, answer}, both words" }) : say(403, { ok: false });
      if (req.url.startsWith("/lanes/ideas")) return say(200, readIdeas(hand, ideasAsk(req.url)));
      const r = answerIdea(hand, JSON.parse(t));
      if (now.drop) return req.socket.destroy();
      say(r.ok ? 200 : r.status, r);
    });
  });
  await new Promise((r) => s.listen(0, "127.0.0.1", r));
  return { now, url: `http://127.0.0.1:${s.address().port}`, close: () => { s.closeAllConnections(); return new Promise((r) => s.close(r)); } };
}
const DEAD = "http://127.0.0.1:9"; // nothing listens there

const NEON = await import("../helper/desktop/build.mjs"), STUDIO = await import("../helper/studio/build.mjs");
/* Both windows' real builds, made while the quick checks run; one after the other, to be kind to the PC. */
const built = (async () => ({ neon: await NEON.build(), studio: await STUDIO.build() }))();
built.catch(() => {});

try {
/* ------------------------------------------------------------------ 1. the panel stays through a blink */
const K = await import("../helper/desktop/keep.ts");
const green = { id: "antigravity-neon-1", seat: "green" }, L = (...c) => ({ feed: { coordinators: c }, readAt: 1 });
await ok("1a. a feed without green Neon never reaches the panel; the last good one stands, then the new one comes in", () => {
  const good = L(green), blink = L(), blink2 = L({ id: "antigravity-neon-2", seat: "cyan" }), back = L(green);
  let r = K.keepLast(K.NOTHING_KEPT, L(), 5); assert.equal(r.kept.since, 0, "nothing to keep before the first good one");
  r = K.keepLast(r.kept, good, 10); assert.equal(r.show, good);
  r = K.keepLast(r.kept, blink, 20); assert.equal(r.show.feed, good.feed); assert.equal(r.kept.since, 20);
  r = K.keepLast(r.kept, r.show, 21); assert.equal(r.kept.since, 20, "the put-back feed is not taken for a good new one");
  r = K.keepLast(r.kept, blink2, 30); assert.equal(r.show.feed, good.feed); assert.equal(r.kept.since, 20); assert.equal(r.kept.missed, blink2);
  r = K.keepLast(r.kept, back, 40); assert.equal(r.show, back); assert.equal(r.kept.since, 0);
  r = K.keepLast(r.kept, { feed: null, readAt: 0 }, 50); assert.equal(r.show.feed, back.feed, "nor does an empty feed");
});
await ok("1b. a retired or differently coloured coordinator is not green Neon", () => {
  assert.equal(K.greenOf(L({ ...green, retired: true }).feed), undefined); assert.equal(K.greenOf(L({ id: "claude-1", seat: "green" }).feed), undefined);
  assert.equal(K.greenOf(L({ id: "antigravity-neon-4", colour: "green" }).feed).id, "antigravity-neon-4"); assert.equal(K.greenOf(null), undefined);
});
await ok("1c. the badge says what is happening, and nothing while all is well", () => {
  const b = (o) => K.badgeOf({ helper: "paired", seat: "s", hasFeed: true, since: 0, now: 100_000, ...o });
  assert.equal(b({}), null); assert.match(b({ helper: "off" }).words, /^Reconnecting to Helper/); assert.match(b({ since: 99_000 }).words, /^Reconnecting/);
  assert.equal(b({ since: 70_000 }).more, true); assert.match(b({ seat: "", helper: "off" }).words, /off/); assert.match(b({ seat: "", hasFeed: false }).words, /Connecting/);
});

/* ------------------------------------------------------------------ 2. builds are whole, numbered and swapped in one go */
const V = await import("../helper/desktop/versions.mjs"), { bundle } = await import("../helper/desktop/bundle.mjs"), { buildPlan } = await import("../helper/desktop/app.mjs");
await ok("2a. a build gets its own folder; the one before it is untouched; a failed one leaves nothing and changes nothing", async () => {
  const out = join(tmp, "out"), entry = join(ROOT, "helper/desktop/keep.ts");
  assert.equal(V.readCurrent(out), null); assert.equal(buildPlan(out), "first");
  const one = await bundle({ out, entry, js: "a.js" }), was = readFileSync(join(one.dir, "a.js")), when = statSync(join(one.dir, "a.js")).mtimeMs;
  assert.equal(V.readCurrent(out).version, one.version);
  assert.ok(one.sources.includes("helper/desktop/keep.ts"), "the bundler's own list of what it read"); assert.ok(one.sources.length < 6, one.sources.join());
  assert.equal(buildPlan(out), "none"); assert.equal(buildPlan(out, { fresh: true }), "first");
  const two = await bundle({ out, entry, js: "a.js" });
  assert.notEqual(two.version, one.version); assert.ok(two.version > one.version); assert.equal(V.readCurrent(out).version, two.version);
  assert.deepEqual(readFileSync(join(one.dir, "a.js")), was); assert.equal(statSync(join(one.dir, "a.js")).mtimeMs, when);
  const broken = join(tmp, "broken.js"); writeFileSync(broken, 'import "./not-there.js";');
  await assert.rejects(bundle({ out, entry: broken, js: "a.js" }), /not-there/);
  assert.equal(V.readCurrent(out).version, two.version); assert.equal(readdirSync(out).filter((x) => x.startsWith("v-")).length, 2); assert.ok(!readdirSync(out).some((x) => x.endsWith(".tmp")));
});
await ok("2b. current.json never names a build with a file missing, and a changed or missing source means build again", async () => {
  const out = join(tmp, "out2"), v = V.stampOf(new Date(1.8e12), 1); mkdirSync(join(out, v), { recursive: true });
  await assert.rejects(V.publish(out, { version: v, files: ["x.js"] }), /missing x\.js/); assert.equal(V.readCurrent(out), null);
  await assert.rejects(V.publish(out, { version: "../../x", files: [] }), /Not a build folder/);
  writeFileSync(join(out, v, "x.js"), ""); writeFileSync(join(tmp, "s.ts"), "");
  const rec = { version: v, builtAt: new Date(Date.now() + 5000).toISOString(), files: ["x.js"], sources: ["s.ts"] };
  await V.publish(out, rec); assert.equal(V.isStale(tmp, V.readCurrent(out)), false);
  assert.equal(buildPlan(out, { from: tmp }), "none");
  utimesSync(join(tmp, "s.ts"), Date.now() / 1000 + 60, Date.now() / 1000 + 60); assert.equal(buildPlan(out, { from: tmp }), "beside", "the last good build opens; the new one is made beside it");
  assert.equal(V.isStale(tmp, { ...rec, sources: ["gone.ts"] }), true); assert.equal(V.isStale(tmp, { ...rec, sources: [] }), true);
});
await ok("2c. old builds go, never the current one or a young one", () => {
  const out = join(tmp, "out3"), names = [1, 2, 3, 4, 5, 6].map((i) => V.stampOf(new Date(1.8e12 + i * 1000), i));
  for (const [i, x] of names.entries()) { mkdirSync(join(out, x), { recursive: true }); const t = i === 1 ? new Date() : new Date(Date.now() - 9e6); utimesSync(join(out, x), t, t); }
  mkdirSync(join(out, "keepme")); V.prune(out, names[0]);
  assert.deepEqual(readdirSync(out).sort(), ["keepme", names[0], names[1], names[3], names[4], names[5]].sort());
});

await ok("2d. the launcher: the last good build opens while the new one is made, a failed build shuts nothing, a second launch only comes forward", async () => {
  const { runApp } = await import("../helper/desktop/app.mjs"), out = join(tmp, "out4"), v = V.stampOf(), slow = join(tmp, "slow.mjs"), mark = join(tmp, "made");
  mkdirSync(join(out, v), { recursive: true }); writeFileSync(join(out, v, "x.js"), ""); await V.publish(out, { version: v, builtAt: "2020-01-01T00:00:00.000Z", files: ["x.js"], sources: ["package.json"] });
  writeFileSync(slow, `import { writeFileSync } from "node:fs"; setTimeout(() => { writeFileSync(${JSON.stringify(mark)}, ""); process.exit(3); }, 600);`);
  let shut, closed = false, fronted = 0, opened = 0; const gone = new Promise((r) => { shut = r; });
  const app = { pipe: `test-${process.pid}`, label: "Test window", out, buildScript: slow, focus: async () => { fronted++; }, open: async () => { opened++; assert.ok(!existsSync(mark), "it did not wait for the build"); return { isClosed: () => closed, waitForEvent: () => gone, context: () => ({ close: async () => {} }) }; } };
  const said = console.error, log = console.log; console.error = console.log = () => {};
  try {
    const first = runApp(app); await until(() => opened, "the window"); await runApp(app); assert.equal(opened, 1); assert.equal(fronted, 1);
    await until(() => existsSync(mark), "the build beside it"); await new Promise((r) => setTimeout(r, 200)); assert.equal(V.readCurrent(out).version, v);
    closed = true; shut(); await first;
  } finally { console.error = said; console.log = log; }
});

/* ------------------------------------------------------------------ 3. what each window may ask for */
const H = await import("../helper/desktop/host.mjs");
await ok("3a. the C Panel may read the ideas and send an answer; still nothing that starts, stops or installs", async () => {
  const was = globalThis.fetch, seen = [];
  globalThis.fetch = async (u, o) => { seen.push(`${o.method} ${u}`); return new Response("{}"); };
  try {
    assert.equal((await H.panelRequest("/lanes/ideas?state=lost", "GET")).status, 200); assert.equal((await H.panelRequest("/lanes/answer", "POST", "{}")).status, 200);
    for (const [p, m] of [["/lanes/ideas", "POST"], ["/helper/update", "POST"], ["/pair", "POST"], ["/lanes/start", "POST"], ["/lanes/../site", "GET"], ["/lanes/answer?x", "POST"], ["/lanes/answer", "DELETE"]]) assert.equal((await H.panelRequest(p, m, "{}")).status, 403, p);
    assert.deepEqual(seen, ["GET http://127.0.0.1:47821/lanes/ideas?state=lost", "POST http://127.0.0.1:47821/lanes/answer"]);
  } finally { globalThis.fetch = was; }
});
const D = await import("../helper/studio/host.mjs"), read = (hand) => JSON.parse(readFileSync(join(hand, "note-answers.json"), "utf8"));
await ok("3b. Studio: Helper first; with an old or absent Helper the same files, and the answer is filed once", async () => {
  const hand = notesFolder("desk"), h = await standIn(hand), desk = D.createDesk({ helper: h.url, handovers: hand, home }), off = D.createDesk({ helper: DEAD, handovers: hand, home });
  const get = async (d, p) => { const r = await d.request(p, "GET"); return { ...r, v: JSON.parse(r.text) }; }, post = async (d, b, p = "/lanes/answer") => { const r = await d.request(p, "POST", JSON.stringify(b)); return { ...r, v: JSON.parse(r.text) }; };
  try {
    let r = await get(desk, "/lanes/ideas?state=lost"); assert.equal(r.from, "helper"); assert.deepEqual(r.v.ideas.map((i) => i.words), ["another lost one", "the lost one"]);
    r = await post(desk, { at: T(3), answer: "on it", done: false }); assert.equal(r.from, "helper"); assert.equal(r.v.n, 9);
    h.now.mode = "old";
    r = await get(desk, "/lanes/ideas?state=lost"); assert.equal(r.from, "folder"); assert.deepEqual(r.v.ideas.map((i) => i.words), ["another lost one"]);
    r = await post(desk, { at: T(4), answer: "made", done: true }); assert.equal(r.from, "folder"); assert.equal(r.v.n, 10);
    h.now.mode = "new"; h.now.drop = true;
    r = await post(desk, { at: T(2), answer: "saved, reply lost", done: true }); assert.equal(r.status, 200); assert.equal(r.v.already, true);
    assert.equal(read(hand).notes.filter((x) => x.at === T(2)).length, 2, "the first 'queued' and this one, not this one twice");
    r = await get(off, "/lanes/ideas?state=done"); assert.equal(r.from, "folder"); assert.equal(r.v.counts.done, 3);
    r = await get(off, "/projects/models"); assert.equal(r.from, "folder"); assert.equal(r.v.projects[0].count, 4);
    assert.equal((await off.request("/health", "GET")).status, 503);
    for (const [p, m] of [["/helper/update", "POST"], ["/lanes/press", "POST"], ["/lanes", "GET"], ["/lanes/answer", "GET"], ["/lanes/ideas#x", "GET"]]) assert.equal((await off.request(p, m, "{}")).status, 403, p);
    assert.equal((await off.request("/lanes/answer", "POST", "nope")).status, 400); assert.equal((await post(off, { id: "q1", answer: "x" })).status, 400, "a question's answer is not Studio's");
    assert.equal((await D.createDesk({ helper: DEAD, handovers: join(tmp, "nowhere"), home }).request("/lanes/ideas", "GET")).status, 503, "never '0 lost' for a missing folder");
    const p = await off.model("lanterns", "guns/gun_new.glb"); assert.deepEqual(Buffer.from(p.piece, "base64"), readFileSync(join(live, "guns", "gun_new.glb")));
    assert.ok((await off.model("lanterns", "../../../x.glb")).error); assert.match((await off.model("lanterns", "guns/scene.blend")).error, /Helper is off/);
  } finally { await h.close(); }
});
await ok("3c. a big model comes in pieces and arrives whole", async () => {
  const f = join(live, "guns", "big.glb"), bytes = Buffer.alloc(13 * 1024 * 1024 + 7); for (let i = 0; i < bytes.length; i += 997) bytes[i] = i % 251; writeFileSync(f, bytes);
  const desk = D.createDesk({ helper: DEAD, handovers: join(tmp, "desk", "handovers"), home }), { readModel } = await import("../helper/studio/data.ts"), was = globalThis.window; let asked = 0;
  globalThis.window = { studioModel: (...a) => { asked++; return desk.model(...a); } };
  try {
    const parts = [], got = await readModel({ project: "lanterns", path: "guns/big.glb" }, (p) => parts.push(p), () => true);
    assert.equal(asked, 3); assert.equal(parts.at(-1), 1); assert.ok(Buffer.from(got).equals(bytes));
    assert.equal(await readModel({ project: "lanterns", path: "guns/big.glb" }, () => {}, () => false), null, "nobody wants it any more");
  } finally { globalThis.window = was; rmSync(f); }
});

/* ------------------------------------------------------------------ 4. an answer to a note */
const A = await import("../helper/feeds/ideasAnswer.ts");
await ok("4a. it is one well-formed row; everything else in the file stays", () => {
  const hand = notesFolder("answer"), before = read(hand), r = A.answerIdea(hand, { at: T(3), answer: "  on it  ", by: "C122 Neon Lynx" }, new Date("2026-12-23T20:00:00.000Z"));
  assert.deepEqual(r, { ok: true, n: 9, at: T(3), answer: "on it", done: false, answeredAt: "2026-12-23T20:00:00.000Z", by: "C122 Neon Lynx" });
  const { ok: _, ...row } = r, after = read(hand); assert.deepEqual(after, { ...before, notes: [...before.notes, row] });
  assert.match(readFileSync(join(hand, "note-answers.json"), "utf8"), /^\{\n "about"/, "the file keeps its own indent"); assert.deepEqual(readdirSync(hand).filter((x) => /lock|tmp/.test(x)), []);
});
await ok("4b. a wrong time, empty words, a wrong `done` or a half-written file change nothing", () => {
  const hand = notesFolder("refuse"), f = join(hand, "note-answers.json"), was = readFileSync(f, "utf8");
  for (const [b, status] of [[{ at: "2026-12-22T11:11:11.111Z", answer: "x" }, 404], [{ at: T(3), answer: "  " }, 400], [{ at: T(3), answer: "x", done: "yes" }, 400], [{ at: T(3), answer: "x".repeat(2001) }, 400], [{ answer: "x" }, 400], [null, 400]]) assert.equal(A.answerIdea(hand, b).status, status);
  assert.equal(readFileSync(f, "utf8"), was);
  writeFileSync(f, '{"notes":[{"n":1'); assert.equal(A.answerIdea(hand, { at: T(3), answer: "x" }).status, 409); assert.equal(readFileSync(f, "utf8"), '{"notes":[{"n":1');
});
await ok("4c. eight processes answering at once lose none and share no number", async () => {
  const hand = notesFolder("race"), url = new URL("../helper/feeds/ideasAnswer.ts", import.meta.url).href;
  const code = `const{answerIdea}=await import(${JSON.stringify(url)});for(let i=0;i<5;i++){const r=answerIdea(process.argv[1],{at:${JSON.stringify(T(3))},answer:process.argv[2]+"-"+i});if(!r.ok)throw new Error(r.error)}`;
  await Promise.all(Array.from({ length: 8 }, (_, i) => new Promise((yes, no) => spawn(process.execPath, ["--input-type=module", "-e", code, hand, `p${i}`], { stdio: ["ignore", "ignore", "pipe"] }).on("exit", (c) => (c ? no(new Error(`writer ${i} failed`)) : yes())))));
  const rows = read(hand).notes; assert.equal(rows.length, 42); assert.equal(new Set(rows.map((x) => x.n)).size, 42);
});
await ok("4d. the real Helper files it from POST /lanes/answer, and a question's answer still goes to the question", async () => {
  const hand = notesFolder("helper"); writeFileSync(join(hand, "lanes.json"), JSON.stringify({ coordinators: [], decisions: [{ id: "q1", title: "?" }] }));
  const { startHelperServer } = await import("../helper/server/server.ts"), { Pairing } = await import("../helper/server/pairing.ts");
  const h = await startHelperServer({ runner: { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) }, pairing: new Pairing({ show: () => {} }), port: 0, builderOrigin: LIVE, lanes: { file: join(hand, "lanes.json"), beats: join(hand, "beats") } });
  const post = (b, origin) => new Promise((yes, no) => { const r = httpRequest({ host: "127.0.0.1", port: h.port, method: "POST", path: "/lanes/answer", headers: { host: `127.0.0.1:${h.port}`, origin, "content-type": "application/json" } }, (s) => { let t = ""; s.on("data", (c) => (t += c)); s.on("end", () => yes({ status: s.statusCode, t })); }); r.on("error", no); r.end(JSON.stringify(b)); });
  try {
    const got = await post({ at: T(3), answer: "seen", done: false }, LIVE); assert.equal(got.status, 200, got.t); assert.equal(read(hand).notes.at(-1).answer, "seen");
    assert.equal((await post({ id: "q1", answer: "yes" }, LIVE)).status, 200); assert.equal(JSON.parse(readFileSync(join(hand, "lanes.json"), "utf8")).decisions[0].answer, "yes"); assert.equal(read(hand).notes.length, 3);
    assert.notEqual((await post({ at: T(4), answer: "no" }, "https://example.com")).status, 200); assert.equal(read(hand).notes.length, 3);
  } finally { await h.close(); }
});

/* ------------------------------------------------------------------ 5. the tool server, as a chat runs it */
async function chat(env, messages) {
  const p = spawn(process.execPath, [join(ROOT, "helper/mcp/studio.ts")], { env: { ...process.env, POLIO_SITE_TICKET: "", USERPROFILE: home, HOME: home, ...env }, stdio: ["pipe", "pipe", "ignore"] });
  let t = ""; p.stdout.on("data", (c) => (t += c));
  const end = new Promise((r) => p.on("exit", r));
  p.stdin.end(messages.map((m) => (typeof m === "string" ? m : JSON.stringify({ jsonrpc: "2.0", ...m }))).join("\n") + "\n");
  const timer = setTimeout(() => p.kill(), 20_000); assert.equal(await end, 0, "it ends when the chat does"); clearTimeout(timer);
  const lines = t.trim().split("\n").map((l) => JSON.parse(l)); // nothing but JSON-RPC on stdout, or this throws
  return Object.assign((id) => { const m = lines.find((l) => l.id === id); const c = m?.result?.content?.[0]?.text; return c === undefined ? m : { error: !!m.result.isError, text: c, get v() { return JSON.parse(c); } }; }, { lines });
}
const call = (id, name, args) => ({ id, method: "tools/call", params: { name, ...(args ? { arguments: args } : {}) } });
await ok("5a. initialize, tools/list, ideas.list, ideas.answer, models.list, studio.status, all with Helper off", async () => {
  const hand = notesFolder("mcp"), seats = readFileSync(join(hand, "seats.json"), "utf8");
  const r = await chat({ POLIO_HANDOVERS: hand, POLIO_HELPER_URL: DEAD }, [{ id: 1, method: "initialize", params: { protocolVersion: "2025-03-26" } }, { method: "notifications/initialized" }, { id: 2, method: "tools/list" }, call(3, "ideas.list", { state: "lost" }), call(4, "ideas.list", { since: "last week" }), call(5, "ideas.list", { state: "gone" }),
    call(6, "models.list", { query: "GUN new" }), call(7, "studio.status"), "not json", call(8, "site.read"), { id: 9, method: "nope" }, { id: 10, method: "ping" }, call(11, "models.list", { limit: 0 }), "null", call(12, "ideas.answer", { at: T(3), answer: "x", state: "done" }), call(13, "models.list")]);
  assert.equal(r(1).result.protocolVersion, "2025-03-26"); assert.equal(r(1).result.serverInfo.name, "polio-studio");
  assert.deepEqual(r(2).result.tools.map((t) => t.name), ["ideas.list", "ideas.answer", "models.list", "studio.status"]); assert.ok(r(2).result.tools.every((t) => t.description && t.inputSchema.type === "object"));
  assert.deepEqual(r(3).v.ideas.map((i) => i.at), [T(4), T(3)]); assert.ok(r(4).error); assert.match(r(4).text, /2026-12-19/); assert.ok(r(5).error);
  assert.equal(r(6).v.from, "folder"); assert.equal(r(6).v.models.length, 1); assert.equal(r(6).v.models[0].file, join(live, "guns", "gun_new.glb").replaceAll("\\", "/")); assert.deepEqual(r(13).v.models.map((m) => m.name), ["gun_new", "gun_mid", "gun_old"]);
  assert.equal(r(7).v.helper.up, false); assert.deepEqual(r(7).v.ideas, { all: 4, done: 1, open: 1, lost: 2, before: 0 }); assert.equal(r(7).v.seats.held[0].name, "Neon Test"); assert.doesNotMatch(r(7).text, /private/);
  assert.equal(r(8).error.code, -32602); assert.equal(r(9).error.code, -32601); assert.deepEqual(r(10).result, {}); assert.ok(r(11).error); assert.ok(r(12).error, "an argument it doesn't know is refused");
  assert.deepEqual(r.lines.filter((l) => l.id === null).map((l) => l.error.code).sort(), [-32600, -32700].sort()); assert.equal(r.lines.length, 15);
  const s = await chat({ POLIO_HANDOVERS: hand, POLIO_HELPER_URL: DEAD }, [call(1, "ideas.answer", { at: T(3), answer: "picked up", by: "C122" }), call(2, "ideas.answer", { at: "2020-01-01T00:00:00.000Z", answer: "x" })]);
  assert.equal(s(1).v.n, 9); assert.equal(s(1).v.by, "C122"); assert.ok(s(2).error); assert.equal(read(hand).notes.length, 3); assert.equal(readFileSync(join(hand, "seats.json"), "utf8"), seats);
});
await ok("5b. with Helper up it asks Helper; a missing notes folder is an error, never '0 lost'", async () => {
  const hand = notesFolder("mcp2"), h = await standIn(hand);
  try {
    const r = await chat({ POLIO_HANDOVERS: hand, POLIO_HELPER_URL: h.url }, [call(1, "models.list", { limit: 1 }), call(2, "studio.status")]);
    assert.equal(r(1).v.from, "helper"); assert.equal(r(1).v.shown, 1); assert.equal(r(1).v.count, 3); assert.equal(r(2).v.helper.up, true); assert.equal(r(2).v.helper.version, "test");
    const none = await chat({ POLIO_HANDOVERS: join(tmp, "nowhere"), POLIO_HELPER_URL: h.url }, [call(1, "ideas.list"), call(2, "studio.status")]);
    assert.ok(none(1).error); assert.match(none(2).v.ideas.error, /POLIO_HANDOVERS/);
  } finally { await h.close(); }
});
await ok("5c. a lane with a ticket gets the site tools too, and its calls go to the Builder with that ticket", async () => {
  const seen = []; const s = createServer((req, res) => { let t = ""; req.on("data", (c) => (t += c)); req.on("end", () => { seen.push([req.headers["x-polio-lane"], JSON.parse(t).op]); res.end(JSON.stringify({ ok: true, result: { parts: 3 } })); }); });
  await new Promise((r) => s.listen(0, "127.0.0.1", r));
  try {
    const r = await chat({ POLIO_HANDOVERS: notesFolder("mcp3"), POLIO_HELPER_URL: DEAD, POLIO_SITE_TICKET: "tick", POLIO_SITE_RELAY: `http://127.0.0.1:${s.address().port}/site` }, [{ id: 1, method: "tools/list" }, call(2, "site.outline")]);
    const names = r(1).result.tools.map((t) => t.name); assert.ok(names.includes("site.apply")); assert.equal(new Set(names).size, names.length, "ideas.list is listed once");
    assert.deepEqual(r(2).v, { parts: 3 }); assert.deepEqual(seen, [["tick", "outline"]]);
  } finally { s.close(); }
});

/* ------------------------------------------------------------------ 6. the real builds */
const made = await built;
await ok("6a. both windows build whole and small, with no Next server in Studio", () => {
  for (const [b, files] of [[made.neon, ["panel.js", "panel.css"]], [made.studio, ["studio.js"]]]) for (const f of files) assert.ok(statSync(join(b.dir, f)).size > 1000, f);
  assert.ok(statSync(join(made.neon.dir, "panel.js")).size < 12e6, "made small"); assert.ok(statSync(join(made.studio.dir, "studio.js")).size < 1.5e6);
  assert.ok(made.neon.sources.includes("src/features/agents/AgentsManager.tsx"), "every file it was made from is watched"); assert.ok(made.neon.sources.includes("src/app/globals.css"));
  assert.ok(made.studio.sources.includes("helper/studio/studio.css"));
  /* The Studio is lean only while it stays off the Builder: these two small files are all it borrows. */
  assert.deepEqual(made.studio.sources.filter((f) => f.startsWith("src/")), ["src/core/lib/lateSize.ts", "src/features/hub/floor/contextCare.ts"]);
});
await ok("6b. nothing in either window reloads it but the Update button", () => {
  const files = ["panel.tsx", "client.js", "keep.ts"].map((f) => `helper/desktop/${f}`).concat(readdirSync(join(ROOT, "helper/studio")).map((f) => `helper/studio/${f}`));
  for (const f of files) assert.doesNotMatch(src(f), /location\.(reload|assign|replace|href\s*=)|page\.reload/, f);
  assert.equal(src("helper/desktop/update.tsx").match(/location\.reload\(\)/g).length, 1);
  const s = JSON.parse(src("package.json")).scripts; assert.equal(s.studio, "node helper/studio/launch.mjs"); assert.equal(s["studio:build"], "node helper/studio/build.mjs"); assert.ok(s.board && s["test:all"]);
});

/* ------------------------------------------------------------------ 7. both windows, in a real browser */
if (process.argv.includes("--no-browser")) console.log("  SKIPPED 7: the windows themselves (--no-browser)");
else {
  const browser = await H.chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  /* A newer build, as another launch would leave it; taken away again below. */
  const newer = (kind, b) => { const v = V.stampOf(new Date(Date.now() + 1000)); cpSync(b.dir, join(ROOT, "build", kind, v), { recursive: true }); return v; }, extra = [];
  const shot = process.env.SHOTS;
  try {
    await ok("7a. C Panel: a blink, a dead Helper and a new build never take the panel, its tab or a half-typed line", async () => {
      const page = await browser.newPage({ viewport: { width: 530, height: 870 } }), errors = [];
      page.setDefaultTimeout(20_000); page.on("pageerror", (e) => errors.push(e.message));
      await page.addInitScript(() => { window.ahead = 0; const real = Date.now; Date.now = () => real() + window.ahead; });
      let offs = 0, mode = "up", version = made.neon.version; const chatRow = { id: "c1", code: "TESTCHAT", name: "A chat", state: "working", now: "Testing", history: [] };
      const feed = () => ({ coordinators: mode === "blink" ? [] : [{ id: "antigravity-neon-1", name: "Neon Test", seat: "green", colour: "green", chats: [chatRow] }], decisions: [] });
      await H.attach(page, async (path, method) => {
        if (mode === "off") { if (path === "/health") offs++; throw new Error("Helper is off"); }
        const say = (v, status = 200) => ({ status, text: JSON.stringify(v) });
        if (method !== "GET") return say({ ok: true });
        if (path === "/health") return say({ helper: true, paired: true });
        if (path.split("?")[0] === "/lanes") return say({ feed: feed(), beats: [], now: Date.now() });
        return say({ ok: false }, 404);
      }, Object.assign(async () => ({ words: "", source: "local" }), { cancel() {} }), () => ({ version }));
      const line = page.locator("[data-void-text-input]").first(), badge = page.locator("[data-neon-badge]");
      await line.waitFor(); await line.fill("half a thought");
      const mark = () => page.evaluate(() => { document.querySelector("[data-agents-left]").mine = 1; document.querySelector("[data-void-text-input]").mine = 1; window.mine = 1; });
      const same = () => page.evaluate(() => [document.querySelector("[data-agents-left]")?.mine, document.querySelector("[data-void-text-input]")?.mine, window.mine, document.querySelector("[data-agents-left]")?.dataset.coord].join());
      await mark(); await until(async () => !(await badge.count()), "no badge while all is well");
      assert.equal((await page.locator("[data-agents-left]").boundingBox()).width, 530, "it fills its window");
      mode = "blink"; await badge.waitFor(); assert.match(await badge.innerText(), /Reconnecting to Helper/);
      assert.equal(await same(), "1,1,1,antigravity-neon-1"); assert.equal(await line.inputValue(), "half a thought");
      if (shot) await page.screenshot({ path: join(shot, "panel-blink.png") });
      mode = "up"; await badge.waitFor({ state: "detached" }); assert.equal(await same(), "1,1,1,antigravity-neon-1");
      /* A Helper gone for under 40 s is not called off (HELPERSTEADY, lanes.ts), so the page's clock is moved on, in steps it does not take for a sleep. */
      mode = "off"; for (let i = 0; i < 2; i++) { const asks = offs; await until(() => offs > asks + 1, "a missed answer"); assert.equal(await badge.count(), 0); await page.evaluate(() => { window.ahead += 21_000; }); }
      await badge.waitFor(); if (shot) await page.screenshot({ path: join(shot, "panel-off.png") }); await line.fill("half a thought, and more"); assert.equal(await same(), "1,1,1,antigravity-neon-1");
      mode = "up"; await badge.waitFor({ state: "detached" }); assert.equal(await same(), "1,1,1,antigravity-neon-1"); assert.equal(await line.inputValue(), "half a thought, and more");
      version = newer("neon", made.neon); extra.push(join(ROOT, "build/neon", version));
      const update = page.locator("[data-app-update]"); await update.waitFor(); assert.equal(await same(), "1,1,1,antigravity-neon-1", "a new build is only told");
      if (shot) await page.screenshot({ path: join(shot, "panel-update.png") });
      await update.click(); await page.waitForFunction((v) => window.appBuild === v && !window.mine, version);
      await page.waitForFunction(() => document.querySelector("[data-void-text-input]")?.value === "half a thought, and more"); assert.equal(await update.count(), 0);
      assert.deepEqual(errors, []); await page.close();
    });

    await ok("7b. Studio: opens fast, finds and shows models, keeps one 3D picture, and a drag never paints it empty", async () => {
      const hand = notesFolder("studio"), h = await standIn(hand), page = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errors = [];
      page.setDefaultTimeout(20_000); page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error" && !/ERR_CONNECTION|Failed to load resource/.test(m.text())) errors.push(m.text()); });
      await page.addInitScript(() => { const was = HTMLCanvasElement.prototype.getContext, seen = new Set(); window.pictures = seen; HTMLCanvasElement.prototype.getContext = function (k, ...a) { const c = was.call(this, k, ...a); if (/webgl/.test(k) && c) seen.add(c); return c; }; });
      let version = made.studio.version;
      const desk = D.createDesk({ helper: h.url, handovers: hand, home }), t0 = Date.now();
      await D.attach(page, desk, () => ({ version }));
      const rows = page.locator("[data-model]"); await rows.first().waitFor(); const opened = Date.now() - t0;
      console.log(`      opened with its list in ${opened} ms`); assert.ok(opened < 5000);
      assert.deepEqual(await rows.evaluateAll((l) => l.map((x) => x.dataset.model)), ["lanterns/guns/gun_new.glb", "lanterns/guns/gun_mid.glb", "lanterns/guns/gun_old.glb"]);
      await page.getByLabel("Find a model").fill("mid gun"); await until(async () => (await rows.count()) === 1, "the search");
      await rows.first().click(); await page.getByText("12 faces").waitFor(); assert.equal(await page.getByLabel("Animation").evaluate((s) => s.selectedOptions[0].text), "idle");
      if (shot) await page.screenshot({ path: join(shot, "studio-models.png") });
      const drag = await page.evaluate(async () => {
        const box = document.querySelector(".canvas"), cv = box.querySelector("canvas"), frame = () => new Promise(requestAnimationFrame), aside = document.querySelector("aside");
        const small = document.createElement("canvas"); small.width = small.height = 32; const g = small.getContext("2d", { willReadFrequently: true });
        const inked = () => { g.clearRect(0, 0, 32, 32); g.drawImage(cv, 0, 0, 32, 32); const d = g.getImageData(0, 0, 32, 32).data; let s = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 12) s++; return s; };
        const seen = []; let first = true; const ro = new ResizeObserver(() => { if (first) { first = false; return; } seen.push(inked()); }); ro.observe(box);
        for (let i = 0; i < 4; i++) await frame();
        const was = window.studioStage.counts.sizes, w0 = aside.offsetWidth;
        for (let i = 1; i <= 100; i++) { await frame(); aside.style.width = `${w0 + (i % 50) * 4}px`; }
        for (let i = 0; i < 4; i++) await frame();
        ro.disconnect(); aside.style.width = `${w0}px`; for (let i = 0; i < 4; i++) await frame();
        return { steps: seen.length, blank: seen.filter((v) => !v).length, sizes: window.studioStage.counts.sizes - was, fits: cv.width === Math.floor(box.clientWidth * Math.min(2, devicePixelRatio)) };
      });
      console.log(`      drag: ${JSON.stringify(drag)}`); assert.ok(drag.steps >= 90); assert.equal(drag.blank, 0); assert.ok(drag.sizes >= 90); assert.ok(drag.fits);
      await page.getByLabel("Find a model").fill("");
      await until(async () => (await rows.count()) === 3, "all three");
      await rows.nth(0).click(); await page.getByText("3.00 × 3.00 × 3.00").waitFor();
      const at = () => page.evaluate(() => window.studioStage.renderer.info.memory.geometries), g0 = await at();
      for (let i = 0; i < 12; i++) { await rows.nth(i % 3).click(); await page.waitForFunction((k) => JSON.parse(localStorage["studio.last"]).key === k, await rows.nth(i % 3).getAttribute("data-model")); }
      assert.equal(await at(), g0, "each old model is given back"); assert.equal(await page.evaluate(() => window.pictures.size), 1, "one 3D picture for the window's life");
      await page.evaluate(() => { window.mine = window.studioStage; });

      /* the ideas, over the same 3D view */
      await page.getByRole("tab", { name: /Lost ideas/ }).click(); const ideas = page.locator("[data-idea]"); await ideas.first().waitFor(); assert.equal(await ideas.count(), 2);
      const one = page.locator(`[data-idea="${T(3)}"]`); await one.getByRole("button", { name: "Answer" }).click(); await one.getByLabel("Your answer").fill("still want this");
      if (shot) await page.screenshot({ path: join(shot, "studio-ideas.png") });
      await h.close(); // Helper goes away with a half-typed answer open
      await page.locator("[data-studio-away]").waitFor(); assert.equal(await one.getByLabel("Your answer").inputValue(), "still want this");
      await one.getByRole("button", { name: "Save" }).click(); await one.waitFor({ state: "detached" });
      const row = read(hand).notes.at(-1); assert.deepEqual([row.n, row.at, row.answer, row.done, row.by], [9, T(3), "still want this", false, "J"]);
      await page.locator('[data-ideas-state="open"]').click(); await page.locator(`[data-idea="${T(3)}"]`).getByText("↳ still want this").waitFor();
      await page.locator('[data-ideas-state="lost"]').click(); const two = page.locator(`[data-idea="${T(4)}"]`); await two.getByRole("button", { name: "Answer" }).click(); await two.getByLabel("Your answer").fill("a draft");

      version = newer("studio", made.studio); extra.push(join(ROOT, "build/studio", version));
      const update = page.locator("[data-app-update]"); await update.waitFor({ timeout: 25_000 }); assert.equal(await page.evaluate(() => window.mine === window.studioStage), true, "nothing was rebuilt or reloaded");
      const last = await page.evaluate(() => localStorage["studio.last"]);
      await update.click(); await page.waitForFunction((v) => window.appBuild === v && !window.mine, version);
      await two.getByLabel("Your answer").waitFor(); assert.equal(await two.getByLabel("Your answer").inputValue(), "a draft");
      await page.getByText("faces").waitFor(); assert.equal(await page.evaluate(() => localStorage["studio.last"]), last, "the same model from the same side");
      const lost = await page.evaluate(async () => { const s = window.studioStage, gl = s.renderer.getContext(); s.dispose(); await new Promise((r) => setTimeout(r, 50)); return [gl.isContextLost(), document.querySelectorAll("[data-studio-canvas]").length]; }); assert.deepEqual(lost, [true, 0], "shut, it gives its picture back");
      assert.deepEqual(errors, []); await page.close();
    });
  } finally { await browser.close(); for (const d of extra) rmSync(d, { recursive: true, force: true }); }
}
} finally { await built.catch(() => {}); rmSync(tmp, { recursive: true, force: true, maxRetries: 5 }); }
console.log(`\n${n} checks passed${only ? ` (only ${only})` : ""}`);
