#!/usr/bin/env node
/**
 * 🔫 GUN1911B (no server): the 1911 in sandbox Play as numbers (gunRules.ts run as it is): one shot a pull, 8 + 1
 * rounds, the slide locking back on the last, the dry click, both reloads, damage over distance, the kick springing
 * home; the six takes are items on key 1 with their models and sounds in public/; Play draws, fires and reloads it.
 *   node tests/gun1911b.mjs
 * Red on base: there is no src/features/play/gunRules.ts.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
const ok = existsSync("src/features/play/gunRules.ts") && existsSync("src/features/play/gun.ts");
check("0. The 1911's rules and Play part exist (src/features/play/gunRules.ts, gun.ts)", ok);
if (!ok) process.exit(done());
const G = await import("../src/features/play/gunRules.ts");
const B = await import("../src/features/play/hotbar.ts");

const run = (s, sec) => { const out = []; for (let t = 0; t < sec; t += 1 / 60) out.push(...s.step(1 / 60)); return out; };
{
  const s = new G.GunState();
  const first = s.loaded;
  const r1 = s.pull();
  const r2 = s.pull();               /* same instant: faster than 625 rpm, so it waits */
  run(s, 0.2);
  check("1. 8 in the magazine + 1 chambered; a pull fires one; a second pull at once waits (semi-auto, 625 rpm)", first === 9 && r1 === "shot" && r2 === "wait" && s.loaded === 8 && s.shots === 1, `first ${first} r1 ${r1} r2 ${r2} loaded ${s.loaded}`);
  const res = [];
  while (s.loaded > 0) { res.push(s.pull()); run(s, 0.12); }
  const dry = s.pull();
  check("2. The ninth shot is the last: the slide locks back (fire_last); then a pull only clicks", res.at(-1) === "last" && s.slideLocked && !s.chambered && dry === "dry", `${res.join(",")} then ${dry}`);
  run(s, 0.5);
  const started = s.reload();
  const act = s.act;
  const sounds = run(s, 2.6);
  check("3. R after the last shot is the empty reload: magazine out, in, the slide drops: 8 loaded (7 + 1), 24 left", started && act === "reload_empty" && s.loaded === 8 && s.reserve === 24 && !s.slideLocked && s.chambered && ["mag_out", "mag_in", "slide_release", "slide_home"].every((n) => sounds.includes(n)), `${act} loaded ${s.loaded} reserve ${s.reserve} sounds ${sounds.join(",")}`);
  s.pull(); run(s, 0.2); s.pull(); run(s, 0.2);
  const tac = s.reload() && s.act === "reload";
  run(s, 2.2);
  check("4. A reload with a round chambered keeps it: 8 + 1 again, the reserve pays the difference", tac && s.loaded === 9 && s.reserve === 21, `tactical ${tac} loaded ${s.loaded} reserve ${s.reserve}`);
  check("5. A full gun does not reload; a reload cannot be cut by a shot", !s.reload() && (s.mag = 3, s.reload()) && s.pull() === "wait", `act ${s.act}`);
}
{
  const w = G.GUN_1911;
  const near = G.damageAt(5, w), mid = G.damageAt(21, w), far = G.damageAt(60, w), head = G.damageAt(5, w, true);
  check("6. Damage: full to 12 blocks, down a straight line to 25 at 30, flat after; head x2; heard out to 48 blocks", near === 40 && mid === 33 && far === 25 && head === 80 && G.heardAt(0, w) === 1 && G.heardAt(48, w) === 0, `5:${near} 21:${mid} 60:${far} head ${head}`);
}
{
  const r = new G.Recoil();
  r.kick(0, () => 0.5);
  let peak = 0; for (let i = 0; i < 6; i++) { r.step(1 / 60); peak = Math.max(peak, r.pitch); }
  for (let i = 0; i < 90; i++) r.step(1 / 60);
  const a = new G.Recoil(); a.kick(1, () => 0.5); let pa = 0; for (let i = 0; i < 6; i++) { a.step(1 / 60); pa = Math.max(pa, a.pitch); }
  check("7. A shot kicks the view up and it springs home within 1.5 s; aimed down the sights it kicks less", peak > 0.3 && Math.abs(r.pitch) < 0.02 && !r.moving() && pa < peak * 0.7, `peak ${peak.toFixed(3)} after ${r.pitch.toFixed(4)} aimed ${pa.toFixed(3)}`);
  check("8. Spread: tight aimed, wide from the hip, wider moving and after quick shots", G.spreadDeg(1, false, 0) < 0.2 && G.spreadDeg(0, false, 0) > 1 && G.spreadDeg(0, true, 0) > G.spreadDeg(0, false, 0) && G.spreadDeg(0, false, 3) > G.spreadDeg(0, false, 0));
}
{
  const guns = B.ITEMS.filter((i) => i.kind === "gun");
  const files = guns.map((g) => `public${g.url}`);
  const sizes = files.map((f) => (existsSync(f) ? statSync(f).size : 0));
  check("9. The six takes are items on key 1 (after the lanterns), each with its model in public/models", guns.map((g) => g.take).join("") === "ABCDEF" && B.ITEMS[0].id === "dark_lantern" && sizes.every((n) => n > 100_000 && n < 4_000_000), files.map((f, i) => `${f} ${Math.round(sizes[i] / 1024)} KB`).join(" · "));
  const sets = [...new Set(G.GUN_TAKES.map((g) => g.sounds))];
  const names = ["shot", "dry_click", "case_eject", "mag_release", "mag_out", "mag_in", "slide_release", "slide_home", "slide_lock"];
  const missing = sets.flatMap((s) => names.map((n) => `public/sounds/gun1911b/${s}/${n}.wav`)).filter((f) => !existsSync(f));
  check("10. Every take's sounds are in public/sounds/gun1911b", missing.length === 0, missing.join(" "));
  const glb = readFileSync(files[3]);
  const json = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString("utf8"));
  const clips = (json.animations ?? []).map((a) => a.name);
  check("11. Take D carries the clips Play plays (fire, last, empty, dry, both reloads, inspect, idle)", ["g_idle", "g_fire", "g_fire_last", "g_empty", "g_dry", "g_reload", "g_reload_empty", "g_inspect"].every((c) => clips.includes(c)), clips.join(","));
}
{
  const kit = readFileSync("src/features/play/kit.ts", "utf8"), fly = readFileSync("src/features/models/fly.ts", "utf8"), cam = readFileSync("src/features/models/stage/flycam.ts", "utf8");
  check("12. Play: a gun in hand fires on the left button, aims on the right, R / T reload and inspect; its pass draws after the world; aiming narrows the view",
    /holdsGun\(\)\) \{ this\.gun\.pull/.test(kit) && /this\.gun\.aimDown\(true\)/.test(kit) && /KeyR/.test(fly) && /kit\?\.useUp\(\)/.test(fly) && /kit\.overlay\(this\.renderer\)/.test(cam) && /kit\.zoom\(\)/.test(cam));
}
process.exit(done());
