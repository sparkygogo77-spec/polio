#!/usr/bin/env node
/**
 * 🎥 TAKEVIEW (J, 29 Nov 2026, Builder send 18:41: "their all at different zoom and doing one thing to one does it on a
 * different scale to the other two … maybe we really only need the center one in view … the other two just play a
 * really good camera angle capturing the climax … the center one also being the only one the console works on and you
 * have to swap to use the controls there"; in chat: "I should be able to see the hand in the 1st person views", "the
 * flying boost and EVERYTING").
 *
 * Three of J's real web-swing takes (round 6 F1–F3, from LanternLive on this PC; skipped with a note when absent)
 * side by side on the Builder's board:
 *   1. all three stand in one frame (the same zoom for the same camera numbers);
 *   2. the centre one is live: the only bottom row (Mark up, Rec, views, slider), the console's model, its camera J's;
 *   3. the side ones play their climax (the flip) from one fixed camera at the same distance, round and round;
 *   4. pressing a side one brings it to the centre (its bottom row appears; the old centre shows its climax);
 *   5. 1st person on the centre one hides only the head: the torso, the arms (the hand) and every effect stay;
 *   6. no page errors.
 *
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/takeview.mjs http://localhost:3276
 *
 * Covers: src/features/models/viewer.ts, src/features/models/split/compare.ts, src/features/models/float/store.ts, src/features/models/float/FloatModels.tsx
 */
import fs from "node:fs";
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3276").replace(/\/$/, "");
const DIR = "C:/Users/Josh/Documents/LanternLive/movement/webswing/round-6/";
const TAKES = ["webswing_r6f_f1", "webswing_r6f_f2", "webswing_r6f_f3"];
const { check, done } = checker();

if (!TAKES.every((t) => fs.existsSync(`${DIR}${t}.glb`))) {
  console.log(`SKIP: J's round 6 web-swing takes are not on this PC (${DIR})`);
  process.exit(0);
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.route("**/takeview-test/*.glb", (r) => {
  const name = new URL(r.request().url()).pathname.split("/").pop();
  r.fulfill({ status: 200, contentType: "model/gltf-binary", body: fs.readFileSync(DIR + name) });
});

try {
  await openBoard(page, BASE, "solface");
  await page.waitForFunction(() => !!window.__floatModels, null, { timeout: 60_000 });
  const ids = await page.evaluate((t) => window.__floatModels.add(t.map((n) => ({ name: n, url: `/takeview-test/${n}.glb`, ext: "glb" }))), TAKES);
  await page.evaluate((x) => window.__floatModels.takes(x), ids);
  await page.waitForFunction(() => document.querySelectorAll('[data-split-kind="model"] [data-float-ready]').length === 3, null, { timeout: 90_000 }).catch(() => {});
  await page.waitForTimeout(2500);
  const take = (id) => page.evaluate((x) => window.__floatModels.take(x), id);
  let [a, b, c] = await Promise.all(ids.map(take));

  /* 1. One frame for all three. */
  const frames = [a, b, c].map((t) => t && t.shared);
  const one = frames.every((f, i) => f && Math.abs(f.radius - frames[0].radius) < 1e-4 && f.center.every((v, k) => Math.abs(v - [a, b, c][i].frame.center[k]) < 1e-4));
  const own = [a, b, c].map((t) => t && +t.frame.radius.toFixed(2));
  check("1. the three takes stand in one frame (one zoom), and the side cameras sit at one distance",
    one && a.show && c.show && Math.abs(a.dist - c.dist) < 1e-3 && !b.show, JSON.stringify({ own, shared: frames.map((f) => f && +f.radius.toFixed(2)), dists: [a.dist, b.dist, c.dist].map((d) => +d.toFixed(2)) }));

  /* 2. The centre is the live one. */
  const feet = await page.evaluate(() => [...document.querySelectorAll("[data-split-host]")].map((h) => !!h.querySelector("[data-model-board-foot]")));
  const focused = await page.evaluate(() => window.__floatModels.focused());
  check("2. only the centre take has the bottom row and is the console's model, and J drives its camera",
    JSON.stringify(feet) === "[false,true,false]" && focused === ids[1] && b.driven && !a.driven && !c.driven, JSON.stringify({ feet, focused, driven: [a.driven, b.driven, c.driven] }));

  /* 3. The sides play their climax from a still camera. */
  const times = [];
  for (let i = 0; i < 6; i++) { times.push(await take(ids[0])); await page.waitForTimeout(250); }
  const inWin = times.every((t) => t.time >= t.show.from - 0.06 && t.time <= t.show.to + 0.25);
  const still = times.every((t) => Math.abs(t.dist - times[0].dist) < 1e-3 && t.dist < 20);
  const moving = new Set(times.map((t) => t.time.toFixed(2))).size > 1;
  check("3. a side take loops its climax (the flip), its camera riding alongside at one close distance", inWin && still && moving && a.show.to - a.show.from < 3,
    JSON.stringify({ win: a.show, times: times.map((t) => +t.time.toFixed(2)), still, moving, dist: +times[0].dist.toFixed(2) }));

  /* 4. Press a side take: it comes to the centre. */
  await page.locator(`[data-take-to-centre="${ids[0]}"]`).click();
  await page.waitForTimeout(1200);
  const order = await page.evaluate(() => [...document.querySelectorAll("[data-split-host]")].map((h) => h.getAttribute("data-split-host")));
  [a, b] = await Promise.all([take(ids[0]), take(ids[1])]);
  const feet2 = await page.evaluate(() => [...document.querySelectorAll("[data-split-host]")].map((h) => !!h.querySelector("[data-model-board-foot]")));
  check("4. pressing a side take swaps it to the centre: its controls, and the old centre shows its climax",
    order[1] === ids[0] && JSON.stringify(feet2) === "[false,true,false]" && !a.show && a.driven && !!b.show && (await page.evaluate(() => window.__floatModels.focused())) === ids[0], JSON.stringify({ order, feet2, a: { show: a.show, driven: a.driven }, b: { show: !!b.show } }));
  await page.screenshot({ path: "C:/Users/Josh/Downloads/Pleo/handovers/open/takeview/takes-side-by-side.png" });

  /* 5. 1st person: only the head goes. */
  await page.evaluate((id) => window.__floatModels.follow(id, "1P"), ids[0]);
  await page.waitForTimeout(500);
  const fp = await take(ids[0]);
  const onlyHead = fp.hidden.some((n) => /head/i.test(n)) && !fp.hidden.some((n) => /arm|strand|flash|pad/i.test(n));
  check("5. 1st person hides the head (and, since FPARM, the body): the arms (the hand), the web and its flash stay", fp.follow === "1P" && onlyHead, JSON.stringify(fp.hidden));
  await page.screenshot({ path: "C:/Users/Josh/Downloads/Pleo/handovers/open/takeview/takes-first-person.png" });

  /* 7. Two takes side by side, in step: a turn of one turns the other the same, seen at the same zoom. */
  await page.evaluate((x) => window.__floatModels.follow(x, null), ids[0]);
  await page.evaluate((x) => window.__floatModels.takes(x), [ids[0], ids[2]]);
  await page.waitForTimeout(600);
  await page.evaluate((id) => window.__floatModels.spin(id, 50), ids[0]);
  await page.waitForTimeout(600);
  const [p, q] = await Promise.all([take(ids[0]), take(ids[2])]);
  const rel = (t) => [...t.pos.map((v, k) => v - t.target[k]), ...t.target.map((v, k) => v - t.shared.center[k])];
  const same = rel(p).every((v, k) => Math.abs(v - rel(q)[k]) < 0.01);
  check("7. two takes in step: turning one turns the other the same way at the same distance (round takes stand apart in Blender)",
    same && !p.show && !q.show && Math.abs(p.dist - q.dist) < 0.01, JSON.stringify({ p: rel(p).map((v) => +v.toFixed(2)), q: rel(q).map((v) => +v.toFixed(2)) }));

  check("6. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} finally {
  await browser.close();
}
done();
