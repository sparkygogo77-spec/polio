#!/usr/bin/env node
/**
 * 🎥 TAKEVIEW part 2 (J, 29 Nov 2026):
 *   "while 4 are running simultaneously i cant space pause or even click the button to pause a single one"
 *   "MAKE THE IN PERSON GAME POV 120 quake pro FOV default"
 *   "i cant see my body in this question of the moon"
 *   "pressing play should put me in the scenario of the video loop taken over by me and i can control it"
 *   webswing_r7_l3 in Play's sandbox: he stood at the tower's foot, "nothing plays".
 *
 * On J's real takes (LanternLive on this PC; skipped with a note when absent), on the Builder's board:
 *   1. four takes side by side: a side take's own pause key holds only that take; the centre's bar pauses only the centre;
 *   2. with no take in view, Space pauses every take on the board;
 *   3. 1st person opens at 120°;
 *   4. the moon takes (r3 p1–p4) in 1st person hide only the skull and hair: the legs, the torso and the arms stay;
 *   5. Play on a take in view takes it over at the frame it was on: J stands where the body was, at its speed, the
 *      body's ghost gone; Play's own view is 120°;
 *   6. every r7 and r6f take loaded in the sandbox puts J at its start beside the ghost, and the ghost plays;
 *   7. no page errors.
 *
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/takeview-play.mjs http://localhost:3276
 *
 * Covers: src/features/models/viewer.ts, src/features/models/ViewBar.tsx, src/features/models/float/FloatModels.tsx, src/features/playtest/PlayStage.ts, src/features/playtest/Playtest.tsx
 */
import fs from "node:fs";
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3276").replace(/\/$/, "");
const LL = "C:/Users/Josh/Documents/LanternLive/movement/";
const FILES = {
  ...Object.fromEntries([1, 2, 3, 4].map((n) => [`webswing_r7_l${n}`, `webswing/round-7/webswing_r7_l${n}.glb`])),
  ...Object.fromEntries([1, 2, 3].map((n) => [`webswing_r6f_f${n}`, `webswing/round-6/webswing_r6f_f${n}.glb`])),
  ...Object.fromEntries([1, 2, 3, 4].map((n) => [`moon_r3_p${n}`, `moon/moon_r3_p${n}.glb`])),
};
const { check, done } = checker();
if (!Object.values(FILES).every((f) => fs.existsSync(LL + f))) {
  console.log(`SKIP: J's takes are not on this PC (${LL})`);
  process.exit(0);
}
const url = (n) => `/takeview-test/${n}.glb`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.route("**/takeview-test/*.glb", (r) => {
  const name = new URL(r.request().url()).pathname.split("/").pop().replace(".glb", "");
  r.fulfill({ status: 200, contentType: "model/gltf-binary", body: fs.readFileSync(LL + FILES[name]) });
});
const take = (id) => page.evaluate((x) => window.__floatModels.take(x), id);
const times = (ids) => page.evaluate((x) => x.map((id) => window.__floatModels.timeline(id)?.time ?? null), ids);

try {
  await openBoard(page, BASE, "solface");
  await page.waitForFunction(() => { window.__home?.leave?.(); return !!window.__floatModels; }, null, { timeout: 300_000, polling: 1000 }); /* Home opens on every Builder load: leave it once it is there */
  const four = ["webswing_r7_l1", "webswing_r7_l2", "webswing_r7_l3", "webswing_r7_l4"];
  const ids = await page.evaluate((t) => window.__floatModels.add(t.map((n) => ({ name: n, url: `/takeview-test/${n}.glb`, ext: "glb" }))), four);
  await page.evaluate((x) => window.__floatModels.takes(x), ids);
  await page.waitForFunction(() => document.querySelectorAll('[data-split-kind="model"] [data-float-ready]').length === 4, null, { timeout: 90_000 }).catch(() => {});
  await page.waitForTimeout(2000);

  /* 1. Pause one at a time. Four in a row: the centre is the third (index 2). */
  const side = ids[0], centre = ids[2];
  await page.locator(`[data-take-pause="${side}"]`).click();
  const a = await times(ids);
  await page.waitForTimeout(600);
  const b = await times(ids);
  const moved = b.map((t, i) => Math.abs(t - a[i]) > 0.05);
  await page.locator(`[data-split-host="${centre}"] [data-model-play-toggle]`).click();
  const c = await times(ids);
  await page.waitForTimeout(600);
  const d = await times(ids);
  const moved2 = d.map((t, i) => Math.abs(t - c[i]) > 0.05);
  check("1. four takes: a side take's pause key holds only it, the centre's bar pauses only the centre",
    JSON.stringify(moved) === "[false,true,true,true]" && JSON.stringify(moved2) === "[false,true,false,true]", JSON.stringify({ moved, moved2 }));
  await page.screenshot({ path: "C:/Users/Josh/Downloads/Pleo/handovers/open/takeview/p2-four-paused.png" });

  /* 3. 1st person at 120°. */
  await page.locator(`[data-split-host="${centre}"] [data-model-follow="1P"]`).evaluate((e) => e.click());
  await page.waitForTimeout(300);
  const fov = await page.evaluate((x) => window.__floatModels.camera(x).fov, centre);
  check("3. 1st person opens at Quake Pro's 110° (FPARM; it was 120°)", Math.abs(fov - 110) < 0.5, `fov ${fov}`);

  /* 5. Play on the centre take: it is taken over at its frame. */
  await page.locator(`[data-split-host="${centre}"] [data-model-follow="free"]`).evaluate((e) => e.click());
  /* Held mid-swing (1.5 s: on the web, moving fast), so the check does not hang on where the loop happens to be. */
  await page.evaluate((x) => window.__floatModels.holdAt(x, 1.5), centre);
  const at = (await page.evaluate((x) => window.__floatModels.timeline(x), centre)).time;
  /* The bar redraws often (the frame counter): a press that lands mid-redraw is tried again. */
  for (let i = 0; i < 3 && !(await page.locator("[data-playtest]").count()); i++) {
    await page.locator(`[data-split-host="${centre}"] [data-model-game]`).click();
    await page.waitForSelector("[data-playtest]", { timeout: 4000 }).catch(() => {});
  }
  await page.waitForFunction(() => !!window.__playtest?.takenOver, null, { timeout: 60_000 }).catch(() => {});
  const over = await page.evaluate(() => { const s = window.__playtest; if (!s) return null; let hidden = 0; s.take?.group.traverse((o) => { if (!o.visible) hidden++; }); return { take: s.take?.name, over: s.takenOver, pos: s.player.pos, fov: s.camera.fov, hidden }; });
  check("5. Play takes the take over at the frame it was on: J where the body was (L3 stands at x 180), at its speed, on its web, its ghost body gone, a 120° view",
    !!over?.over && Math.abs(over.over.at - at) < 0.1 && Math.abs(over.pos[0] - 180) < 8 && Math.hypot(...over.over.vel) > 2 && over.over.line && over.hidden > 0, JSON.stringify({ at, over }));
  await page.waitForTimeout(800);
  const fovNow = await page.evaluate(() => window.__playtest?.camera.fov ?? 0);
  check("5b. Play's own view is Quake Pro's 110° (126.5 sprinting, 121 flying)", fovNow > 105, `fov ${fovNow.toFixed(1)}`);

  /* 6. Every r7 and r6f take in the sandbox: J at its start, the ghost playing. */
  const rows = [];
  for (const n of [...four, "webswing_r6f_f1", "webswing_r6f_f2", "webswing_r6f_f3"]) {
    const r = await page.evaluate(async ([u, name]) => {
      const s = window.__playtest;
      await s.loadTake(u, name);
      const t0 = s.take.mixer.time;
      await new Promise((ok) => setTimeout(ok, 700));
      return { name, pos: s.player.pos.map((v) => +v.toFixed(1)), played: +(s.take.mixer.time - t0).toFixed(2), over: !!s.takenOver };
    }, [url(n), n]);
    const startX = { l1: 0, l2: 90, l3: 180, l4: 270, f1: 0, f2: 90, f3: 180 }[n.slice(-2)];
    r.ok = Math.abs(r.pos[0] - startX) < 4 && r.pos[1] > 5 && r.played > 0.05 && !r.over; /* headless Play draws about 2 frames a second, each moving the ghost 0.1 s at most */
    rows.push(r);
  }
  check("6. every r7 and r6f take in the sandbox puts J at its start and its ghost plays", rows.every((r) => r.ok), JSON.stringify(rows));
  await page.screenshot({ path: "C:/Users/Josh/Downloads/Pleo/handovers/open/takeview/p2-sandbox.png" });
  await page.keyboard.press("Escape").catch(() => {});
  await page.evaluate(() => document.querySelector('[data-playtest] [aria-label="Close"], [data-playtest-close]')?.click());

  /* 2. No take in view: Space pauses every take on the board. */
  await page.evaluate(() => window.__floatModels.takes([]));
  await page.evaluate((x) => x.forEach((id) => window.__floatModels.pause(id, false)), ids);
  await page.waitForTimeout(300);
  await page.mouse.click(5, 900).catch(() => {});
  await page.keyboard.press("Space");
  await page.waitForTimeout(200);
  const e = await times(ids);
  await page.waitForTimeout(500);
  const f = await times(ids);
  check("2. no take in view: Space pauses every take on the board", f.every((t, i) => Math.abs(t - e[i]) < 0.02), JSON.stringify({ e, f }));

  /* 4. The moon takes in 1st person: only the head goes. */
  const moons = [];
  for (const n of ["moon_r3_p1", "moon_r3_p2", "moon_r3_p3", "moon_r3_p4"]) {
    const [id] = await page.evaluate((x) => window.__floatModels.add([{ name: x, url: `/takeview-test/${x}.glb`, ext: "glb" }]), n);
    await page.evaluate((x) => window.__floatModels.takes([x]), id);
    await page.waitForFunction((x) => !!window.__floatModels.take(x)?.frame, id, { timeout: 90_000 }).catch(() => {});
    await page.waitForTimeout(800);
    await page.evaluate((x) => window.__floatModels.follow(x, "1P"), id);
    await page.waitForTimeout(300);
    const t = await take(id);
    moons.push({ n, hidden: t?.hidden ?? null });
    await page.evaluate((x) => window.__floatModels.remove(x), id);
  }
  check("4. the moon takes in 1st person show only the arms (FPARM): skull, hair, legs and torso go, the arms and ring stay",
    moons.every((m) => m.hidden && m.hidden.some((h) => /skull/i.test(h)) && m.hidden.some((h) => /leg/i.test(h)) && !m.hidden.some((h) => /arm|ring/i.test(h))), JSON.stringify(moons));

  check("7. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} finally {
  await browser.close();
}
done();
