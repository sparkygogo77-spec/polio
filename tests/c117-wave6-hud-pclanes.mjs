// node --import ./tests/lib/ts-resolve.mjs tests/c117-wave6-hud-pclanes.mjs
// Covers: src/features/agents/cpages/pcLanes.ts, src/features/agents/cpages/PcLanesBox.tsx, src/features/agents/cpages/AllInOneCoordPanel.tsx, src/features/whatsnew/corner.ts, src/features/models/float/clear.ts, src/features/play/BallisticsPanel.tsx
// 🖥 C117 wave 6: the last two 1280x800 touches, and the C-Panel's All-PC Lanes box. No server: the Helper is a stand-in whose full
// door is the real `pcLaneControl` over a made-up list of programs. Nothing on this PC is looked at or stopped.
import "./lib/ts-resolve.mjs";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import ts from "typescript";
import { JSDOM } from "jsdom";

let n = 0;
const ok = async (name, f) => { try { await f(); n++; console.log("  ok  " + name); } catch (e) { console.log(" FAIL " + name); throw e; } };
const read = (p) => readFileSync(new URL("../src/features/" + p, import.meta.url), "utf8").replaceAll("\r\n", "\n");
const box = (left, top, w, h) => ({ left, top, right: left + w, bottom: top + h });
const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/* ------------------------------------------------------------ 1. the Gun Panel and the Rounds bar */
const { gunSpot } = await import("../src/features/models/float/clear.ts");
await ok("1a. the Gun Panel stays put while the Rounds bar is clear of it", () => {
  const want = { left: 56, top: 48 };
  assert.deepEqual(gunSpot([], { w: 1264, h: 690 }, 368, 420, want), want);
  assert.deepEqual(gunSpot([box(896, 8, 360, 280)], { w: 1264, h: 690 }, 368, 420, want), want);
  assert.deepEqual(gunSpot([box(300, 8, 360, 30)], { w: 1000, h: 690 }, 368, 420, want), want, "a folded bar above it");
});
await ok("1b. at 1280x800, wherever the bar's left edge comes to, the two never touch and the panel stays in view", () => {
  for (const tall of [30, 160, 280]) for (const top of [8, 48]) for (let left = 60; left < 900; left += 7) {
    const bar = box(left, 8, 360, tall), host = { w: left + 368, h: 690 }, s = gunSpot([bar], host, 368, 560, { left: 56, top });
    assert.ok(!hit(box(s.left, s.top, 368, 560), bar), JSON.stringify({ tall, top, left, s }));
    assert.ok(s.left >= 8 && s.top >= 8 && s.top <= host.h - 40, JSON.stringify(s));
  }
  assert.deepEqual(gunSpot([box(400, 8, 360, 280)], { w: 768, h: 690 }, 368, 420, { left: 56, top: 48 }), { left: 24, top: 48 }, "a small overlap: a step left");
});
await ok("1c. the panel asks it, from its whole height, and ends above the view's foot when moved down", () => {
  const s = read("play/BallisticsPanel.tsx");
  assert.match(s, /gunSpot\(bars, [^\n]*node\.scrollHeight, want\)/);
  assert.match(s, /\[data-sandrounds-bar\],\[data-sandrounds-unhide\]/);
  assert.match(s, /pos\.top > want\.top \? pos\.top \+ 8 : 8/);
});

/* ------------------------------------------------------------ 2. What's New and MODELS HERE */
const { newsSpot } = await import("../src/features/whatsnew/corner.ts");
const W = 1280, H = 800, foot = box(0, 770, W, 30);
await ok("2a. What's New clears the open MODELS HERE box at any height, as a pill and as a list, and settles", () => {
  for (const [w, natural] of [[130, 30], [320, 460]]) for (let bottom = 200; bottom <= 760; bottom += 10) {
    const models = box(952, 120, 320, bottom - 120);
    let h = natural, last = null;
    for (let i = 0; i < 6; i++) {
      const s = newsSpot(W, H, w, h, [foot], [], [models]);
      h = Math.min(natural, s.maxHeight ?? natural);
      const me = box(W - s.right - w, H - s.bottom - h, w, h);
      if (i > 1) { assert.deepEqual(s, last, `it hops: ${w} ${bottom}`); assert.ok(!hit(me, models) && !hit(me, foot), JSON.stringify({ w, bottom, s, h })); assert.ok(me.left >= 16); }
      last = s;
    }
  }
});
await ok("2b. with room under the box it keeps the corner, and a plain page is as before", () => {
  assert.equal(newsSpot(W, H, 130, 30, [foot], [], [box(952, 120, 320, 300)]).right, 16);
  assert.deepEqual(newsSpot(W, H, 130, 30, [], []), { right: 16, bottom: 16 });
});

/* ------------------------------------------------------------ 3. the lanes' rules, against the Helper's own control */
const P = await import("../src/features/agents/cpages/pcLanes.ts");
const { pcLaneControl } = await import("../helper/server/pcLanes.ts");
const root = mkdtempSync(join(tmpdir(), "c117-w6-"));
mkdirSync(join(root, "handovers"));
writeFileSync(join(root, "handovers", "seats.json"), JSON.stringify({ seats: [] }));
const now = Date.now(), start = now - 3_600_000;
let procs, sessions, applied;
const proc = (pid, name, cmd = name, ppid = 1, mb = 100) => ({ pid, ppid, name, path: null, cmd, mb, cpuMs: 0, startMs: start + pid });
const sess = (pid, x = {}) => ({ pid, name: "Lane " + pid, sessionId: "s" + pid, chat: null, status: "idle", since: now - 600_000, ...x });
const reset = () => {
  procs = [proc(101, "claude.exe", "claude"), proc(102, "codex.exe", "codex exec"), proc(103, "claude.exe", "claude"), proc(105, "java.exe", "java org.gradle.launcher.daemon.bootstrap.GradleDaemon", 1, 2048),
    proc(107, "node.exe", 'node "D:\\next\\dist\\bin\\next" dev -p 3999'), proc(108, "chrome.exe", "chrome --headless=new"), proc(114, "claude.exe", "claude")];
  sessions = [sess(101), sess(103, { status: "busy" }), sess(114, { name: "🧭 Main" })];
  applied = [];
};
reset();
const KEY = "wave6-test-key";
const control = pcLaneControl(join(root, "handovers", "lanes.json"), { scanLanes: async () => ({ procs, socks: [], sessions, now, labels: [] }), forget() {} },
  async (op, targets) => { applied.push([op, targets.map((t) => t.pid)]); if (op === "stop") procs = procs.filter((p) => !targets.some((t) => t.pid === p.pid)); return true; });
const plain = { ok: true, chats: [
  { pid: 101, name: "Lane 101", status: "idle", idleMin: 9, mb: 120, running: [], background: [] }, { pid: 103, name: "Lane 103", status: "busy", idleMin: 0, mb: 300, running: [], kind: "codex" },
  { pid: 114, name: "🧭 Main", status: "idle", idleMin: 9, mb: 90, running: [] }, { pid: 115, name: "Waits", status: "idle", idleMin: 9, mb: 80, running: [], background: ["shell"] }, { pid: "x" }],
  servers: [], jobs: [{ pid: 105, kind: "gradle", mb: 2048, port: null, owner: 103 }, { pid: 107, kind: "server", mb: 700, port: 3999, owner: null }, { pid: 109, kind: "java", mb: 50 }] };
const asked = [];
/** mode "open": the full door answers. "page": as today, a web page gets nothing back from it. "off": no Helper. */
let mode = "open";
const helper = async (url, init = {}) => {
  const path = new URL(url).pathname, body = init.body ? JSON.parse(init.body) : null;
  asked.push([init.method ?? "GET", path, body, init.headers?.authorization ?? null]);
  const say = (status, b) => ({ ok: status === 200, status, json: async () => b });
  if (mode === "off") throw new TypeError("Failed to fetch");
  if (path.startsWith("/lanes/all-pc")) {
    if (mode === "page") throw new TypeError("Failed to fetch");
    if (init.headers?.authorization !== "Bearer " + KEY) return say(401, { ok: false, error: "local authentication required" });
    const r = await control(body ?? { action: "list" });
    return say(r.ok ? 200 : r.status, r);
  }
  if (path === "/lanes/chats") return say(200, plain);
  if (path === "/lanes/chats/stop") return say(200, body.pids ? { ok: true, many: true, results: [], stopped: body.pids.length } : { ok: true, pid: body.pid, stopped: true, gone: false });
  return say(404, null);
};
try {
  await ok("3a. with the key: every kind of lane, and Stop, Pause, Wake and Stop idle are taken by the Helper's control", async () => {
    const r = await P.readLanes(KEY, helper), by = (pid) => r.lanes.find((l) => l.pid === pid);
    assert.equal(r.door, "full");
    assert.deepEqual([101, 102, 105, 107, 108].map((p) => by(p).kind), ["claude", "codex", "gradle", "server", "browser"]);
    assert.equal(by(107).port, 3999);
    assert.ok(by(114).coord && by(101).idle && !by(103).idle);
    assert.ok((await P.controlLane(by(108), "pause", "full", KEY, helper)).ok);
    const paused = (await P.readLanes(KEY, helper)).lanes.find((l) => l.pid === 108);
    assert.equal(paused.status, "paused");
    assert.equal(P.whyNot(paused, "pause", "full"), "Already paused");
    assert.ok((await P.controlLane(paused, "wake", "full", KEY, helper)).ok);
    assert.ok((await P.controlLane(by(105), "stop", "full", KEY, helper)).ok);
    assert.match((await P.stopIdle(r.lanes, "full", KEY, helper)).words, /^Stopped 1 idle lane$/);
    assert.deepEqual(applied, [["pause", [108]], ["wake", [108]], ["stop", [105]], ["stop", [101]]]);
    assert.ok(asked.filter((a) => a[1].endsWith("/control")).every((a) => !("force" in a[2])), "force is never sent");
  });
  await ok("3b. a coordinator is never asked about, and a number Windows reused is refused", async () => {
    reset();
    const { lanes } = await P.readLanes(KEY, helper), was = asked.length;
    for (const a of ["stop", "pause", "wake"]) assert.equal((await P.controlLane(lanes.find((l) => l.coord), a, "full", KEY, helper)).ok, false);
    assert.equal(asked.length, was);
    procs.find((p) => p.pid === 105).startMs += 5;
    assert.match((await P.controlLane(lanes.find((l) => l.pid === 105), "stop", "full", KEY, helper)).words, /process has changed/);
    assert.deepEqual(applied, []);
  });
  await ok("3c. no key: the full door is not knocked on; the basic list, with Stop only", async () => {
    asked.length = 0;
    const r = await P.readLanes("", helper), by = (pid) => r.lanes.find((l) => l.pid === pid);
    assert.deepEqual([r.door, r.note, asked.map((a) => a[1])], ["basic", P.NO_KEY_WORDS, ["/lanes/chats"]]);
    assert.deepEqual(r.lanes.filter((l) => l.idle).map((l) => l.pid), [101], "not a coordinator, nor one waiting on its own work");
    assert.ok(by(114).coord && by(103).kind === "codex" && by(109).kind === "java");
    assert.match(P.whyNot(by(101), "pause", "basic"), /full control/);
    assert.match(P.whyNot(by(103), "stop", "basic"), /Working/);
    assert.equal(P.whyNot(by(105), "stop", "basic"), null);
    await P.stopIdle(r.lanes, "basic", "", helper);
    assert.deepEqual(asked.at(-1).slice(0, 3), ["POST", "/lanes/chats/stop", { pids: [101] }]);
  });
  await ok("3d. a refused key, a page the Helper will not answer, and no Helper each say so", async () => {
    assert.match((await P.readLanes("wrong", helper)).note, /did not accept/);
    mode = "page";
    const r = await P.readLanes(KEY, helper);
    assert.deepEqual([r.door, r.note], ["basic", P.REFUSED_WORDS]);
    mode = "off";
    assert.deepEqual(await P.readLanes(KEY, helper), { door: "off", lanes: [], note: P.OFF_WORDS });
    assert.equal(P.readAllPc({ ok: false }), null);
    assert.equal(P.readBasic("no"), null);
  });

  /* ---------------------------------------------------------- 4. the box itself, drawn and pressed */
  const dom = new JSDOM("<main></main>", { url: "http://localhost/builder", pretendToBeVisual: true });
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true, fetch: helper });
  const React = await import("react"), { createRoot } = await import("react-dom/client"), jsx = await import("react/jsx-runtime");
  const running = await import("../src/features/agents/running/running.ts");
  const js = ts.transpileModule(read("agents/cpages/PcLanesBox.tsx"), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText;
  const plainEl = (tag) => ({ size, variant, ...p }) => React.createElement(tag, { type: tag === "button" ? "button" : undefined, ...p });
  const ui = { Button: plainEl("button"), Input: plainEl("input"), VirtualList: ({ items, getKey, renderItem }) => items.map((x, i) => React.createElement("div", { key: getKey(x, i) }, renderItem(x, i))) };
  const made = {};
  new Function("exports", "require", js)(made, (k) => ({ react: React, "react/jsx-runtime": jsx, "@/core/ui": ui, "../running/running": running, "./pcLanes": P })[k]);
  const main = document.querySelector("main"), $ = (q) => main.querySelector(q), settle = () => React.act(async () => { for (let i = 0; i < 8; i++) await new Promise((r) => setTimeout(r, 0)); });
  const click = async (q) => { assert.ok($(q), q); await React.act(async () => $(q).click()); await settle(); };
  const draw = async () => { const r = createRoot(main); await React.act(async () => r.render(React.createElement(made.PcLanesBox))); await settle(); return r; };
  await ok("4a. basic: badges for state, memory and protection; Stop asks once more, then goes", async () => {
    mode = "open"; reset(); asked.length = 0;
    const r = await draw();
    assert.equal($("[data-pc-lanes]").dataset.pcLanes, "basic");
    assert.match($('[data-pc-lane="101"] [data-pc-status]').textContent, /idle 9 min/);
    assert.match($('[data-pc-lane="105"] [data-pc-mem]').textContent, /2\.0 GB/);
    assert.ok($('[data-pc-lane="114"] [data-pc-coord]') && !$('[data-pc-lane="114"] button'), "a coordinator has no keys");
    assert.ok($('[data-pc-lane="101"] [data-pc-act="pause"]').disabled);
    await click('[data-pc-lane="101"] [data-pc-act="stop"]');
    assert.equal(asked.filter((a) => a[0] === "POST").length, 0, "the first press only asks");
    await click('[data-pc-lane="101"] [data-pc-act="stop"]');
    assert.deepEqual(asked.filter((a) => a[0] === "POST").map((a) => [a[1], a[2]]), [["/lanes/chats/stop", { pid: 101 }]]);
    assert.match($("[data-pc-said]").textContent, /Stopped: Lane 101/);
    await React.act(async () => r.unmount());
  });
  await ok("4b. with the key typed in: Pause turns to Wake; the key is in no storage", async () => {
    const r = await draw();
    await click("[data-pc-key]");
    const field = $('input[type="password"]');
    await React.act(async () => { Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set.call(field, KEY); field.dispatchEvent(new window.Event("input", { bubbles: true })); });
    await React.act(async () => $("form").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }))); await settle();
    assert.equal($("[data-pc-lanes]").dataset.pcLanes, "full");
    await click('[data-pc-lane="108"] [data-pc-act="pause"]');
    assert.ok($('[data-pc-lane="108"] [data-pc-act="wake"]') && !$('[data-pc-lane="108"] [data-pc-act="pause"]'));
    await click("[data-pc-stop-idle]"); await click("[data-pc-stop-idle]");
    assert.deepEqual(applied, [["pause", [108]], ["stop", [101]]]);
    assert.ok(!main.innerHTML.includes(KEY));
    assert.equal(window.localStorage.length + window.sessionStorage.length, 0);
    await click("[data-pc-forget]");
    assert.equal($("[data-pc-lanes]").dataset.pcLanes, "basic");
    await React.act(async () => r.unmount());
  });
  await ok("4c. no Helper: one plain line and no keys", async () => {
    mode = "off";
    const r = await draw();
    assert.equal($("[data-pc-note]").textContent, P.OFF_WORDS);
    assert.equal($("button"), null);
    await React.act(async () => r.unmount());
  });
  await ok("5. it is a box in the C-Panel, and a saved order from before it is kept", () => {
    const s = read("agents/cpages/AllInOneCoordPanel.tsx");
    assert.match(s, /id === "pclanes"\) return shell\([^\n]*<PcLanesBox \/>/);
    const src = s.slice(s.indexOf("const DEFAULT_ORDER"), s.indexOf("const BOX_TITLES"));
    const out = {};
    new Function("exports", ts.transpileModule(src, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText)(out);
    assert.deepEqual(out.savedBoxes(["panes", "live", "quotas", "groupchat"]), ["panes", "live", "pclanes", "quotas", "groupchat"]);
    assert.deepEqual(out.savedBoxes(["pclanes", "panes", "live", "quotas", "groupchat"]), ["pclanes", "panes", "live", "quotas", "groupchat"]);
    assert.equal(out.savedBoxes(null), null);
  });
} finally { rmSync(root, { recursive: true, force: true }); }
console.log(`\n${n} checks passed`);
process.exit(0);
