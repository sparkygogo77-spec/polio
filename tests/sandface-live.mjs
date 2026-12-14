#!/usr/bin/env node
/**
 * 🪟 SANDFACE live (J, 13 Dec 2026): the real Desert Eagle in the sandbox at three window sizes. The middle of the view stays
 * clear, no two panels overlap (zombies on, in Play, the rounds bar up), and Models here is the one list.
 *   SHOTS=<dir> PW_DEV=3819 node --import ../shared/pw-args.mjs tests/sandface-live.mjs http://localhost:3819
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";
import { describe, inCentre, overlaps, panelBoxes } from "./lib/no-overlap.mjs";
const BASE = (process.argv[2] ?? "http://localhost:3819").replace(/\/$/, ""), SHOTS = process.env.SHOTS ?? "", LIB = process.env.LIB ?? "C:/Users/Josh/Documents/LanternLive";
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const model = (p) => ({ name: path.basename(p, ".glb"), path: p, ext: "glb", at: fs.statSync(`${LIB}/${p}`).mtimeMs, size: 1 });
const pick = (d, n) => fs.readdirSync(`${LIB}/creatures/${d}`).filter((f) => f.endsWith(".glb")).slice(0, n).map((f) => model(`creatures/${d}/${f}`));
const files = ["arsenal", "croc", "godzilla", "gundepth", "wolf", "trex", "shark", "rings", "bigfoot"].flatMap((d) => { try { return pick(d, 4); } catch { return []; } });
const { check, done } = checker();
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1400, height: 860 } }), errors = [];
page.setDefaultTimeout(60_000);
page.on("pageerror", (e) => errors.push(e.message));
await page.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, feed: { updated: new Date().toISOString(), lanes: [], decisions: [], coordinators: [], merges: [], checks: [], iterations: [] } }) }));
await page.route("http://127.0.0.1:47821/**", (r) => {
  const u = new URL(r.request().url()), h = { "access-control-allow-origin": "*" };
  if (u.pathname === "/projects/models") return r.fulfill({ status: 200, headers: h, contentType: "application/json", body: JSON.stringify({ ok: true, projects: [{ id: "lanterns", name: "Lanterns", groups: [{ name: "creatures", models: files }] }] }) });
  const f = u.pathname === "/projects/model" ? path.resolve(LIB, u.searchParams.get("path") ?? "") : "";
  return f.startsWith(path.resolve(LIB)) && fs.existsSync(f) ? r.fulfill({ status: 200, headers: { ...h, "content-type": "model/gltf-binary" }, body: fs.readFileSync(f) }) : r.abort();
});
const SIZES = [[1920, 1080], [1400, 860], [1100, 720]];
const look = async (what) => {
  for (const [w, h] of SIZES) {
    await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(1600);
    const view = await page.$eval("[data-float-focused]", (e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; });
    const boxes = await panelBoxes(page), over = overlaps(boxes), mid = inCentre(boxes, view);
    check(`${what} at ${w}: nothing overlaps, the middle is clear`, !over.length && !mid.length, [describe(over), describe(mid)].filter(Boolean).join(" | "));
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${what.replace(/\W+/g, "-")}-${w}.jpg`, type: "jpeg", quality: 70 });
  }
  await page.setViewportSize({ width: 1400, height: 860 }); await page.waitForTimeout(800);
};
try {
  await page.goto(`${BASE}/api/version`, { timeout: 300_000 });
  await seedBoard(page, readBoard("pst"));
  await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (/^polio\.(sand|anvil|wheel|models)/.test(k)) localStorage.removeItem(k); localStorage.setItem("polio.anvil.seen.v1", '["rn_deagle_2_c","rn_deagle_2_C"]'); localStorage.setItem("polio.sandbox.layout.v1", "icons"); });
  await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
  await page.waitForFunction(() => { window.__home?.leave?.(); return !!window.__floatModels?.view; }, null, { timeout: 400_000, polling: 1000 });
  const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
  const id = await F("view", { name: "rn_deagle_2_C", ext: "glb", url: "http://127.0.0.1:47821/projects/model?project=lanterns&path=creatures/arsenal/rn_deagle_2_C.glb" });
  for (let i = 0; i < 200; i++) { const a = await F("anvil", id); if (a?.state === "up" && !a.forge?.busy) break; await page.evaluate(() => document.querySelector("[data-forge-skip]")?.click()); await page.waitForTimeout(1500); }
  await page.waitForTimeout(3000);
  check("the gun's bar says Desert Eagle", (await page.textContent("[data-anvil-name]")).includes("Desert Eagle"), await page.textContent("[data-anvil-name]"));
  await look("anvil");
  await page.locator("[data-anvil-items]").click(); await page.waitForSelector('[data-model-grid="add"]');
  await page.waitForFunction(() => document.querySelectorAll('[data-model-grid="add"] [data-pose-tile=""]').length > 4, null, { timeout: 180_000 }).catch(() => {});
  const kinds = await page.$$eval("[data-model-kind]", (l) => l.map((e) => [e.dataset.modelKind, [...e.querySelectorAll("[data-grid-missing]")].map((x) => x.textContent.trim())]));
  check("Change opens Models here, sorted: guns are not among the mobs", kinds.length === 3 && kinds[0][1].length > 2 && !kinds[0][1].some((n) => /eagle|pistol|1911|arsenal/i.test(n)) && kinds[1][1].some((n) => /1911/.test(n)), JSON.stringify(kinds).slice(0, 400));
  check("no list hangs over the sandbox", !(await page.locator("[data-anvil-menu]").count()));
  const v = await page.getAttribute("[data-version]", "data-version");
  check("the version shows", /^1\.\d+\.\d+$/.test(v ?? ""), v);
  await page.locator('[data-model-kind="Mobs"] [data-grid-takes]').first().click(); await page.waitForSelector("[data-model-versions]");
  check("versions are small models in the list, no panel beside it", (await page.locator("[data-model-version]").count()) > 1 && !(await page.locator("[data-sim-swap-list]").count()));
  await look("models here");
  await page.locator('[data-model-kind="Guns"] [data-grid-add]').first().click(); for (let i = 0; i < 60 && /^Desert Eagle 2 · C$/.test((await page.textContent("[data-anvil-name]").catch(() => "")) || "Desert Eagle 2 · C"); i++) await page.waitForTimeout(1000);
  check("a press there brings it in and up on the anvil", (await F("anvil", id))?.state === "up" && !/^Desert Eagle 2 · C$/.test(await page.textContent("[data-anvil-name]")), await page.textContent("[data-anvil-name]"));
  await page.locator("[data-zombies-toggle]").click(); await page.waitForSelector("[data-zombies-hud]"); await page.waitForTimeout(3000);
  await look("zombies");
  await page.locator("[data-model-game]").click(); await page.waitForSelector("[data-play-hotbar]"); await page.waitForTimeout(4000);
  const top = () => page.$eval("[data-sandrounds-bar]", (e) => e.getBoundingClientRect().top).catch(() => null), t0 = await top(); await page.waitForTimeout(3000); const t1 = await top();
  check("the rounds bar stays put in Play", t0 === t1, `${t0} then ${t1}`);
  check("nine slots, no 9", (await page.locator("[data-play-slot]").count()) === 9 && !(await page.locator('[data-play-slot="9"]').count()));
  await look("play");
  check("no page errors", !errors.length, errors.slice(0, 2).join(" | "));
} catch (e) { check("ran to the end", false, String(e.stack ?? e).slice(0, 500)); if (SHOTS) await page.screenshot({ path: `${SHOTS}/x.jpg`, type: "jpeg" }).catch(() => {}); }
await browser.close();
done();
