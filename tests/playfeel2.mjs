#!/usr/bin/env node
/**
 * 🌪 PLAYFEEL2 (J, 6 Dec 2026: "if there is a change the player needs to feel it"; the Builder matches the game). No
 * server. Red on the base (no feel module), green on the branch.
 *   1. The Builder's feel.json is the game's own (byte for byte, when the mod is on this PC) and has a line for every
 *      event the game posts (FeelTable.KINDS, read from the Java when it is here).
 *   2. One event list replayed through the Builder's feel (src/features/playtest/feel/feel.ts) and through the game's:
 *      its own FeelMath.java compiled as it is, with Feel.java's tick and view sums, run by the JDK. Every tick's FOV,
 *      nod, roll, shake and streak burst, and the view at half a tick (shake noise included), agree within 0.001.
 *   3. The watch posts what FeelWatch.java posts: sprint, slide, jump, land by height (none under 3 blocks), swim,
 *      fly, charge, web; the slide's steady tilt leans into the turn.
 *   4. Tall creatures' footfalls by weight and distance (creatures/mass.ts): heavier and closer shake harder; none past
 *      the radius or under the height line.
 *   5. Motion comfort: Off posts nothing; Calm halves every sum.
 *   6. Wind streaks: none at a sprint (5.6 b/s), full by 26 b/s, coming from where you head.
 *
 *   node tests/playfeel2.mjs
 *
 * Covers: src/features/playtest/feel/feel.ts, src/features/playtest/feel/watch.ts, src/features/playtest/feel/streaks.ts, src/features/playtest/feel/feel.json
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { checker } from "./header-lib.mjs";

const { check: check0, done } = checker();
/** (cond, name): the condition first reads better beside long names. */
const check = (ok, name) => check0(name, ok === true);
const here = path.dirname(fileURLToPath(import.meta.url));
const FEELDIR = path.join(here, "../src/features/playtest/feel");
const F = await import("../src/features/playtest/feel/feel.ts");
const { FeelWatch } = await import("../src/features/playtest/feel/watch.ts");
const { focusOf } = await import("../src/features/playtest/feel/streaks.ts");
const { weightOf } = await import("../src/features/creatures/mass.ts");
const sync = await import("../src/features/playtest/feel/sync.mjs");
const FILE = JSON.parse(fs.readFileSync(path.join(FEELDIR, "feel.json"), "utf8"));
const MOD = process.env.LANTERN_MOD || "C:/Users/Josh/Documents/LanternLive/mc-feel";
const JDK = process.env.LANTERN_JDK || "C:/Users/Josh/Documents/LanternLive/_jdk/jdk-25.0.4.1+1";
const near = (a, b, tol = 0.001) => Math.abs(a - b) <= tol;

/* ───────────── 1. The game's file ───────────── */
const same = sync.same();
if (same === null) console.log("  (the mod's feel.json is not on this PC: the copy is checked against itself only)");
else check(same, "feel.json is the game's own file, byte for byte");
const tablePath = path.join(MOD, "src/main/java/com/sparky/lanternring/feel/FeelTable.java");
let kinds = [...F.KINDS];
if (fs.existsSync(tablePath)) {
  const src = fs.readFileSync(tablePath, "utf8");
  const list = src.slice(src.indexOf("KINDS = List.of("), src.indexOf(");", src.indexOf("KINDS = List.of(")));
  kinds = [...list.matchAll(/"([a-z_]+)"/g)].map((m) => m[1]);
  check(kinds.length === F.KINDS.length && kinds.every((k) => F.KINDS.includes(k)), `the Builder knows every event the game posts (${kinds.length})`);
}
check(kinds.every((k) => FILE.events[k]), "feel.json has a line for every event");

/* ───────────── 2. One event list through both ───────────── */
const SCRIPT = [
  [0, "sprint_start", 1, 1], [3, "slide_start", 1, 1], [5, "hit", 0.8, -1], [6, "footfall", 0.7, 1], [9, "slam", 1, 1],
  [12, "land", 0.6, 1], [14, "swim_enter", 0.5, 1], [15, "swim_stroke", 1, 1], [20, "web_swinging", 1, -1],
  [22, "charge_release", 1, 1], [24, "web_launched", 1.2, 1], [30, "glide_start", 1, 1], [31, "fly_start", 1, 1],
];
const TICKS = 60;
function builderRun() {
  const feel = new F.Feel(FILE), out = [];
  for (let t = 0; t < TICKS; t++) {
    for (const [at, kind, s, side] of SCRIPT) if (at === t) feel.post(kind, s, side);
    feel.tick();
    const v = feel.sample(0.5);
    out.push([feel.fov, feel.pitch, feel.roll, feel.shake, feel.streak, v.fov, v.pitch, v.yaw, v.roll]);
  }
  return out;
}
const JAVA_DRIVER = String.raw`
import com.sparky.lanternring.feel.FeelMath;
import java.io.*;
import java.util.*;
public class Drive {
  record R(float fov, float pitch, float roll, float shake, float freq, float streak, float in, float hold, float out) {
    float life() { return FeelMath.life(in, hold, out); }
    float at(float age) { return FeelMath.envelope(age, in, hold, out); }
  }
  record Live(R r, float strength, float side, int start) {}
  static float lerp(float t, float a, float b) { return a + t * (b - a); }
  static float clamp(float v, float lo, float hi) { return v < lo ? lo : v > hi ? hi : v; }
  public static void main(String[] a) throws Exception {
    BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
    Map<String, R> table = new HashMap<>();
    List<String[]> posts = new ArrayList<>();
    int ticks = 0; float fovMin = 0.8f, fovMax = 1.25f, tiltMax = 12f, shakeMax = 4f;
    for (String line; (line = in.readLine()) != null;) {
      String[] p = line.trim().split(" ");
      if (p[0].equals("E")) table.put(p[1], new R(Float.parseFloat(p[2]), Float.parseFloat(p[3]), Float.parseFloat(p[4]), Float.parseFloat(p[5]), Float.parseFloat(p[6]), Float.parseFloat(p[7]), Float.parseFloat(p[8]), Float.parseFloat(p[9]), Float.parseFloat(p[10])));
      else if (p[0].equals("P")) posts.add(p);
      else if (p[0].equals("L")) { fovMin = Float.parseFloat(p[1]); fovMax = Float.parseFloat(p[2]); tiltMax = Float.parseFloat(p[3]); shakeMax = Float.parseFloat(p[4]); }
      else if (p[0].equals("T")) ticks = Integer.parseInt(p[1]);
    }
    List<Live> live = new ArrayList<>();
    int clock = 0;
    float fov = 0, pitch = 0, roll = 0, shake = 0, streak = 0, pF = 0, pP = 0, pR = 0, pS = 0;
    StringBuilder sb = new StringBuilder();
    for (int t = 0; t < ticks; t++) {
      for (String[] p : posts) if (Integer.parseInt(p[1]) == t) {
        float s = Float.parseFloat(p[3]);
        if (s <= 0.001f) continue;
        live.add(new Live(table.get(p[2]), Math.min(1.5f, s), Float.parseFloat(p[4]), clock));
      }
      // Feel.tick
      clock++;
      pF = fov; pP = pitch; pR = roll; pS = shake;
      fov = pitch = roll = shake = streak = 0f;
      final int c = clock;
      live.removeIf(l -> c - l.start > l.r.life() + 1);
      for (Live l : live) {
        float w = l.r.at(clock - l.start) * l.strength;
        fov += l.r.fov() * w; pitch += l.r.pitch() * w; roll += l.r.roll() * w * l.side;
        shake += l.r.shake() * w; streak += l.r.streak() * w;
      }
      fov = clamp(fov, fovMin - 1f, fovMax - 1f);
      pitch = clamp(pitch, -tiltMax, tiltMax);
      roll = clamp(roll, -tiltMax, tiltMax);
      shake = Math.min(shake, shakeMax);
      streak = FeelMath.clamp01(streak);
      // Feel.fov / pitch / yaw / roll at half a tick
      float partial = 0.5f;
      float best = 0, freq = 1.2f;
      for (Live l : live) { float w = l.r.shake() * l.strength * l.r.at(clock - l.start); if (w > best) { best = w; freq = l.r.freq(); } }
      float time = (clock + partial) * 0.5f;
      float s = lerp(partial, pS, shake);
      float vFov = 1f + lerp(partial, pF, fov);
      float vPitch = lerp(partial, pP, pitch) + (s > 0 ? s * FeelMath.shake(time * freq, 2) : 0f);
      float vYaw = s > 0 ? s * 0.8f * FeelMath.shake(time * freq, 1) : 0f;
      float vRoll = lerp(partial, pR, roll) + (s > 0 ? s * 0.4f * FeelMath.shake(time * freq, 3) : 0f);
      sb.append(fov).append(' ').append(pitch).append(' ').append(roll).append(' ').append(shake).append(' ').append(streak).append(' ')
        .append(vFov).append(' ').append(vPitch).append(' ').append(vYaw).append(' ').append(vRoll).append('\n');
    }
    System.out.print(sb);
  }
}
`;
function gameRun() {
  const math = path.join(MOD, "src/main/java/com/sparky/lanternring/feel/FeelMath.java");
  const javac = path.join(JDK, "bin", os.platform() === "win32" ? "javac.exe" : "javac");
  const java = path.join(JDK, "bin", os.platform() === "win32" ? "java.exe" : "java");
  if (!fs.existsSync(math) || !fs.existsSync(javac)) return null;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "playfeel2-"));
  try {
    fs.writeFileSync(path.join(dir, "Drive.java"), JAVA_DRIVER);
    execFileSync(javac, ["-d", dir, math, path.join(dir, "Drive.java")], { stdio: "pipe" });
    const lim = FILE.limits;
    const lines = Object.entries(FILE.events).map(([k, o]) => { const r = F.responseOf(o); return `E ${k} ${r.fov} ${r.pitch} ${r.roll} ${r.shake} ${r.freq} ${r.streak} ${r.in} ${r.hold} ${r.out}`; });
    lines.push(`L ${lim.fov_min} ${lim.fov_max} ${lim.tilt_max} ${lim.shake_max}`);
    for (const [at, kind, s, side] of SCRIPT) lines.push(`P ${at} ${kind} ${s} ${side}`);
    lines.push(`T ${TICKS}`);
    const out = execFileSync(java, ["-cp", dir, "Drive"], { input: lines.join("\n") + "\n", encoding: "utf8" });
    return out.trim().split(/\r?\n/).map((l) => l.split(" ").map(Number));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
const ours = builderRun();
const game = gameRun();
if (!game) console.log("  (no JDK or mod source on this PC: the replay against the game's Java is skipped)");
else {
  const names = ["fov", "nod", "roll", "shake", "streak", "view fov", "view nod", "view turn", "view roll"];
  let worst = { d: 0, at: "" };
  for (let t = 0; t < TICKS; t++) for (let i = 0; i < names.length; i++) {
    const d = Math.abs(ours[t][i] - game[t][i]);
    if (d > worst.d) worst = { d, at: `tick ${t + 1} ${names[i]}: builder ${ours[t][i].toFixed(5)}, game ${game[t][i].toFixed(5)}` };
  }
  check(game.length === TICKS && worst.d <= 0.001, `${TICKS} ticks of ${SCRIPT.length} events agree with the game's Java within 0.001 (worst ${worst.d.toExponential(2)}${worst.d > 0.001 ? `, ${worst.at}` : ""})`);
  const moved = ours.some((r) => Math.abs(r[6]) > 1) && ours.some((r) => Math.abs(r[0]) > 0.02) && ours.some((r) => r[4] > 0.2);
  check(moved, "the replay really moves the view (a nod over 1°, a widening over 2%, streaks over 0.2)");
}

/* ───────────── 3. The watch ───────────── */
function player(over = {}) { return { pos: [0, 0, 0], vel: [0, 0, 0], dm: [0, 0, 0], yaw: 0, onGround: true, sprinting: false, flying: false, slide: null, landing: null, inWater: false, eyesUnder: false, swimming: false, charge: 0, line: null, zip: null, ...over }; }
function watchRun(states) {
  const feel = new F.Feel(FILE), posted = [];
  const post = feel.post.bind(feel);
  feel.post = (k, s, side) => { posted.push([k, Math.round(s * 1000) / 1000]); post(k, s, side); };
  const w = new FeelWatch(feel, 1.75);
  for (const s of states) { feel.tick(); w.tick(s); }
  return { posted, feel };
}
{
  const S = [player(), player({ sprinting: true }), player({ sprinting: true, slide: { state: "slide", dir: [0, 0, -1] } }), player({ slide: null }),
    player({ onGround: false, pos: [0, 0.4, 0], dm: [0, 0.42, 0] })];
  for (let y = 1; y <= 12; y++) S.push(player({ onGround: false, pos: [0, y, 0], dm: [0, 0.3, 0] }));
  S.push(player({ onGround: true, pos: [0, 0, 0] }));
  S.push(player({ onGround: false, pos: [0, 0.3, 0], dm: [0, 0.1, 0] }), player({ onGround: true, pos: [0, 0, 0] }));
  S.push(player({ inWater: true, dm: [0.1, -0.3, 0] }), player({ inWater: true, eyesUnder: true, dm: [0.1, 0, 0] }), player({ inWater: true, dm: [0.1, 0, 0] }));
  S.push(player({ flying: true, onGround: false }), player({ flying: false }));
  S.push(player({ charge: 0.5 }), player({ charge: 1.8 }), player({ charge: 0 }));
  S.push(player({ line: { kind: "flying" } }), player({ line: { kind: "held" } }), player({ line: { kind: "held" }, onGround: false }), player({ zip: [0, 5, -10] }));
  const { posted } = watchRun(S);
  const kindsPosted = posted.map((p) => p[0]);
  const want = ["sprint_start", "slide_start", "sprint_stop", "slide_end", "jump", "land", "swim_enter", "swim_stroke", "swim_dive", "swim_surface", "fly_start", "fly_stop", "charge_start", "charge_full", "charge_release", "web_fired", "web_attached", "web_swinging", "web_zip"];
  const missing = want.filter((k) => !kindsPosted.includes(k));
  check(!missing.length, `the watch posts what the game's FeelWatch does (${want.length} kinds)${missing.length ? `; missing ${missing.join(", ")}` : ""}`);
  const lands = posted.filter((p) => p[0] === "land");
  const expect = F.fall(12, 3, 24);
  check(lands.length === 1 && near(lands[0][1], expect), `land by height: one landing from 12 blocks at ${expect.toFixed(3)}; the 0.3-block hop posts none (got ${JSON.stringify(lands)})`);
  check(posted.filter((p) => p[0] === "charge_release")[0]?.[1] === 1, "a full charge lets go at full strength");
}
{
  // The slide's steady tilt leans into the turn: looking right of the slide rolls one way, left the other.
  const feelR = new F.Feel(FILE), feelL = new F.Feel(FILE);
  const wr = new FeelWatch(feelR), wl = new FeelWatch(feelL);
  for (let i = 0; i < 6; i++) {
    feelR.tick(); wr.tick(player({ yaw: -0.5, slide: { state: "slide", dir: [0, 0, -1] } }));
    feelL.tick(); wl.tick(player({ yaw: 0.5, slide: { state: "slide", dir: [0, 0, -1] } }));
  }
  const r = feelR.sample(1), l = feelL.sample(1);
  const base = FILE.slide.roll, steer = 0.044 * FILE.slide.steer_roll;
  check(near(Math.abs(r.slideRoll - l.slideRoll), 2 * steer, 0.01) && near((r.slideRoll + l.slideRoll) / 2, base, 0.01) && r.slideW === 1,
    `sliding tilts ${base}° and leans ±${steer.toFixed(2)}° into the turn (got ${r.slideRoll.toFixed(2)} / ${l.slideRoll.toFixed(2)})`);
}

/* ───────────── 4. Footfalls by weight and distance ───────────── */
{
  const { footfallAt } = await import("../src/features/playtest/feel/watch.ts");
  const feel = new F.Feel(FILE);
  const byW = (dist, size) => footfallAt(feel, dist, 2 * Math.cbrt(weightOf(size)));
  const mammoth = byW(6, 3), mammothFar = byW(20, 3), small = byW(6, 1.5), tiny = byW(2, 1), past = byW(30, 3);
  check(mammoth > small && small > 0 && mammoth > mammothFar && mammothFar > 0 && tiny === 0 && past === 0,
    `footfalls: heavier and closer shake harder, none past 28 blocks or under 2.6 tall (mammoth 6 b ${mammoth.toFixed(3)}, 20 b ${mammothFar.toFixed(3)}, half-size ${small.toFixed(3)})`);
  check(near(F.footfall(7, 28, 6, 2.6, 6), (0.35 + 0.65) * (1 - 7 / 28) ** 2, 1e-6), "a 6-tall creature 7 blocks off is the game's weight × nearness²");
}

/* ───────────── 5. Motion comfort ───────────── */
{
  let all = 0;
  const off = new F.Feel(FILE, () => ({ ...F.FULL, all }));
  off.post("slam", 1); off.tick();
  check(off.liveKinds().length === 0 && off.fov === 0 && off.pitch === 0, "Off: nothing is felt");
  all = 1;
  const full = new F.Feel(FILE); full.post("slam", 1); full.tick(); full.tick();
  const calmF = new F.Feel(FILE, () => ({ ...F.FULL, all: 0.5 })); calmF.post("slam", 1); calmF.tick(); calmF.tick();
  check(near(calmF.pitch, full.pitch / 2) && near(calmF.shake, full.shake / 2) && calmF.pitch > 0, `Calm halves it (nod ${full.pitch.toFixed(2)}° → ${calmF.pitch.toFixed(2)}°)`);
}

/* ───────────── 6. Wind streaks ───────────── */
{
  check(F.streaks(5.6, FILE.streaks.start, FILE.streaks.full) === 0 && F.streaks(26, FILE.streaks.start, FILE.streaks.full) === 1, "streaks: none at a sprint (5.6 b/s), full at 26 b/s");
  const feel = new F.Feel(FILE);
  for (let i = 0; i < 40; i++) { feel.tick(); feel.windTick(20 / 20); }
  check(feel.sample(1).streak > 0.5, `flying at 20 b/s the wind is strong (${feel.sample(1).streak.toFixed(2)})`);
  const fwd = [0, 0, -1], up = [0, 1, 0], left = [-1, 0, 0];
  const ahead = focusOf(800, 600, [0, 0, -1], fwd, up, left), right = focusOf(800, 600, [1, 0, -1], fwd, up, left);
  check(ahead.x === 400 && ahead.y === 300 && right.x > 400, "streaks come from where you head (ahead: the middle; heading right: right of it)");
}

done();
