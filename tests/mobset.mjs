#!/usr/bin/env node
/**
 * 🕷 MOBSET (J, 2 Dec ~20:30: "i accidentally picked one of the numerous models instead of it being one spider option
 * with recolor variants and spider TYPE variants … they all need to be capable of all types of movement this one should
 * be swimming"), in a real Builder with the real Helper:
 *   1. the sandbox's Add-a-model picker shows each species once, Spider among them, with a Type picker and Colours;
 *   2. spider_look_7 (Moss brood: one "Scene" clip in its file) has the species' movement set: 8+ clips, a swim among
 *      them, each marked own / borrowed / made;
 *   3. dropped in a sea, it swims: its swim clip plays and its height changes over time (it floats, not the bed).
 *
 *   node --import ../shared/pw-args.mjs tests/mobset.mjs http://localhost:3355
 *
 * Red on base: the picker lists every file (no `data-mob-species`), the spider has one clip and stands on the sea bed.
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3355").replace(/\/$/, "");
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const SHOTS = process.env.SHOTS ?? "";
const { check, done } = checker();
const browser = await chromium.launch();
const watchdog = setTimeout(() => { console.log("watchdog: 600 s"); void browser.close(); process.exit(1); }, 600_000);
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
await page.evaluate(() => { try { localStorage.removeItem("polio.sandbox.v1"); } catch { /* fresh */ } });
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
await page.evaluate(() => window.__home?.leave?.());
await page.waitForFunction(() => !!window.__floatModels?.sandbox, null, { timeout: 300_000 });
await page.waitForTimeout(1500);

const take = (name, path) => ({ name, url: H + encodeURIComponent(path), ext: "glb" });
const SHARK = take("megalodon_r3_t1", "creatures/shark/megalodon_r3_t1.glb");
const LOOK7 = take("spider_look_7", "creatures/spider/looks/spider_look_7.glb");
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const shot = (name) => (SHOTS ? page.screenshot({ path: `${SHOTS}/${name}`, timeout: 90_000, animations: "disabled", caret: "initial" }).catch((e) => console.log("picture not taken:", e.message.split("\n")[0])) : null);

/* The megalodon's sea, with J's spider in it. */
const id = await F("sandbox", [SHARK, LOOK7]);
const st0 = await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.guests.length === 1 && s.mainAt ? s : null; }, id, { timeout: 300_000, polling: 1000 }).then((h) => h.jsonValue()).catch(() => null);
const spider = st0?.guests[0]?.id;
check("0. The sea sandbox opens with the spider in it", !!spider, JSON.stringify(st0 && { members: st0.members }));

/* 1. The picker: each species once, Spider with a Type and Colours. */
await page.click("[data-sandbox-add]", { timeout: 60_000 }).catch(() => undefined);
const pick = await page.waitForFunction(() => {
  const box = document.querySelector("[data-sim-swap-list]");
  const sp = [...document.querySelectorAll("[data-mob-species]")];
  if (!box || sp.length < 2) return null;
  const names = sp.map((b) => b.textContent.trim());
  return { species: sp.map((b) => b.getAttribute("data-mob-species")), names, files: document.querySelectorAll("[data-sim-swap-to]").length };
}, null, { timeout: 60_000 }).then((h) => h.jsonValue()).catch(() => null);
check("1a. The picker shows each species once (no species twice)", !!pick && new Set(pick.names).size === pick.names.length && pick.species.filter((s) => s === "spider").length === 1, JSON.stringify(pick));
if (pick) await page.click('[data-mob-species="spider"]');
const types = await page.evaluate(() => { const s = document.querySelector("[data-mob-type]"); return s ? { now: s.value, types: [...s.options].map((o) => o.value), colours: document.querySelectorAll("[data-mob-colour]").length } : null; });
check("1b. Spider has a Type picker (several types) and Colours (several recolours of its type)", !!types && types.types.length >= 3 && types.colours >= 3, JSON.stringify(types));
await shot("picker.png");
await page.keyboard.press("Escape").catch(() => undefined);
await page.click("[data-sim-swap-close]").catch(() => undefined);

/* 2. Its movement set. */
const g1 = await page.waitForFunction(([i, sp]) => { const s = window.__floatModels.sandboxState(i); const g = s?.guests.find((x) => x.id === sp); return g && g.clips.length ? g : null; }, [id, spider], { timeout: 120_000, polling: 1000 }).then((h) => h.jsonValue()).catch(() => null);
const names = g1?.clips.map((c) => c.name) ?? [];
const tried = await page.evaluate(() => [...(window.__clipshare?.donorsTried ?? new Map()).values()]);
check("2. spider_look_7 has the species' movement set: 8+ clips, a swim among them", names.length >= 8 && names.some((n) => /swim/i.test(n)), JSON.stringify({ names, tried }));
await F("sandboxSelect", spider);
await page.waitForTimeout(1200);
const marks = await page.evaluate(() => { const d = document.querySelector("[data-guest-pane] [data-all-clips]"); if (d) d.open = true; return [...document.querySelectorAll("[data-guest-pane] [data-clip-from]")].map((e) => e.getAttribute("data-clip-from")); });
check("2b. The pane's All clips says where each came from (own, borrowed, made)", marks.length >= 8 && marks.includes("own") && marks.includes("borrowed") && marks.includes("made"), JSON.stringify(marks.reduce((a, m) => ({ ...a, [m]: (a[m] ?? 0) + 1 }), {})));

/* 3. In the sea it swims: the swim plays and it rises and sinks. */
const ys = [];
let swimming = 0, wet = 0, last = null;
for (let i = 0; i < 12; i++) {
  await page.waitForTimeout(1500);
  const s = await F("sandboxState", id);
  const g = s.guests.find((x) => x.id === spider);
  if (!g) continue;
  last = g;
  ys.push(g.y);
  if (g.clips.some((c) => c.running && /swim/i.test(c.name))) swimming++;
  if (g.inWater) wet++;
}
const span = ys.length ? Math.max(...ys) - Math.min(...ys) : 0;
check("3. In the sea it swims: its swim clip plays and its height changes over time", swimming >= 6 && wet >= 6 && span > 0.3, JSON.stringify({ swimming, wet, span: +span.toFixed(2), ys, doing: last?.doing, feet: last?.feet }));
await shot("swimming.png");

/* 3b (C61 from J 19:58: "breath bubbles before it starts drowning"): under water its air runs down with bubbles rising. */
const br = await page.evaluate((sp) => { const b = window.__breath?.get(sp); return b ? { air: +b.air.toFixed(1), bubbles: b.bubbles, puffs: b.puffs, drowned: b.drowned } : null; }, spider);
check("3b. Under water it holds its breath: bubbles rise from it, and it comes up for air before it drowns (alive after 18 s)", !!br && br.puffs > 0 && last?.state !== "dead", JSON.stringify({ ...br, state: last?.state }));
check("4. No page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
clearTimeout(watchdog);
await browser.close();
done();
