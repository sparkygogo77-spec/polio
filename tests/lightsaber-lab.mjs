#!/usr/bin/env node
/**
 * LIGHTSABER PHYSICS LAB: the physics by the numbers, the flat view, and the thin-Builder line.
 *
 *   1. ignition grows and retracts the blade; nothing swings, cuts or flies while it is off;
 *   2. every swing goes its own way; a heavier hilt is slower;
 *   3. cuts split a solid along the blade's own sweep with no matter lost, glow, and cool; tougher stuff slows the blade,
 *      a short blade only burns a gash, and the alloy stops it dead;
 *   4. blades clash and lock; bolts are missed, deflected, or sent home inside the perfect window;
 *   5. a thrown saber cuts on its way, comes back by magnet, and is caught, at any setting;
 *   6. ten minutes of random play, at wild settings and frame times, never makes a number that is not a number.
 *   With an address, the lab in a browser, 3D and without: node tests/lightsaber-lab.mjs http://127.0.0.1:3013 [folder for pictures]
 *
 * No server needed. Run: node tests/lightsaber-lab.mjs
 * Covers: src/systems/lightsaber-lab/saberPhysics.ts, src/systems/lightsaber-lab/saberScene.ts, src/systems/lightsaber-lab/flatView.ts, src/systems/lightsaber-lab/saberAudio.ts, src/systems/lightsaber-lab/LightsaberLabSystem.tsx, src/systems/registry.ts
 */
import "./lib/node-ts.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";

const P = await import("../src/systems/lightsaber-lab/saberPhysics.ts");
const { drawFlat } = await import("../src/systems/lightsaber-lab/flatView.ts");
let passed = 0;
const test = async (name, fn) => { await fn(); passed++; console.log("  ok   " + name); };
const run = (w, secs, each) => { for (let i = 0; i < secs * 60; i++) { each?.(i); P.stepWorld(w, 1 / 60); } return w; };
const lit = (opts) => { const w = P.createWorld(opts); P.setLit(w, true); return run(w, 0.5); };
const volume = (w) => w.pieces.reduce((a, p) => a + p.volume, 0);
const swing = (w, id, secs = 1.2) => { assert.ok(P.startSwing(w, id), id); return run(w, secs); };

await test("the lab is on the shelf, loaded only when opened, and stands alone", () => {
  const reg = fs.readFileSync(new URL("../src/systems/registry.ts", import.meta.url), "utf8");
  assert.match(reg, /id: "lightsaber-lab"/);
  assert.match(reg, /load: \(\) => import\("\.\/lightsaber-lab\/LightsaberLabSystem"\)/);
  assert.doesNotMatch(reg, /^import (?!type).*/m);
  const dir = new URL("../src/systems/lightsaber-lab/", import.meta.url);
  for (const f of fs.readdirSync(dir)) {
    const src = fs.readFileSync(new URL(f, dir), "utf8");
    assert.doesNotMatch(src, /@\/(core|features)\//, f);
    assert.equal(/from "three"/.test(src), f === "saberScene.ts", `only the scene knows Three.js (${f})`);
  }
});
await test("ignition grows the blade, retracting takes it back, and an unlit saber does nothing", () => {
  const w = P.createWorld();
  assert.equal(P.startSwing(w, "left"), false);
  assert.equal(P.throwSaber(w), false);
  assert.equal(P.bladesOf(w).length, 0);
  P.setLit(w, true); run(w, 0.1);
  const [a, b] = P.bladesOf(w)[0], part = P.len(P.sub(b, a));
  assert.ok(part > 0.2 && part < 1, `growing: ${part}`);
  run(w, 0.3);
  const [c, d] = P.bladesOf(w)[0];
  assert.ok(Math.abs(P.len(P.sub(d, c)) - 1.1) < 1e-9);
  P.setLit(w, false); run(w, 0.5);
  assert.equal(P.bladesOf(w).length, 0);
  assert.deepEqual(w.events.map((e) => e.type), ["ignite", "retract"]);
});
await test("each swing crosses the way it is named, and a heavy hilt is slower", () => {
  for (const [id, { way }] of Object.entries(P.SWINGS)) {
    if (id === "stab" || id === "spin") continue;
    const w = lit({ drill: "deflect", params: { fireEvery: 4 } });
    P.startSwing(w, id);
    let last = -9, top = 0, from = 9;
    run(w, 1, () => { if (w.swing?.phase === "strike") { const at = w.saber.dir[0] * way[0] + w.saber.dir[1] * way[1]; from = Math.min(from, at); last = Math.max(last, at); } top = Math.max(top, P.tipSpeed(w)); });
    assert.ok(from < -0.4 && last > 0.6, `${id}: ${from.toFixed(2)} to ${last.toFixed(2)}`);
    assert.ok(top > 8 && top < 40, `${id} tip ${top.toFixed(1)} m/s`);
  }
  const top = (hiltMass) => { const w = lit({ drill: "duel", params: { hiltMass } }); w.rival.lit = false; w.rival.ignition = 0; P.startSwing(w, "left"); let t = 0; run(w, 0.6, () => { t = Math.max(t, P.tipSpeed(w)); }); return t; };
  assert.ok(top(0.3) > top(3) * 1.3, `${top(0.3)} against ${top(3)}`);
});
await test("splitting a solid loses nothing, leaves both halves closed, and faces outward", () => {
  const w = P.createWorld(), box = w.pieces[1];
  let seed = 5; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
  for (let i = 0; i < 300; i++) {
    const n = P.norm([r(), r(), r()]), d = r() * 0.3, halves = P.splitConvex(box.faces, n, d).filter((h) => h.length > 3), v = halves.map((h) => P.volumeOf(h).volume);
    assert.ok(Math.abs(v.reduce((a, b) => a + b, 0) - box.volume) < 1e-9 && v.every((x) => x > 0), `cut ${i}: ${v}`);
    for (const h of halves) { const c = P.volumeOf(h).centre; for (const f of h) { const m = P.norm(P.cross(P.sub(f.pts[1], f.pts[0]), P.sub(f.pts[2], f.pts[1])), [0, 0, 0]); assert.ok(P.dot(m, P.sub(f.pts[0], c)) > -1e-6); } }
  }
});
await test("a level swing takes the top off all three posts; the stumps stand, the tops land, nothing is lost", () => {
  const w = lit(), before = volume(w);
  swing(w, "left", 3);
  assert.ok(w.score.cuts >= 3, `${w.score.cuts} cuts`);
  assert.ok(Math.abs(volume(w) - before) < 1e-9);
  assert.equal(w.pieces.filter((p) => p.fixed).length, 3);
  for (const p of w.pieces.filter((x) => !x.fixed)) {
    const low = Math.min(...p.faces.flatMap((f) => f.pts.map((v) => p.pos[1] + P.rotate(p.q, v)[1])));
    assert.ok(low > -0.02 && low < 0.05 && p.asleep, `lands on the floor and settles (${low.toFixed(3)})`);
  }
});
await test("cut faces start glowing and cool; faster with more cooling", () => {
  const after = (coolRate, secs) => { const w = lit({ params: { coolRate } }); let hottest = 0; P.startSwing(w, "right"); run(w, 1, () => { hottest = Math.max(hottest, ...w.pieces.flatMap((p) => p.faces.filter((f) => f.cut).map((f) => f.heat)), 0); }); run(w, secs); return [hottest, Math.max(...w.pieces.flatMap((p) => p.faces.filter((f) => f.cut).map((f) => f.heat)))]; };
  const [hot, slow] = after(0.3, 2), [, fast] = after(3, 2);
  assert.ok(hot > 0.9 && slow > 0.3 && fast < 0.02, `${hot} then ${slow} or ${fast}`);
  assert.deepEqual(P.heatColour(1).map((x) => x > 0.75), [true, true, true]);
  assert.ok(P.heatColour(0.35)[0] > 0.9 && P.heatColour(0.35)[2] < 0.1 && P.heatColour(0)[0] < 0.1);
});
await test("steel slows the blade more than wood; a short blade burns but does not cut; the alloy stops it dead", () => {
  const through = (material) => { const w = lit({ material }); P.startSwing(w, "right"); let ticks = 0; for (let i = 0; i < 1000; i++) { P.stepWorld(w, 1 / 240); if (w.contacts.size) ticks++; } return ticks; };
  assert.ok(through("steel") > through("wood") * 2, `${through("steel")} against ${through("wood")}`);
  const short = swing(lit({ material: "wood", params: { bladeLength: 0.55 } }), "left");
  assert.equal(short.score.cuts, 0); assert.ok(short.burns.length > 0);
  for (const id of Object.keys(P.SWINGS)) { const w = swing(lit({ material: "alloy" }), id, 2); assert.equal(w.score.cuts, 0, id); assert.ok(w.score.clashes >= 1 && w.score.clashes < 6, `${id}: ${w.score.clashes}`); assert.equal(w.swing, null, `${id} ends`); }
});
await test("sparring: most strikes are met, blades never pass far through each other, a held lock breaks", () => {
  let met = 0, all = 0;
  for (const seed of [1, 2, 3, 4]) { const w = lit({ drill: "duel", seed }); for (const id of Object.keys(P.SWINGS).filter((x) => x !== "stab")) { run(w, 0.5); const n = w.score.clashes; swing(w, id, 0.7); all++; if (w.score.clashes > n) met++; } }
  assert.ok(met / all > 0.5 && met < all, `${met} of ${all}`);
  const w = lit({ drill: "duel" });
  w.rival.dir = P.norm([0, 0.25, 1]); w.rival.nextSwing = 99; w.rival.target = P.norm([0.1, 0.18, 1]); w.saber.dir = P.norm([0.28, 0.2, -1]);
  let longest = 0; w.aim = P.norm([-0.35, 0.2, -1]);
  run(w, 4, () => { longest = Math.max(longest, w.lockTime); });
  assert.ok(longest > 0.02 && longest <= 1.01, `lock ${longest}`);
});
await test("bolts: missed without a guard, turned away by one, sent straight home inside the perfect window", () => {
  const play = (guard) => { const w = P.createWorld({ drill: "deflect" }); P.setLit(w, true); w.aim = P.norm([1, 0.1, 0]); run(w, 30, () => P.setGuard(w, guard(w))); return w.score; };
  const none = play(() => false), held = play(() => true), timed = play((w) => w.bolts.some((b) => !b.returned && b.pos[2] > -2.5));
  assert.ok(none.hurt > 15 && none.deflects <= 2, JSON.stringify(none));
  assert.ok(held.deflects > 15 && held.hurt <= 1 && held.perfect === 0, JSON.stringify(held));
  assert.ok(timed.perfect > 12 && timed.remoteHits > 4, JSON.stringify(timed));
});
await test("a throw flies out, cuts, and the magnet brings it home and into the hand, whatever the sliders say", () => {
  for (const magnetPull of [12, 28, 80]) for (const throwSpeed of [3, 9, 20]) {
    const w = lit({ material: "wood", params: { magnetPull, throwSpeed } });
    assert.ok(P.throwSaber(w));
    assert.equal(P.startSwing(w, "left"), false, "an empty hand cannot swing");
    let far = 0, t = 0; while (w.flight && t < 7) { P.stepWorld(w, 1 / 60); t += 1 / 60; far = Math.max(far, -w.saber.hilt[2]); }
    assert.ok(far > 1 && t < 6 && w.score.catches === 1, `pull ${magnetPull} speed ${throwSpeed}: ${far.toFixed(1)} m, ${t.toFixed(1)} s`);
    assert.deepEqual(w.saber.hilt, P.HAND);
  }
  const cut = lit({ material: "wood" }); P.throwSaber(cut, [0, 0, -1]); run(cut, 3); assert.ok(cut.score.cuts >= 1);
  const early = lit({ drill: "duel" }); P.throwSaber(early); run(early, 0.2); P.throwSaber(early); assert.ok(early.flight.home, "pressed again, it is called back");
});
await test("double-bladed cuts with both ends; every number is kept inside its range", () => {
  assert.equal(P.bladesOf(lit({ kind: "double" })).length, 2);
  assert.equal(P.bladesOf(lit({ kind: "crossguard" })).length, 1);
  const p = P.cleanParams({ bladeLength: 999, hiltMass: NaN, gravity: "9", timeScale: -4 });
  assert.deepEqual([p.bladeLength, p.hiltMass, p.gravity, p.timeScale], [1.6, 0.9, 9.8, 0.05]);
  const w = P.createWorld(); const t = w.t; for (const bad of [NaN, -1, Infinity, 0]) P.stepWorld(w, bad); assert.equal(w.t, t);
});
await test("ten minutes of wild play stays finite and bounded, and is quick to work out", () => {
  let seed = 11; const r = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const began = performance.now(), pick = (a) => a[Math.floor(r() * a.length)];
  let frames = 0;
  for (let game = 0; game < 10; game++) {
    const w = P.createWorld({ drill: pick(["cut", "duel", "deflect"]), kind: pick(["single", "double"]), material: pick(["mixed", "wood", "alloy"]), seed: game + 1, params: Object.fromEntries(P.TUNE_IDS.map((k) => [k, P.TUNING[k].min + r() * (P.TUNING[k].max - P.TUNING[k].min)])) });
    for (let i = 0; i < 3600; i++) {
      if (r() < 0.05) P.startSwing(w, pick(Object.keys(P.SWINGS))); if (r() < 0.02) P.setLit(w, r() < 0.8); if (r() < 0.01) P.throwSaber(w); if (r() < 0.05) P.setGuard(w, r() < 0.5);
      if (r() < 0.003) P.setDrill(w, pick(["cut", "duel", "deflect"])); w.aim = P.norm([r() * 2 - 1, r() * 2 - 1, -r()]);
      P.stepWorld(w, r() < 0.02 ? 0.4 : 1 / 60); frames++; w.events.length = 0;
      assert.ok([...w.saber.dir, ...w.saber.hilt, ...w.saber.spin, ...w.rival.dir].every(Number.isFinite), `game ${game} frame ${i}`);
    }
    assert.ok(w.pieces.every((p) => [...p.pos, ...p.q, p.volume].every(Number.isFinite) && p.pos[1] > -0.5));
    assert.ok(w.pieces.length <= 39 && w.burns.length <= 420 && w.bolts.length <= 24);
  }
  const ms = (performance.now() - began) / frames;
  assert.ok(ms < 4, `${ms.toFixed(2)} ms a frame`);
});
await test("without WebGL the same world is drawn flat: posts, blade and glowing cuts", () => {
  const w = swing(lit(), "left", 0.9), seen = { fill: 0, stroke: 0, colours: new Set() };
  const g = new Proxy({}, { get: (_t, k) => (k === "fill" ? () => { seen.fill++; } : k === "stroke" ? () => { seen.stroke++; } : () => {}), set: (_t, k, v) => { if (/Style$/.test(k)) seen.colours.add(v); for (const n of [v].flat()) if (typeof n === "number") assert.ok(Number.isFinite(n)); return true; } });
  for (const drill of ["cut", "duel", "deflect"]) { if (drill !== "cut") { P.setDrill(w, drill); run(w, 1.2); } drawFlat(g, w, "green", 640, 400); }
  assert.ok(seen.fill > 12 && seen.stroke > 10 && seen.colours.has(P.CRYSTALS.green.hex) && seen.colours.has(P.CRYSTALS.red.hex));
});

if (process.argv[2]) {
  const BASE = process.argv[2].replace(/\/$/, ""), SHOTS = process.argv[3];
  const { chromium } = await import("playwright-core");
  const AT = process.env.PLAYWRIGHT_CHROMIUM, browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"], ...(AT ? { executablePath: AT } : {}) });
  const open = async (init, viewport = { width: 1360, height: 900 }) => {
    const page = await (await browser.newContext({ viewport })).newPage(), errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.setDefaultTimeout(60_000);
    if (init) await page.addInitScript(init);
    await page.goto(`${BASE}/systems/lightsaber-lab`); await page.waitForSelector("[data-lightsaber-lab]");
    return { page, errors };
  };
  const read = (page, name) => page.evaluate((n) => [...document.querySelectorAll("[data-saber-readout] div")].find((d) => d.querySelector("dt").textContent === n)?.querySelector("dd").textContent, name);
  const until = (page, name, re) => page.waitForFunction(([n, r]) => new RegExp(r).test([...document.querySelectorAll("[data-saber-readout] div")].find((d) => d.querySelector("dt").textContent === n)?.querySelector("dd").textContent ?? ""), [name, re.source]);
  try {
    await test("in a browser, 3D: ignite by key, swing by flick and button, throw and catch, tune, and it is all kept", async () => {
      const { page, errors } = await open();
      await page.waitForSelector("[data-saber-view='3d'] [data-saber-stage] canvas");
      const stage = page.locator("[data-saber-stage]"), b = await stage.boundingBox();
      await stage.focus(); await page.keyboard.press("Space"); await page.waitForSelector("[data-saber-lit]");
      await page.mouse.move(b.x + 200, b.y + 300); await page.mouse.down(); await page.mouse.move(b.x + 420, b.y + 305, { steps: 4 }); await page.mouse.up();
      await until(page, "Cuts", /[1-9]/);
      if (SHOTS) await stage.screenshot({ path: `${SHOTS}/saber-cut.png` });
      await page.waitForTimeout(700); await page.click("[data-saber-throw]"); await until(page, "Catches", /1/);
      await page.click("[data-saber-drill='duel']"); await page.click("[data-saber-kind='double']"); await page.click("[data-saber-crystal='green']");
      for (let i = 0; i < 8 && (await read(page, "Clashes")) === "0"; i++) { await page.click(`[data-saber-swing='${["right", "down", "left", "up"][i % 4]}']`); await page.waitForTimeout(700); }
      assert.notEqual(await read(page, "Clashes"), "0");
      if (SHOTS) await stage.screenshot({ path: `${SHOTS}/saber-duel.png` });
      await page.fill("[data-saber-tune='bladeLength']", "1.5"); await page.waitForTimeout(400);
      await page.reload(); await page.waitForSelector("[data-lightsaber-lab]");
      assert.deepEqual([await page.inputValue("[data-saber-tune='bladeLength']"), await page.getAttribute("[data-saber-crystal='green']", "aria-pressed"), await page.getAttribute("[data-saber-kind='double']", "aria-pressed")], ["1.5", "true", "true"]);
      assert.deepEqual(errors, []);
    });
    await test("in a browser, a lost 3D view falls back to the flat one mid-play, and Try 3D again brings it back", async () => {
      const { page, errors } = await open();
      await page.click("[data-saber-ignite]");
      await page.evaluate(() => { const c = document.querySelector("[data-saber-stage] canvas"); (c.getContext("webgl2") ?? c.getContext("webgl")).getExtension("WEBGL_lose_context").loseContext(); });
      await page.waitForSelector("[data-saber-flat]"); await page.click("[data-saber-swing='left']"); await until(page, "Cuts", /[1-9]/);
      await page.click("[data-saber-retry]"); await page.waitForSelector("[data-saber-view='3d'] [data-saber-stage] canvas");
      assert.deepEqual(errors, []);
    });
    await test("in a browser with no WebGL at all, on a phone's width: it says so, plays, and fits", async () => {
      const { page, errors } = await open(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : g.call(this, k, ...a); }; }, { width: 400, height: 860 });
      await page.waitForSelector("[data-saber-flat]"); await page.click("[data-saber-swing='right']"); await until(page, "Cuts", /[1-9]/);
      assert.match(await page.innerText("[role='status']:has([data-saber-retry])"), /no 3D/);
      assert.ok((await page.evaluate(() => document.documentElement.scrollWidth)) <= 400);
      if (SHOTS) await page.locator("[data-saber-stage]").screenshot({ path: `${SHOTS}/saber-flat.png` });
      assert.deepEqual(errors, []);
    });
  } finally { await browser.close(); }
}
console.log(`All ${passed} checks passed.`);
