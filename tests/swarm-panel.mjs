// Covers: src/features/agents/swarmData.ts, src/features/agents/SwarmPanel.tsx, src/app/api/swarm/route.ts, src/features/agents/cpages/AllInOneCoordPanel.tsx, src/features/models/stage/kit.ts
// The Harness Control Center: the runner's files read, the 15-minute stall, who may press, the STOP file, what comes first (and what stays
// last), putting finished lanes away, starting a new chat (checked, this PC only, never a real chat started here), a running
// chat's step and timer, what is drawn, and that the C-Panel holds it.
// Also: a 3D view with no next frame coming is drawn again when the browser gives its picture back.
// Works in a folder of its own: the real swarm's files and the real lanes.json are never touched.
// node tests/swarm-panel.mjs
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { createRequire, registerHooks } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const src = join(dirname(fileURLToPath(import.meta.url)), "..", "src");
const require = createRequire(import.meta.url);
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { createJiti } = await import("jiti");
const jiti = createJiti(import.meta.url, { alias: { "@site": join(src, "..", "site.config.ts"), "@": src }, jsx: true });
const D = await jiti.import(join(src, "features/agents/swarmData.ts"));
const { SwarmView } = await jiti.import(join(src, "features/agents/SwarmPanel.tsx"));
const route = await jiti.import(join(src, "app/api/swarm/route.ts"));

let passed = 0;
const test = async (name, fn) => { await fn(); passed++; console.log(`  ok   ${name}`); };

const NOW = Date.parse("2026-12-27T19:00:00Z"), MIN = 60_000;
const iso = (t) => new Date(t).toISOString();
const domain = (o = {}) => ({ nextPlanWave: 14, activeWorkers: 1, activeCodes: ["LANE_A"], queuedLanes: 2, pendingReview: 0, unmergedLanes: 0, planning: true, reviewing: false, ...o });
const idle = { activeWorkers: 0, activeCodes: [], queuedLanes: 0, planning: false };
const raw = (o = {}) => ({ perpetual: true, coordMode: "fable-mix", pid: process.pid, maxWorkers: 4, heartbeatAt: iso(NOW), quotaWakeAt: null, stopAt: null, totalIntegrated: 3, totalDropped: 1, domains: { builder: domain(), modsys: domain(idle) }, ...o });
const RANKED = { order: ["builder", "systems", "modsys"], strictLast: ["modsys"] };
const snap = (o = {}, s = {}) => ({ available: true, state: D.parseSwarmState(raw(s)), priority: { order: ["builder", "modsys"], strictLast: ["modsys"] }, stop: false, alive: true, activityAt: null, canControl: true, readAt: NOW, ...o });
const STATUS = `# Status
- Updated: 2026-12-27T18:49:00.258Z
- PID: 21016
- Coordinator Mode: fable-mix (fableEvery=2, fableEffort=low)
- Worker Spec: claude-opus-5-6 (medium)
- Priority Order: systems > builder
- Mode: PERPETUAL (zero-idle lookahead pipeline)
- Stop-At: none (perpetual)
- Max Concurrent Opus Low Lanes: 4 (lowWater prefetch=2)
- Quota Paused Until: 2026-12-27T21:00:00.000Z
- Total Lanes Integrated: 7
- Total Lanes Dropped: 2

## Live Domain Pipelines
- **builder:** wave 13 · active workers=1 · queued=1 · planning=yes (background) · reviewing=idle
- **systems:** wave 12 · active workers=2 · queued=4 · planning=idle · reviewing=yes (background)
`;

console.log("reading the files");
await test("state.json: every field the panel uses", () => {
  const s = D.parseSwarmState(raw({ quotaWakeAt: NOW + 5 }));
  assert.deepEqual([s.perpetual, s.coordMode, s.maxWorkers, s.heartbeatAt, s.quotaWakeAt, s.integrated, s.dropped], [true, "fable-mix", 4, NOW, NOW + 5, 3, 1]);
  assert.deepEqual(s.domains[0], { id: "builder", label: "Builder", wave: 13, activeWorkers: 1, activeCodes: ["LANE_A"], unmergedCodes: [], queuedLanes: 2, pendingReview: 0, unmergedLanes: 0, planning: true, reviewing: false });
  assert.equal(s.domains[1].label, "Minecraft");
});
await test("wrong shapes never throw", () => {
  for (const bad of [null, 3, "x", [], {}, { domains: [] }]) assert.equal(D.parseSwarmState(bad), null);
  const s = D.parseSwarmState({ domains: { x: { activeWorkers: "-4", activeCodes: [1, null, "OK"], planning: "yes" }, y: null, constructor: {} }, heartbeatAt: "soon", pid: "no" });
  assert.deepEqual(s.domains.map((d) => [d.id, d.label]), [["x", "X"], ["constructor", "Constructor"]]);
  assert.deepEqual([s.domains[0].activeWorkers, s.domains[0].activeCodes, s.domains[0].planning, s.heartbeatAt, s.pid], [0, ["OK"], false, null, null]);
});
await test("STATUS.md says the same, and stands in for a half-written state.json", () => {
  const s = D.readSwarmFiles('{"domains": {', STATUS);
  assert.deepEqual([s.pid, s.perpetual, s.coordMode, s.maxWorkers, s.integrated, s.dropped, s.stopAt], [21016, true, "fable-mix", 4, 7, 2, null]);
  assert.equal(s.quotaWakeAt, Date.parse("2026-12-27T21:00:00Z"));
  assert.deepEqual(s.domains.map((d) => [d.id, d.wave, d.activeWorkers, d.queuedLanes, d.planning, d.reviewing]), [["builder", 13, 1, 1, true, false], ["systems", 12, 2, 4, false, true]]);
  assert.deepEqual([s.workerModel, s.workerEffort, s.fableEvery, s.fableEffort, s.priorityOrder], ["claude-opus-5-6", "medium", 2, "low", ["systems", "builder"]]);
  assert.equal(D.parseSwarmStatus(STATUS.replace(/Until: .*/, "Until: no")).quotaWakeAt, null);
  assert.equal(D.readSwarmFiles(JSON.stringify(raw()), STATUS).integrated, 3, "state.json wins");
  assert.equal(D.readSwarmFiles(null, "nothing"), null);
});

await test("the worker spec in words, as the runner really plans in each mode", () => {
  const says = (o) => D.specLines(D.parseSwarmState(raw({ workerModel: "claude-opus-5-6", workerEffort: "medium", fableEvery: 2, fableEffort: "low", coordMode: "opus-med", ...o }))).map((l) => `${l.name}: ${l.words}`);
  assert.deepEqual(says(), ["Workers: Opus 5.6, medium effort", "Planning: Opus, medium effort", "Fable check: every 2 waves, low effort"]);
  assert.deepEqual(says({ fableEvery: 1 })[2], "Fable check: every wave, low effort");
  assert.deepEqual(says({ fableEvery: 0 })[2], "Fable check: off");
  assert.deepEqual(says({ coordMode: "fable-mix" })[1], "Planning: Fable, low effort; medium for the review every 2 waves");
  assert.deepEqual(says({ coordMode: "fable-med", workerModel: 7 }), ["Planning: Fable, medium effort"]);
  assert.deepEqual(D.specLines(D.parseSwarmState({ domains: {} })), [], "an older runner that says nothing");
  assert.deepEqual(["claude-sonnet-5", "claude-haiku-4-5-20251001", "gpt-x"].map(D.modelWords), ["Sonnet 5", "Haiku 4.5", "gpt-x"]);
});
await test("lane codes in words", () => assert.deepEqual(
  ["OPUS_B18_HARNESS_CONTROL", "OPUS_S18_WORKSHOP_3D_BAY", "OPUS_M15_MC_BLOCKCAR", "OPUS_B18_CPANEL_CLEAN", "LANE_A", "OPUS_B18_"].map(D.laneWords),
  ["Harness control", "Workshop 3D bay", "Minecraft block car", "C-Panel clean", "Lane A", "OPUS_B18_"]));

console.log("what comes first");
const state3 = D.parseSwarmState(raw({ domains: { modsys: domain(), systems: domain(), builder: domain() }, priorityOrder: ["builder"] }));
await test("priority.json is read as the runner reads it", () => {
  assert.deepEqual(D.readPriority(RANKED, state3), RANKED);
  assert.deepEqual(D.readPriority(["systems", "nope", "systems", 4], state3), { order: ["systems", "builder", "modsys"], strictLast: [] }, "a bare list; then the runner's own order; then the rest");
  assert.deepEqual(D.readPriority({ order: ["learn", ...RANKED.order], strictLast: ["learn"] }, state3), { order: RANKED.order, strictLast: ["learn"] }, "not running: not shown");
  for (const bad of [null, undefined, 3, { order: "x", strictLast: {} }]) assert.deepEqual(D.readPriority(bad, state3), { order: ["builder", "modsys", "systems"], strictLast: [] });
  assert.deepEqual(D.readPriority(RANKED, null), RANKED, "before the first state.json");
});
await test("up and down stop at the ends and at the kept-last line", () => {
  assert.deepEqual(D.movePriority(RANKED, "systems", -1), { order: ["systems", "builder", "modsys"], strictLast: ["modsys"] });
  assert.deepEqual([["builder", -1], ["systems", 1], ["modsys", -1], ["modsys", 1], ["nope", 1]].map(([id, by]) => D.movePriority(RANKED, id, by)), [null, null, null, null, null]);
  assert.deepEqual(RANKED.order, ["builder", "systems", "modsys"], "the list given is not changed");
});
await test("keep last puts it below the others; letting go leaves it where it is", () => {
  assert.deepEqual(D.keepLast({ order: RANKED.order, strictLast: [] }, "builder", true), { order: ["systems", "modsys", "builder"], strictLast: ["builder"] });
  assert.deepEqual(D.keepLast(RANKED, "modsys", false), { order: RANKED.order, strictLast: [] });
});

console.log("how it is doing");
const phase = (o, s, now = NOW) => D.swarmHealth(snap(o, s), now).phase;
await test("stalled only past 15 minutes", () => {
  assert.equal(phase({}, {}, NOW + 15 * MIN), "running");
  assert.equal(phase({}, {}, NOW + 15 * MIN + 1), "stalled");
});
await test("a fresh log counts as life", () => assert.equal(phase({ activityAt: NOW + 10 * MIN }, {}, NOW + 20 * MIN), "running"));
await test("nothing to do is not a stall", () => assert.equal(phase({}, { domains: { b: domain(idle) } }, NOW + 60 * MIN), "running"));
await test("waiting for the limit is not a stall, nor the minutes after it", () => {
  const s = { quotaWakeAt: NOW + 180 * MIN };
  const h = D.swarmHealth(snap({}, s), NOW + 60 * MIN);
  assert.deepEqual([h.phase, h.stalled, h.quotaLeftMs], ["quota", false, 120 * MIN]);
  assert.equal(phase({}, s, NOW + 181 * MIN), "running");
  assert.equal(phase({}, s, NOW + 196 * MIN), "stalled");
});
await test("STOP: pausing while the runner lives, paused once it closed", () => {
  assert.equal(phase({ stop: true }), "pausing");
  assert.equal(phase({ stop: true, alive: false }), "paused");
  assert.equal(phase({ alive: false }), "off");
  const h = D.swarmHealth(snap({ stop: true }), NOW + 30 * MIN);
  assert.deepEqual([h.phase, h.stalled], ["pausing", true]);
});
await test("no folder, no files", () => {
  assert.equal(phase({ available: false, state: null }), "none");
  assert.equal(phase({ state: null }), "none");
  assert.equal(phase({ state: null, stop: true }), "paused");
});
await test("countdown words", () => assert.deepEqual([7_500_000, 249_000, 11_200, 0].map(D.spanWords), ["2 h 05 m", "4 m 09 s", "12 s", "0 s"]));

console.log("who may press");
const LOCAL = { host: "localhost:3000", "x-forwarded-for": "127.0.0.1", "x-forwarded-host": "localhost:3000", origin: "http://localhost:3000", "sec-fetch-site": "same-origin", "content-type": "application/json" };
const headers = (o = {}) => { const h = new Headers(); for (const [k, v] of Object.entries({ ...LOCAL, ...o })) if (v !== null) h.set(k, v); return h; };
const REMOTE = {
  "the public site": { host: "polio-two.vercel.app", origin: "https://polio-two.vercel.app" },
  "the PC's network address": { host: "192.168.1.20:3000", origin: "http://192.168.1.20:3000" },
  "a name that starts like localhost": { host: "localhost.evil.com" },
  "a name that starts like 127.0.0.1": { host: "127.0.0.1.evil.com" },
  "no host": { host: null },
  "a caller on the network": { "x-forwarded-for": "192.168.1.9" },
  "a caller behind a local proxy": { "x-forwarded-for": "203.0.113.4, 127.0.0.1" },
  "no caller address": { "x-forwarded-for": null },
  "a tunnel": { "x-forwarded-host": "x.trycloudflare.com" },
  "a proxy's own header": { forwarded: "for=203.0.113.4" },
  "another website": { origin: "https://evil.com", "sec-fetch-site": "cross-site" },
  "another local page": { origin: "http://localhost:4000", "sec-fetch-site": "same-site" },
  "a sandboxed page": { origin: "null" },
  "a cross-site request with no origin": { origin: null, "sec-fetch-site": "cross-site" },
};
await test("this PC, by each of its names", () => {
  for (const host of ["localhost:3000", "127.0.0.1:3000", "[::1]:3000", "localhost"])
    for (const ip of ["127.0.0.1", "::1", "::ffff:127.0.0.1"])
      assert.equal(D.remoteReason(headers({ host, "x-forwarded-host": host, origin: `http://${host}`, "x-forwarded-for": ip })), null, `${host} ${ip}`);
  assert.equal(D.remoteReason(headers({ origin: null, "sec-fetch-site": null })), null, "a command line on this PC");
});

const dir = mkdtempSync(join(tmpdir(), "swarm-panel-"));
process.env.SWARM_DIR = dir;
const lanesDir = mkdtempSync(join(tmpdir(), "swarm-lanes-")), lanesPath = join(lanesDir, "lanes.json");
process.env.LANES_FILE = lanesPath;
/* Every start in this file lands here: no test starts a real chat. */
const spawned = [];
globalThis.__swarmSpawn = (command, args, options) => { const child = { unrefs: 0, unref() { this.unrefs++; } }; spawned.push({ command, args, options, child }); return child; };
try {
  const stop = join(dir, "STOP");
  const post = async (body, h = {}) => { const r = await route.POST(new Request("http://localhost:3000/api/swarm", { method: "POST", headers: headers(h), body: typeof body === "string" ? body : JSON.stringify(body) })); return { status: r.status, body: await r.json() }; };
  const get = async (h = {}) => (await route.GET(new Request("http://localhost:3000/api/swarm", { headers: headers(h) }))).json();
  writeFileSync(join(dir, "state.json"), JSON.stringify(raw({ heartbeatAt: iso(Date.now()) })));

  await test("everyone else gets 403 for reorder and tidy, and nothing is written", async () => {
    const lanes = JSON.stringify({ coordinators: [{ chats: [{ id: "neon:OLD", state: "done", lastSeen: iso(NOW - 600 * MIN) }] }] });
    writeFileSync(lanesPath, lanes);
    for (const [name, h] of Object.entries(REMOTE)) for (const b of [{ action: "reorder", order: ["builder"] }, { action: "tidy" }]) assert.equal((await post(b, h)).status, 403, `${name} ${b.action}`);
    assert.deepEqual([readdirSync(dir), readdirSync(lanesDir), readFileSync(lanesPath, "utf8")], [["state.json"], ["lanes.json"], lanes]);
  });
  await test("everyone else gets 403 for pause and resume, and the file does not move", async () => {
    for (const [name, h] of Object.entries(REMOTE)) {
      assert.equal((await post({ action: "pause" }, h)).status, 403, name);
      assert.equal(existsSync(stop), false, name);
    }
    writeFileSync(stop, "by hand");
    for (const [name, h] of Object.entries(REMOTE)) assert.equal((await post({ action: "resume" }, h)).status, 403, name);
    assert.equal(readFileSync(stop, "utf8"), "by hand");
    rmSync(stop);
  });

  console.log("the STOP file");
  await test("GET: the live state", async () => {
    const s = await get();
    assert.deepEqual([s.available, s.stop, s.alive, s.canControl, s.state.domains.length], [true, false, true, true, 2]);
    assert.equal((await get(REMOTE["a caller on the network"])).canControl, false);
  });
  await test("pause, pause again, resume, resume again", async () => {
    const steps = [];
    for (const action of ["pause", "pause", "resume", "resume"]) { const r = await post({ action }); steps.push([r.status, r.body.stop, r.body.changed, existsSync(stop)]); }
    assert.deepEqual(steps, [[200, true, true, true], [200, true, false, true], [200, false, true, false], [200, false, false, false]]);
  });
  await test("a pause keeps a STOP file somebody else wrote", async () => {
    writeFileSync(stop, "by hand");
    await post({ action: "pause" });
    assert.equal(readFileSync(stop, "utf8"), "by hand");
    rmSync(stop);
  });
  await test("anything else is refused and writes nothing", async () => {
    for (const b of [{ action: "kill" }, { action: ["pause"] }, {}, null, "not json"]) assert.equal((await post(b)).status, 400);
    assert.equal((await post({ action: "pause" }, { "content-type": "text/plain" })).status, 415);
    assert.deepEqual(readdirSync(dir), ["state.json"]);
  });

  console.log("priority.json");
  const prio = join(dir, "priority.json"), saved = () => JSON.parse(readFileSync(prio, "utf8"));
  await test("reorder: written whole, answered back, and what stays last is kept unless said", async () => {
    writeFileSync(prio, JSON.stringify({ note: "J's", order: ["learn", ...RANKED.order], strictLast: ["modsys"] }));
    const r = await post({ action: "reorder", order: ["systems", "builder", "modsys"] });
    assert.deepEqual([r.status, r.body.priority], [200, { order: ["builder", "modsys"], strictLast: ["modsys"] }], "only the areas this swarm runs");
    assert.deepEqual(saved(), { note: "J's", order: ["systems", "builder", "learn", "modsys"], strictLast: ["modsys"] });
    await post({ action: "reorder", order: ["modsys", "systems", "builder"], strictLast: [] });
    assert.deepEqual([saved().order, saved().strictLast], [["modsys", "systems", "builder", "learn"], []]);
    await post({ action: "reorder", order: ["modsys", "systems", "builder"], strictLast: ["modsys"] });
    assert.equal(saved().order.at(-1), "modsys", "kept last is last, wherever it was sent");
    assert.deepEqual((await get()).priority, { order: ["builder", "modsys"], strictLast: ["modsys"] });
    assert.deepEqual(readdirSync(dir).sort(), ["priority.json", "state.json"], "no temp file left");
  });
  await test("a wrong order is refused and the file stays", async () => {
    const before = readFileSync(prio, "utf8");
    for (const b of [{}, { order: [] }, { order: "builder" }, { order: ["builder", "../x"] }, { order: ["__proto__"] }, { order: ["builder", "builder"] }, { order: [["builder"]] }, { order: ["builder"], strictLast: ["evil"] }, { order: ["builder"], strictLast: null }])
      assert.equal((await post({ action: "reorder", ...b })).status, 400, JSON.stringify(b));
    assert.equal(readFileSync(prio, "utf8"), before);
  });
  await test("a half-written file: what stays last is not dropped without a word", async () => {
    writeFileSync(prio, '{"order": [');
    assert.equal((await post({ action: "reorder", order: ["builder"] })).status, 409);
    assert.equal((await post({ action: "reorder", order: ["builder"], strictLast: ["modsys"] })).status, 200);
    assert.deepEqual(saved(), { order: ["builder"], strictLast: ["modsys"] });
    rmSync(prio);
  });

  console.log("putting finished lanes away");
  const old = iso(Date.now() - 120 * MIN), fresh = iso(Date.now() - 5 * MIN);
  const pane = (code, o = {}) => ({ id: `neon:${code}`, code, state: "done", hidden: false, archived: false, lastSeen: old, ...o });
  const board = () => ({
    updated: "x",
    decisions: [{ id: "d1", askedBy: "neon:ASKED", question: "?" }, { id: "d2", askedBy: "neon:ANSWERED", chosen: "A" }],
    coordinators: [
      { id: "antigravity-neon-1", state: "done", chats: [
        pane("STALE"), pane("AUTO_HIDDEN", { hidden: true }), pane("ANSWERED"),
        pane("WORKING", { state: "work" }), pane("NEEDS_J", { state: "need" }), pane("JUST_DONE", { lastSeen: fresh }), pane("ENDED_NOW", { endedAt: fresh }), pane("NO_TIME", { lastSeen: "?" }),
        pane("LANE_A"), pane("OPUS_COORD_MODSYS_REV15"), pane("SEATED", { seat: "blue" }), pane("BOSS", { kind: "coordinator" }), pane("ASKED"), pane("CARD"), pane("ROUND"),
        pane("LOCAL", { id: "local_1" }), pane("LONG_GONE", { archived: true, archivedAt: "then" }),
      ] },
      { id: "neon:C2", state: "done", lastSeen: old },
    ],
    iterations: [{ id: "i1", lane: "CARD", options: [], chosen: [] }], rounds: [{ id: "r1", lane: "ROUND", status: "open", chosen: "A" }], merges: [{ n: 1 }],
  });
  const lanesNow = () => JSON.parse(readFileSync(lanesPath, "utf8"));
  await test("only stale finished lanes go; everything else is as it was, to the letter", async () => {
    writeFileSync(lanesPath, JSON.stringify(board(), null, 1));
    const r = await post({ action: "tidy" });
    assert.deepEqual([r.status, r.body.tidied], [200, 3]);
    const got = lanesNow(), want = board();
    for (const p of want.coordinators[0].chats.filter((p) => ["STALE", "AUTO_HIDDEN", "ANSWERED"].includes(p.code))) {
      const at = got.coordinators[0].chats.find((x) => x.code === p.code).archivedAt;
      assert.ok(Math.abs(Date.parse(at) - Date.now()) < MIN);
      Object.assign(p, { archived: true, hidden: true, archivedAt: at });
    }
    assert.deepEqual(got, want);
    assert.deepEqual(readdirSync(lanesDir), ["lanes.json"], "no lock or temp file left");
  });
  await test("again: nothing to do, so nothing is written", async () => {
    const before = readFileSync(lanesPath, "utf8");
    utimesSync(lanesPath, 1000, 1000);
    assert.equal((await post({ action: "tidy" })).body.tidied, 0);
    assert.deepEqual([readFileSync(lanesPath, "utf8"), statSync(lanesPath).mtimeMs], [before, 1_000_000]);
  });
  await test("it waits for another writer's lock, keeps what that one wrote, and steps over a dead one's", async () => {
    writeFileSync(lanesPath, JSON.stringify(board()));
    writeFileSync(`${lanesPath}.lock`, JSON.stringify({ pid: process.pid, at: Date.now() }));
    const going = post({ action: "tidy" });
    await new Promise((r) => setTimeout(r, 150));
    assert.equal(lanesNow().coordinators[0].chats[0].archived, false, "still waiting");
    const theirs = board(); theirs.coordinators[0].chats.push(pane("NEW_WORK", { state: "work" }));
    writeFileSync(lanesPath, JSON.stringify(theirs));
    rmSync(`${lanesPath}.lock`);
    assert.equal((await going).body.tidied, 3);
    assert.equal(lanesNow().coordinators[0].chats.at(-1).code, "NEW_WORK");
    writeFileSync(lanesPath, JSON.stringify(board()));
    writeFileSync(`${lanesPath}.lock`, JSON.stringify({ pid: 2 ** 30, at: 1 }));
    assert.equal((await post({ action: "tidy" })).body.tidied, 3);
    assert.deepEqual(readdirSync(lanesDir), ["lanes.json"]);
  });
  await test("a half-written or missing list is left alone", async () => {
    writeFileSync(lanesPath, '{"coordinators": [');
    assert.equal((await post({ action: "tidy" })).status, 503);
    assert.equal(readFileSync(lanesPath, "utf8"), '{"coordinators": [');
    rmSync(lanesPath);
    assert.equal((await post({ action: "tidy" })).status, 404);
    assert.deepEqual(readdirSync(lanesDir), []);
  });

  await test("the log's time is a sign of life; a dead runner is seen", async () => {
    writeFileSync(join(dir, "state.json"), JSON.stringify(raw({ heartbeatAt: iso(NOW - 60 * MIN), pid: 2 ** 30 })));
    writeFileSync(join(dir, "swarm.log"), "x");
    const later = Math.floor(Date.now() / 1000) + 100;
    utimesSync(join(dir, "swarm.log"), later, later);
    const s = await get();
    assert.deepEqual([s.activityAt, s.alive], [later * 1000, false]);
  });
  console.log("starting a new chat");
  const GOOD = { action: "launch", model: "fable", effort: "medium", title: "  Fix the   water shader ", prompt: "Make the water look right.\nLine two with \"quotes\" & --flags.\n" };
  const launchFiles = () => readdirSync(dir).filter((n) => n.startsWith("launch-"));
  await test("launch: what is asked for is checked, in words", () => {
    assert.deepEqual(D.checkLaunch(GOOD), { model: "fable", effort: "medium", title: "Fix the water shader", prompt: GOOD.prompt.trim() }, "trimmed, and nothing else carried on");
    assert.deepEqual(Object.keys(D.checkLaunch({ ...GOOD, cwd: "C:/", allowedTools: "x" })), ["model", "effort", "title", "prompt"]);
    for (const [bad, why] of [
      [null, /model, an effort/], ["launch", /model, an effort/], [[], /model, an effort/],
      [{ ...GOOD, model: "sonnet" }, /opus or fable/], [{ ...GOOD, model: "toString" }, /opus or fable/], [{ ...GOOD, model: ["opus"] }, /opus or fable/],
      [{ ...GOOD, effort: "high" }, /low or medium/], [{ ...GOOD, effort: undefined }, /low or medium/],
      [{ ...GOOD, title: "   " }, /title/], [{ ...GOOD, title: 7 }, /title/], [{ ...GOOD, title: "x".repeat(81) }, /at most 80/],
      [{ ...GOOD, title: "--visible" }, /dash/], [{ ...GOOD, title: "a\u0007b" }, /dash/],
      [{ ...GOOD, prompt: " \n " }, /what the chat should do/], [{ ...GOOD, prompt: {} }, /what the chat should do/], [{ ...GOOD, prompt: "x".repeat(20_001) }, /at most 20000/],
    ]) assert.match(D.checkLaunch(bad), why, JSON.stringify(bad)?.slice(0, 60));
    assert.equal(typeof D.checkLaunch({ ...GOOD, title: "x".repeat(80), prompt: "x".repeat(20_000) }), "object", "the longest allowed");
  });
  await test("launch: the lane's code comes from the title and is never twice the same", () => {
    assert.equal(D.launchCode("Fix the water shader", "m4k2x9ab"), "FIX_THE_WATER_SHADER_K2X9AB");
    assert.equal(D.launchCode("¿¡!?", "abc"), "CHAT_ABC");
    assert.match(D.launchCode("a very long title that goes on and on and on and on", "zzzzzz"), /^[A-Z0-9_]{1,32}_ZZZZZZ$/);
    assert.notEqual(D.launchCode("Same", "aaaaa1"), D.launchCode("Same", "aaaaa2"));
  });
  await test("launch: the prompt is written first, then node starts the dispatcher on its own", () => {
    const steps = [], child = { unref() { steps.push("unref"); }, on(e) { steps.push(`on ${e}`); } };
    const out = D.launchChat(D.checkLaunch(GOOD), {
      id: "m4k2x9ab", node: "NODE", script: "S/dispatch-opus.mjs", cwd: "W", promptFile: "P/launch-m4k2x9ab.md",
      write: (file, words) => steps.push(["write", file, words]),
      spawnFn: (...a) => { steps.push(["spawn", ...a]); return child; },
    });
    assert.deepEqual(out, { id: "m4k2x9ab", code: "FIX_THE_WATER_SHADER_K2X9AB", title: "Fix the water shader" });
    assert.deepEqual(steps, [
      ["write", "P/launch-m4k2x9ab.md", `${GOOD.prompt.trim()}\n`],
      ["spawn", "NODE", ["S/dispatch-opus.mjs", "--code", "FIX_THE_WATER_SHADER_K2X9AB", "--role", "Fix the water shader", "--model", "claude-fable-5-2", "--effort", "medium", "--prompt-file", "P/launch-m4k2x9ab.md", "--allowedTools", "Read,Write,Edit,Glob,Grep,Bash", "--force-long"],
        { cwd: "W", detached: true, stdio: "ignore", windowsHide: true }],
      "on error", "unref",
    ]);
    assert.deepEqual(D.launchArgs("s", { ...D.checkLaunch(GOOD), model: "opus", effort: "low" }, "C", "p").slice(5, 9), ["--model", "claude-opus-5-6", "--effort", "low"]);
    assert.ok(!steps.flat(3).some((x) => typeof x === "string" && x !== `${GOOD.prompt.trim()}\n` && x.includes("water look right")), "the prompt's words are never on the command line");
    assert.throws(() => D.launchChat(D.checkLaunch(GOOD), { id: "a", node: "N", script: "s", cwd: "w", promptFile: "p", write() { throw new Error("disk full"); }, spawnFn() { assert.fail("started without its prompt"); } }), /disk full/);
  });
  await test("launch: everyone else gets 403, and nothing is written or started", async () => {
    process.env.SWARM_DISPATCH = join(dir, "state.json"); /* any file that is there */
    for (const [name, h] of Object.entries(REMOTE)) assert.equal((await post(GOOD, h)).status, 403, name);
    assert.equal((await post(JSON.stringify(GOOD), { "content-type": "text/plain" })).status, 415, "a form on another page");
    assert.deepEqual([launchFiles(), spawned.length], [[], 0]);
  });
  await test("launch: a bad request is 400 with the reason, and nothing is written or started", async () => {
    for (const [bad, why] of [[{ model: "gpt" }, /opus or fable/], [{ effort: "max" }, /low or medium/], [{ title: "" }, /title/], [{ prompt: "" }, /what the chat should do/]]) {
      const r = await post({ ...GOOD, ...bad });
      assert.equal(r.status, 400); assert.match(r.body.error, why);
    }
    assert.match((await post({ action: "start" })).body.error, /tidy or launch/);
    assert.deepEqual([launchFiles(), spawned.length], [[], 0]);
  });
  await test("launch: no dispatcher on this computer is 404, and nothing is written", async () => {
    process.env.SWARM_DISPATCH = join(dir, "not-there.mjs");
    assert.equal((await post(GOOD)).status, 404);
    assert.deepEqual([launchFiles(), spawned.length], [[], 0]);
  });
  await test("launch: this PC's Builder writes launch-<id>.md and starts the dispatcher detached", async () => {
    process.env.SWARM_DISPATCH = join(dir, "state.json");
    const r = await post(GOOD);
    assert.equal(r.status, 200);
    const { id, code, title } = r.body.launched, files = launchFiles();
    assert.deepEqual([files, title, r.body.available], [[`launch-${id}.md`], "Fix the water shader", true]);
    assert.match(id, /^[a-z0-9]{8,}$/); assert.equal(code, D.launchCode(title, id));
    assert.equal(readFileSync(join(dir, files[0]), "utf8"), `${GOOD.prompt.trim()}\n`);
    assert.equal(spawned.length, 1);
    const [{ command, args, options, child }] = spawned;
    assert.equal(command, process.execPath);
    assert.deepEqual(args, D.launchArgs(process.env.SWARM_DISPATCH, D.checkLaunch(GOOD), code, join(dir, files[0])));
    assert.deepEqual([options.detached, options.stdio, options.windowsHide, child.unrefs], [true, "ignore", true, 1], "on its own: it outlives the request");
    await post({ ...GOOD, model: "opus", effort: "low" });
    assert.deepEqual([launchFiles().length, spawned.length, spawned[1].args.slice(5, 9)], [2, 2, ["--model", "claude-opus-5-6", "--effort", "low"]]);
  });
  await test("launch: a start that fails is a 500 in words, not a crash", async () => {
    const { __swarmSpawn } = globalThis;
    globalThis.__swarmSpawn = () => { throw Object.assign(new Error("no"), { code: "ENOENT" }); };
    try { const r = await post(GOOD); assert.equal(r.status, 500); assert.match(r.body.error, /could not be started \(ENOENT\)/); }
    finally { globalThis.__swarmSpawn = __swarmSpawn; }
  });
  await test("no swarm folder: GET says so, POST makes nothing", async () => {
    process.env.SWARM_DIR = join(dir, "missing");
    const s = await get();
    assert.deepEqual([s.available, s.state, s.stop, s.canControl], [false, null, false, false]);
    assert.equal((await post({ action: "pause" })).status, 404);
    assert.equal(existsSync(join(dir, "missing")), false);
  });
} finally {
  delete process.env.SWARM_DIR;
  delete process.env.LANES_FILE;
  delete process.env.SWARM_DISPATCH;
  rmSync(dir, { recursive: true, force: true });
  rmSync(lanesDir, { recursive: true, force: true });
}

console.log("what is drawn");
const draw = (s, o = {}) => renderToStaticMarkup(React.createElement(SwarmView, { snap: s, now: NOW, ...o }));
const button = (html) => /<button[^>]*data-swarm-toggle[^>]*>/.exec(html)?.[0] ?? "";
const off = (html) => / disabled=""/.test(button(html));
await test("running: domains, lanes, Pause", () => {
  const h = draw(snap());
  for (const w of ["Running", "Builder", "wave 13", ">Lane A<", 'title="LANE_A"', "2 queued", "planning next", "Minecraft", "Idle", "3 merged", "Fable, low effort", "1 working, 2 waiting"]) assert.ok(h.includes(w), w);
  assert.ok(/data-swarm-toggle="pause"/.test(h) && !off(h));
  assert.ok(!h.includes("data-swarm-quota"));
});
await test("the limit's countdown", () => assert.match(draw(snap({}, { quotaWakeAt: NOW + 125 * MIN })), /data-swarm-quota.*2 h 05 m/));
await test("stalled, alone and while pausing", () => {
  assert.match(draw(snap(), { now: NOW + 20 * MIN }), /data-swarm-panel="stalled".*for 20 minutes/);
  assert.match(draw(snap({ stop: true }), { now: NOW + 20 * MIN }), /Pausing.*data-swarm-stall/);
});
await test("paused: Resume, and that it has to be started again", () => {
  const h = draw(snap({ stop: true, alive: false }));
  assert.ok(/data-swarm-toggle="resume"/.test(h) && !off(h) && h.includes("start the swarm again"));
  assert.ok(!h.includes("LANE_A") && !h.includes("working"), "no lanes shown as working once it closed");
  assert.equal(h.match(/data-swarm-domain=/g).length, 2, "what comes first can still be set");
});
await test("the button is dead for a visitor, when off and mid-press", () => {
  assert.ok(off(draw(snap({ canControl: false }))));
  assert.ok(off(draw(snap({ alive: false }))));
  assert.ok(off(draw(snap(), { busy: true })));
});
await test("each area on its own row: its rank, Up, Down and Keep last", () => {
  const dead = (html, mark) => { const tag = html.match(/<button[^>]*>/g).find((t) => t.includes(mark)); assert.ok(tag, mark); return / disabled=""/.test(tag); };
  const rows = (o) => draw(snap({ priority: RANKED, ...o })).split("<li data-swarm-domain=").slice(1).map((r) => ({
    text: r.replace(/<[^>]*>/g, "|"), up: !dead(r, 'move="up"'), down: !dead(r, 'move="down"'),
    last: /aria-checked="true"/.test(r), dead: dead(r, 'role="switch"'),
  }));
  const r = rows();
  assert.deepEqual(r.map((x) => [x.up, x.down, x.last, x.dead]), [[false, true, false, false], [true, false, false, false], [false, false, true, false]]);
  for (const [i, name] of ["Builder", "Workshop", "Minecraft"].entries()) assert.match(r[i].text, new RegExp(`#(<!-- -->|\\|)*${i + 1}\\|* ${name}`));
  assert.ok(rows({ canControl: false }).every((x) => !x.up && !x.down && x.dead), "a visitor can press none of it");
});
await test("tidy: there for this PC, dead for a visitor, says what it did", () => {
  const tidy = (html) => /<button[^>]*data-swarm-tidy[^>]*>/.exec(html)?.[0] ?? "";
  assert.ok(tidy(draw(snap())) && !/ disabled=""/.test(tidy(draw(snap()))));
  assert.match(tidy(draw(snap({ canControl: false }))), / disabled=""/);
  assert.equal(tidy(draw(snap({ available: false, state: null, priority: { order: [], strictLast: [] } }))), "");
  assert.ok(draw(snap(), { note: "3 finished lanes put away" }).includes("3 finished lanes put away"));
});
await test("Start New Chat: one button for this PC, nothing for a visitor, and what was started", () => {
  const h = draw(snap());
  assert.match(h, /data-swarm-launch="closed"/); assert.match(h, /<button[^>]*data-swarm-launch-open[^>]*>.*Start New Chat/);
  assert.ok(!h.includes("data-swarm-launch-title"), "the form stays shut until asked for");
  assert.ok(!draw(snap({ canControl: false })).includes("data-swarm-launch"));
  assert.ok(!draw(snap({ available: false, state: null, canControl: false })).includes("data-swarm-launch"));
  assert.match(draw(snap(), { started: "Started “Fix it”." }), /data-swarm-started=""[^>]*>Started “Fix it”\./);
});
await test("not on this PC, not read yet, an error", () => {
  const h = draw(snap({ available: false, state: null }));
  assert.ok(h.includes("only in the Builder on the PC") && !button(h));
  assert.ok(draw(null).includes("Reading the swarm"));
  assert.match(draw(snap(), { error: "It broke" }), /role="alert"[^>]*>It broke/);
});

console.log("in the C-Panel");
const { JSDOM } = require("jsdom");
const ts = require("typescript");
const dom = new JSDOM("<main></main>", { url: "http://localhost:3000/builder", pretendToBeVisual: true });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, localStorage: dom.window.localStorage, HTMLFormElement: dom.window.HTMLFormElement, IS_REACT_ACT_ENVIRONMENT: true });
const { createRoot } = require("react-dom/client");
const made = {};
await test("the real C-Panel holds it once, on top of All-PC Lanes: live, pausable, a chat started from it, gone when folded; and running chats show their step and timer", async () => {
  /* The panel and the swarm card are the real ones; the panel's other parts are empty. */
  const nothing = () => null;
  const parts = {
    react: React, "react/jsx-runtime": require("react/jsx-runtime"), "@/core/ui": { Button: "button", VirtualList: nothing },
    "../SwarmPanel": await jiti.import(join(src, "features/agents/SwarmPanel.tsx")),
    "./PcLanesBox": { PcLanesBox: () => React.createElement("i", { "data-lanes-here": "" }) },
    "../coordpanel/RedundantPruner": { LayoutControls: nothing, LaneSwitch: nothing }, "./Conversation": { Conversation: nothing },
    "../panel/compact": await jiti.import(join(src, "features/agents/panel/compact.ts")), "../coordpanel/UsageStrip": { useUsageSnapshot: () => ({}) },
    "../coordpanel/CoordGroupChat": { CoordGroupChat: nothing, useHighlightListener() {} }, "../coordpanel/groupChatModel": { OPEN_PANEL_EVENT: "x", withPinnedProviders: (p) => p },
    "@/features/home/helperWatch": { useHelperWatch: () => null, watchHelper: () => () => {} },
    "../desktopTitle": { displayChatTitle: (c) => c.title, secondaryCodeBadge: () => null },
    "./modelUsage": { isRunning: (c) => c.live === true, classifyModel: () => "opus", models: { opus: { name: "Opus", colour: "#fff" }, other: {} }, pct: () => null, valid: () => false },
  };
  /* What the Helper says is running: empty until the end of this test. The list draws every row. */
  const usage = {};
  parts["../coordpanel/UsageStrip"] = { useUsageSnapshot: () => usage };
  parts["@/core/ui"].VirtualList = ({ items, renderItem }) => React.createElement("div", null, ...items.map(renderItem));
  const code = ts.transpileModule(readFileSync(join(src, "features/agents/cpages/AllInOneCoordPanel.tsx"), "utf8"), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  new Function("exports", "require", code)(made, (k) => { assert.ok(k in parts, `a part this test does not know: ${k}`); return parts[k]; });

  const calls = [], { fetch } = globalThis;
  let stop = false, order = RANKED, gate = null, refuse = false;
  const sent = [], launches = [], three = { builder: domain(), systems: domain(idle), modsys: domain(idle) };
  let refuseLaunch = false;
  globalThis.fetch = async (url, o) => {
    calls.push([String(url), o?.method ?? "GET", o?.body ? JSON.parse(o.body).action : null]);
    const b = o?.method === "POST" ? JSON.parse(o.body) : null;
    if (b?.action === "pause" || b?.action === "resume") stop = b.action === "pause";
    if (b?.action === "reorder") {
      sent.push(b.order.join(" "));
      await gate;
      if (refuse) return { ok: false, json: async () => ({ error: "The order could not be saved." }) };
      order = { order: b.order, strictLast: b.strictLast };
    }
    if (b?.action === "launch") {
      launches.push(b);
      if (refuseLaunch) return { ok: false, json: async () => ({ error: "The chat could not be started (ENOENT)." }) };
    }
    return { ok: true, json: async () => snap({ stop, priority: order, ...(b?.action === "tidy" ? { tidied: 2 } : {}), ...(b?.action === "launch" ? { launched: { id: "x1", code: "FIX_IT_X1", title: b.title } } : {}), readAt: Date.now(), state: D.parseSwarmState(raw({ heartbeatAt: iso(Date.now()), domains: three })) }) };
  };
  const main = document.querySelector("main"), root = createRoot(main);
  const settle = () => React.act(async () => { for (let i = 0; i < 10; i++) await new Promise((r) => setTimeout(r, 0)); });
  const click = async (el) => { await React.act(async () => el.click()); await settle(); };
  try {
    await React.act(async () => root.render(React.createElement(made.AllInOneCoordPanel)));
    await settle();
    const box = main.querySelector('[data-allinone-box="pclanes"]'), card = () => box.querySelector("[data-swarm-panel]");
    assert.equal(main.querySelectorAll("[data-swarm-panel]").length, 1);
    assert.equal(card()?.dataset.swarmPanel, "running");
    assert.ok(card().textContent.includes("Lane A") && !card().textContent.includes("LANE_A"), "the lane at work, in words");
    assert.ok(card().compareDocumentPosition(box.querySelector("[data-lanes-here]")) & 4, "before the lanes");
    await click(card().querySelector("[data-swarm-toggle]"));
    assert.equal(card().dataset.swarmPanel, "pausing");
    await click(card().querySelector("[data-swarm-toggle]"));
    assert.equal(card().dataset.swarmPanel, "running");
    assert.deepEqual(calls.filter((c) => c[1] === "POST").map((c) => [c[0], c[2]]), [["/api/swarm", "pause"], ["/api/swarm", "resume"]]);

    const ranks = () => [...card().querySelectorAll("[data-swarm-domain]")].map((r) => r.dataset.swarmDomain).join(" ");
    const press = (id, what) => click(card().querySelector(`[data-swarm-domain="${id}"] ${what}`));
    let open; gate = new Promise((r) => { open = r; });
    await press("systems", '[data-swarm-move="up"]');
    assert.equal(ranks(), "systems builder modsys", "moved before the PC answered");
    await press("systems", '[data-swarm-move="down"]');
    await press("systems", '[data-swarm-move="up"]');
    open(); await settle();
    assert.deepEqual([ranks(), sent], ["systems builder modsys", ["systems builder modsys", "systems builder modsys"]], "three presses: the first, then only the newest");
    await press("modsys", "[data-swarm-last]");
    assert.deepEqual(order.strictLast, []);
    await press("systems", "[data-swarm-last]");
    assert.deepEqual([ranks(), order.strictLast], ["builder modsys systems", ["systems"]]);
    refuse = true;
    await press("modsys", '[data-swarm-move="up"]');
    assert.equal(ranks(), "builder modsys systems", "refused: back as it was");
    assert.equal(card().querySelector("[data-swarm-error]").textContent, "The order could not be saved.");
    await click(card().querySelector("[data-swarm-tidy]"));
    assert.equal(card().querySelector("[data-swarm-note]").textContent, "2 finished lanes put away");
    assert.equal(card().querySelector("[data-swarm-error]"), null);

    /* Start New Chat: opened, filled in, sent once, and shut again with what it started. */
    const q = (sel) => card().querySelector(sel);
    const type = (el, v) => React.act(async () => { Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value").set.call(el, v); el.dispatchEvent(new dom.window.Event("input", { bubbles: true })); });
    await click(q("[data-swarm-launch-open]"));
    assert.ok(q("[data-swarm-launch-start]").disabled, "nothing to start yet");
    await type(q("[data-swarm-launch-title] input, input[data-swarm-launch-title]"), "Fix it");
    assert.ok(q("[data-swarm-launch-start]").disabled, "a title alone is not enough");
    await type(q("textarea"), "Make it work.");
    assert.equal(q("[data-swarm-launch-start]").disabled, false);
    refuseLaunch = true;
    await click(q("[data-swarm-launch-start]"));
    assert.equal(q("[data-swarm-error]").textContent, "The chat could not be started (ENOENT).");
    assert.equal(q("textarea").value, "Make it work.", "a start that failed keeps what he wrote");
    refuseLaunch = false;
    await click(q("[data-swarm-launch-start]"));
    assert.deepEqual(launches.at(-1), { action: "launch", model: "opus", effort: "low", title: "Fix it", prompt: "Make it work." });
    assert.equal(launches.length, 2, "one press, one start");
    assert.equal(q("[data-swarm-launch]").dataset.swarmLaunch, "closed");
    assert.match(q("[data-swarm-started]").textContent, /^Started “Fix it”/);
    assert.equal(q("[data-swarm-error]"), null);

    await click(box.querySelector('[title="Collapse"]'));
    assert.equal(card(), null, "folded: not there, so it asks nothing");

    /* Live Running LLMs: each running chat's step and its timer, on a row of their own. */
    assert.equal(main.querySelector('[data-allinone-box="live"]'), null, "nothing running: no box");
    usage.chats = [
      { id: "a", kind: "lane", code: "A", title: "Water shader", live: true, statusLine: "Running  npm test\n(3 of 5)", elapsedSec: 249, lastSeen: iso(Date.now()), kit: "", tokens: 1200 },
      { id: "b", kind: "lane", code: "B", title: "Idle one", live: true, lastSeen: iso(Date.now()), kit: "", tokens: 5 },
      { id: "c", kind: "lane", code: "C", title: "Long one", live: true, statusLine: "x".repeat(400), elapsedSec: 3900.7, lastSeen: iso(Date.now()), kit: "", tokens: 5 },
      { id: "d", kind: "lane", code: "D", title: "Done one", live: false, statusLine: "Finished", elapsedSec: 9, lastSeen: iso(Date.now()), kit: "", tokens: 5 },
    ];
    await React.act(async () => root.render(React.createElement(made.AllInOneCoordPanel, { key: "again" })));
    await settle();
    const live = main.querySelector('[data-allinone-box="live"]'), steps = [...live.querySelectorAll("[data-live-step]")];
    assert.deepEqual(steps.map((r) => [r.querySelector("[data-live-status]").textContent.slice(0, 30), r.querySelector("[data-live-timer]")?.textContent]),
      [["▸ Running npm test (3 of 5)", "⏱ 4m 09s"], [`▸ ${"x".repeat(28)}`, "⏱ 1h 05m"]], "the step on one line, the time beside it; a chat that says neither has no row; a stopped one is not here");
    for (const r of steps) {
      assert.match(r.querySelector("[data-live-status]").className, /min-w-0.*truncate/, "the step gives way");
      assert.match(r.querySelector("[data-live-timer]").className, /shrink-0.*whitespace-nowrap/, "the timer is never squeezed");
      assert.equal(r.parentElement.style.flexDirection, "column", "a row of its own under the name");
    }
    assert.equal(steps[1].querySelector("[data-live-status]").title, "x".repeat(400), "the whole step on hover");
  } finally {
    await React.act(async () => root.unmount());
    globalThis.fetch = fetch;
  }
});
await test("a running chat's timer and step, on their own", () => {
  assert.deepEqual([0, 12, 59.9, 60, 249, 3599, 3900, 90000, -1, NaN, null, undefined, "9"].map(made.elapsedWords), ["0s", "12s", "59s", "1m 00s", "4m 09s", "59m 59s", "1h 05m", "25h 00m", "", "", "", "", ""]);
  const step = (p) => renderToStaticMarkup(React.createElement(made.LiveStep, p));
  assert.equal(step({}), ""); assert.equal(step({ statusLine: "  ", elapsedSec: null }), "");
  assert.ok(step({ statusLine: "Reading files" }).includes("▸ Reading files") && !step({ statusLine: "Reading files" }).includes("data-live-timer"));
  assert.match(step({ elapsedSec: 5 }), /data-live-timer[^>]*>⏱ (<!-- -->)?5s/);
});
await test("nothing in its head is squeezed when narrow: the row wraps", () => assert.match(draw(snap({ stop: true }), { now: NOW + 20 * MIN }), /<header class="[^"]*flex-wrap/));
await test("nor in its rows: a rank's buttons go under its name", () => {
  const rows = draw(snap()).match(/<li data-swarm-domain=[^>]*><div class="[^"]*"/g);
  assert.ok(rows.length === 2 && rows.every((r) => r.includes("flex-wrap")));
});

console.log("a small 3D view after its picture was lost");
dom.window.__stageCapture = true;
await import("./lib/ts-resolve.mjs");
registerHooks({ resolve: (spec, ctx, next) => next(spec === "@site" ? new URL("../site.config.ts", import.meta.url).href : /^next\/[a-z]+$/.test(spec) ? spec + ".js" : spec, ctx) });
const { ModelStage } = await import("../src/features/models/viewer.ts");
const Kit = await import("../src/features/models/stage/kit.ts");
await test("parked or at rest: drawn once; running: left to its own loop; closed or let go: nothing", () => {
  /* The real pool and its real wiring; only the frame itself is a count. */
  const { stepTurn, draw: drawFrame } = ModelStage.prototype;
  let draws = 0;
  ModelStage.prototype.stepTurn = () => {};
  ModelStage.prototype.draw = () => { draws++; };
  try {
    const back = (canvas) => { draws = 0; canvas.dispatchEvent(new Event("webglcontextrestored")); return draws; };
    for (const [name, state, want] of [
      ["parked", { inFrame: true, restLeft: 5 }, 1],
      ["at rest", { inFrame: false, restLeft: -1 }, 1],
      ["running", { inFrame: true, restLeft: -1 }, 0],
      ["closed", { inFrame: false, restLeft: 5, disposed: true }, 0],
    ]) {
      const canvas = Object.assign(new EventTarget(), { remove() {} });
      const renderer = { domElement: canvas, render() {}, getContext: () => ({ isContextLost: () => false }), setRenderTarget() {}, setAnimationLoop() {}, clear() {}, renderLists: { dispose() {} } };
      Kit.spare.push({ renderer, env: {}, light: null, floating: false, sun: {} });
      const kit = Kit.takeKit(false);
      const stage = Object.assign(Object.create(ModelStage.prototype), { kit, renderer, guests: [], root: null, disposed: false, ...state });
      stage.stepTurn(1, 0);
      assert.equal(back(canvas), want, name);
      Kit.giveKit(kit);
      Object.assign(stage, { inFrame: false, disposed: false });
      assert.equal(back(canvas), 0, `${name}, let go`);
      Kit.spare.length = 0;
    }
  } finally { Object.assign(ModelStage.prototype, { stepTurn, draw: drawFrame }); }
});
dom.window.close(); /* its timers would keep this run open */
console.log(`PASS ${passed} swarm panel checks`);
