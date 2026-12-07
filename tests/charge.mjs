// 🏮 CHARGE: node tests/charge.mjs (no server). Glow rises through the charge, reaches full, falls on release; sliders change the values.
import { readFileSync } from "node:fs";
import { Charger, GAME_VALUES, cleanSettings, times, shoulderCam } from "../src/features/play/charge.ts";

const clip = JSON.parse(readFileSync(new URL("../src/features/fplab/clips/lantern-charge.json", import.meta.url), "utf8"));
const take = clip.takes[0];
let fails = 0;
const ok = (c, m) => { console.log(`${c ? "ok  " : "FAIL"} ${m}`); if (!c) fails++; };
const s = { ...GAME_VALUES };
const run = (c, secs, set = s) => { for (let i = 0; i < Math.round(secs * 20); i++) c.step(0.05, take, set); return c.pose(take, set); };

ok(take.id === "game", "the Game charge take is first");
const T = times(take, s);
/* 🏊 SAMEFEEL2: the mod's charge today (RingTuning: hold 0.5 + reach 2.5 + charge_time 12 = full at 15 s; was 6.5 s from old numbers). */
ok(Math.abs(T.charge - 15) < 0.11, `the mod's charge time (${T.charge} s)`);

const c = new Charger();
const rest = c.pose(take, s).glow;
c.press();
const levels = [2, 4, 4, 3].map((d) => run(c, d).glow);
ok(levels.every((v, i) => v > (i ? levels[i - 1] : rest)), `glow rises while held: ${[rest, ...levels].map((v) => v.toFixed(2))}`);
const full = run(c, 3).glow;
ok(Math.abs(full - 5) < 0.01, `reaches full (${full})`);
ok(Math.abs(run(c, 10).glow - 5) < 0.01, "stays full while still held");
c.release();
const half = run(c, T.release / 2).glow;
ok(half < full && half > rest - 1e-6, `falls on release (${half.toFixed(2)})`);
ok(Math.abs(run(c, T.release).glow - rest) < 0.01 && !c.active, "back to rest and idle");

c.press(); const early = run(c, 2).glow; c.release();
ok(run(c, 0.2).glow < early, "an early let-go falls from where it got to");

const mid = (set) => { const k = new Charger(); k.press(); return run(k, 3, set); };
const base = mid(s);
ok(mid({ ...s, charge: 3 }).glow > base.glow, "charge time slider");
ok(mid({ ...s, glow: 2 }).glow > base.glow * 1.9, "glow slider");
ok(mid({ ...s, speed: 2 }).glow > base.glow, "speed slider");
const shaky = (set) => { const k = new Charger(); k.scrub(take, set, 0.7); return k.pose(take, set).shake; };
ok(shaky({ ...s, shake: 3 }) > shaky(s) && shaky(s) > 0, "shake slider");
ok(mid({ ...s, raise: 0.2 }).fp.p[1] > base.fp.p[1] + 0.19, "arm raise slider");

const p = new Charger(); p.play(); run(p, T.total + 1);
ok(p.mode === "play", "loops");
const once = new Charger(); once.play(); run(once, T.total + 1, { ...s, loop: false });
ok(once.mode === "idle", "plays once with loop off");

ok(cleanSettings({ glow: 99, side: 0, view: "x" }).glow === 3 && cleanSettings({ side: 0 }).side > 0, "saved values clamped, never straight behind");
ok(shoulderCam(3, 1)[0][0] > 0 && shoulderCam(3, 1)[0][2] === 3, "camera behind and to the right");
console.log(fails ? `charge: ${fails} FAILED` : "charge: ok");
process.exit(fails ? 1 : 0);
