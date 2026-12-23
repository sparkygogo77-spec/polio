// Covers: src/core/lib/lateSize.ts, src/features/models/engine/{sun,lifecycle}.ts, src/features/{creatures/CreatureStage,hub/floor/FloorStage,helix/scene,sizechart/lineup,skins/doom/stage,playtest/PlayStage,models/held/view}.ts, helper/feeds/{notesRead,ideasLedger}.ts, helper/server/server.ts, helper/server/reads/jobs.ts, helper/server/tickets.ts, helper/mcp/site.ts, helper/cli/ideas.mjs
// 🔎 C122 (J, 22 Dec 2026: "when i drag the builder tab the sandbox goes black and seems to reaload on every move"; 23 Dec:
// "some ideas are getting lost i want that to be found out aswell"). handovers/open/C122-OPUS-HIGH-AUDIT.md.
//
//   node tests/c122-opus-audit.mjs                                             parts 1 to 4: no browser, no server of its own left
//   node --import ../shared/pw-args.mjs tests/c122-opus-audit.mjs --browser    and part 5: the real stages in a real browser
//   REF=HEAD … --browser   the same with the stages as committed at REF (what it did before); prints, never fails
import "./lib/ts-resolve.mjs";
import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer, request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const src = (p) => readFileSync(join(ROOT, p), "utf8").replaceAll("\r\n", "\n");
let n = 0;
const ok = async (name, f) => { try { await f(); n++; console.log("  ok  " + name); } catch (e) { console.log(" FAIL " + name); throw e; } };
const tmp = mkdtempSync(join(tmpdir(), "c122-"));

/* ------------------------------------------------------------------ 1. a drag never paints an empty canvas */
const { lateSize, watchDpr } = await import("../src/core/lib/lateSize.ts");
await ok("1a. a size change is only marked; the next frame takes it, once", () => {
  const log = []; const l = lateSize(() => log.push("size"), () => log.push("ask"));
  assert.equal(l.settle(), false);
  l.mark(); l.mark();
  assert.deepEqual(log, ["ask", "ask"], "nothing is emptied when the watcher speaks");
  assert.equal(l.settle(), true); assert.equal(l.settle(), false);
  assert.deepEqual(log, ["ask", "ask", "size"]);
});
const all = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? all(join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [join(dir, e.name)] : []));
const stages = all(join(ROOT, "src")).filter((f) => /new \w+\.WebGLRenderer\(/.test(readFileSync(f, "utf8")));
await ok("1b. no 3D view gives its canvas a new size inside the size watcher", () => {
  assert.ok(stages.length >= 15, `${stages.length} files draw 3D`);
  const bad = stages.filter((f) => /new ResizeObserver\(\([^)]*\) => \{[^\n]*\b(setSize|setPixelRatio)\(/.test(readFileSync(f, "utf8")));
  assert.deepEqual(bad, []);
  for (const p of ["creatures/CreatureStage.ts", "hub/floor/FloorStage.ts", "samples/Three.tsx", "skins/SkinView.tsx", "skins/doom/stage.ts", "folio/ObjectView.tsx", "loadout/Bench.tsx", "sizechart/lineup.ts", "helix/scene.ts"]) {
    const t = src(`src/features/${p}`);
    assert.match(t, /lateSize\(/, p); assert.match(t, /late\.settle\(\)/, p);
  }
});
await ok("1c. every 3D view gives its picture back when it goes (a browser keeps about 16)", () => {
  const keeps = stages.filter((f) => !/forceContextLoss|letGo\(/.test(readFileSync(f, "utf8"))).map((f) => f.slice(ROOT.length).replaceAll("\\", "/"));
  assert.deepEqual(keeps, ["src/features/models/poseTile.ts"], "only the one shared tile canvas is kept");
});
await ok("1d. a window dragged to a screen with other pixels is told, each time, and stops being told", () => {
  const asked = []; const was = globalThis.window;
  globalThis.window = { devicePixelRatio: 1, matchMedia: (q) => { const m = { q, fn: null, addEventListener: (_, f) => { m.fn = f; }, removeEventListener: () => { m.fn = null; } }; asked.push(m); return m; } };
  try {
    const heard = [], stop = watchDpr((d) => heard.push(d));
    for (const d of [1.5, 2]) { window.devicePixelRatio = d; asked.at(-1).fn(); }
    assert.deepEqual(heard, [1.5, 2]);
    assert.deepEqual(asked.map((m) => m.q), ["(resolution: 1dppx)", "(resolution: 1.5dppx)", "(resolution: 2dppx)"]);
    stop(); assert.ok(asked.every((m) => m.fn === null));
  } finally { globalThis.window = was; }
});
await ok("1e. the sharpness follows the screen; a view eased down for speed stays eased", async () => {
  const { Pace } = await import("../src/features/models/engine/sun.ts");
  const p = new Pace(1); assert.equal(p.limit(1), false); assert.equal(p.limit(2), true); assert.equal(p.ratio, 2);
  p.ratio = 0.8; assert.equal(p.limit(1), true); assert.equal(p.ratio, 0.8); assert.equal(p.limit(0), false);
});

/* ------------------------------------------------------------------ 2. a reply is read however it was filed */
const N = await import("../helper/feeds/notesRead.ts");
const A1 = "2026-12-23T06:23:45.182Z", A2 = "2026-12-23T18:41:03.445Z", A3 = "2026-12-22T04:58:15.100Z";
await ok("2a. an answer beside the list, one with no number, and one under another name all show", () => {
  const got = N.answersOf({ about: "x", updated: "2026-12-23", notes: [
    { n: 5, at: A3, words: "Named words", done: false }, { at: A2, answer: "No number", answeredAt: "2026-12-23T19:06:44.130Z" }, { n: "x", at: "bad" }, { at: "bad", answer: "no time" }, { at: A2 }],
  [A1]: { at: "2026-12-23T11:46:24.224Z", by: "C117", text: "Checking C:/Users/x/y.ts now", status: "done" } });
  assert.deepEqual(got.map((a) => [a.n, a.at, a.words, a.done]), [[5, A3, "Named words", false], [6, A1, "Checking a file now", true], [7, A2, "No number", false]]);
});
await ok("2b. a finished answer is not hidden behind an earlier 'queued'", () => {
  const got = N.bestAnswers(N.answersOf({ notes: [{ n: 1, at: A1, answer: "queued", done: false }, { n: 2, at: A1, answer: "made", done: true }, { n: 3, at: A1, answer: "looking again", done: false }, { n: 4, at: A1, kind: "verdict", answer: "8/10" }] }));
  assert.deepEqual(got.map((a) => a.n), [2, 4]);
});
await ok("2c. a note is 'taken' by today's brief names and code words", () => {
  assert.equal(N.briefCode("doombeam-brief.md"), "DOOMBEAM"); assert.equal(N.briefCode("brief-c122-audit.md"), "C122-AUDIT"); assert.equal(N.briefCode("notes.md"), "");
  const h = join(tmp, "taken", "handovers"); mkdirSync(join(h, "open"), { recursive: true });
  const at = (ms) => new Date(Date.now() - ms).toISOString(), one = at(5000), two = at(4000);
  writeFileSync(join(h, "console-presses.json"), JSON.stringify([{ at: one, kind: "say" }, { at: two, kind: "markup", routedTo: "C121_W1_HOLE_IRON local_1" }]));
  writeFileSync(join(h, "open", "brief-c122-audit.md"), `(${one})\n> words`);
  assert.deepEqual(N.readNotes(join(tmp, "taken")).map((x) => x.took), [["C122-AUDIT"], ["C121_W1_HOLE_IRON"]]);
});

/* ------------------------------------------------------------------ 3. the ideas ledger */
const L = await import("../helper/feeds/ideasLedger.ts");
const T = (d, s = 0) => `2026-12-${d}T10:00:${String(s).padStart(2, "0")}.000Z`;
const presses = [
  { at: T(10), kind: "say", text: "from before answers were kept" }, { at: T(16), kind: "say", text: "done one" }, { at: T(17), kind: "note", text: "queued one" },
  { at: T(18), kind: "markup", note: "[picture 1]", edits: [{ picture: "open/markup/2026-12-18/a-e1.webp" }] }, { at: T(19), kind: "say", text: `look at C:\\Users\\J\\secret folder\\x.png ${"long ".repeat(100)}end` },
  { at: T(23), kind: "say", text: "the newest", target: "local_abc" }, { at: T(23, 1), kind: "verdict", level: "love" }, { at: T(23, 2), kind: "note", text: "Rated 8/10" }, { at: T(23, 3), kind: "say", text: "⏹ Stop (Stop selected): stop." }, null,
];
const answers = { notes: [{ n: 1, at: T(16), answer: "made", done: true }, { n: 2, at: T(17), answer: "Logged for the next wave", done: false }] };
const cursor = { batches: [{ lane: "ASTRA1", toAt: T(18), count: 60 }, { lane: "ASTRA2", toAt: T(19), notes: [{ at: T(19) }] }] };
await ok("3a. each note says what became of it, and none leaves for being old or handed on", () => {
  const got = L.ideasOf(presses, N.answersOf(answers), cursor);
  assert.deepEqual(got.counts, { all: 6, done: 1, open: 1, lost: 3, before: 1 });
  assert.deepEqual(got.ideas.map((i) => [i.at, i.state, i.why]), [[T(23), "lost", "new"], [T(19), "lost", "handed"], [T(18), "lost", "handed"], [T(17), "open", undefined], [T(16), "done", undefined]]);
  assert.equal(got.ideas[1].lane, "ASTRA2"); assert.equal(got.ideas[2].picture, "open/markup/2026-12-18/a-e1.webp"); assert.equal(got.ideas[0].target, undefined);
});
await ok("3b. the words are whole, with no path on this PC", () => {
  const w = L.ideasOf(presses, N.answersOf(answers), cursor).ideas[1].words;
  assert.match(w, /end$/); assert.doesNotMatch(w, /C:|Users/);
});
await ok("3c. asked for one state, a day or a number; anything else is ignored", () => {
  assert.deepEqual(L.ideasAsk("/lanes/ideas?state=lost&since=2026-12-19&limit=1"), { state: "lost", since: "2026-12-19", limit: 1 });
  assert.deepEqual(L.ideasAsk("/lanes/ideas?state=x&since=../..&limit=-4"), {});
  const got = L.ideasOf(presses, N.answersOf(answers), cursor, { state: "lost", since: "2026-12-19", limit: 1 });
  assert.equal(got.shown, 1); assert.equal(got.counts.lost, 2);
});

/* ------------------------------------------------------------------ 4. where it is read: Helper, chats, command line */
const hand = join(tmp, "live", "handovers"), lanes = join(hand, "lanes.json"); mkdirSync(hand, { recursive: true });
await ok("4a. a folder with no notes is an empty ledger; a half-written file is an error, never 'nothing lost'", () => {
  assert.equal(L.readIdeas(hand).counts.all, 0);
  writeFileSync(join(hand, "console-presses.json"), "[{\"at\":"); assert.throws(() => L.readIdeas(hand));
});
writeFileSync(lanes, JSON.stringify({ coordinators: [] })); writeFileSync(join(hand, "console-presses.json"), JSON.stringify(presses));
writeFileSync(join(hand, "note-answers.json"), JSON.stringify(answers)); writeFileSync(join(hand, "note-triage-cursor.json"), JSON.stringify(cursor));
await ok("4b. the real Helper serves it to the Builder and to no other page", async () => {
  const B = "https://polio-two.vercel.app";
  const { startHelperServer } = await import("../helper/server/server.ts"), { Pairing } = await import("../helper/server/pairing.ts");
  const h = await startHelperServer({ runner: { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) }, pairing: new Pairing({ show: () => {} }), port: 0, builderOrigin: B, lanes: { file: lanes, beats: join(hand, "beats") } });
  const ask = (method, path, origin) => new Promise((yes, no) => { const r = request({ host: "127.0.0.1", port: h.port, method, path, headers: { host: `127.0.0.1:${h.port}`, origin } }, (s) => { let t = ""; s.on("data", (c) => (t += c)); s.on("end", () => yes({ status: s.statusCode, cors: s.headers["access-control-allow-origin"], t })); }); r.on("error", no); r.end(); });
  try {
    const got = await ask("GET", "/lanes/ideas?state=lost", B);
    assert.equal(got.status, 200); assert.equal(got.cors, B); assert.equal(JSON.parse(got.t).ideas.length, 3);
    assert.equal((await ask("OPTIONS", "/lanes/ideas", B)).status, 204);
    const other = await ask("GET", "/lanes/ideas", "https://example.com"); assert.notEqual(other.status, 200); assert.doesNotMatch(other.t, /queued one/);
  } finally { await h.close(); }
});
await ok("4c. a chat's own tool server lists ideas.list and answers it with no Builder open", async () => {
  const { siteMcpConfig } = await import("../helper/server/tickets.ts");
  const cfg = JSON.parse(readFileSync(siteMcpConfig(join(tmp, "state"), hand), "utf8")).mcpServers["polio-site"];
  const p = spawn(cfg.command, cfg.args, { env: { ...process.env, POLIO_SITE_NO_MAIN: "", ...cfg.env }, stdio: ["pipe", "pipe", "ignore"] });
  try {
    const lines = []; let buf = "";
    const two = new Promise((yes, no) => { const t = setTimeout(() => no(new Error("the tool server said nothing for 20 s")), 20_000); p.stdout.on("data", (c) => { buf += c; let i; while ((i = buf.indexOf("\n")) >= 0) { lines.push(JSON.parse(buf.slice(0, i))); buf = buf.slice(i + 1); } if (lines.length >= 2) { clearTimeout(t); yes(); } }); });
    p.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" })}\n${JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "ideas.list", arguments: { state: "open" } } })}\n`);
    await two;
    assert.ok(lines.find((l) => l.id === 1).result.tools.some((t) => t.name === "ideas.list"));
    const said = lines.find((l) => l.id === 2).result; assert.ok(!said.isError);
    assert.deepEqual(JSON.parse(said.content[0].text).ideas.map((i) => i.words), ["queued one"]);
  } finally { p.kill(); }
});
await ok("4d. the command line prints them", () => {
  const r = spawnSync(process.execPath, [join(ROOT, "helper/cli/ideas.mjs"), "all", "--since", "2026-12-01", "--handovers", hand], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /6 notes since 2026-12-01: 1 done, 1 answered but open, 3 never answered, 1 from before/);
  assert.equal(spawnSync(process.execPath, [join(ROOT, "helper/cli/ideas.mjs"), "--what"], { encoding: "utf8" }).status, 1);
});

/* ------------------------------------------------------------------ 5. the real stages in a real browser */
if (process.argv.includes("--browser")) {
  const REF = process.env.REF ?? "", ts = (await import("typescript")).default, { chromium } = await import("playwright-core");
  const read = (rel) => { if (!REF) return readFileSync(join(ROOT, rel), "utf8"); try { return execFileSync("git", ["show", `${REF}:${rel}`], { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 1 << 26 }); } catch { return readFileSync(join(ROOT, rel), "utf8"); } };
  const isFile = (rel) => { try { return statSync(join(ROOT, rel)).isFile(); } catch { return false; } };
  /* The app's own files, types taken off one by one; "@/" is src/, an address with no ending is a .ts or .tsx. */
  const server = createServer((req, res) => {
    let rel = decodeURIComponent(new URL(req.url, "http://x").pathname).slice(1);
    if (!rel) { res.writeHead(200, { "content-type": "text/html" }); return res.end(`<!doctype html><body style="margin:0;background:#fff"><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/examples/":"/node_modules/three/examples/","@/":"/src/"}}</script></body>`); }
    if (rel.includes("..") || !/^(src|node_modules\/three)\//.test(rel)) { res.writeHead(404); return res.end(); }
    if (!isFile(rel)) rel = [".ts", ".tsx", "/index.ts", "/index.tsx"].map((x) => rel + x).find(isFile) ?? rel;
    try {
      const code = /\.tsx?$/.test(rel) ? ts.transpileModule(read(rel), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.ReactJSX } }).outputText : readFileSync(join(ROOT, rel), "utf8");
      res.writeHead(200, { "content-type": rel.endsWith(".json") ? "application/json" : "text/javascript" }); res.end(code);
    } catch { res.writeHead(404); res.end(); }
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1000, height: 700 } }), errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => { if (m.type() === "error") console.log("  page:", m.text().slice(0, 200), m.location().url); });
    page.on("response", (r) => { if (r.status() >= 400) console.log("  missing:", r.url()); });
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    /* The box is sized a step a frame, as a drag does it; each reading is what the browser is about to paint: the reader's own size watcher runs after the stage's. */
    const drag = await page.evaluate(async () => {
      const { createHelix } = await import("/src/features/helix/scene.ts");
      const box = document.createElement("div"); box.style.cssText = "position:relative;width:600px;height:400px"; document.body.append(box);
      const h = createHelix(box, { hover() {}, pick() {} }); h.setRungs(["a", "b", "c", "d"]);
      const frame = () => new Promise(requestAnimationFrame), cv = box.querySelector("canvas");
      for (let i = 0; i < 30; i++) await frame();
      const small = document.createElement("canvas"); small.width = small.height = 32; const g = small.getContext("2d", { willReadFrequently: true });
      const inked = () => { g.clearRect(0, 0, 32, 32); g.drawImage(cv, 0, 0, 32, 32); const d = g.getImageData(0, 0, 32, 32).data; let s = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 8) s++; return s; };
      const seen = []; let first = true;
      new ResizeObserver(() => { if (first) { first = false; return; } seen.push(inked()); }).observe(box);
      for (let i = 1; i <= 25; i++) { await frame(); box.style.width = `${600 - i * 8}px`; box.style.height = `${400 - i * 4}px`; }
      for (let i = 0; i < 4; i++) await frame();
      const out = { steps: seen.length, blank: seen.filter((v) => v === 0).length, drawnW: cv.width, boxW: box.clientWidth };
      h.dispose(); box.remove(); return out;
    });
    console.log(`  drag: ${JSON.stringify(drag)}${REF ? ` (stages as at ${REF})` : ""}`);
    /* A main view stands while small ones are opened and shut: the old way (dispose alone), then the way the stages do now. */
    const leak = await page.evaluate(async () => {
      const THREE = await import("three"), { letGo } = await import("/src/features/hub/floor/contextCare.ts");
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const taken = async (shut) => {
        const main = document.createElement("canvas"); document.body.append(main); const gl = main.getContext("webgl2");
        for (let i = 0; i < 24; i++) { const r = new THREE.WebGLRenderer(); document.body.append(r.domElement); r.setSize(80, 60); r.render(new THREE.Scene(), new THREE.PerspectiveCamera()); shut(r); r.domElement.remove(); await wait(15); }
        await wait(200); const lost = gl.isContextLost(); main.remove(); return lost;
      };
      const now = await taken((r) => letGo(r)), before = await taken((r) => r.dispose());
      return { opened: 24, mainTakenNow: now, mainTakenBefore: before };
    });
    console.log(`  leak: ${JSON.stringify(leak)}`);
    if (!REF) {
      await ok("5a. dragged a step a frame, the view is never painted empty, and ends at the box's size", () => { assert.ok(drag.steps >= 20); assert.equal(drag.blank, 0); assert.equal(drag.drawnW, drag.boxW); });
      await ok("5b. opening and shutting a small view 24 times never takes the main view's picture", () => { assert.equal(leak.mainTakenBefore, true, "the old way does take it, or this proves nothing"); assert.equal(leak.mainTakenNow, false); });
      await ok("5c. no page errors", () => assert.deepEqual(errors, []));
    } else console.log("  errors:", errors.slice(0, 3));
  } finally { await browser.close(); server.close(); }
}
rmSync(tmp, { recursive: true, force: true });
console.log(`\n${n} checks passed`);
