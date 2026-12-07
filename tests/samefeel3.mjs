#!/usr/bin/env node
/**
 * 🏊 SAMEFEEL3 (J, 6 Dec 2026: "pressing right click is … changing it from the floating to the one in the hand? the
 * floating one" and "the ingame one … seemed to be generated better"). Red on the base, green on the branch. No server.
 * The game's formulas are written here again from the mod's Java (ChargeMotion.java:119-200, LanternFirstPerson.java:
 * 184-186, 283-307), NOT from gen-game.mjs, and the generated takes must match them:
 *   1. the floating take: the lantern is never in a hand (no left arm, no item hand); its handle top starts at SLOT_REST
 *      and is at GRIP_RAISED by 55% of the reach; turned raisedYaw by the raise;
 *   2. after contact the floating lantern swings on its handle as ChargeMotion.swing, tick by tick;
 *   3. the ring hand follows the floating lantern's lens: the fist moves with the swing (the in-hand take's does not);
 *   4. the in-hand take's lantern after contact: knocked back (tilt), propped and leaned 8 deg onto the ring, pulled in;
 *   5. the Dark Lantern G3: the ring stays seated through the afterglow (210 ticks after full), the light climbs to 140%;
 *   6. the sandbox: starts floating, right alone charges it (controls.ts), Shift + R summons / dismisses, the rig draws
 *      it with no arm.
 *
 *   node tests/samefeel3.mjs
 *
 * Covers: src/features/fplab/clips/gen-game.mjs, src/features/fplab/clip.ts, src/features/fplab/stage.ts,
 *         src/features/play/chargeRig.ts, src/features/playtest/controls.ts
 */
import { readFileSync } from "node:fs";
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const clip = await import("../src/features/fplab/clip.ts");
const ctl = await import("../src/features/playtest/controls.ts");
const takes = JSON.parse(read("src/features/fplab/clips/lantern-charge.json")).takes;
const N = JSON.parse(read("src/features/fplab/clips/game-numbers.json")).numbers;
const byId = (id) => takes.find((t) => t.id === id);
const TICK = 0.05;
const smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const HOLD = Math.round(N.charge_hold.value / TICK), REACH = Math.round(N.charge_reach.value / TICK);
const DONE = HOLD + REACH + Math.round(N.charge_time.value / TICK);
const SEAT = HOLD + REACH;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/* The mod's own formulas (ChargeMotion.java), written out here. */
const swing = (t) => {
  const c = t - SEAT, a = t - DONE;
  if (c < 0) return 0;
  if (a >= 0) return 6 * (1 - smooth(a / 6)) - 0.45 * 26 * Math.exp(-a / 6) * Math.sin(a * 0.6);
  return 6 * smooth(c / 4) + 26 * Math.exp(-c / 6) * Math.sin(c * 0.6);
};
const tilt = (t, raise) => { const c = t - SEAT; return 10 * raise + 5 + Math.exp(-c / 3) * ((7 - 5) * Math.cos(c) - 15 * Math.sin(c)); };

const fl = byId("game-float"), hand = byId("game"), g3 = byId("game-float-g3");

/* 1 */
{
  const L = (s) => clip.sampleLantern(fl?.lantern, s);
  const raisedAt = (HOLD + 0.55 * REACH) * TICK;
  const ok = !!fl && !fl.itemHand && !fl.fp.armL && fl.lantern?.at === "float"
    && dist(L(0).p, N.SLOT_REST.value) < 1e-3 && dist(L(raisedAt).p, N.GRIP_RAISED.value) < 0.004
    && Math.abs(L(raisedAt).r[1] - 40) < 0.3 && Math.abs(L(0).r[1]) < 1e-6;
  check(`1. the floating take: never in a hand, handle top SLOT_REST → GRIP_RAISED by ${raisedAt} s, turned 40° to the ring hand`, ok,
    fl ? { itemHand: fl.itemHand, armL: !!fl.fp.armL, at: fl.lantern?.at, start: L(0), raised: L(raisedAt) } : "no game-float take");
}

/* 2 */
{
  let worst = 0, peak = 0;
  if (fl) for (let t = SEAT; t <= DONE + 20; t++) {
    const got = clip.sampleLantern(fl.lantern, t * TICK).r[0];
    worst = Math.max(worst, Math.abs(got - swing(t)));
    if (t < SEAT + 10) peak = Math.max(peak, got);
  }
  check(`2. after contact it swings on its handle as ChargeMotion.swing: worst ${worst.toFixed(2)}° off, knocked to ${peak.toFixed(1)}°`, !!fl && worst < 0.5 && peak > 15, { worst, peak });
}

/* 3 */
{
  const fist = (tk, s) => clip.samplePose(tk.fp.arm, s, clip.REST.fp);
  const aimFist = (tk, s) => { const k = [...tk.fp.arm].reverse().find((x) => x.t <= s + 1e-9); return k?.aim?.[0]; };
  const fMove = fl ? dist(aimFist(fl, (SEAT + 2) * TICK), aimFist(fl, (SEAT + 6) * TICK)) : 0;
  const hMove = hand ? dist(aimFist(hand, (SEAT + 2) * TICK), aimFist(hand, (SEAT + 6) * TICK)) : 1;
  check(`3. the ring hand follows the floating lantern's lens through the knock (fist moves ${fMove.toFixed(3)} b; in hand ${hMove.toFixed(3)} b)`, !!fl && fMove > 0.01 && hMove < 0.002 && !!fist(fl, 3), { fMove, hMove });
}

/* 4 */
{
  const L = (t) => clip.sampleLantern(hand?.lantern, t * TICK);
  let knock = 99, worst = 0;
  if (hand?.lantern) for (let t = SEAT; t < SEAT + 12; t++) { const got = L(t).r[0]; knock = Math.min(knock, got); worst = Math.max(worst, Math.abs(got - tilt(t, 1))); }
  const full = hand?.lantern ? L(DONE - 1) : null;
  const ok = !!full && hand.lantern.at === "hand" && worst < 0.5 && knock < 10 && Math.abs(full.r[2] - 8) < 0.2 && Math.abs(full.p[0] - 0.022) < 0.002 && Math.abs(full.r[0] - 15) < 0.3;
  check(`4. in hand after contact: knocked back to ${knock.toFixed(1)}° (tilt worst ${worst.toFixed(2)}° off), then propped 15°, leaned 8° onto the ring, pulled ${full?.p[0]} b in`, ok, { full, knock, worst });
}

/* 5 */
{
  const aimFist = (tk, s) => { const k = [...tk.fp.arm].reverse().find((x) => x.t <= s + 1e-9); return k?.aim?.[0]; };
  const PIN = N.CLIMAX.value + N.HOLD.value + N.FLASH.value + N.UNDO.value - N.PIN_BEFORE.value;
  const seated = g3 ? dist(aimFist(g3, (DONE + 30) * TICK), aimFist(g3, (DONE + PIN - 2) * TICK)) : 9;
  const off = g3 ? dist(aimFist(g3, DONE * TICK), aimFist(g3, (DONE + PIN + 16) * TICK)) : 0;
  const top = g3 ? Math.max(...g3.glow.map((k) => k.v)) : 0;
  check(`5. Dark Lantern G3: the ring stays seated ${PIN} ticks after full (moved from 1.5 s after full to the end ${seated.toFixed(4)} b), then lets go (${off.toFixed(2)} b); light to ${top} (140% of 5)`, !!g3 && seated < 0.003 && off > 0.05 && Math.abs(top - 7) < 0.01, { seated, off, top, duration: g3?.duration });
}

/* 6 */
{
  const rig = read("src/features/play/chargeRig.ts"), stage = read("src/features/fplab/stage.ts"), fly = read("src/features/models/fly.ts");
  const row = (input, when) => ctl.CONTROLS.find((c) => c.input === input && c.when.includes(when));
  const ok = ctl.chargeHeld({ left: false, right: true }, "float") && !ctl.chargeHeld({ left: false, right: true }, "hand")
    && row("Right click held", "summoned")?.builder === "same" && row("Shift + R", "lantern")?.builder === "same"
    && /at: LanternAt = "float"/.test(rig) && /chargeHeld\(buttons, floating \? "float" : "hand"\)/.test(rig) && /lanternKey\(\)/.test(rig)
    && /e\.code === "KeyR" && e\.shiftKey/.test(fly) && /if \(e\.buttons & bit\) press\(e\); else release\(e\);/.test(fly) && /placeFloat\(\)/.test(stage) && /SLOT_FROM/.test(stage);
  check("6. the sandbox starts floating, right alone charges it, Shift + R summons / dismisses, the rig draws it with no arm; a second button pressed while one is held reaches the charge", ok);
}

process.exit(done());
