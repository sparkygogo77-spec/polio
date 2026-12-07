// 🏊 SAMEFEEL2 line 3 (J, 6 Dec 2026: "the ingame one … seemed to be generated better than the physics in the builder
// why?"): the charge's numbers READ from the mod's own Java files, not copied by hand. Writes game-numbers.json
// (each number with its file:line and the mod commit); gen-game.mjs builds the "Game" take from that file only.
//   node src/features/fplab/clips/mod-numbers.mjs [modRepo] [ref]
// Defaults: the read-only LanternLive checkout and origin/claude/slideslam2 (the newest mod head with the charge).
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const repo = process.argv[2] ?? "C:/Users/Josh/Documents/LanternLive/mc-webgrab";
const ref = process.argv[3] ?? "origin/claude/slideslam2";
const C = "src/client/java/com/sparky/lanternring/client/", M = "src/main/java/com/sparky/lanternring/";
const git = (...a) => execFileSync("git", ["-C", repo, ...a], { encoding: "utf8", maxBuffer: 1 << 26 });
const commit = git("rev-parse", "--short=8", ref).trim();
const files = new Map();
const lines = (path) => { if (!files.has(path)) files.set(path, git("show", `${ref}:${path}`).split(/\r?\n/)); return files.get(path); };
const num = (s) => Number(s.replace(/f$/i, ""));
const out = { from: { repo: "site-10", ref, commit }, numbers: {} };

/** A constant `NAME = 1.5f` or `NAME = new Vector3f(a, b, c)` in a file (first line that sets it). */
function constant(path, name) {
  const re = new RegExp(`\\b${name}\\s*=\\s*(new Vector3f\\(([^)]*)\\)|(-?[\\d.]+f?))`);
  const ls = lines(path);
  for (let i = 0; i < ls.length; i++) {
    const m = re.exec(ls[i]);
    if (!m) continue;
    const value = m[2] != null ? m[2].split(",").map((x) => num(x.trim())) : num(m[3]);
    return { value, at: `${path.split("/").pop()}:${i + 1}` };
  }
  throw new Error(`${name} not found in ${path} at ${ref}`);
}
/** A Ring Lab default: `entry("charge_hold", 0.5, …)` in RingTuning.java, seconds. */
function tuning(key) {
  const ls = lines(M + "RingTuning.java");
  const re = new RegExp(`entry\\("${key}",\\s*(-?[\\d.]+)`);
  for (let i = 0; i < ls.length; i++) { const m = re.exec(ls[i]); if (m) return { value: num(m[1]), at: `RingTuning.java:${i + 1}` }; }
  throw new Error(`${key} not found in RingTuning.java at ${ref}`);
}

const want = {
  charge_hold: () => tuning("charge_hold"), charge_reach: () => tuning("charge_reach"), charge_time: () => tuning("charge_time"),
  lantern_settle: () => tuning("lantern_settle"), lantern_summon: () => tuning("lantern_summon"),
  SETTLE: () => constant(M + "LanternCharge.java", "SETTLE"),
  SNAP: () => constant(C + "ChargeMotion.java", "SNAP"), HOVER: () => constant(C + "ChargeMotion.java", "HOVER"),
  SHOW_END: () => constant(C + "ChargeMotion.java", "SHOW_END"), LINE_START: () => constant(C + "ChargeMotion.java", "LINE_START"),
  LINE_END: () => constant(C + "ChargeMotion.java", "LINE_END"), PULL_START: () => constant(C + "ChargeMotion.java", "PULL_START"),
  RAISE_END: () => constant(C + "ChargeMotion.java", "RAISE_END"),
  FORWARD_FIST: () => constant(C + "RingFirstPerson.java", "FORWARD_FIST"), FORWARD_ELBOW: () => constant(C + "RingFirstPerson.java", "FORWARD_ELBOW"),
  FORWARD_BACK: () => constant(C + "RingFirstPerson.java", "FORWARD_BACK"),
  SHOW_FIST: () => constant(C + "RingFirstPerson.java", "SHOW_FIST"), SHOW_ELBOW: () => constant(C + "RingFirstPerson.java", "SHOW_ELBOW"),
  SHOW_BACK: () => constant(C + "RingFirstPerson.java", "SHOW_BACK"),
  GRIP: () => constant(C + "LanternFirstPerson.java", "GRIP"), SHOULDER: () => constant(C + "LanternFirstPerson.java", "SHOULDER"),
  GRIP_RAISED: () => constant(C + "LanternFirstPerson.java", "GRIP_RAISED"), SHOULDER_RAISED: () => constant(C + "LanternFirstPerson.java", "SHOULDER_RAISED"),
  GRIP_LIFT: () => constant(C + "LanternFirstPerson.java", "GRIP_LIFT"), raisedYaw: () => constant(C + "LanternFirstPerson.java", "raisedYaw"),
  SLOT_REST: () => constant(C + "LanternFirstPerson.java", "SLOT_REST"), SLOT_FROM: () => constant(C + "LanternFirstPerson.java", "SLOT_FROM"),
  IDLE: () => constant(C + "LanternGlare.java", "IDLE"), PEAK: () => constant(C + "LanternGlare.java", "PEAK"),
};
for (const n of ["lanternX", "lanternY", "lanternZ", "showX", "showY", "showZ", "lineX", "lineY", "lineZ", "pressX", "pressY", "pressZ"]) want[n] = () => constant(C + "ChargePoses.java", n);
for (const [k, f] of Object.entries(want)) out.numbers[k] = f();
writeFileSync(new URL("game-numbers.json", import.meta.url), JSON.stringify(out, null, 1) + "\n");
console.log(`game-numbers.json: ${Object.keys(out.numbers).length} numbers from ${ref} (${commit})`);
