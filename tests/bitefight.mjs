#!/usr/bin/env node
/**
 * 🐊 BITEFIGHT (J, 6 Dec: "the bodys break"; "Croc vs shark: bite fight"; "Ring = sense radius").
 *
 *   node tests/bitefight.mjs                                   (Node only: A and B)
 *   node --import ../shared/pw-args.mjs tests/bitefight.mjs http://localhost:3443   (also C, live in the sandbox)
 *
 * A. The croc's body (J's croc_r1_t1, from Lantern Live when it is on this PC): its head turned toward a foe as the
 *    sandbox turns it opens the neck (measured here, before the stitch), and joined again it opens no more than 0.05
 *    blocks; two clips blended (a hurt into a death roll) stay within 0.05 too.
 * B. A bite exchange (bite.ts, pure): the croc clamps, then death-rolls, each roll tearing; the shark shakes three
 *    times and lets go; a bigger biter tears harder.
 * C. Live: a croc and a megalodon fight in the sandbox: the croc's clamp or roll and the shark's shake both land, the
 *    bodies never open over 0.05 blocks, and each one's ground rings are its own sense numbers.
 * Red on base: there is no stitch.ts / bite.ts and no hooks for them.
 */
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { join } from "node:path";
import { checker } from "./header-lib.mjs";

const ROOT = new URL("..", import.meta.url);
const URL_BASE = process.argv[2]?.startsWith("http") ? process.argv[2].replace(/\/$/, "") : "";
const { check, done } = checker();
const req = createRequire(new URL("package.json", ROOT));
const threeDir = req.resolve("three").replace(/\\/g, "/").replace(/build\/three\.(cjs|module\.js)$/, "");
const THREE = await import("file:///" + threeDir + "build/three.module.js");
const { GLTFLoader } = await import("file:///" + threeDir + "examples/jsm/loaders/GLTFLoader.js");
let S = null, B = null;
try { S = await import(new URL("src/features/creatures/stitch.ts", ROOT).href); } catch (e) { console.log("no stitch:", e.message.split("\n")[0]); }
try { B = await import(new URL("src/features/creatures/bite.ts", ROOT).href); } catch (e) { console.log("no bite:", e.message.split("\n")[0]); }

/* A. the croc's body */
const crocFile = join(homedir(), "Documents", "LanternLive", "creatures", "croc", "croc_r1_t1.glb");
if (!S) check("A. The croc's body is joined again after it is posed (stitch.ts)", false, "no stitch.ts");
else if (!existsSync(crocFile)) console.log("A. skipped: no croc_r1_t1.glb on this PC");
else {
  globalThis.self = globalThis;
  const buf = readFileSync(crocFile);
  const gltf = await new Promise((res, rej) => new GLTFLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), "", res, rej));
  const body = gltf.scene.children[0];
  const st = new S.Stitch(body);
  check("A0. The croc's loose body is found: its 44 segments and its head", st.chain.length === 45, `${st.chain.length} parts`);
  const head = st.chain.find((o) => /head/.test(o.name));
  const mixer = new THREE.AnimationMixer(gltf.scene);
  const clip = (n) => gltf.animations.find((c) => c.name === n);
  const plays = () => mixer._actions.slice(0, mixer._nActiveActions).map((a) => ({ clip: a.getClip(), time: a.time, weight: a.getEffectiveWeight() }));
  /* the head turned as HeadLook turns it (about its own middle, 1.22 rad, its most), on the walk */
  mixer.clipAction(clip("croc_walk")).play();
  let before = 0, after = 0;
  for (let k = 0; k <= 12; k++) {
    st.undo(); mixer.setTime(k * 0.2); st.blend(plays()); st.apply();
    const pre = head.quaternion.clone();
    head.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 1.22));
    globalThis.__polioNoStitch = true; before = Math.max(before, S.chainOpening(st.chain).gap); globalThis.__polioNoStitch = false;
    st.rejoin(head);
    after = Math.max(after, S.chainOpening(st.chain).gap);
    head.quaternion.copy(pre);
  }
  console.log(`A1. (for the record) the turned head, not joined again: ${before.toFixed(3)} blocks open; live the neck opened 1.25 on bumpy ground (the bend left the head behind)`);
  check("A2. Joined again, the turned head stays on the neck (opening within 0.05 blocks)", after <= 0.05, `after ${after.toFixed(3)}`);
  /* two clips blended, half and half, the worst of the hurt into the death roll */
  mixer.stopAllAction(); mixer.uncacheRoot(gltf.scene);
  const a = mixer.clipAction(clip("croc_hurt")), b = mixer.clipAction(clip("croc_death_roll"));
  a.play().setEffectiveWeight(0.5); b.play().setEffectiveWeight(0.5);
  let blend = 0;
  for (let k = 0; k <= 30; k++) { st.undo(); mixer.setTime(k * 0.1); st.blend(plays()); st.apply(); blend = Math.max(blend, S.chainOpening(st.chain).gap); }
  check("A3. Blending a hurt into a death roll, its body stays whole (within 0.05 blocks)", blend <= 0.05, `${blend.toFixed(3)}`);
}

/* B. the bite exchange */
if (!B) check("B. Croc and shark bite (bite.ts)", false, "no bite.ts");
else {
  check("B0. A croc clamps, a megalodon shakes, a deer does neither", B.biteStyleOf("croc_r1_t1") === "clamp" && B.biteStyleOf("megalodon_r3_t4") === "shake" && B.biteStyleOf("deer") === null);
  const croc = { mass: 30, damage: 3 }, shark = { mass: 30, damage: 3 };
  const run = (style, me, foe, secs) => { const b = B.startBite(style), hits = []; let roll = 0, yaw = 0; for (let t = 0; t < secs && !b.done; t += 1 / 30) { const s = B.stepBite(b, me, foe, 1 / 30, () => 0.99); hits.push(...s.hits); roll = Math.max(roll, s.roll); yaw = Math.max(yaw, Math.abs(s.yaw)); } return { b, hits, roll, yaw }; };
  const c = run("clamp", croc, shark, 8);
  check("B1. The croc clamps (squeezes), then death-rolls: each full turn tears", c.hits.some((h) => h.kind === "clamp") && c.hits.filter((h) => h.kind === "roll").length === B.BITE.rollsMost && c.roll > 3, JSON.stringify(c.hits));
  const s = run("shake", shark, croc, 8);
  check("B2. The shark shakes its head three times, each shake tearing, then lets go", s.hits.filter((h) => h.kind === "shake").length === B.BITE.shakes && s.b.done && s.yaw > 0.2, JSON.stringify(s.hits));
  const big = run("clamp", { mass: 120, damage: 3 }, shark, 8), small = run("clamp", { mass: 8, damage: 3 }, shark, 8);
  check("B3. Damage by size: a croc four times heavier tears harder than one four times lighter", big.hits[0].damage > c.hits[0].damage && c.hits[0].damage > small.hits[0].damage, `${small.hits[0].damage} < ${c.hits[0].damage} < ${big.hits[0].damage}`);
  let freed = 0; for (let i = 0; i < 40; i++) { const b = B.startBite("clamp"); for (let t = 0; t < 4 && !b.done; t += 1 / 30) B.stepBite(b, { mass: 5, damage: 3 }, { mass: 60, damage: 3 }, 1 / 30); if (b.freed) freed++; }
  check("B4. A far heavier one held by a small croc mostly tears free", freed > 25, `${freed} of 40`);
}

/* C. live */
if (URL_BASE) {
  const { chromium } = await import("playwright-core");
  const { readBoard, seedBoard } = await import("./lib/board.mjs");
  const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1000, height: 640 } });
  const errors = []; page.on("pageerror", (e) => errors.push(e.message));
  await page.route("http://127.0.0.1:47821/**", async (route) => {
    try { const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } }); await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) }); } catch { await route.abort(); }
  });
  await page.goto(`${URL_BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
  await seedBoard(page, readBoard("pst"));
  await page.evaluate(() => { for (const k of ["polio.sandbox.sizes.v1", "polio.sandbox.v1"]) localStorage.removeItem(k); });
  await page.goto(`${URL_BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
  await page.evaluate(() => window.__home?.leave?.());
  await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 300_000 });
  const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
  const hooks = await page.evaluate(() => ["bodyGaps", "bites", "senseRadii", "ringRadii", "attack"].every((k) => typeof window.__floatModels[k] === "function"));
  check("C0. The sandbox can say its bodies' gaps, the bites and the rings (hooks)", hooks);
  if (hooks) {
    const src = (p) => ({ name: p.split("/").pop().replace(/\.glb$/, ""), url: H + encodeURIComponent(p), ext: "glb" });
    const id = await F("sandbox", [src("creatures/spidercrab/crab2_spidercrab.glb"), src("creatures/croc/croc_r1_t1.glb"), src("creatures/shark/megalodon_r3_t4.glb")]);
    const st = await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); const g = window.__floatModels.bodyGaps(i); return s && s.mainAt && g && Object.keys(g.guests).length >= 2 ? s : null; }, id, { timeout: 300_000, polling: 1000 }).then((h) => h.jsonValue()).catch(() => null);
    const croc = st?.members.find((m) => /croc/.test(m)), shark = st?.members.find((m) => /megalodon/.test(m));
    check("C1. The croc and the megalodon are in the sandbox", !!croc && !!shark, JSON.stringify(st?.members));
    if (croc && shark) {
      await F("fightSet", id, { rings: [croc, true] }); await F("fightSet", id, { rings: [shark, true] });
      await page.waitForTimeout(1500);
      const ringOk = [];
      for (const m of [croc, shark]) {
        const want = await F("senseRadii", id, m), drawn = Object.fromEntries((await F("ringRadii", id, m)) ?? []);
        ringOk.push({ m, want, drawn, ok: !!want && ["sees", "hears", "wave"].every((k) => Math.abs((drawn[`sim_ring_${k}`] ?? -1) - want[k]) < 0.6) && (drawn.sim_ring_heard ?? 0) > 0 && Math.abs(drawn.sim_ring_heard - want.heard) <= want.heard * 0.6 }); /* heard grows with its speed: read a moment apart */
      }
      check("C2. Each one's ground rings are its own sense numbers (sees, hears, heard, shake wave)", ringOk.every((r) => r.ok), JSON.stringify(ringOk));
      await F("attack", id, croc, shark, "fight"); await F("attack", id, shark, croc, "fight");
      let worst = 0, at = "", bites = {};
      const t0 = Date.now();
      while (Date.now() - t0 < 240_000) {
        await page.waitForTimeout(400);
        const g = await F("bodyGaps", id);
        for (const [k, v] of Object.entries(g?.guests ?? {})) if (v.gap > worst) { worst = v.gap; at = `${k} ${v.at}`; }
        bites = await F("bites", id) ?? {};
        if ((bites[croc] ?? []).some((b) => b.kind === "roll" || b.kind === "clamp") && (bites[shark] ?? []).some((b) => b.kind === "shake")) break;
      }
      const kinds = (m) => [...new Set((bites[m] ?? []).map((b) => b.kind))].join(",");
      check("C3. A bite exchange happens: the croc clamps or rolls, the shark shakes", (bites[croc] ?? []).some((b) => b.kind === "roll" || b.kind === "clamp") && (bites[shark] ?? []).some((b) => b.kind === "shake"), `croc ${kinds(croc)}; shark ${kinds(shark)}; after ${Math.round((Date.now() - t0) / 1000)} s`);
      check("C4. Through the fight no body opens over 0.05 blocks", worst <= 0.05, `${worst} ${at}`);
    }
  }
  check("C5. No page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
  await browser.close();
}
process.exit(done());
