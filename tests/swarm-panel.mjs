// Covers: src/features/agents/swarmData.ts, src/features/agents/SwarmPanel.tsx, src/app/api/swarm/route.ts
// The swarm panel: the runner's files read, the 15-minute stall, who may pause, the STOP file, and what is drawn.
// Works in a folder of its own: the real swarm's STOP file is never touched.
// node tests/swarm-panel.mjs
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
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
const snap = (o = {}, s = {}) => ({ available: true, state: D.parseSwarmState(raw(s)), stop: false, alive: true, activityAt: null, canControl: true, readAt: NOW, ...o });
const STATUS = `# Status
- Updated: 2026-12-27T18:49:00.258Z
- PID: 21016
- Coordinator Mode: fable-mix (fableEvery=2)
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
  assert.deepEqual(s.domains[0], { id: "builder", label: "Builder", wave: 13, activeWorkers: 1, activeCodes: ["LANE_A"], queuedLanes: 2, pendingReview: 0, unmergedLanes: 0, planning: true, reviewing: false });
  assert.equal(s.domains[1].label, "Mods");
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
  assert.equal(D.parseSwarmStatus(STATUS.replace(/Until: .*/, "Until: no")).quotaWakeAt, null);
  assert.equal(D.readSwarmFiles(JSON.stringify(raw()), STATUS).integrated, 3, "state.json wins");
  assert.equal(D.readSwarmFiles(null, "nothing"), null);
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
try {
  const stop = join(dir, "STOP");
  const post = async (body, h = {}) => { const r = await route.POST(new Request("http://localhost:3000/api/swarm", { method: "POST", headers: headers(h), body: typeof body === "string" ? body : JSON.stringify(body) })); return { status: r.status, body: await r.json() }; };
  const get = async (h = {}) => (await route.GET(new Request("http://localhost:3000/api/swarm", { headers: headers(h) }))).json();
  writeFileSync(join(dir, "state.json"), JSON.stringify(raw({ heartbeatAt: iso(Date.now()) })));

  await test("everyone else gets 403 for both actions, and the file does not move", async () => {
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
  await test("the log's time is a sign of life; a dead runner is seen", async () => {
    writeFileSync(join(dir, "state.json"), JSON.stringify(raw({ heartbeatAt: iso(NOW - 60 * MIN), pid: 2 ** 30 })));
    writeFileSync(join(dir, "swarm.log"), "x");
    const later = Math.floor(Date.now() / 1000) + 100;
    utimesSync(join(dir, "swarm.log"), later, later);
    const s = await get();
    assert.deepEqual([s.activityAt, s.alive], [later * 1000, false]);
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
  rmSync(dir, { recursive: true, force: true });
}

console.log("what is drawn");
const draw = (s, o = {}) => renderToStaticMarkup(React.createElement(SwarmView, { snap: s, now: NOW, ...o }));
const button = (html) => /<button[^>]*data-swarm-toggle[^>]*>/.exec(html)?.[0] ?? "";
const off = (html) => / disabled=""/.test(button(html));
await test("running: domains, lanes, Pause", () => {
  const h = draw(snap());
  for (const w of ["Running", "Builder", "wave 13", "LANE_A", "2 queued", "planning next", "Mods", "Idle", "3 merged", "Fable and Opus plan", "1 working, 2 waiting"]) assert.ok(h.includes(w), w);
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
  assert.ok(!h.includes("LANE_A"), "no lanes shown as working once it closed");
});
await test("the button is dead for a visitor, when off and mid-press", () => {
  assert.ok(off(draw(snap({ canControl: false }))));
  assert.ok(off(draw(snap({ alive: false }))));
  assert.ok(off(draw(snap(), { busy: true })));
});
await test("not on this PC, not read yet, an error", () => {
  const h = draw(snap({ available: false, state: null }));
  assert.ok(h.includes("only in the Builder on the PC") && !button(h));
  assert.ok(draw(null).includes("Reading the swarm"));
  assert.match(draw(snap(), { error: "It broke" }), /role="alert"[^>]*>It broke/);
});
console.log(`PASS ${passed} swarm panel checks`);
