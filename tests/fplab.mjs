// 🔦 FPLAB: the first-person lab. `node tests/fplab.mjs` (unit, no server: the clip sampler and the lantern charge clip);
// `BASE=http://localhost:3345 node tests/fplab.mjs` also opens the lab in a real Builder: the lantern is held in the
// lower right in 1st person, 3rd person shows the player, the light is stronger mid-charge than at the start, and
// scrubbing moves the arm. `SHOTS=<dir>` saves 1st and 3rd person pictures mid-charge.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const { sampleTake, samplePose, sampleValue, sampleConstruct, constructTimeline, aimToPose, REST, SLOTS } = await import("../src/features/fplab/clip.ts");
const clip = JSON.parse(readFileSync(new URL("../src/features/fplab/clips/lantern-charge.json", import.meta.url), "utf8"));
assert.equal(clip.item, "dark_lantern");
assert.equal(clip.slot, "charge");
assert.equal(clip.takes.length, 6, "the game's take, its two floating takes (🏊 SAMEFEEL3: summoned, and the Dark Lantern G3) and three more to judge");
assert.equal(clip.takes[0].id, "game", "🔦 FPLAB2: the game's charge comes first");
assert.equal(clip.takes[0].itemHand, "L", "the game holds the lantern in the off hand");
/* 🏊 SAMEFEEL2: the mod's numbers today (read by mod-numbers.mjs): 0.5 s hold + 2.5 s reach + 12 s charge + 0.8 s settle (+0.2). */
assert.ok(Math.abs(clip.takes[0].duration - 16) < 0.01, "game timeline: 0.5 s hold + 2.5 s reach + 12 s charge + 0.8 s settle (+0.2)");
for (const tk of clip.takes) {
  const a = sampleTake(tk, 0), m = sampleTake(tk, tk.duration / 2);
  assert.ok(m.glow > a.glow + 0.5, `${tk.id}: the glow is higher mid-charge (${a.glow} → ${m.glow})`);
  assert.ok(Math.max(...tk.glow.map((k) => k.v)) >= 2.9, `${tk.id}: reaches full`);
  assert.ok((tk.shake ?? []).some((k) => k.v > 0), `${tk.id}: shakes at full`);
  assert.notDeepEqual(m.fp.p, a.fp.p, `${tk.id}: the 1st-person arm moves`);
  assert.notDeepEqual(m.tpR.r, a.tpR.r, `${tk.id}: the 3rd-person arm moves`);
}
assert.ok(sampleTake(clip.takes.find((t) => t.id === "two-hand-cradle"), 2).fpL, "the cradle take uses both hands");
{
  /* The game take: the ring hand is on the port mid-charge (fist near the lens, left of its rest) and off it at the end. */
  const g = clip.takes[0];
  const rest = sampleTake(g, 0).fp.p, on = sampleTake(g, 3).fp.p;
  assert.ok(on[0] < rest[0] - 0.15 && on[2] < rest[2] - 0.3, `game: the ring hand reaches the port (${rest} → ${on})`);
  assert.ok(sampleTake(g, 3).tpR.r[0] < -60 && sampleTake(g, 3).tpL.r[0] < -60, "game: both arms up in 3rd person mid-charge");
  assert.ok(sampleTake(g, 15.05).glow >= 4.9, "game: the light peaks at 5 when full (15 s, SAMEFEEL2: the mod's numbers today)");
}
/* aimToPose: an arm pointing straight ahead with the back of the hand up is the unturned arm. */
assert.deepEqual(aimToPose([0.3, -0.3, -0.8], [0.3, -0.3, 0], [0, 1, 0]).r.map((x) => Math.round(x) + 0), [0, 0, 0]);

/* 🔦 FPLAB2: the ring construct clip. */
const ring = JSON.parse(readFileSync(new URL("../src/features/fplab/clips/ring-construct.json", import.meta.url), "utf8"));
assert.equal(ring.item, "ring");
assert.equal(ring.slot, "construct");
assert.equal(ring.takes.length, 3, "three takes");
assert.equal(ring.takes[0].id, "game-wall", "the game's Wall first");
for (const tk of ring.takes) {
  const c = tk.construct;
  assert.ok(c && c.opacity <= 0.99, `${tk.id}: a see-through construct`);
  assert.equal(sampleConstruct(c, 0).formed, 0, `${tk.id}: nothing formed at t=0`);
  const mid = (c.start + c.spread + c.fadeAt) / 2;
  assert.ok(sampleConstruct(c, mid).formed > 0.99 && sampleConstruct(c, mid).alpha > 0, `${tk.id}: formed by mid-clip`);
  assert.equal(sampleConstruct(c, tk.duration).alpha, 0, `${tk.id}: gone at the end`);
  const { seeds, cells } = constructTimeline(c);
  assert.ok(seeds.length >= 4, `${tk.id}: starts from several points`);
  /* Not bottom up (mod-design 26): the first tenth to form is not the bottom rows. */
  const early = [...cells].sort((a, b) => a.at - b.at).slice(0, Math.ceil(cells.length / 10));
  const minY = Math.min(...cells.map((x) => x.c[1]));
  assert.ok(early.some((x) => x.c[1] > minY + 1), `${tk.id}: forms from points, not bottom up`);
  assert.notDeepEqual(sampleTake(tk, mid).fp, sampleTake(tk, 0).fp, `${tk.id}: the ring arm moves to cast`);
}
assert.ok(SLOTS.some((s) => s.id === "construct"), "a construct slot");
assert.deepEqual(samplePose([], 1, REST.fp), REST.fp);
assert.equal(sampleValue([{ t: 0, v: 0 }, { t: 2, v: 2 }], 1), 1);
assert.deepEqual(SLOTS.map((s) => s.id), ["charge", "construct", "pick-up", "use", "idle", "walk-bob"]);
assert.match(readFileSync(new URL("../src/features/hub/ModPage.tsx", import.meta.url), "utf8"), /data-hub-fplab="" href="\/fplab"/, "the Lanterns page links the lab");
{
  /* 🔦 FPLAB3: the lab is Play's own view (no world of its own) and its arm is the game's, placed as the game places it. */
  const src = (p) => readFileSync(new URL(`../src/features/${p}`, import.meta.url), "utf8");
  const page = src("fplab/FpLab.tsx"), rig = src("fplab/stage.ts"), play = src("playtest/PlayStage.ts");
  assert.ok(page.includes("<Playtest ") && page.includes(" lab />"), "FPLAB4: /fplab only opens Play in the held view");
  assert.match(page, /data-playtest-dock=""/, "FPLAB3: Play docks beside the lab panel");
  for (const k of ["new THREE.WebGLRenderer", "OrbitControls", "buildWorld"]) assert.ok(!rig.includes(k), `FPLAB3: no separate scene, renderer or orbit camera (${k})`);
  assert.ok(play.includes("rider: { view3(cam: THREE.PerspectiveCamera): void; overlay(renderer: THREE.WebGLRenderer): void } | null"), "FPLAB3: Play carries a rider");
  assert.ok(play.includes("this.rider?.overlay(this.renderer)"), "FPLAB3: the hand is drawn over Play's world");
  /* ItemInHandRenderer.renderPlayerArm's numbers, and the game's 70° hand view. */
  for (const k of ["0.64000005", "-0.71999997", "f * 45", "3.6, 3.5", "f * 120", "D(200)", "f * -135", "f * 5.6", "(-5 * f) / 16"]) assert.ok(rig.includes(k), `FPLAB3: the game's arm transform (${k})`);
  assert.match(rig, /HAND_FOV = 70/, "FPLAB3: the hand at the game's 70° view");
  assert.ok(rig.includes("BoxGeometry(4 / 16, 12 / 16, 4 / 16)"), "FPLAB3: the arm is the player model's 4 x 12 x 4 px");
}
{
  /* 🔦 FPLAB4: the held-item view is a view of the sandbox modeller: a key on its camera bar, a switch in Play's menu. */
  const src = (p) => readFileSync(new URL("../src/features/" + p, import.meta.url), "utf8");
  const bar = src("models/ViewBar.tsx"), pt = src("playtest/Playtest.tsx"), fp = src("fplab/FpLab.tsx");
  assert.ok(bar.includes('data-model-follow="held"') && bar.includes("lab={held}"), "FPLAB4: Held is a view on the model view's camera bar");
  assert.ok(pt.includes('data-playtest-held=""') && pt.includes("<LabPanel play={playStage} />"), "FPLAB4: Play shows the lab panel in its held view");
  assert.ok(fp.includes("export function LabPanel"), "FPLAB4: the panel is a part of Play, not a page");
  const rig = src("fplab/stage.ts");
  assert.ok(rig.includes("function rootAt(") && rig.includes("function keepInView("), "FPLAB4: the arm reaches from the shoulder, the fist kept in view");
}
console.log("fplab unit: ok");

if (process.env.BASE) {
  const { chromium } = await import("playwright-core");
  const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(`${process.env.BASE}/fplab`, { waitUntil: "domcontentloaded", timeout: 150000 });
  await page.waitForSelector('[data-fplab="ready"]', { timeout: 150000 });
  const lab = () => page.evaluate(() => window.__fplab);
  await page.evaluate(() => window.__fplab.pick("slow-hold"));
  await page.waitForFunction(() => window.__fplab.take().id === "slow-hold");
  await page.evaluate(() => window.__fplab.seek(0));
  /* 🔦 FPLAB3: Play is the view (its canvas fills the dock beside the panel), one arm, the hand lower right. */
  assert.ok(await page.evaluate(() => window.__fplab.play()), "FPLAB3: the lab rides on Play");
  const geo = await page.evaluate(() => {
    const r = (q) => { const e = document.querySelector(q); if (!e) return null; const b = e.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom }; };
    return { canvas: r("[data-playtest-canvas]"), dock: r("[data-playtest-dock]"), panel: r("[data-fplab-panel]") };
  });
  assert.ok(geo.canvas && geo.panel && Math.abs(geo.canvas.l - geo.dock.l) < 2 && Math.abs(geo.canvas.r - geo.dock.r) < 2 && geo.panel.t >= geo.dock.t && geo.panel.b < (geo.dock.t + geo.dock.b) / 2, `🌳 ANIMTREE: Play's canvas fills the dock, the lab a slim strip at its top (${JSON.stringify(geo)})`);
  const arms = await page.evaluate(() => window.__fplab.arms());
  assert.ok(arms.right && !arms.left, `FPLAB3: one arm in a one-handed take (${JSON.stringify(arms)})`);
  assert.ok(arms.rightHand[0] > 0.55 && arms.rightHand[1] > 0.55, `FPLAB3: the hand in the lower right (${JSON.stringify(arms.rightHand)})`);
  const it = await page.evaluate(() => window.__fplab.item());
  assert.ok(it.has && it.x > 0.5 && it.y > 0.5 && it.x < 1 && it.y < 1, `the lantern sits in the lower-right quarter in 1st person (${JSON.stringify(it)})`);
  const shots = process.env.SHOTS;
  if (shots) await page.screenshot({ path: `${shots}/fp-rest.png` });
  const canvas = page.locator("[data-playtest-canvas]");

  const take = await page.evaluate(() => window.__fplab.take());
  const l0 = await page.evaluate(() => window.__fplab.light());
  const arm0 = await page.evaluate(() => window.__fplab.arm());
  await page.evaluate((d) => window.__fplab.seek(d / 2), take.duration);
  const l1 = await page.evaluate(() => window.__fplab.light());
  const arm1 = await page.evaluate(() => window.__fplab.arm());
  assert.ok(l1 > l0, `the light is stronger mid-charge (${l0} → ${l1})`);
  assert.notDeepEqual(arm1.p, arm0.p, "scrubbing moves the 1st-person arm");
  if (shots) await page.screenshot({ path: `${shots}/fp-mid-charge.png` });

  await page.click('[data-fplab-viewbtn="tp"]');
  await page.waitForFunction(() => window.__fplab.view() === "tp");
  await page.evaluate((d) => window.__fplab.seek(d / 2), take.duration);
  assert.ok(await page.evaluate(() => !!document.querySelector('[data-fplab-view="tp"]')), "3rd person on");
  const tp = await page.evaluate(() => window.__fplab.item());
  assert.ok(tp.has && tp.x > 0 && tp.x < 1 && tp.y > 0 && tp.y < 1, `the player holds it on screen in 3rd person (${JSON.stringify(tp)})`);
  const sh = await page.evaluate(() => window.__fplab.arm().sh[0]);
  assert.ok(sh < -0.5, `the player's arm is raised mid-charge (${sh})`);
  if (shots) await page.screenshot({ path: `${shots}/tp-mid-charge.png` });

  await page.click('[data-fplab-play]');
  await page.waitForTimeout(1500);
  const moved = await page.evaluate(() => window.__fplab.take().t);
  assert.ok(moved !== take.duration / 2, "Play runs the clip");
  await canvas.count();
  void lab;

  /* 🔦 FPLAB2: the ring construct in 1st person: nothing at t=0, formed and on screen mid-clip, ring hand out. */
  await page.click('[data-fplab-play]');
  await page.click('[data-fplab-viewbtn="fp"]');
  await page.click('[data-fplab-take="game-wall"]');
  await page.waitForFunction(() => window.__fplab.take().id === "game-wall");
  await page.click('[data-fplab-play]');
  await page.evaluate(() => window.__fplab.seek(0));
  const c0 = await page.evaluate(() => window.__fplab.construct());
  assert.ok(c0.has && c0.formed === 0 && c0.alpha === 0, `no construct at t=0 (${JSON.stringify(c0)})`);
  await page.evaluate(() => window.__fplab.seek(2));
  const c1 = await page.evaluate(() => window.__fplab.construct());
  assert.ok(c1.visible && c1.formed > 0.9 && c1.alpha > 0.3 && c1.x > 0.1 && c1.x < 0.9 && c1.y > -0.6 && c1.y < 0.5, `the Wall stands ahead (its middle 4.5 m up, above the view) mid-clip in 1st person (${JSON.stringify(c1)})`);
  await page.evaluate(() => window.__fplab.seek(0.7));
  const cf = await page.evaluate(() => window.__fplab.construct());
  assert.ok(cf.formed > 0 && cf.formed < 1, `forming at 0.7 s (${cf.formed})`);
  if (shots) { await page.evaluate(() => window.__fplab.seek(0.75)); await page.screenshot({ path: `${shots}/fp-mid-construct.png` }); }
  await page.click('[data-fplab-viewbtn="tp"]');
  await page.waitForFunction(() => window.__fplab.view() === "tp");
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__fplab.seek(2));
  const c2 = await page.evaluate(() => window.__fplab.construct());
  assert.ok(c2.visible && c2.x > 0 && c2.x < 1 && c2.y > 0 && c2.y < 1, `the Wall on screen in 3rd person (${JSON.stringify(c2)})`);
  assert.ok((await page.evaluate(() => window.__fplab.arm().sh[0])) < -1.2, "the player points the ring arm");
  if (shots) { await page.evaluate(() => window.__fplab.seek(0.75)); await page.screenshot({ path: `${shots}/tp-mid-construct.png` }); }
  /* The fist hammer forms round the fist in 1st person. */
  await page.click('[data-fplab-viewbtn="fp"]');
  await page.click('[data-fplab-take="fist-hammer"]');
  await page.waitForFunction(() => window.__fplab.take().id === "fist-hammer");
  await page.click('[data-fplab-play]');
  await page.evaluate(() => window.__fplab.seek(1.6));
  const h = await page.evaluate(() => window.__fplab.construct());
  assert.ok(h.visible && h.formed > 0.9 && h.x > 0.3 && h.x < 1 && h.y > 0 && h.y < 1, `the hammer round the fist on screen (${JSON.stringify(h)})`);
  if (shots) await page.screenshot({ path: `${shots}/fp-hammer.png` });
  /* 🔦 FPLAB3: the two-handed take brings the left arm in. */
  await page.click('[data-fplab-take="two-hand-cradle"]');
  await page.waitForFunction(() => window.__fplab.take().id === "two-hand-cradle");
  await page.click('[data-fplab-play]');
  await page.evaluate(() => window.__fplab.seek(2));
  assert.ok((await page.evaluate(() => window.__fplab.arms())).left, "FPLAB3: two hands in the cradle take");
  /* 🔦 FPLAB4 (J: "the charging is off"): every charge take, every 0.5 s: the lantern's centre on screen and each arm's
     shoulder end at the bottom or its own side edge (never floating mid-view). */
  for (const id of ["game", "slow-hold", "quick-pump", "two-hand-cradle"]) {
    await page.click('[data-fplab-take="' + id + '"]');
    await page.waitForFunction((x) => window.__fplab.take().id === x, id);
    await page.click('[data-fplab-play]');
    const dur = await page.evaluate(() => window.__fplab.take().duration);
    for (let t = 0; t <= dur + 1e-6; t += 0.5) {
      await page.evaluate((x) => window.__fplab.seek(x), t);
      const r = await page.evaluate(() => ({ it: window.__fplab.item(), a: window.__fplab.arms() }));
      const at = id + " at " + t.toFixed(1) + " s " + JSON.stringify(r);
      assert.ok(r.it.x > 0 && r.it.x < 1 && r.it.y > 0 && r.it.y < 1, "FPLAB4: lantern centre on screen, " + at);
      assert.ok(r.a.rightRoot[1] >= 0.97 || r.a.rightRoot[0] >= 0.97, "FPLAB4: right arm from the bottom/right edge, " + at);
      if (r.a.left) assert.ok(r.a.leftRoot[1] >= 0.97 || r.a.leftRoot[0] <= 0.03, "FPLAB4: left arm from the bottom/left edge, " + at);
      assert.ok(r.a.rightHand[0] > 0 && r.a.rightHand[0] < 1 && r.a.rightHand[1] > 0 && r.a.rightHand[1] < 1, "FPLAB4: right fist on screen, " + at);
    }
    if (shots && id === "game") { await page.evaluate(() => window.__fplab.seek(6.5)); await page.screenshot({ path: shots + "/fp-game-6.5s.png" }); }
  }
  /* The game charge: lantern in the off hand, light peaks. */
  await page.click('[data-fplab-take="game"]');
  await page.waitForFunction(() => window.__fplab.take().id === "game");
  await page.click('[data-fplab-play]');
  await page.evaluate(() => window.__fplab.seek(3.5));
  const gl = await page.evaluate(() => window.__fplab.item());
  assert.ok(gl.has && gl.x > 0.2 && gl.x < 0.8, `game charge: the lantern held up in front (${JSON.stringify(gl)})`);
  if (shots) await page.screenshot({ path: `${shots}/fp-game-charge.png` });
  assert.deepEqual(errors, [], "no page errors");
  await browser.close();
  console.log(`fplab live: ok (light ${l0.toFixed(2)} → ${l1.toFixed(2)})`);
}
