#!/usr/bin/env node
/**
 * 🐊 CROCWALK (J, 3 Dec ~04:20: "my croc starts flying for some reason when i pause? its not moving to my thing, all the
 * models should be checked").
 *
 *   node --import ../shared/pw-args.mjs tests/crocwalk-live.mjs http://localhost:3393 [only-species]
 *
 * For every creature the sandbox offers (croc, titanoboa, spider, spider crab, mammoth, orangutan, megalodon, kraken), as
 * the sandbox's own model at size 1 and size 3:
 *  A. Paused, it stays where it stood: its root never climbs off the ground (base: a long body bent over the land was
 *     bent again every paused frame and the ground step lifted it higher and higher).
 *  B. Sent somewhere while paused, it goes (the send plays the clock again), stops on the spot, on the ground, facing
 *     the way it walked, and stays there a moment.
 * Prints one line per model and size (the handover's table).
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3393").replace(/\/$/, "");
const ONLY = process.argv[3] ?? "";
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const { check, done } = checker();
const browser = await chromium.launch();
const watchdog = setTimeout(() => { console.log("watchdog: 2400 s"); void browser.close(); process.exit(1); }, 2_400_000);
const errors = [];
const page = await browser.newPage({ viewport: { width: 1000, height: 640 } });
page.on("pageerror", (e) => errors.push(e.message));
await page.route("http://127.0.0.1:47821/**", async (route) => {
  try {
    const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await seedBoard(page, readBoard("pst"));
await page.evaluate(() => { try { for (const k of ["polio.sandbox.sizes.v1", "polio.sandbox.v1"]) localStorage.removeItem(k); } catch { /* fresh */ } });
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
await page.evaluate(() => window.__home?.leave?.());
await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 300_000 });
await page.waitForTimeout(1500);

const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const finish = async () => { clearTimeout(watchdog); await browser.close(); process.exit(done()); };
const ok = await page.evaluate(() => ["sandbox", "standing", "pause", "ping", "sightSize", "contacts"].every((k) => typeof window.__floatModels[k] === "function"));
check("0. The sandbox can say how high each model stands, pause, send and size (hooks)", ok);
if (!ok) await finish();

const MODELS = [
  ["croc", "creatures/croc/croc_r1_t1.glb"],
  ["titanoboa", "creatures/titanoboa/titanoboa_r1_t1.glb"],
  ["spider", "creatures/spider/orb/spider_orb.glb"],
  ["spidercrab", "creatures/spidercrab/crab2_spidercrab.glb"],
  ["mammoth", "creatures/mammoth/mammoth_r3_t6_adolescent.glb"],
  ["orangutan", "creatures/orangutan/orangutan_t1.glb"],
  ["megalodon", "creatures/shark/megalodon_r3_t1.glb"],
  ["kraken", "creatures/kraken/kraken_t6.glb"],
].filter(([n]) => !ONLY || n === ONLY);
const rows = [];
const turn = (a, b) => { let d = (a - b) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return Math.abs(d); };

for (const [species, path] of MODELS) {
  const name = path.split("/").pop().replace(/\.glb$/, "");
  for (const size of [1, 3]) {
    const tag = `${species} ${size}x`;
    const row = { tag, pause: "-", walk: "-", note: "" };
    rows.push(row);
    const id = await F("sandbox", [{ name, url: H + encodeURIComponent(path), ext: "glb" }]);
    const st = await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.mainAt && window.__floatModels.standing(i) ? s : null; }, id, { timeout: 300_000, polling: 1000 }).then((h) => h.jsonValue()).catch(() => null);
    if (!st) { row.note = "did not open"; check(`${tag}: opens in the sandbox`, false); continue; }
    await F("pause", id, false);
    await F("sightSize", id, "main", size);
    await page.waitForTimeout(3000);

    /* A. Pause: the root stays at the height it had. */
    await F("pause", id, true);
    await page.waitForTimeout(400);
    const s0 = await F("standing", id);
    const overs = [];
    for (let k = 0; k < 8; k++) { await page.waitForTimeout(500); overs.push((await F("standing", id)).main.over); }
    const climb = Math.max(...overs.map((o) => (o ?? 0) - (s0.main.over ?? 0)));
    row.pause = `climbed ${climb.toFixed(2)}`;
    check(`A. ${tag}: paused, it stays on the ground (its root climbs no more than 0.05)`, climb <= 0.05, `start ${s0.main.over}; ${overs.join(" ")}`);

    /* B. Send it ~7 blocks (x size) away while paused: it goes, stops there, on the ground, facing its way, and stays. */
    const [x0, z0] = s0.main.at, dist = 7 * Math.sqrt(size);
    const w = await F("world", id);
    let tx = x0 + dist, tz = z0;
    const b = w?.bounds;
    if (b && (tx > b.max[0] - 2)) tx = x0 - dist;
    const sent = await F("ping", id, "main", tx, tz);
    const t0 = Date.now();
    let arrived = null, last = null, trail = [];
    while (Date.now() - t0 < 90_000) {
      await page.waitForTimeout(700);
      last = await F("standing", id);
      if (!trail.length || Math.hypot(last.main.at[0] - trail.at(-1)[0], last.main.at[1] - trail.at(-1)[1]) > 0.05) trail.push(last.main.at);
      const d = Math.hypot(last.main.at[0] - tx, last.main.at[1] - tz);
      if (d < 1.6 && last.main.state === "rest") { arrived = { ...last.main, d, after: Math.round((Date.now() - t0) / 100) / 10 }; break; }
    }
    const gap = (await F("contacts", id))?.main;
    await page.waitForTimeout(2500);
    const later = await F("standing", id);
    const stayed = later ? Math.hypot(later.main.at[0] - tx, later.main.at[1] - tz) : 99;
    /* the way it walked at the end: from where it was a block or more back along its trail to where it stopped */
    const back = [...trail].reverse().find((p) => arrived && Math.hypot(p[0] - arrived.at[0], p[1] - arrived.at[1]) >= 1) ?? [x0, z0];
    const facing = arrived ? turn(arrived.heading, Math.atan2(arrived.at[0] - back[0], arrived.at[1] - back[1])) : 9;
    row.walk = arrived ? `arrived ${arrived.d.toFixed(2)} off in ${arrived.after}s, facing ${facing.toFixed(2)} rad off, gap ${gap}, ${stayed.toFixed(2)} off 2.5 s later` : `not there: at ${JSON.stringify(last?.main.at)} (${last?.main.state}), target ${[tx, tz].map((v) => v.toFixed(1))}, paused ${last?.paused}, sent ${sent}`;
    check(`B1. ${tag}: sent while paused, it walks there and stops on the spot`, !!arrived, row.walk);
    check(`B2. ${tag}: there, it stands on the ground (gap within 0.1; a swimmer only out of the bed) facing the way it walked (within 0.6 rad)`, !!arrived && gap !== null && gap >= -0.1 && (gap <= 0.1 || last.swims) && facing <= 0.6, row.walk);
    check(`B3. ${tag}: it stays on the spot a moment after (within 1.6)`, !!arrived && stayed <= 1.6, row.walk);
  }
}
console.log("\n| Model | Paused | Sent there |\n|---|---|---|");
for (const r of rows) console.log(`| ${r.tag} | ${r.pause} | ${r.walk}${r.note ? ` (${r.note})` : ""} |`);
check("Z. No page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await finish();
