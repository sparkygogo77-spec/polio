#!/usr/bin/env node
/**
 * 🐢 STUTTER: going model to model in the Builder does not stutter (J, 28 Nov 2026: "check the builder for stutters and
 * optimizations … if i go model to model"; brief Pleo/handovers/open/stutter-brief.md).
 *
 * Opens a walking take in view on the board, then steps to the folder's next take ten times (the arrows' path), and counts:
 *   1. WebGL contexts made while stepping (each one is a new GPU context plus its sky, glow and shaders compiled again):
 *      at most one, the rest are reused;
 *   2. WebGL contexts still holding the GPU after the ten steps: at most two (the one in view and one spare);
 *   3. the model in view holds only its own geometries and textures (nothing piles up step after step);
 *   4. stalls (frames over 400 ms: the page stands still) while stepping: at most two in the ten steps;
 *   5. no page errors.
 * Prints the numbers (frame times, contexts, geometries, textures) for the handover.
 *
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/stutter.mjs http://localhost:3253
 *
 * Covers: src/features/models/viewer.ts, src/features/models/float/FloatModels.tsx, src/features/models/float/store.ts
 */
import { checker, open } from "./header-lib.mjs";
import { rigGlb } from "./viewer-rig.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3253").replace(/\/$/, "");
const STEPS = 10;
const { check, done } = checker();

const { page, errors, close } = await open(BASE);
await page.route("**/stutter-test/*.glb", (route) => {
  const n = Number(/m(\d+)\.glb/.exec(route.request().url())?.[1] ?? 0);
  return route.fulfill({ status: 200, contentType: "model/gltf-binary", body: rigGlb({ fps: n % 2 ? 30 : 24 }) });
});

try {
  await page.waitForFunction(() => !!window.__floatModels, null, { timeout: 30_000 });
  /* Every WebGL context the page makes, and whether it still holds the GPU; frame times from one steady loop. */
  await page.evaluate((steps) => {
    const ctxs = [];
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
      const c = get.call(this, kind, ...rest);
      if (c && /webgl/.test(String(kind)) && !ctxs.includes(c)) ctxs.push(c);
      return c;
    };
    const frames = [];
    let last = performance.now(), on = false;
    const tick = (t) => { if (on) frames.push(t - last); last = t; requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    const list = Array.from({ length: steps + 1 }, (_, i) => ({ name: `m${i}`, url: `/stutter-test/m${i}.glb` }));
    sessionStorage.setItem("models.cycle", JSON.stringify(list));
    window.__stutter = {
      list,
      made: () => ctxs.length,
      holding: () => ctxs.filter((c) => !c.isContextLost()).length,
      frames: { start: () => { frames.length = 0; on = true; }, stop: () => { on = false; return frames.slice(); } },
    };
  }, STEPS);

  const ready = (id) => page.waitForFunction((i) => !!window.__floatModels.timeline(i), id, { timeout: 30_000 }).catch(() => {});
  let id = await page.evaluate(() => window.__floatModels.view({ name: "m0", url: "/stutter-test/m0.glb", ext: "glb" }));
  await ready(id);
  await page.waitForTimeout(800);
  const made0 = await page.evaluate(() => window.__stutter.made());
  const mem = [];
  await page.evaluate(() => window.__stutter.frames.start());
  for (let i = 0; i < STEPS; i++) {
    id = await page.evaluate((x) => window.__floatModels.step(x, 1), id);
    await ready(id);
    await page.waitForTimeout(250);
    mem.push(await page.evaluate((x) => window.__floatModels.memory?.(x) ?? null, id));
  }
  const frames = await page.evaluate(() => window.__stutter.frames.stop());
  const made = (await page.evaluate(() => window.__stutter.made())) - made0;
  const holding = await page.evaluate(() => window.__stutter.holding());
  const long = frames.filter((f) => f > 400);
  const sorted = [...frames].sort((a, b) => a - b);
  const p = (q) => Math.round(sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? 0);
  const where = await page.evaluate(() => ({ models: window.__floatModels.list().length, focused: window.__floatModels.focused(), name: window.__floatModels.list().find((m) => m.id === window.__floatModels.focused())?.name }));
  console.log(`numbers: ${frames.length} frames, median ${p(0.5)} ms, 95th ${p(0.95)} ms, worst ${Math.round(sorted.at(-1) ?? 0)} ms, ${long.length} over 400 ms (${long.map(Math.round).join(", ")}); contexts made while stepping ${made}, holding the GPU after ${holding}; memory per step ${JSON.stringify(mem)}`);

  check("0. ten steps land on the eleventh take, one model on the board", where.name === `m${STEPS}` && where.models === 1, JSON.stringify(where));
  check("1. at most one WebGL context made in ten steps", made <= 1, String(made));
  check("2. at most two WebGL contexts holding the GPU after", holding <= 2, String(holding));
  const g = mem.map((m) => m?.geometries ?? -1), t = mem.map((m) => m?.textures ?? -1);
  check("3. geometries and textures do not pile up step after step", g.every((x) => x >= 0) && t.every((x) => x >= 0) && Math.max(...g.slice(3)) <= Math.max(...g.slice(0, 3)) && Math.max(...t.slice(3)) <= Math.max(...t.slice(0, 3)), `geometries ${g.join(",")} · textures ${t.join(",")}`);
  check("4. at most two frames over 400 ms in ten steps", long.length <= 2, `${long.length}: ${long.map(Math.round).join(", ")}`);
  check("5. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) {
  check("ran to the end", false, e.message);
} finally {
  await close();
}
done();
