/**
 * 🦖 C129FIGHT (J, 22 Dec 2026: every mob one size, "running all in the same static animation", tabs that say fighting,
 * a roll that stops at a turn, a villager walking on full of bullet holes).
 *   node --import ./tests/lib/ts-resolve.mjs tests/c129-mob-fight.mjs
 * With a Builder's address it also watches three pairs and a 1,200-block giant in the sandbox ($SHOTS: pictures):
 *   node --import ./tests/lib/ts-resolve.mjs --import ../shared/pw-args.mjs tests/c129-mob-fight.mjs http://localhost:3935
 */
import { existsSync } from "node:fs";
import * as THREE from "three";
import { checker } from "./header-lib.mjs";
import { loadGlb } from "./lib/glb-read.mjs";
const store = new Map(); globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
const C = new URL("../src/features/creatures/", import.meta.url).href;
const { check, done } = checker();
const [S, R, F, L, G, CL, CH, V] = await Promise.all(["sizes.ts", "realSize.ts", "fight.ts", "life.ts", "guest.ts", "clipshare.ts", "charge.ts", "villagerFall.ts"].map((f) => import(C + f)));
const { standing } = await import(new URL("../src/features/sizechart/measure.ts", import.meta.url).href);
const { clipFor } = await import(C + "scenes.ts");

const DIR = "C:/Users/Josh/Documents/LanternLive/models/helium_kaiju_v4/";
const files = ["helium_godzilla_v4", "helium_cthulhu_v4", "helium_trex_v4", "helium_mammoth_v6", "helium_indominus_rex_v3"].filter((f) => existsSync(`${DIR}${f}.glb`));
const url = (f) => `http://127.0.0.1:47821/projects/model?path=models%2Fhelium_kaiju_v4%2F${f}.glb`;
const mobs = {};
for (const f of files) {
  const g = await loadGlb(`${DIR}${f}.glb`), clips = await CL.fillClips(url(f), g.scene, G.mergeParts(g.animations));
  mobs[f] = new G.Guest(f, f, url(f), g.scene, clips, true, 0, 5);
  mobs[f].setSize(S.savedSize(url(f), () => standing(g.scene, g.animations).dims) ?? 1);
  const r = mobs[f].roles(); console.log(f, "size", mobs[f].size.toFixed(2), "long", (2 * mobs[f].radius).toFixed(1), r.moves.join(","), "pace", mobs[f].sort.speed.walk?.toFixed(2), "faces", mobs[f].forward.toFixed(2), clipFor("strike", mobs[f].clips.map((c) => c.name)));
}
if (files.length === 5) {
  const long = files.map((f) => 2 * mobs[f].radius);
  check("1. Bosses made at one size stand at their own: Godzilla and Cthulhu far over the T-rex, which stays life size", long[0] > 90 && long[1] > 70 && Math.abs(long[2] - 12) < 3 && long[3] < 12, long.map(Math.round).join(" "));
  check("4. Each walks on its own walk, never the shared made-up one, at the pace of its feet", files.every((f) => mobs[f].roles().moves.includes("walk") && !mobs[f].roles().moves.some((n) => /made_(walk|run)/.test(n)) && mobs[f].sort.speed.walk > 0.2));
  check("4b. Each strikes with its own clip", files.every((f) => !/^made_/.test(clipFor("strike", mobs[f].clips.map((c) => c.name)))));
} else console.log("boss files not on this PC: checks 1 and 4 skipped");
const u = "x/helium_godzilla_v4.glb", dims = () => ({ h: 7, l: 9, w: 4 });
const real = S.savedSize(u, dims); S.saveSize(u, 1); const one = S.savedSize(u, dims); S.forgetSize(u);
check("1b. The slider wins over the real size, 1× too, and Real brings it back; a life-size file is left alone", real > 10 && (one === null || one === 1) && S.savedSize(u, dims) === real && R.realScale("a/godzilla_d02_t1.glb", { h: 53, l: 82, w: 28 }) === 1 && R.realScale("a/cow.glb", dims()) === null);
check("2. A 1,200-block one gets going and turns in under a minute or so", 40 / F.accelOf(F.massOf(600)) < 10 && Math.PI / F.turnRateOf(F.massOf(600)) < 40 && F.accelOf(F.massOf(4)) === 2);

let seed = 3; const rand = () => ((seed = (Math.imul(seed, 1103515245) + 12345) | 0) >>> 8 & 0xffff) / 65536;
const pairs = [["T-rex", 6, 4, "mammoth", 4.2, 3], ["Godzilla", 70, 25, "Cthulhu", 68, 22], ["indominus", 7, 4.5, "T-rex", 6, 4]];
for (const [a, ra, wa, b, rb, wb] of pairs) {
  const d = F.duel(F.makeFighter({ id: a, x: 0, z: 0, r: ra, walk: wa }, rand), F.makeFighter({ id: b, x: 0, z: (ra + rb) * 2.5, r: rb, walk: wb }, rand), { seconds: 180, rand });
  const n = (k) => d.events.filter((e) => e.kind === k).length, first = d.events.find((e) => e.kind === "hit");
  const log = d.events.map((e) => ({ ...e, t: e.time }));
  check(`3. ${a} and ${b}: they close in, trade blows and one falls; no "fighting" before the first blow`, n("hit") > 3 && d.deadAt && first.time > 0.5 && !F.tradingBlows(log, a, b, first.time - 0.1) && F.tradingBlows(log, a, b, first.time + 1) && !F.tradingBlows(log, a, b, d.deadAt + 7), `first blow ${first?.time.toFixed(1)} s, ${n("hit")} hits, ${n("whiff")} misses, dead at ${d.deadAt?.toFixed(1)} s`);
}

/* As the sandbox has them: real bodies, the mouth high up and set back from the belly. */
const body = (id, z) => F.makeFighter({ id, x: 0, z, r: 70, walk: 13 }, rand), g1 = body("g1", 0), g2 = body("g2", 260);
for (const g of [g1, g2]) { g.caps = [[0, 25, 0, 0, 60, 0, 25]]; g.tip = [0, 8]; g.tipY = 95; }
const big = F.duel(g1, g2, { seconds: 180, rand }), bigHits = big.events.filter((e) => e.kind === "hit").length;
check("3b. Two giants whose mouths sit back from their bellies still land blows, more than one to a kill", bigHits > 3 && !!big.deadAt, `${bigHits} hits, dead at ${big.deadAt?.toFixed(0)} s`);

const { separateBodies } = await import(C + "sensesContact.ts");
const w1 = { x: 0, z: 0, r: 70, heading: 0, mass: 1, caps: [[0, 60, 0, 60, 60, 0, 8]] }, w2 = { x: 58, z: 14, r: 70, heading: 0, mass: 1, caps: [[0, 60, 0, 60, 60, 0, 8]] };
separateBodies(w1, w2);
check("3c. Two giants whose wings touch are pushed just clear, not flung past the whole wing", Math.hypot(w2.x - w1.x - 58, w2.z - w1.z - 14) < 4);

const slow = CH.flightOf([1, 0], 3, 1.5), fast = CH.flightOf([1, 0], 9, 7);
check("5. A thrown body turns more the harder it is thrown", CH.turnsOf(fast) > CH.turnsOf(slow), `${CH.turnsOf(slow)} and ${CH.turnsOf(fast)} turns`);
const t = F.makeFighter({ id: "t", x: 0, z: 0, r: 0.5, walk: 2 }), foe = F.makeFighter({ id: "f", x: 50, z: 0, r: 1, walk: 2 });
t.phase = "launched"; t.air = fast; let most = 0, end = 0;
for (let i = 0; i < 400 && t.phase !== "getup"; i++) { const v0 = Math.hypot(t.vx, t.vz); F.stepFight(t, foe, 1 / 60, rand); if (t.phase === "down") { most = Math.max(most, t.tumble); if (v0 > 0.35) end = i; } }
check("5b. It rolls on along the ground while it has speed, then lies on its side", most > Math.PI && t.phase === "getup" && Math.abs(Math.sin(t.tumble) - 1) < 0.3, `rolled to ${most.toFixed(1)} rad`);

const man = new THREE.Group(), part = (name, w, h, y) => { const g = new THREE.Group(); g.name = name; g.position.y = y; g.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, w))); man.add(g); };
part("torso", 0.5, 0.75, 1.1); part("head", 0.5, 0.5, 1.75); part("left leg", 0.25, 0.75, 0.4);
const hill = (x) => (x < 0.4 ? 10 : Math.max(0, 10 - (x - 0.4) * 1.2)), doll = new V.Ragdoll(man, [1, 0], "body", 1.6);
let still = 0; for (let i = 0; i < 1200; i++) { doll.pose(1 / 60, hill(man.position.x), 0, hill); if (i > 900) still = Math.max(still, doll.rollingNow); }
check("5c. A body shot off a hilltop rolls past a full turn down it and comes to rest", doll.rolled > Math.PI * 2 && still < 0.6 && Number.isFinite(man.position.x), `${(doll.rolled / Math.PI / 2).toFixed(1)} turns, ${man.position.x.toFixed(1)} blocks, still ${still.toFixed(2)}`);

if (mobs.helium_trex_v4) {
  const rex = mobs.helium_trex_v4; let shots = 0;
  while (!rex.status.dead && shots < 200) { shots++; rex.hurt(1, undefined, { from: "you", hit: { kind: "hit", from: "you", to: "r", at: [0, 0], gap: 0, damage: 1, knock: 0.4, dir: [1, 0], mass: 70, speed: 4, blocked: false } }); }
  check("6. Even a burst with no gap kills: a T-rex falls to a magazine of 40-damage rounds", shots <= 30, `${shots} rounds`);
}
if (process.argv[2]) await live(process.argv[2].replace(/\/$/, ""));
process.exit(done());

async function live(BASE) {
  const { chromium } = await import("playwright-core"), { readBoard, seedBoard } = await import("./lib/board.mjs");
  const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=", SHOTS = process.env.SHOTS ?? "", errors = [];
  const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
  const dog = setTimeout(() => { console.log("watchdog: 20 minutes"); void browser.close(); process.exit(1); }, 1_200_000);
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("http://127.0.0.1:47821/**", async (route) => {
    try {
      const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } });
      await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
    } catch { await route.abort(); }
  });
  const shot = (n) => SHOTS && page.screenshot({ path: `${SHOTS}/${n}.png`, timeout: 90_000, animations: "disabled", caret: "initial" }).catch((e) => console.log("no picture:", e.message.split("\n")[0]));
  const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
  const take = (n) => ({ name: n, url: H + encodeURIComponent(`models/helium_kaiju_v4/${n}.glb`), ext: "glb" });
  const fps = () => page.evaluate(() => new Promise((ok) => { let n = 0; const t0 = performance.now(); const f = () => { n++; const d = performance.now() - t0; if (d > 5000) ok(Math.round(n / d * 10000) / 10); else requestAnimationFrame(f); }; requestAnimationFrame(f); }));
  await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
  await seedBoard(page, readBoard("pst"));
  await page.evaluate(() => { for (const k of ["polio.sandbox.sizes.v1", "polio.sandbox.v1"]) localStorage.removeItem(k); });
  await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
  /* asked again until it takes: a cold page is not listening yet the first time */
  await page.waitForFunction(() => { if (window.__floatModels?.sandbox) return true; window.__home?.leave?.(); return false; }, null, { timeout: 240_000, polling: 2000 })
    .catch(async (e) => { await shot("stuck"); console.log("the sandbox never came:", errors.slice(0, 3).join(" | "), await page.evaluate(() => [location.href, typeof window.__home, document.body.innerText.slice(0, 300)].join(" · "))); throw e; });
  await page.waitForTimeout(1500);
  let id;
  for (const [i, [a, b]] of [["helium_trex_v4", "helium_mammoth_v6"], ["helium_indominus_rex_v3", "helium_trex_v4"], ["helium_godzilla_v4", "helium_cthulhu_v4"]].entries()) {
    id = await F("sandbox", [take(a), take(b)]);
    await page.waitForFunction((k) => { const s = window.__floatModels.sandboxState(k); return s?.guests.length === 1 && s.mainAt; }, id, { timeout: 300_000, polling: 1000 });
    await page.waitForTimeout(2000);
    const other = (await F("sandboxState", id)).guests[0].id, seen = new Set(), blows = new Set(), t0 = Date.now(); let early = false, rate = 0, s, hit = false;
    await F("matchup", id, ["main"], [other]);
    while (Date.now() - t0 < 200_000) {
      s = await F("fightState", id);
      for (const e of s.events) if (e.kind === "hit") blows.add(JSON.stringify([e.t, e.from, e.at])); /* footsteps push old hits off the list */
      const n = blows.size;
      for (const f of s.fighters) { seen.add(f.phase); if (f.fighting && !n) early = true; if (f.fighting) seen.add("FIGHTING"); }
      if (n && !hit) { hit = true; await shot(`pair${i + 1}`); rate = await fps(); }
      if (s.fighters.some((f) => f.dead)) break;
      await page.waitForTimeout(300);
    }
    check(`L${i + 1}. In the sandbox ${a} and ${b} close in, trade blows, and one dies; "fighting" only once blows land`, blows.size > 1 && s.fighters.some((f) => f.dead) && !early && seen.has("FIGHTING"),
      `${((Date.now() - t0) / 1000).toFixed(0)} s, ${blows.size} hits, long ${s.fighters.map((f) => f.long)}, hp ${s.fighters.map((f) => Math.round(f.hp))}, ${rate} frames/s, ${[...seen].filter(Boolean).join(" ")}`);
  }
  id = await F("sandbox", [take("helium_godzilla_v4"), take("helium_trex_v4")]);
  await page.waitForFunction((k) => window.__floatModels.sandboxState(k)?.guests.length === 1, id, { timeout: 300_000, polling: 1000 });
  await page.waitForTimeout(3000);
  const before = await fps();
  await page.locator('[data-pane-tab="fight"]').last().click({ timeout: 20_000 }).catch((e) => console.log("no fight tab:", e.message.split("\n")[0]));
  await page.locator('[data-fight-giant="main"]').last().click({ timeout: 20_000 }).catch((e) => console.log("no 1,200 button:", e.message.split("\n")[0]));
  await page.waitForTimeout(4000);
  const after = await fps(), g = (await F("fightState", id)).fighters.find((f) => f.id === "main");
  const view = await page.evaluate((k) => { const st = window.__floatModels.smart(k), c = st.camera.position, at = st.whereIs("main"); return { far: Math.hypot(c.x - at[0], c.y - at[1], c.z - at[2]), end: st.camera.far, r: st.mainR * st.sized }; }, id);
  await shot("giant");
  check("L4. A 1,200-block giant stands there, the camera outside it, the frame rate alive", Math.abs(g.long - 1200) < 15 && view.far > view.r && view.end > view.far && after > 20, `${before} then ${after} frames/s, long ${g.long}, camera ${view.far.toFixed(0)} away (sees ${view.end.toFixed(0)})`);
  check("L5. No page errors", !errors.length, errors.slice(0, 3).join(" | "));
  clearTimeout(dog); await browser.close();
}
