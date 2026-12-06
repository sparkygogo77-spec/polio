/**
 * 💡 RIMLIGHT: the chat pane's light ring says its state. Pure checks of src/features/agents/rimlight/rim.ts (node runs
 * the import-free .ts directly, no server) plus the wiring a source read can prove. Red on base (no rim.ts), green here.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const rd = (f) => fs.readFileSync(path.join(root, f), "utf8");
let bad = 0;
const ok = (c, m) => { if (!c) { bad++; console.error("FAIL", m); } else console.log("ok  ", m); };

const R = await import(new URL("../src/features/agents/rimlight/rim.ts", import.meta.url).href);

/* states → kinds and colours */
ok(R.RIM_KIND.need === "blink" && R.RIM_KIND.work === "breathe" && R.RIM_KIND.done === "wait" && R.RIM_KIND.rest === "wait" && R.RIM_KIND.park === "still", "red blinks, blue breathes, green waits, grey sits");
ok(R.RIM_COLOUR.need === "#ff4d4d" && R.RIM_COLOUR.work === "#35c8ff" && R.RIM_COLOUR.rest === R.RIM_COLOUR.done, "red, blue, one green for done and idle (no purple)");
ok(Object.values(R.RIM_COLOUR).every((c) => !/^#a98bff$/i.test(c)), "the idle purple is gone");

/* settings: kept values are cleaned and held in range */
const d = R.cleanRim(null);
ok(JSON.stringify(d) === JSON.stringify(R.DEFAULT_RIM), "no kept value gives the defaults");
const c = R.cleanRim({ blinkSec: 99, blinkLow: 0.9, blinkHigh: 0.3, breathSec: -1, loadSec: "x", starts: [{ at: "nowhere", dir: "cw" }], take: "zz", waitMin: 5 });
ok(c.blinkSec === R.LIMITS.blinkSec[1] && c.breathSec === R.LIMITS.breathSec[0], "numbers are held in range");
ok(c.blinkLow <= c.blinkHigh, "the dimmest blink is never brighter than the brightest");
ok(c.loadSec === R.DEFAULT_RIM.loadSec && c.take === "r1" && c.starts.length === 2 && c.waitMin === 5, "odd values fall back, good ones stay");
ok(R.cleanRim({ starts: Array.from({ length: 9 }, () => ({ at: "left", dir: "cw" })) }).starts.length === R.MAX_STARTS, "no more starts than the limit");

/* six takes, close to bold */
ok(R.TAKES.length === 6, "six takes");
const th = R.TAKES.map((t) => t.thick), gl = R.TAKES.map((t) => t.glow);
ok(th.every((v, i) => i === 0 || v >= th[i - 1]) && gl.every((v, i) => i === 0 || v >= gl[i - 1]) && gl[5] > gl[0], "each take is thicker and brighter than the last");

/* blink and breath follow the settings */
const p = { ...R.DEFAULT_RIM, blinkLow: 0.2, blinkHigh: 0.9, breathLow: 0.4 };
ok(Math.abs(R.brightness("blink", 0, p) - 0.2) < 1e-9 && Math.abs(R.brightness("blink", 0.25, p) - 0.9) < 1e-9, "blink runs from its dimmest to its brightest");
ok(Math.abs(R.brightness("breathe", 0, p) - 0.4) < 1e-9 && Math.abs(R.brightness("breathe", 0.5, p) - 1) < 1e-9, "a breath runs from its low to full");

/* start points and sweeps */
ok(R.pointShare("top-left", 200, 100) === 0 && Math.abs(R.pointShare("top", 200, 100) - 100 / 600) < 1e-9 && Math.abs(R.pointShare("bottom", 200, 100) - 400 / 600) < 1e-9, "start points sit where they say on the edge");
const two = R.runsOf([{ at: "top", dir: "ccw" }, { at: "bottom", dir: "ccw" }], 200, 100);
ok(Math.abs(R.coverage(two) - 100) < 0.5, "top going left and bottom going right close the ring");
const meet = R.runsOf([{ at: "top", dir: "cw" }, { at: "top", dir: "ccw" }], 200, 100);
ok(Math.abs(R.coverage(meet) - 100) < 0.5 && meet.every((r) => Math.abs(r.len - 50) < 0.5), "one point, two ways, meet at the far side and take half each");
const one = R.runsOf([{ at: "left", dir: "ccw" }], 200, 100);
ok(one.length === 1 && Math.abs(one[0].len - 100) < 1e-9, "one start runs the whole way round");
const drained = R.runsOf([{ at: "top", dir: "cw" }], 200, 100, 0.25);
ok(Math.abs(drained[0].len - 25) < 1e-9, "green's drain shortens what is lit");

/* green's time and the hide rule */
const now = Date.parse("2026-12-06T12:00:00Z");
const ago = (m) => new Date(now - m * 60000).toISOString();
const q = { ...R.DEFAULT_RIM, waitMin: 20, hideMin: 40 };
ok(R.waitLeft(0, q) === 1 && R.waitLeft(10, q) === 0.5 && R.waitLeft(99, q) === 0 && R.waitLeft(null, q) === 1, "green's time runs down from full to nothing");
ok(R.rimHidden({ state: "rest", lastSeen: ago(30) }, now, q) === false, "an idle chat inside its time stays");
ok(R.rimHidden({ state: "rest", lastSeen: ago(61) }, now, q) === true && R.rimHidden({ state: "done", lastSeen: ago(61) }, now, q) === true, "an idle or done chat past its time and the hide time hides");
ok(R.rimHidden({ state: "rest", lastSeen: ago(500), asks: 1 }, now, q) === false && R.rimHidden({ state: "rest", lastSeen: ago(500), stuck: { why: "x" } }, now, q) === false, "a chat with a question or a stop reason never hides");
ok(R.rimHidden({ state: "need", lastSeen: ago(900) }, now, q) === false && R.rimHidden({ state: "work", lastSeen: ago(900) }, now, q) === false, "red and blue never hide");
ok(R.rimHidden({ state: "rest", lastSeen: ago(900) }, now, { ...q, hideIdle: false }) === false && R.rimHidden({ state: "rest", lastSeen: ago(900) }, now, { ...q, on: false }) === false, "hiding is a setting that can be off");
ok(R.rimHidden({ state: "rest" }, now, q) === false, "a chat never heard from is not hidden");

/* wiring */
const mgr = rd("src/features/agents/AgentsManager.tsx");
ok(/<RimLight\b/.test(mgr), "the pane wears the ring");
ok(/rimHidden\(/.test(mgr), "the board skips a timed-out idle chat");
ok(!mgr.includes("rimPrefs.on ? `${colour}55`") && mgr.includes("solid ${colour}`"), "the pane keeps its full solid border (the ring lights over it, never replaces it)");
const motion = rd("src/features/studio/panels/MotionPanel.tsx");
ok(/<RimSettings\b/.test(motion), "the settings page has the rim group");
const st = rd("src/features/agents/rimlight/RimSettings.tsx");
for (const k of ["blinkSec", "blinkLow", "blinkHigh", "breathSec", "breathLow", "loadSec", "waitMin", "hideMin", "starts", "take"]) ok(st.includes(k), `a setting for ${k}`);

if (bad) { console.error(`${bad} failed`); process.exit(1); }
console.log("rimlight: all green");
