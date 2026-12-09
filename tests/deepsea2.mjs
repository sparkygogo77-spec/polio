#!/usr/bin/env node
/**
 * 🌊 DEEPSEA2 (J, 9 Dec: "find some deep dark see mods and import to simulator to present what itd look like for a
 * proper generated sea so we can have our giant mobs"): the deep dark sea's four takes.
 *   Part 1 (no server): each take is the same from the same seed, at least 80 blocks deep with a deeper trench, a shelf
 *   with kelp, and its own mark (A sculk + vents + tube worms, B magma + lava, C glowing coral, D wrecks + whale bones).
 *   Part 2 (a URL given): the giant kraken's sandbox, "Load place" → each take: it loads, the kraken is deep down, its
 *   glowing blocks are drawn unlit, on the floor the water is near black, "Clear water" lifts the murk. Pictures of each:
 *   as it starts, on the floor, and cleared (SHOTS folder).
 *
 *   node tests/deepsea2.mjs
 *   SHOTS=<folder> node --import ../shared/pw-args.mjs tests/deepsea2.mjs http://localhost:3724
 *
 * Red on base: deepsea.ts does not exist, and Load place has no deep sea.
 */
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
const load = async (p) => { try { return await import(p); } catch (e) { return { __err: e.message }; } };
const D = await load("../src/features/creatures/deepsea.ts");
check("1. The deep sea generator is there", typeof D.generateDeepSea === "function", D.__err ?? "");
if (D.__err) process.exit(done());

const count = (p, re) => { let n = 0; const ids = new Set(p.palette.map((nm, i) => (re.test(nm) ? i : -1)).filter((i) => i >= 0)); for (const c of p.cells) if (ids.has(c)) n++; return n; };
const MARK = { a: [/sculk$/, /magma_block/, /red_wool/, /bone_block/], b: [/magma_block/, /:lava$/, /basalt/], c: [/froglight|sea_lantern|shroomlight/, /prismarine/, /sea_pickle/], d: [/spruce_planks/, /bone_block/, /sea_lantern/] };
const made = {};
for (const t of D.DEEP_TAKES) {
  const p = D.generateDeepSea("18", t, 128), q = D.generateDeepSea("18", t, 128);
  made[t] = p;
  check(`2${t}. ${D.TAKES[t].name}: same seed, same blocks`, p.cells.length === q.cells.length && p.cells.every((c, i) => p.palette[c] === q.palette[q.cells[i]]));
  check(`3${t}. ${D.TAKES[t].name}: at least 80 deep at its deepest, a shelf with kelp`, p.deepest >= 80 && count(p, /kelp/) > 100, `deepest ${p.deepest}, kelp ${count(p, /kelp/)}`);
  const marks = MARK[t].map((re) => [re.source, count(p, re)]);
  check(`4${t}. ${D.TAKES[t].name}: its own floor (${MARK[t].map((r) => r.source).join(", ")})`, marks.every(([, n]) => n > 0), marks.map(([s, n]) => `${s} ${n}`).join(", "));
  check(`5${t}. ${D.TAKES[t].name}: who lives here (${D.TAKES[t].mobs.join(", ")}) start over deep water`, p.mobs.length === D.TAKES[t].mobs.length);
}
check("6. Glowing blocks are told apart (magma, froglights, sea pickles yes; stone, water no)", ["minecraft:magma_block", "minecraft:verdant_froglight", "minecraft:sea_pickle", "minecraft:lava"].every((n) => D.GLOW.test(n)) && !["minecraft:stone", "minecraft:water", "minecraft:sculk"].some((n) => D.GLOW.test(n)));
check("7. Another seed, another floor", D.generateDeepSea("19", "a", 128).cells.some((c, i, a) => a.length !== made.a.cells.length || made.a.palette[made.a.cells[i]] !== D.generateDeepSea("19", "a", 128).palette[c]));

const BASE = process.argv[2]?.replace(/\/$/, "");
if (!BASE) process.exit(done());

const { chromium } = await import("playwright-core");
const { readBoard, seedBoard } = await import("./lib/board.mjs");
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const SHOTS = process.env.SHOTS ?? "";
const browser = await chromium.launch();
const watchdog = setTimeout(() => { console.log("watchdog: 900 s"); void browser.close(); process.exit(1); }, 900_000);
const errors = [];
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
page.on("pageerror", (e) => errors.push(e.message));
await page.route("http://127.0.0.1:47821/**", async (route) => {
  try {
    const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await seedBoard(page, readBoard("pst"));
await page.evaluate(() => { try { localStorage.removeItem("polio.sandbox.v1"); localStorage.removeItem("polio.sandbox.seed.v1"); } catch { /* fresh */ } });
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
await page.evaluate(() => window.__home?.leave?.());
await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 300_000 });
await page.waitForTimeout(1500);
const KRAKEN = { name: "kraken_a100", url: H + encodeURIComponent("creatures/kraken/kraken_a100.glb"), ext: "glb" };
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const id = await F("sandbox", [KRAKEN]);
const st0 = await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.mainAt ? s : null; }, id, { timeout: 300_000, polling: 1000 }).then((h) => h.jsonValue()).catch(() => null);
check("8. The giant kraken's sandbox opens", !!st0);
const sel = await page.waitForSelector("[data-place-select]", { timeout: 120_000 }).catch(() => null);
const opts = sel ? await sel.evaluate((s) => [...s.querySelectorAll("[data-place-deepsea] option")].map((o) => o.value)) : [];
check("9. Load place has the deep dark sea's four takes", ["a", "b", "c", "d"].every((t) => opts.includes(`deepsea-${t}`)), opts.join(","));
const shot = async (name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, timeout: 90_000, animations: "disabled", caret: "initial" }).catch((e) => console.log("picture not taken:", e.message.split("\n")[0])); };
const xyz = (v) => (Array.isArray(v) ? v : v ? [v.x, v.y, v.z] : null);
for (const o of opts) {
  const t = o.slice(-1);
  await page.selectOption("[data-place-select]", o);
  const ps = await page.waitForFunction(([i, want]) => { const s = window.__floatModels.place(i); return s && s.id.endsWith(`:${want}`) ? s : null; }, [id, o], { timeout: 90_000, polling: 300 }).then((h) => h.jsonValue()).catch(() => null);
  await page.waitForTimeout(3000);
  const now = await F("place", id);
  const note = await page.$eval("[data-place-note]", (e) => e.textContent).catch(() => "");
  /* where the take's first creature starts (the generator's own spot, at the size the note gives) */
  const size = Number(/(d+) x d+ blocks/.exec(note ?? "")?.[1] ?? 128);
  const m0 = D.generateDeepSea("18", t, size).mobs[0];
  const at = [m0.x, 0, m0.z];
  const g0 = (await F("place", id, at[0], at[2]))?.ground ?? 0;
  const kr = xyz((await F("sandboxState", id))?.mainAt);
  console.log(`   ${o}: draw calls ${ps?.calls}, glowing ${now?.glow}, start floor y ${g0}, kraken body y ${kr?.[1]?.toFixed(1)}, camera y ${now?.camY?.toFixed(1)}; ${note}`);
  check(`10${t}. ${o} loads, starts over 50+ deep water, its glowing blocks drawn unlit`, !!ps && now.biome === "deepsea" && g0 < -50 && now.glow > 0, JSON.stringify({ startFloor: g0, glow: now?.glow }));
  await shot(o);
  /* down on the floor by the kraken: near black but for what glows */
  const flew = await F("fly", id, "fly");
  const g = (await F("place", id, at[0] + 10, at[2] + 14))?.ground ?? -70;
  await F("playPlace", id, at[0] + 10, Math.max(g + 5, -78), at[2] + 14, Math.atan2(10, 14), -0.25);
  await page.waitForTimeout(2500);
  const low = await F("place", id);
  check(`11${t}. ${o}: down on the floor the water is near black and thick (Depth Fog)`, flew && low.camY < -45 && low.fog && low.fog.density > 0.03 && parseInt(low.fog.colour.slice(4, 6), 16) < 0x20, JSON.stringify({ camY: low?.camY, fog: low?.fog }));
  await shot(`${o}-floor`);
  /* Clear water: the murk lifted, a wide look over the whole generated floor */
  await page.$eval("[data-place-clear] input", (e) => e.click()).catch((e) => console.log("no Clear water box:", e.message.split(/\r?\n/)[0]));
  await F("playPlace", id, 44, -22, 56, Math.atan2(44, 56), -0.42);
  await page.waitForTimeout(2500);
  const clr = await F("place", id);
  check(`12${t}. ${o}: Clear water lifts the murk to show the whole floor`, clr.clear && clr.fog && clr.fog.density < 0.01, JSON.stringify(clr?.fog));
  await shot(`${o}-clear`);
  await page.$eval("[data-place-clear] input", (e) => e.click()).catch((e) => console.log("no Clear water box:", e.message.split(/\r?\n/)[0]));
  await F("land", id, true);
  await page.waitForTimeout(800);
}
await page.selectOption("[data-place-select]", "");
await page.waitForTimeout(1000);
check("13. 'Generated world' goes back", (await F("place", id)) === null);
check("14. No page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
clearTimeout(watchdog);
await browser.close();
process.exit(done());
