// 🐂 CONSTRUCTLAB: the bull page's numbers, with no server.
//   node tests/constructlab.mjs
// 1. every setting that says it is in the mod's tuning file is a RingTuning key with the same default, and every
//    "code" setting matches the Java constant it names (read from the mod checkout when it is on this PC);
// 2. the overhead track's length is the mod's run formula at three settings;
// 3. the loop breaks more blocks when explosiveness rises.
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { gameValues, track, mergeTuning, stripLayout } from "../src/features/constructlab/model.ts";
import { makeScene, runAll } from "../src/features/constructlab/sim.ts";

const here = dirname(fileURLToPath(import.meta.url));
const bull = JSON.parse(readFileSync(join(here, "../src/features/constructlab/constructs/rage_bull.json"), "utf8"));
let bad = 0;
const ok = (cond, what) => { console.log(`${cond ? "ok  " : "FAIL"} ${what}`); if (!cond) bad++; };
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;

/* 1. the file keys and the Java constants */
const MOD = process.env.LANTERN_MOD ?? "C:/Users/Josh/Documents/LanternLive/mc-allin";
const tuningJava = join(MOD, "src/main/java/com/sparky/lanternring/RingTuning.java");
const bullJava = join(MOD, "src/main/java/com/sparky/lanternring/ally/RageBull.java");
if (existsSync(tuningJava) && existsSync(bullJava)) {
  const tj = readFileSync(tuningJava, "utf8");
  const keys = new Map([...tj.matchAll(/entry\("([a-z_.]+)",\s*([\d.]+)/g)].map((m) => [m[1], Number(m[2])]));
  /* cooldowns are entry("cooldown." + mode, 0, ...) */
  const cooldownDefault = /entry\("cooldown\."\s*\+[^,]+,\s*([\d.]+)/.exec(tj);
  for (const s of bull.settings.filter((s) => s.where === "file")) {
    const def = s.fileKey.startsWith("cooldown.") ? (cooldownDefault ? Number(cooldownDefault[1]) : NaN) : keys.get(s.fileKey);
    ok(def !== undefined && near(def, s.modDefault), `file key ${s.fileKey} is in RingTuning with default ${s.modDefault} (mod: ${def})`);
  }
  const bj = readFileSync(bullJava, "utf8");
  const constOf = (name) => { const m = new RegExp(`${name}\\s*=\\s*([\\d.]+)f?;`).exec(bj); return m ? Number(m[1]) : undefined; };
  for (const s of bull.settings.filter((s) => s.where === "code" && /^RageBull\.[A-Z_]+$/.test(s.code))) {
    const name = s.code.split(".")[1];
    ok(near(constOf(name), s.modDefault), `${s.code} is ${s.modDefault} in the mod (mod: ${constOf(name)})`);
  }
  ok(["SCALE", "DIAMETER", "MIN_RUN", "MAX_RUN", "DAMAGE", "FADE", "DEBRIS_SHARE"].every((n) => bull.settings.some((s) => s.code === `RageBull.${n}`)), "every tunable RageBull constant has a slider");
} else console.log(`skip the mod check: no mod checkout at ${MOD}`);
const merged = mergeTuning(bull, { ...gameValues(bull), runTime: 20, chargeTime: 2 }, { _only_changed: 1, rage_bull_run: 10, lasso_reel_time: 2 });
ok(merged.rage_bull_run === undefined && merged.blast_charge === 2 && merged.lasso_reel_time === 2 && merged._only_changed === 1, "Save keeps J's other keys, drops a value back at the mod default, writes a changed one");

/* 2. the track from above is the mod's run formula */
for (const [hold, runTime, scale] of [[100, 10, 8.5], [0, 20, 8.5], [37, 7, 12]]) {
  const v = { ...gameValues(bull), hold, runTime, scale };
  const t = track(bull, v);
  const run = 24 + (80 - 24) * hold / 100;
  const speed = 80 / Math.round(runTime * 20);
  const ticks = Math.ceil(run / speed - 1e-9);
  const rump = 16 / 16 * scale, nose = 28 / 16 * scale;
  const end = rump + 1 + ticks * speed + nose + 0.5;
  const lay = stripLayout(t, 900);
  ok(near(t.tunnelEnd, end) && near((lay.end - lay.x0) / lay.px, end, 1e-6), `hold ${hold}%, ${runTime} s, size ${scale}×: track ${t.tunnelEnd.toFixed(2)} blocks = formula ${end.toFixed(2)}, drawn ${((lay.end - lay.x0) / lay.px).toFixed(2)}`);
}

/* 3. more explosiveness, more broken blocks */
const counts = [0, 4, 9].map((explosive) => {
  const v = { ...gameValues(bull), explosive };
  const s = runAll(makeScene(track(bull, v), v, 7));
  return { explosive, broken: s.broken, blast: s.brokenByBlast, done: s.done, ticks: s.tick };
});
console.log(JSON.stringify(counts));
ok(counts.every((c) => c.done), "every loop finishes");
ok(counts[0].broken > 0, `the bull breaks blocks with no explosion (${counts[0].broken})`);
ok(counts[1].broken > counts[0].broken && counts[2].broken > counts[1].broken, `explosiveness 0 → 4 → 9 breaks ${counts.map((c) => c.broken).join(" → ")}`);

console.log(bad ? `${bad} failed` : "all green");
process.exit(bad ? 1 : 0);
