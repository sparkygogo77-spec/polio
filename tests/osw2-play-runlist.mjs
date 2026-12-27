// No server. node --import ./tests/lib/ts-resolve.mjs tests/osw2-play-runlist.mjs
// Covers: src/features/play/modHubPresets.ts, src/features/play/modPhysics.ts, src/features/play/wallJump.ts, src/features/play/physicsSettings.ts, src/features/play/wounds.ts, helper/pcguard/programs.ts, helper/server/chatsNow.ts, src/features/agents/running/running.ts, src/features/agents/graph/ChatGraph.tsx, src/features/agents/graph/chatGraphLay.ts
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import * as THREE from "three";

registerHooks({ resolve(spec, ctx, next) {
  if (spec === "@site") spec = new URL("../site.config.ts", import.meta.url).href;
  if (/^next\/[\w-]+$/.test(spec)) spec += ".js";
  return next(spec, ctx);
} });
const disk = new Map();
Object.defineProperty(globalThis, "localStorage", { configurable: true, writable: true, value: {
  getItem: (k) => disk.get(k) ?? null, setItem: (k, v) => void disk.set(k, String(v)), removeItem: (k) => void disk.delete(k) } });

const P = await import("../src/features/play/physicsSettings.ts");
const { useModPhysics } = await import("../src/features/play/modPhysics.ts");
const { useWallJump, WALL_JUMP_DEFAULTS } = await import("../src/features/play/wallJump.ts");
const H = await import("../src/features/play/modHubPresets.ts");
const { TUNE, DEFAULTS } = await import("../src/features/playtest/physics.ts");

/* ---- 1. a sandbox lies over J's own settings and saves nothing */
const KEYS = { physics: P.PHYSICS_STORAGE_KEY, mod: "polio.modPhysics.v1", wall: "polio.wallJump.v1", gore: P.PIXELGORE_STORAGE_KEY };
const plain = (o) => Object.fromEntries(Object.entries(o).filter(([k, v]) => typeof v !== "function" && k !== "activeBlackHoles"));
const live = () => ({ physics: plain(P.getPhysicsSettings()), mod: plain(useModPhysics.getState()), wall: plain(useWallJump.getState()), gore: plain(P.getPixelGoreSettings()) });
const saved = () => Object.fromEntries(Object.entries(KEYS).map(([k, key]) => [k, JSON.parse(disk.get(key))]));
const MINE = {
  physics: { gravityScale: 0.55, knockbackScale: 2.15, rayGunSplashScale: 1.35, dismemberForceThreshold: 1.45, pistolShakeCapDeg: 0.35, zombieCrawlSpeedCap: 0.22 },
  mod: { slideEnabled: false, frostWalker: true, slideSpeed: 9.3, frostSlideSpeed: 13.7, timeSlowEnabled: false, timeSlowRadius: 21, timeSlowScale: 0.47, waterRunEnabled: false, verletRopeEnabled: false, slideFovPeak: 23, gunCantDeg: -11 },
  wall: { enabled: false, cameraMode: "gun_only", gunStyle: "whip", survivalNoFly: true, adsFlipEnabled: !WALL_JUMP_DEFAULTS.adsFlipEnabled, reverseRoll: !WALL_JUMP_DEFAULTS.reverseRoll },
  gore: { weaponShape: "slash", torsoVoxelCarving: false, corpseDragging: false, corpseDecay: false, decayMinutes: 17.5, scavenging: false, gutToLoot: true, bleedOut: false, fireAndWater: false },
};
function setMine() {
  P.updatePhysicsSettings(MINE.physics); useModPhysics.getState().update(MINE.mod);
  useWallJump.getState().update(MINE.wall); P.updatePixelGoreSettings(MINE.gore);
}
const THREE_PRESETS = ["moon_crater_low_g", "pixelgore_wound_lab", "nuketown_match"];

test("three sandboxes and a reset leave every one of J's own settings as they were, live and saved", () => {
  setMine();
  const before = live(), text = Object.values(KEYS).map((k) => disk.get(k));
  for (const part of Object.keys(MINE)) for (const [k, v] of Object.entries(MINE[part])) assert.equal(before[part][k], v, `${part}.${k}`);
  for (const id of THREE_PRESETS) {
    H.applyPresetToLiveSandbox(id);
    const { movement: m, pixelGore, physics } = H.MOD_HUB_PRESETS[id].config, now = live();
    assert.deepEqual(now.gore, pixelGore, `${id} gore is live`);
    assert.equal(now.physics.knockbackScale, physics.knockbackScale);
    for (const k of ["slideEnabled", "frostWalker", "slideSpeed", "frostSlideSpeed", "timeSlowEnabled", "timeSlowRadius", "timeSlowScale", "waterRunEnabled", "verletRopeEnabled"]) assert.equal(now.mod[k], m[k], `${id} ${k} is live`);
    assert.deepEqual([now.wall.enabled, now.wall.cameraMode, now.wall.gunStyle, now.wall.survivalNoFly], [m.wallJumpEnabled, m.wallJumpCameraMode, m.wallJumpGunStyle, m.survivalNoFly]);
    assert.equal(now.mod.slideFovPeak, 23, "what no preset sets stays J's");
    assert.deepEqual(Object.values(KEYS).map((k) => disk.get(k)), text, `${id} saved nothing`);
  }
  const { config } = H.resetLiveSandbox();
  assert.deepEqual(live(), before);
  assert.deepEqual(Object.values(KEYS).map((k) => disk.get(k)), text);
  assert.equal(TUNE.gravity, H.playerGravityFor(0.55));
  assert.deepEqual([config.gravity.gravityScale, config.movement.survivalNoFly, config.pixelGore.decayMinutes], [0.55, true, 17.5], "the hub shows his numbers too");
  assert.equal(config.activePresetId, null);
  H.resetLiveSandbox();
  assert.deepEqual(live(), before, "a second reset changes nothing");
});

test("a slider moved in a sandbox saves that one setting, and it stays after the sandbox", () => {
  setMine();
  const before = saved();
  H.applyPresetToLiveSandbox("moon_crater_low_g");
  const moon = live();
  P.updatePhysicsSettings({ rayGunSplashScale: 0.65 });
  useModPhysics.getState().update({ slideSpeed: 11.1 });
  useWallJump.getState().update({ gunStyle: "barrel360" });
  P.updatePixelGoreSettings({ decayMinutes: 9.5 });
  const want = (base) => ({ physics: { ...base.physics, rayGunSplashScale: 0.65 }, mod: { ...base.mod, slideSpeed: 11.1 }, wall: { ...base.wall, gunStyle: "barrel360" }, gore: { ...base.gore, decayMinutes: 9.5 } });
  assert.deepEqual(live(), want(moon), "the rest of the moon stays");
  assert.deepEqual(saved(), want(before));
  H.applyPresetToLiveSandbox("nuketown_match");
  H.resetLiveSandbox();
  assert.deepEqual(live(), want(before));
  assert.deepEqual(saved(), want(before));
});

test("a panel's own Reset in a sandbox still means the defaults, for good", () => {
  setMine();
  H.applyPresetToLiveSandbox("moon_crater_low_g");
  P.resetPixelGoreSettings(); useWallJump.getState().reset();
  useModPhysics.getState().resetSlide(); useModPhysics.getState().resetSlideSpeeds();
  P.resetPhysicsSettings();
  assert.deepEqual(live().physics, P.PHYSICS_DEFAULTS);
  H.resetLiveSandbox();
  const now = live();
  assert.deepEqual(now.gore, P.PIXELGORE_DEFAULTS);
  assert.deepEqual(now.wall, WALL_JUMP_DEFAULTS);
  assert.deepEqual(now.physics, P.PHYSICS_DEFAULTS);
  assert.notEqual(now.mod.slideFovPeak, 23);
  assert.equal(now.mod.timeSlowRadius, 21, "a slide reset leaves the rest his");
  assert.equal(TUNE.gravity, DEFAULTS.gravity);
});

/* ---- 2. dust takes the stumps and limbs with it */
const { Wounds, LIMBS_SHOWN } = await import("../src/features/play/wounds.ts");
const { roundOf } = await import("../src/features/play/woundRules.ts");
const skin = new THREE.MeshBasicMaterial();
function villager(id, x) {
  const root = new THREE.Group(), parts = {}; root.name = "villager"; root.position.x = x;
  const put = (on, name, w, h, px, py) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.3), skin); m.name = name; m.position.set(px, py, 0); on.add(m); return m; };
  put(root, "body", 0.5, 0.8, 0, 1.1); put(root, "head", 0.4, 0.4, 0, 1.75);
  for (const [name, px, py] of [["left_arm", 0.4, 1.4], ["right_arm", -0.4, 1.4], ["left_leg", 0.14, 0.7], ["right_leg", -0.14, 0.7]]) {
    const g = new THREE.Group(); g.name = name; g.position.set(px, py, 0); root.add(g); parts[name] = { g, mesh: put(g, name + "_block", 0.2, 0.7, 0, -0.35) };
  }
  const body = { id, root, name: "villager", dead: false, parts }; body.alive = () => !body.dead;
  return body;
}
const floor = () => 0, DIR = new THREE.Vector3(0, 0, -1);
function shoot(w, body, part) {
  const { mesh } = body.parts[part]; body.root.updateMatrixWorld(true);
  const from = mesh.getWorldPosition(new THREE.Vector3()).setZ(3);
  w.strike(body, new THREE.Raycaster(from, DIR).intersectObject(mesh)[0], DIR, roundOf("awm"));
  assert.equal(body.parts[part].g.visible, false, part + " came off");
}
const seen = (root, name) => { let n = 0; root.traverseVisible((o) => { if (o.name === name) n++; }); return n; };
const meshes = (root) => { let n = 0; root.traverseVisible((o) => { if (o.isMesh) n++; }); return n; };

test("200 kills: limbs in sight stay under the cap, oldest gone first, and dust leaves nothing; a revive is whole", () => {
  P.resetPixelGoreSettings();
  const w = new Wounds(), scene = new THREE.Scene(), all = []; scene.add(w.group);
  for (let i = 0; i < 200; i++) {
    const b = villager("v" + i, i * 2); scene.add(b.root); all.push(b);
    for (const part of ["left_arm", "right_arm", "left_leg"]) shoot(w, b, part);
    b.dead = true; w.step(1 / 60, floor);
    assert.ok(seen(w.group, "severed_limb") <= LIMBS_SHOWN);
  }
  const limbs = w.group.children.filter((o) => o.name === "severed_limb");
  assert.equal(limbs.length, 600, "none is undone while its body is dead");
  assert.deepEqual(limbs.map((l) => l.visible), limbs.map((_, i) => i >= 600 - LIMBS_SHOWN), "the newest ones show");
  assert.ok(all.every((b) => !b.parts.left_arm.g.visible && seen(b.root, "wound_stump") === 3));
  P.updatePixelGoreSettings({ decayMinutes: 0.5 });
  for (let i = 0; i < 40; i++) w.step(1, floor);
  assert.equal(seen(w.group, "severed_limb"), 0);
  for (const b of all) assert.deepEqual([meshes(b.root), seen(b.root, "wound_stump")], [0, 0], b.id);
  assert.equal(w.blastLimbs(all[5], [{ part: "right_leg", velocity: [10, 0, 0], spin: [0, 0, 0] }]), 0, "dust has no limbs to lose");
  for (const i of [0, 199]) all[i].dead = false;
  w.step(1 / 60, floor); w.step(1 / 60, floor);
  for (const i of [0, 199]) {
    assert.equal(meshes(all[i].root), 6, "whole again");
    assert.equal(all[i].root.getObjectByName("wound_stump"), undefined);
  }
  assert.equal(w.group.children.filter((o) => o.name === "severed_limb").length, 594);
  assert.equal(meshes(all[1].root), 0, "the others stay dust");
  w.dispose();
  assert.ok(all.every((b) => meshes(b.root) === 6), "closing gives every part back");
  P.resetPixelGoreSettings();
});

test("a body taken out of dust shows its stumps and limbs again, but no limb the cap put away", () => {
  const w = new Wounds(), scene = new THREE.Scene(), a = villager("a", 0); scene.add(w.group, a.root);
  shoot(w, a, "left_arm"); a.dead = true;
  w.setCorpseStage(a.root, "dust", 0, "a");
  assert.deepEqual([seen(a.root, "wound_stump"), seen(w.group, "severed_limb")], [0, 0]);
  w.setCorpseStage(a.root, "rotting", 0, "a");
  assert.deepEqual([seen(a.root, "wound_stump"), seen(w.group, "severed_limb")], [1, 1]);
  assert.equal(a.parts.left_arm.g.visible, false);
  w.dispose();
});

test("a shot skeleton's broken bones go with the dust, and it stands whole again on a revive", async () => {
  P.updatePixelGoreSettings({ decayMinutes: 0.5 });
  const w = new Wounds(), scene = new THREE.Scene(), root = new THREE.Group(); root.name = "skeleton"; let dead = false;
  for (const [name, y, h] of [["head", 1.75, 0.4], ["body", 1.1, 0.8], ["left_leg", 0.35, 0.7]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.4, h, 0.3), skin); m.name = name; m.position.y = y; root.add(m); }
  scene.add(w.group, root); scene.updateMatrixWorld(true);
  w.strike({ id: "s", root, name: "skeleton", alive: () => !dead }, new THREE.Raycaster(new THREE.Vector3(0, 0.35, 3), DIR).intersectObject(root)[0], DIR, roundOf("awm"));
  dead = true;
  for (let i = 0; i < 5; i++) { w.step(0.1, floor); await new Promise((r) => setTimeout(r)); }
  const loose = () => seen(w.group, "bone_cluster");
  assert.ok(loose() > 0, "bones lie about");
  for (let i = 0; i < 40; i++) w.step(1, floor);
  assert.deepEqual([loose(), meshes(root)], [0, 0]);
  dead = false; w.step(0.1, floor); w.step(0.1, floor);
  assert.equal(root.children.filter((m) => m.visible).length, 3);
  assert.equal(w.group.getObjectByName("bone_cluster"), undefined, "nothing is left behind");
  w.dispose(); P.resetPixelGoreSettings();
});

/* ---- 3. one dispatched run, one row */
const { chatSessions, readSeats } = await import("../helper/pcguard/programs.ts");
const { forDisplay, freshen, stopProgram } = await import("../helper/server/chatsNow.ts");
const NOW = Date.parse("2026-12-26T12:00:00Z");
const CLAUDE = "C:\\Users\\x\\AppData\\Roaming\\Claude\\claude-code\\2.1\\claude.exe", CODEX = "C:\\Users\\x\\AppData\\Local\\OpenAI\\Codex\\bin\\codex.exe";
const proc = (pid, ppid, name, cmd, startMs) => ({ pid, ppid, name, path: name === "claude.exe" ? CLAUDE : name === "codex.exe" ? CODEX : null, cmd, startMs });
const dispatch = (pid, kind, code, startMs, more = "") => proc(pid, 1, "node.exe", `node agents/neon/dispatch-${kind}.mjs --code ${code}${more} --prompt "x"`, startMs);
function list(procs, sessions = [], jobs = []) {
  const live = chatSessions(procs, sessions, readSeats());
  const base = { ok: true, now: NOW, updated: null, stale: false, watcher: "on", idleLimitMin: 10, idleWithWorkLimitMin: 60, servers: [], jobs,
    chats: procs.map((p) => ({ pid: p.pid, chat: null, name: "", status: "running", idleMin: 0, mb: p.pid % 100, running: [], startedAt: null, stopsAt: null })) };
  const whole = freshen(base, { sessions: live, alive: new Set(procs.map((p) => p.pid)), gone: new Set() }, NOW);
  return { whole, seen: forDisplay(whole) };
}
const brief = (l) => l.chats.map((c) => [c.pid, c.chat, c.name, c.status, c.mb]);

test("an Opus run and a Codex run at once are two rows, each with its badge and both memories; the raw list keeps all four", () => {
  const T = NOW - 600_000;
  const procs = [dispatch(1010, "opus", "alpha", T), proc(1120, 1010, "claude.exe", `"${CLAUDE}" -p x`, T + 500), dispatch(1230, "codex", "BETA-2", T), proc(1340, 1230, "codex.exe", `${CODEX} exec -`, T + 500)];
  const files = [{ pid: 1120, sessionId: "s1", chat: null, name: "🧠 ALPHA · Reviewer", status: "idle", since: NOW - 300_000 }];
  const jobs = [{ pid: 7, kind: "bash", port: null, mb: 5, parts: 1, owner: 1010, orphan: false, inUse: true, ageMin: 1, names: [] }];
  const { whole, seen } = list(procs, files, jobs);
  assert.deepEqual(brief(seen), [[1120, "neon:ALPHA", "🧠 ALPHA · Reviewer", "running", 30], [1340, "neon:BETA-2", "BETA-2", "running", 70]]);
  assert.equal(seen.chats[0].idleMin, 0);
  assert.equal(seen.jobs[0].owner, 1120, "what the dispatcher started stays under its row");
  assert.deepEqual(whole.chats.map((c) => [c.pid, c.status]), [[1010, "running"], [1120, "idle"], [1230, "running"], [1340, "running"]]);
  assert.equal(whole.jobs[0].owner, 1010);
});

test("a process number used again by a newer dispatcher is not the parent, nor is a gap in between", () => {
  const T = NOW - 600_000;
  const { seen } = list([proc(1120, 1010, "claude.exe", `"${CLAUDE}"`, T), dispatch(1010, "opus", "LATE", T + 1000), proc(1440, 9999, "codex.exe", `${CODEX} exec -`, T)]);
  assert.deepEqual(brief(seen), [[1120, null, "Claude Code", "running", 20], [1010, "neon:LATE", "LATE", "running", 10], [1440, null, "Codex / Astra", "running", 40]]);
});

test("two Opus runs at once keep to their own chats; a coordinator's dispatcher makes the row one", () => {
  const T = NOW - 600_000;
  const { seen } = list([dispatch(1010, "opus", "ONE", T), dispatch(1020, "opus", "TWO", T, ' --name "🧭 Coordinator"'), proc(1130, 1020, "claude.exe", `"${CLAUDE}"`, T), proc(1140, 1010, "claude.exe", `"${CLAUDE}"`, T + 9)]);
  assert.deepEqual(brief(seen), [[1130, "neon:TWO", "TWO", "running", 50], [1140, "neon:ONE", "ONE", "running", 50]]);
  const coord = forDisplay({ ...seen, chats: [{ ...seen.chats[0], pid: 1, coord: true, code: "C", chat: null }, { ...seen.chats[1], pid: 2, coord: false, parent: 1 }] });
  assert.deepEqual(coord.chats.map((c) => [c.pid, c.coord]), [[2, true]]);
});

test("Stop still finds both programs of a run", async () => {
  const T = NOW - 600_000, procs = [dispatch(1010, "opus", "ALPHA", T), proc(1120, 1010, "claude.exe", `"${CLAUDE}"`, T)];
  const { whole } = list(procs, [{ pid: 1120, sessionId: "s1", chat: null, name: "a", status: "idle", since: NOW - 300_000 }]);
  const { mkdtempSync, rmSync } = await import("node:fs"), { tmpdir } = await import("node:os"), { join } = await import("node:path");
  const root = mkdtempSync(join(tmpdir(), "osw2-")), stopped = [];
  const { mkdirSync } = await import("node:fs"); mkdirSync(join(root, "handovers"));
  const deps = { look: async (pid) => procs.find((p) => p.pid === pid) ?? null, stop: async (pid) => (stopped.push(pid), true), working: async () => new Set() };
  try {
    const child = await stopProgram(join(root, "handovers", "lanes.json"), { pid: 1120 }, deps, whole);
    const parent = await stopProgram(join(root, "handovers", "lanes.json"), { pid: 1010 }, deps, whole);
    assert.equal(child.ok, true); assert.deepEqual(stopped, [1120]);
    assert.deepEqual([parent.ok, parent.status], [false, 409], "a working dispatcher is refused, as before");
  } finally { rmSync(root, { recursive: true, force: true }); }
});

/* ---- 4. the chat graph by keyboard */
test("the graph's dots take the focus, say their tip, and Escape closes the tip before the page", async () => {
  const [{ JSDOM }, React, jsx, { default: ts }, { readFileSync }, lay, tokens] = await Promise.all([import("jsdom"), import("react"), import("react/jsx-runtime"), import("typescript"), import("node:fs"),
    import("../src/features/agents/graph/chatGraphLay.ts"), import("../src/features/agents/graph/tokenLay.ts")]);
  const { window } = new JSDOM("<main></main>", { pretendToBeVisual: true }), kept = {};
  for (const k of ["window", "document"]) kept[k] = Object.getOwnPropertyDescriptor(globalThis, k);
  Object.defineProperty(globalThis, "window", { configurable: true, value: window }); Object.defineProperty(globalThis, "document", { configurable: true, value: window.document });
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const { createRoot } = await import("react-dom/client");
  const read = { ok: true, chats: [{ id: "c", total: 5000, turns: [] }, { id: "l", total: 1200, turns: [] }] };
  const modules = { react: React, "react/jsx-runtime": jsx, "./chatGraphLay": lay, "./tokenLay": tokens, "./useTokens": { useTokensLive() {}, useTokenStore: (f) => f({ read }) } }, out = {};
  const code = ts.transpileModule(readFileSync(new URL("../src/features/agents/graph/ChatGraph.tsx", import.meta.url), "utf8"), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  new Function("exports", "require", code)(out, (k) => { assert.ok(k in modules, k); return modules[k]; });
  const chats = [{ id: "c", label: "Boss", emoji: "🧭", colour: "#aabbcc", kind: "coordinator", runBy: null, from: null }, { id: "l", label: "Lane", emoji: "🔧", colour: "#ccbbaa", kind: "lane", runBy: "c", from: null }];
  const $ = (s) => window.document.querySelector(s), root = createRoot($("main"));
  let pageClosed = 0; const page = (e) => { if (e.key === "Escape") pageClosed++; }; window.addEventListener("keydown", page);
  const press = (el) => React.act(async () => void el.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
  try {
    await React.act(async () => root.render(React.createElement(out.ChatGraph, { chats })));
    const dots = [...window.document.querySelectorAll("[data-chat-node]")];
    assert.equal(dots.length, 2);
    for (const d of dots) {
      assert.deepEqual([d.getAttribute("tabindex"), d.getAttribute("role")], ["0", "img"]);
      await React.act(async () => d.focus());
      assert.equal($("[data-chat-tip]").textContent, d.getAttribute("aria-label"));
      assert.ok(d.querySelector("[data-chat-focus]"), "a ring shows where the focus is");
    }
    assert.match(dots[0].getAttribute("aria-label"), /^🧭 Boss · .+ tokens$/);
    await press(dots[1]);
    assert.equal($("[data-chat-tip]"), null); assert.equal(pageClosed, 0, "the page stays");
    await press(dots[1]);
    assert.equal(pageClosed, 1, "with no tip open Escape is the page's again");
    await React.act(async () => dots[0].focus()); await React.act(async () => dots[0].blur());
    assert.equal($("[data-chat-tip]"), null); assert.equal($("[data-chat-focus]"), null);
  } finally {
    await React.act(async () => root.unmount());
    window.removeEventListener("keydown", page);
    for (const k of ["window", "document"]) if (kept[k]) Object.defineProperty(globalThis, k, kept[k]); else delete globalThis[k];
    window.close();
  }
});
