#!/usr/bin/env node
/**
 * 🌊 SIMVIEW2 step 0 in a real Builder with the real Helper (J, 2 Dec ~01:00: "each round just put all of the models
 * into the same sandbox and make me pick and attach prompts to them in the simulation there"; "EVERY MODEL NEEDS A
 * BEHAVIOUR PANE AND I CAN PUT ANY MODEL"; 01:09: "keep the same sandbox and literally just swap the spiders out").
 * A crab opens with a shark and the spider standing beside it in ONE world; none stands inside another as they live;
 * each has its own pane (a click on its chip opens it, with Pick / Bad attempt and a words box); a guest sent to a spot
 * on the ground closes in on it; a guest swapped for another take keeps its place; Remove takes it out.
 *
 *   node --import ../shared/pw-args.mjs tests/simview2-live.mjs http://localhost:3339
 *
 * Red on base: there is no sandbox (the hook has no `sandbox`), so a round's takes open side by side, each alone.
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3339").replace(/\/$/, "");
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const SHOTS = process.env.SHOTS ?? "";
const { check, done } = checker();
const browser = await chromium.launch();
const watchdog = setTimeout(() => { console.log("watchdog: 600 s"); void browser.close(); process.exit(1); }, 600_000);
const errors = [];
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
page.on("pageerror", (e) => errors.push(e.message));
await page.route("http://127.0.0.1:47821/**", async (route) => {
  try {
    const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await seedBoard(page, readBoard("pst"));
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
await page.evaluate(() => window.__home?.leave?.());
await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 300_000 });
await page.waitForTimeout(1500);

const take = (name, path) => ({ name, url: H + encodeURIComponent(path), ext: "glb" });
const CRAB = take("crab3r2_stilt", "creatures/spidercrab/takes_r3/crab3r2_stilt.glb");
const SHARK = take("megalodon_r2_t1", "creatures/shark/megalodon_r2_t1.glb");
const SPIDER = take("spider_clips", "creatures/spider/clips/spider_clips.glb");
const CRAB2 = take("crab3_reef", "creatures/spidercrab/takes_r3/crab3_reef.glb");

const has = await page.evaluate(() => typeof window.__floatModels.sandbox === "function");
check("1. The model view opens a sandbox (several models in one world)", has);
if (!has) { console.log(JSON.stringify({ errors })); clearTimeout(watchdog); await browser.close(); done(); process.exit(1); }
const id = await page.evaluate((l) => window.__floatModels.sandbox(l), [CRAB, SHARK, SPIDER]);
const st0 = await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.guests.length === 2 && s.mainAt ? s : null; }, id, { timeout: 300_000, polling: 1000 }).then((h) => h.jsonValue()).catch(() => null);
check("2. The crab opens with the shark and the spider standing in its world, each alive with its clips", !!st0 && st0.guests.every((g) => g.clips.length > 0), JSON.stringify(st0 && { mainAt: st0.mainAt, mainRadius: st0.mainRadius, guests: st0.guests.map((g) => ({ id: g.id, at: g.at, r: g.radius, state: g.state, doing: g.doing, clips: g.clips.length })) }));
if (SHOTS) await page.screenshot({ path: `${SHOTS}/sandbox.png` });

/* 3. Over 6 s of living, no two stand inside each other. */
let worst = Infinity, samples = 0, moved = 0;
const first = st0 ? Object.fromEntries(st0.guests.map((g) => [g.id, g.at])) : {};
for (let k = 0; k < 12 && st0; k++) {
  const s = await page.evaluate((i) => window.__floatModels.sandboxState(i), id);
  const bodies = [{ x: s.mainAt[0], z: s.mainAt[2], r: s.mainRadius }, ...s.guests.map((g) => ({ x: g.at[0], z: g.at[2], r: g.radius }))];
  for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) worst = Math.min(worst, Math.hypot(bodies[i].x - bodies[j].x, bodies[i].z - bodies[j].z) - bodies[i].r - bodies[j].r);
  samples++;
  if (k === 11) moved = s.guests.filter((g) => first[g.id] && Math.hypot(g.at[0] - first[g.id][0], g.at[2] - first[g.id][2]) > 0.2 || g.state !== "rest").length;
  await page.waitForTimeout(500);
}
check("3. As they live, none stands inside another (worst gap over 6 s ≥ -0.1 blocks)", samples > 0 && worst >= -0.1, `worst ${worst.toFixed(2)} over ${samples} samples`);

/* 4. Every model has its own pane: the strip lists all three; a guest's chip opens its pane with the verdict row and the words box. */
const strip = await page.locator(`[data-float-model="${id}"] [data-sandbox-strip]`).getAttribute("data-sandbox-strip").catch(() => null);
const spiderId = st0?.guests.find((g) => /spider_clips/.test(g.id))?.id ?? st0?.guests[1]?.id;
await page.locator(`[data-float-model="${id}"] [data-sandbox-member="${spiderId}"]`).click({ timeout: 10_000 }).catch(() => {});
const paneFor = await page.waitForFunction((a) => document.querySelector(`[data-float-model="${a.id}"] [data-pane-for="${a.g}"] [data-guest-pane] [data-sandbox-prompt]`) ? true : null, { id, g: spiderId }, { timeout: 10_000 }).then(() => true).catch(() => false);
const guestClips = await page.locator(`[data-float-model="${id}"] [data-guest-clips]`).getAttribute("data-guest-clips").catch(() => null);
check("4. Every model has a pane: the strip shows all three; the spider's chip opens its own pane with a words box and its clips", strip === "3" && paneFor && Number(guestClips) > 0, JSON.stringify({ strip, paneFor, guestClips }));
if (SHOTS) await page.screenshot({ path: `${SHOTS}/guest-pane.png` });

/* 5. Sent to a spot on the ground, the spider closes in on it. */
const g0 = (await page.evaluate((i) => window.__floatModels.sandboxState(i), id)).guests.find((g) => g.id === spiderId);
/* Out to open ground (away from the first model, so no one stands in the way). */
const away = Math.sign(g0.at[0] - (st0?.mainAt?.[0] ?? 0)) || 1;
const goal = [g0.at[0] + away * 12, g0.at[2] + 6];
const sent = await page.evaluate((a) => window.__floatModels.walkTo(a.id, a.g, a.x, a.z), { id, g: spiderId, x: goal[0], z: goal[1] });
await page.waitForTimeout(6000);
const g1 = (await page.evaluate((i) => window.__floatModels.sandboxState(i), id)).guests.find((g) => g.id === spiderId);
const d0 = Math.hypot(g0.at[0] - goal[0], g0.at[2] - goal[1]), d1 = Math.hypot(g1.at[0] - goal[0], g1.at[2] - goal[1]);
check("5. A guest sent to a spot on the ground closes in on it", sent && d1 < d0 - 1, JSON.stringify({ sent, d0: +d0.toFixed(2), d1: +d1.toFixed(2), state: g1.state, doing: g1.doing }));

/* 6. Swapped for another take, a guest keeps its place in the same sandbox. */
const crabGuest = await page.evaluate((a) => window.__floatModels.sandboxAdd(a), { name: CRAB2.name, url: CRAB2.url });
const before = await page.waitForFunction((a) => window.__floatModels.sandboxState(a.id)?.guests.find((g) => g.id === a.g) ?? null, { id, g: crabGuest }, { timeout: 120_000, polling: 500 }).then((h) => h.jsonValue()).catch(() => null);
const at0 = before ? (await page.evaluate((a) => window.__floatModels.sandboxState(a.id).guests.find((g) => g.id === a.g), { id, g: crabGuest })).at : null;
await page.evaluate((a) => window.__floatModels.sandboxSwap(a.g, { name: a.name, url: a.url }), { g: crabGuest, name: CRAB.name, url: CRAB.url });
const after = await page.waitForFunction((a) => { const g = window.__floatModels.sandboxState(a.id)?.guests.find((x) => x.id === a.g); return g && g.name === a.name ? g : null; }, { id, g: crabGuest, name: CRAB.name }, { timeout: 120_000, polling: 300 }).then((h) => h.jsonValue()).catch(() => null);
check("6. A guest swapped for another take keeps its place (same sandbox, no new view)", !!at0 && !!after && Math.hypot(after.at[0] - at0[0], after.at[2] - at0[2]) < 2.5, JSON.stringify({ at0, after: after && { at: after.at, name: after.name } }));

/* 7. Remove takes it out; the view stays the same one. */
await page.evaluate((g) => window.__floatModels.sandboxRemove(g), crabGuest);
const gone = await page.waitForFunction((a) => { const s = window.__floatModels.sandboxState(a.id); return s && !s.guests.some((g) => g.id === a.g) ? s.guests.length : null; }, { id, g: crabGuest }, { timeout: 20_000 }).then((h) => h.jsonValue()).catch(() => null);
const views = await page.evaluate(() => window.__floatModels.list().length);
check("7. Remove takes a guest out of the sandbox", gone === 2, JSON.stringify({ gone, views }));

/* 9. The Creatures room's statuses in the pane: mood buttons on the spider's grid; five hits kill it (its death clip), Revive brings it back. */
await page.locator(`[data-float-model="${id}"] [data-sandbox-member="${spiderId}"]`).click({ timeout: 10_000 }).catch(() => {});
await page.locator(`[data-float-model="${id}"] [data-status-grid="${spiderId}"] [data-status-mood="enraged"]`).click({ timeout: 10_000 }).catch(() => {});
const moodNow = await page.evaluate((a) => window.__floatModels.status(a.id, a.g)?.mood, { id, g: spiderId });
for (let k = 0; k < 5; k++) { await page.locator(`[data-float-model="${id}"] [data-status-grid="${spiderId}"] [data-status-hurt]`).click({ timeout: 5_000 }).catch(() => page.evaluate((a) => window.__floatModels.hurtMember(a.id, a.g), { id, g: spiderId })); await page.waitForTimeout(150); }
const dead = await page.evaluate((a) => { const s = window.__floatModels.sandboxState(a.id).guests.find((g) => g.id === a.g); return { status: s.status, state: s.state, doing: s.doing, at: s.at }; }, { id, g: spiderId });
await page.waitForTimeout(1500);
const still = await page.evaluate((a) => window.__floatModels.sandboxState(a.id).guests.find((g) => g.id === a.g).at, { id, g: spiderId });
await page.evaluate((a) => window.__floatModels.revive(a.id, a.g), { id, g: spiderId });
const back = await page.evaluate((a) => window.__floatModels.status(a.id, a.g), { id, g: spiderId });
check("9. Statuses: Enraged from its grid; five hits kill it (death clip, it lies still); Revive brings it back", moodNow === "enraged" && dead.status.dead && dead.state === "dead" && /death|dies|dead|dying/i.test(dead.doing) && Math.hypot(still[0] - dead.at[0], still[2] - dead.at[2]) < 1.5 && back && !back.dead && back.hp === back.maxHp, JSON.stringify({ moodNow, dead, still, back }));
const mainMood = await page.evaluate((i) => { window.__floatModels.mood(i, "main", "hunting"); return window.__floatModels.status(i, "main"); }, id);
check("10. The first model has the same statuses (mood set, health shown)", mainMood?.mood === "hunting" && mainMood.hp > 0, JSON.stringify(mainMood));

/* 11. World size: a bigger area is built round the view. */
const small = await page.evaluate((i) => ({ r: window.__floatModels.worldSize(i), chunks: window.__floatModels.gen(i)?.chunks }), id);
const big = await page.evaluate((i) => { window.__floatModels.worldSize(i, 4); return { r: window.__floatModels.worldSize(i), chunks: window.__floatModels.gen(i)?.chunks }; }, id);
check("11. World size: set to 4 chunks out, 81 chunks are built round the view (was 25)", small.r === 2 && big.r === 4 && big.chunks >= 81, JSON.stringify({ small, big }));

const eng = await page.evaluate((i) => window.__floatModels.engine(i), id);
console.log(JSON.stringify({ cost: eng, moved, errors: errors.slice(0, 5) }));
check("8. No page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
clearTimeout(watchdog);
await browser.close();
done();
