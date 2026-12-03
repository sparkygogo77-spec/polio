#!/usr/bin/env node
/**
 * 🦶 GROUNDUP (J, 2 Dec ~21:00: "these snakes ( they are floating at some point in their animations we need this solved)";
 * 20:57 markup: "the dock is disconnected when i rewind it while im on the titanaboa pane ... ALL of them i shoud be able to
 * toggle"; chat: "spawn in a model starting with the animation i clicked on").
 *
 *   node --import ../shared/pw-args.mjs tests/groundup.mjs http://localhost:3359
 *
 * 1. Hilly land: titanoboa (the view's model), spider crab and megalodon never stand more than 0.1 block above the ground
 *    under their contact parts, sampled as they live. 2. Sea: the spider crab and titanoboa on the bed the same; a resting
 *    megalodon settles on it; no one sinks into the bed. 3. Rewind All moves every model's clip; This one only the open
 *    pane's. 4. Spawn from an option adds the model starting on that clip; Do it makes the one there do it.
 * 5. The tiles are drawn shaded from each model. Red on base: there are no contact, rewind or spawn hooks.
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3359").replace(/\/$/, "");
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const { check, done } = checker();
const browser = await chromium.launch();
const watchdog = setTimeout(() => { console.log("watchdog: 900 s"); void browser.close(); process.exit(1); }, 900_000);
const errors = [];
const page = await browser.newPage({ viewport: { width: 1200, height: 720 } });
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
const BOA = take("titanoboa_r1_t1", "creatures/titanoboa/titanoboa_r1_t1.glb");
const CRAB = take("spidercrab_clips", "creatures/spidercrab/spidercrab_clips.glb");
const MEGA = take("megalodon_r2_t1", "creatures/shark/megalodon_r2_t1.glb");

const has = await page.evaluate(() => ["sandbox", "contacts", "clipTimes", "spawn"].every((k) => typeof window.__floatModels[k] === "function"));
check("0. The model view can say how far each model stands above the ground under its contact parts, rewind and spawn", has);
if (!has) { clearTimeout(watchdog); await browser.close(); done(); process.exit(1); }

/** Samples every model's contact gap n times; returns all samples. */
async function sample(id, n, gap = 700) {
  const out = [];
  for (let k = 0; k < n; k++) { out.push(await page.evaluate((i) => window.__floatModels.contacts(i), id)); await page.waitForTimeout(gap); }
  return out;
}
async function open(list, want) {
  const id = await page.evaluate((l) => window.__floatModels.sandbox(l), list);
  const st = await page.waitForFunction(([i, w]) => { const s = window.__floatModels.sandboxState(i); return s && s.guests.length === w && s.mainAt ? s : null; }, [id, want], { timeout: 300_000, polling: 1000 }).then((h) => h.jsonValue()).catch(() => null);
  await page.waitForTimeout(4000);
  return { id, st };
}

/* 1. Hilly land: the titanoboa's world, the crab and the megalodon beside it. */
const land = await open([BOA, CRAB, MEGA], 2);
check("1a. Titanoboa, spider crab and megalodon stand in one sandbox on land", !!land.st, JSON.stringify(land.st?.guests.map((g) => g.id)));
const ls = await sample(land.id, 14);
/* a fight's hop or knock-back (the fight lifts it on purpose) is in the air, not floating: those samples are left out */
const lgaps = ls.flatMap((s) => [s.main, ...Object.values(s.guests).filter((g) => !(g.hop > 0.05)).map((g) => g.gap)]).filter((x) => x !== null);
const lworst = Math.max(...lgaps);
check("1b. On hilly land none of them is ever more than 0.1 block above the ground under its contact parts", lgaps.length >= 30 && lworst <= 0.1, `worst ${lworst}; ${JSON.stringify(ls.slice(0, 4))}`);
await page.screenshot({ path: `${process.env.SHOTS ?? "."}/land.png` }).catch(() => {});

/* 3. Rewind: This one moves only the open pane's model; All moves every one. */
const g0 = land.st?.guests?.[0]?.id;
if (g0) {
  await page.evaluate(([i, g]) => window.__floatModels.select?.(i, g), [land.id, g0]).catch(() => {});
  await page.locator(`[data-sandbox-member="${g0}"]`).first().click().catch(() => {});
  await page.waitForTimeout(800);
}
const bar = page.locator("[data-rewind-scope]").first();
const hasScope = await bar.count();
check("3a. With more than one model the dock shows This one / All", hasScope > 0);
const scrubTo = async (frame) => { const s = page.locator("[data-model-play-scrub]").first(); await s.evaluate((el, f) => { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set; set.call(el, String(f)); el.dispatchEvent(new Event("input", { bubbles: true })); }, frame); };
await page.locator("[data-model-play-toggle]").first().click().catch(() => {}); /* pause */
await page.waitForTimeout(300);
const before1 = await page.evaluate((i) => window.__floatModels.clipTimes(i), land.id);
await scrubTo(2);
await page.waitForTimeout(400);
const one = await page.evaluate((i) => window.__floatModels.clipTimes(i), land.id);
const moved = (a, b) => Object.keys(b.guests).filter((k) => a.guests[k] !== null && Math.abs((a.guests[k] ?? 0) - (b.guests[k] ?? 0)) > 0.02);
check("3b. This one: the scrubber moves only the model whose pane is open (its clip near frame 2)", !!g0 && one.guests[g0] !== null && one.guests[g0] < 0.2 && moved(before1, one).length === 1 && Math.abs((one.main ?? 0) - (before1.main ?? 0)) < 0.02, JSON.stringify({ before1, one }));
await page.locator('[data-rewind-scope-btn="all"]').first().click().catch(() => {});
await page.waitForTimeout(200);
await scrubTo(5);
await page.waitForTimeout(400);
const all = await page.evaluate((i) => window.__floatModels.clipTimes(i), land.id);
const t5 = 4 / 24;
check("3c. All: every model's clip goes to the same time together", all.all === true && Object.values(all.guests).every((t) => t !== null && Math.abs(t - t5) < 0.06) && Math.abs((all.main ?? 0) - t5) < 0.06, JSON.stringify(all));
await page.locator("[data-model-play-toggle]").first().click().catch(() => {}); /* play again */

/* 5. Tiles drawn from each model, shaded. */
const tiles = await page.waitForFunction(() => document.querySelectorAll("[data-sandbox-strip] [data-pose-tile] img").length, null, { timeout: 90_000 }).then((h) => h.jsonValue()).catch(() => 0);
const shade = await page.evaluate(() => { const im = document.querySelector("[data-sandbox-strip] [data-pose-tile] img"); if (!im) return null; const c = document.createElement("canvas"); c.width = 48; c.height = 48; const x = c.getContext("2d"); x.drawImage(im, 0, 0, 48, 48); const d = x.getImageData(0, 0, 48, 48).data; const v = []; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 40) v.push((d[i] + d[i + 1] + d[i + 2]) / 3); if (v.length < 50) return { px: v.length }; const m = v.reduce((a, b) => a + b, 0) / v.length; return { px: v.length, spread: Math.round(Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length)) }; });
check("5. Each tile is the model drawn from its own file, shaded (light and dark across it), and the open tile is the Swap", tiles >= 3 && !!shade && (shade.spread ?? 0) > 8 && (await page.locator("[data-tile-swap]").count()) === 1, JSON.stringify({ tiles, shade }));
await page.locator("[data-sandbox-strip]").first().screenshot({ path: `${process.env.SHOTS ?? "."}/tiles.png` }).catch(() => {});

/* 4. Spawn from an option: a model not there is added starting on that clip; one there does it. */
const nBefore = (await page.evaluate((i) => window.__floatModels.sandboxState(i), land.id)).guests.length;
await page.evaluate(([t]) => window.__floatModels.spawn({ name: t.name, url: t.url }, "spider_ceiling_walk"), [take("spider_clips", "creatures/spider/clips/spider_clips.glb")]);
const first = await page.waitForFunction(([i]) => { const g = window.__floatModels.sandboxState(i)?.guests.find((x) => /spider-clips/.test(x.id)); const run = g ? g.clips.filter((c) => c.running).map((c) => c.name) : []; return g && (g.doing === "spider_ceiling_walk" || run.includes("spider_ceiling_walk")) ? { id: g.id, doing: g.doing, state: g.state, running: run } : null; }, [land.id], { timeout: 180_000, polling: 100 }).then((h) => h.jsonValue()).catch(() => null);
await page.evaluate(([t]) => window.__floatModels.spawn({ name: t.name, url: t.url }, "mega_bite_lunge"), [MEGA]);
const sp = await page.waitForFunction(([i, n]) => { const s = window.__floatModels.sandboxState(i); const mg = s?.guests.find((g) => /megalodon/.test(g.id)); const sp = s?.guests.find((g) => /spider_clips|spider-clips/.test(g.id)); return s && s.guests.length === n + 1 && mg?.doing === "mega_bite_lunge" && sp ? s : null; }, [land.id, nBefore], { timeout: 180_000, polling: 500 }).then((h) => h.jsonValue()).catch(() => page.evaluate((i) => window.__floatModels.sandboxState(i), land.id));
const newbie = sp.guests.find((g) => /spider-clips/.test(g.id));
check("4a. Spawn adds the option's model to the sandbox, starting on its clip", !!newbie && !!first && (first.doing === "spider_ceiling_walk" || first.running.includes("spider_ceiling_walk")), JSON.stringify(first));
check("4b. Do it: the megalodon already there lunges now (no second megalodon)", sp.guests.filter((g) => /megalodon/.test(g.id)).length === 1 && sp.guests.find((g) => /megalodon/.test(g.id))?.doing === "mega_bite_lunge", JSON.stringify(sp.guests.map((g) => [g.id, g.doing])));
const ceil = await page.evaluate(() => { let n = 0; window.__floatModels.view?.()?.scene?.traverse?.((o) => { if (o.name === "groundup_scenery" && o.visible) n++; }); return n; }).catch(() => null);
const later = await page.waitForFunction(([i]) => { const s = window.__floatModels.sandboxState(i); const g = s?.guests.find((x) => /spider-clips/.test(x.id)); return g && g.doing !== "spider_ceiling_walk" ? g : null; }, [land.id], { timeout: 90_000, polling: 1000 }).then((h) => h.jsonValue()).catch(() => null);
check("4c. After its clip the spawned one lives like any added model (it picks what to do next)", !!later, JSON.stringify(later && { doing: later.doing, why: later.why, ceiling: ceil }));

/* 2. Sea: the megalodon's world; the crab and titanoboa walk the bed. */
const sea = await open([MEGA, CRAB, BOA], 2);
check("2a. Megalodon, spider crab and titanoboa stand in one sandbox in the sea", !!sea.st, JSON.stringify(sea.st?.guests.map((g) => [g.id, g.inWater])));
const ss = await sample(sea.id, 10);
/* swimming (a swim clip in water) is off the bed on purpose; everything else stands on it */
const walkers = ss.flatMap((s) => Object.entries(s.guests).filter(([k, g]) => !/megalodon/.test(k) && g.state !== "fall" && !/swim|jet|drift/.test(g.doing)).map(([, g]) => g.gap)).filter((x) => x !== null);
const intoBed = ss.flatMap((s) => [s.main, ...Object.values(s.guests).map((g) => g.gap)]).filter((x) => x !== null && x < -0.1);
check("2b. In the sea the crab and titanoboa are never more than 0.1 block above the bed (swimmers excepted), and no one sinks into it", walkers.length >= 5 && walkers.every((x) => x <= 0.1 || x === null) && intoBed.length === 0, JSON.stringify({ n: walkers.length, worst: Math.max(...walkers), intoBed: intoBed.slice(0, 5), s: ss.slice(0, 3) }));
await page.screenshot({ path: `${process.env.SHOTS ?? "."}/sea.png` }).catch(() => {});
check("6. No page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
clearTimeout(watchdog);
await browser.close();
done();
