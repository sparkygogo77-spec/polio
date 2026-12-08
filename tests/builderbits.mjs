// 🧺 BUILDERBITS (no server): node tests/builderbits.mjs
// 1. the kraken's states row: swim/ grab/ rest/ land in Swimming, Grab, Resting, not "Other".
// 2. the fplab clip's shake reads the motion comfort switch (On 1, Calm half, Off none).
// 3. Play's charge reads each lantern's port: the table, a glb's own `port` node, and the rig moving the ring fist by it.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = (p) => fs.readFileSync(path.join(root, p), "utf8");
let fails = 0;
const ok = (name, cond, more = "") => { console.log(`${cond ? "ok  " : "FAIL"} ${name}${more ? `  (${more})` : ""}`); if (!cond) fails++; };
const near = (a, b, e = 1e-9) => Math.abs(a - b) < e;

/* 1 */
const hub = src("src/features/hub/hubData.ts");
const kr = hub.match(/\n  kraken: \[([^]*?)\n  \],/);
ok("kraken has a STATES row", !!kr);
if (kr) {
  const rows = [...kr[1].matchAll(/id: "(\w+)", label: "([^"]+)", words: \[([^\]]*)\]/g)].map((m) => ({ id: m[1], label: m[2], words: [...m[3].matchAll(/"(\w+)"/g)].map((w) => w[1]) }));
  const fileOf = (folder) => rows.find((r) => r.words.some((w) => folder.includes(w)))?.label ?? "Other";
  ok("swim/ goes under Swimming", fileOf("swim/kraken_states_t1_swim") === "Swimming");
  ok("grab/ goes under Grab", fileOf("grab/kraken_states_t1_grab") === "Grab");
  ok("rest/ goes under Resting", fileOf("rest/kraken_states_t1_rest") === "Resting");
}

/* 2 */
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
let clip, comfort;
try {
  clip = await import("../src/features/fplab/clip.ts");
  comfort = await import("../src/features/playtest/feel/comfort.ts");
} catch (e) { ok("clip.ts and comfort.ts load in Node", false, e.message); }
if (clip && comfort) {
  const take = JSON.parse(src("src/features/fplab/clips/lantern-charge.json")).takes.find((t) => t.shake?.length);
  ok("a take with a shake track", !!take);
  if (take) {
    const t = take.shake.reduce((a, k) => (k.v > a.v ? k : a)).t;
    comfort.setComfort("on"); const on = clip.sampleTake(take, t).shake;
    comfort.setComfort("calm"); const calm = clip.sampleTake(take, t).shake;
    comfort.setComfort("off"); const off = clip.sampleTake(take, t);
    ok("shake on > 0", on > 0, `on ${on}`);
    ok("Calm halves the clip's shake", near(calm, on / 2), `calm ${calm}`);
    ok("Off: no clip shake", off.shake === 0);
    comfort.setComfort("on");
  }
}

/* 3 */
let ports;
try { ports = await import("../src/features/play/ports.ts"); } catch (e) { ok("play/ports.ts loads", false, e.message); }
if (ports) {
  const H = 0.32;
  ok("Dark Lantern (and its G3 / L1 / Glow) moves nothing", ["dark_lantern", "/models/dark_lantern_g3.glb", "dark_lantern_L1", "dark_lantern_glow"].every((id) => ports.portShift(id, H).every((v) => near(v, 0))));
  const red = ports.portShift("/models/red_battery.glb", H);
  const want = [0, 24 / 51.5 * H - 11 / 28.5 * H, -11.5 / 51.5 * H - -5 / 28.5 * H];
  ok("red battery: its own port less the Dark's", red.every((v, i) => near(v, want[i])), JSON.stringify(red));
  ok("a PORTFIT glb finds its look (red battery, not red)", ports.portRow("LanternLive/portfit/glb/portfit_red_battery.glb")?.look === "RED_BATTERY");
  const own = [0, 0.2, -0.07];
  const s = ports.portShift("anything_new.glb", H, own), d = ports.portLocal(ports.PORTS.dark_lantern, H);
  ok("a glb's own port node wins over the table", s.every((v, i) => near(v, own[i] - d[i])));
  ok("an unknown lantern without a port node moves nothing", ports.portShift("mystery.glb", H).every((v) => v === 0));
  const stage = src("src/features/fplab/stage.ts");
  ok("the rig reads the glb's `port` node", /getObjectByName\("port"\)/.test(stage) && /portShift\(url, ITEM_HEIGHT/.test(stage));
  ok("the ring fist moves to the port as it charges", /this\.ringToPort\(p\.glow\)/.test(stage) && /if \(f > 0\) fist\.add\(this\.toPort\)/.test(stage));
}

console.log(fails ? `\n${fails} failed` : "\nall green");
process.exit(fails ? 1 : 0);
