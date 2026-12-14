#!/usr/bin/env node
/**
 * 💎 LIGHTLAB (J, 13 Dec 2026: "provide me a workshop in the simulator sandbox … the absolute best light ray tech we can"):
 * the light workshop in a real sandbox, on the graphics card.
 *
 *   PW_DEV=3816 node --import ../shared/pw-args.mjs tests/lightlab-live.mjs http://localhost:3816
 *   SHOTS=<dir> saves pictures; ONLY=a,b runs some of: light, split, blocks, lamps, gun
 *
 * light: its key opens the panel and puts the light on; rays are traced, the picture gets brighter in shade, no shader fails.
 * split: the line stands in the view, left without and right with.   blocks: a block's four takes stand in the world.
 * lamps: a lamp placed at night lights the ground round it.          gun: the 1911 in the hand follows the hour.
 */
import { chromium } from "playwright-core";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3816").replace(/\/$/, ""), SHOTS = process.env.SHOTS ?? "", ONLY = (process.env.ONLY ?? "light,split,blocks,lamps,gun").split(",");
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=", { check, done } = checker(), [W, HH] = (process.env.SIZE ?? "1600x900").split("x").map(Number);
const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const watchdog = setTimeout(() => { console.log("watchdog: 560 s"); void browser.close(); process.exit(1); }, 560_000);
const errors = [], page = await browser.newPage({ viewport: { width: W, height: HH } });
page.on("pageerror", (e) => errors.push(e.message.slice(0, 300)));
page.on("console", (m) => { if (m.type() === "error" || /THREE|GL_|shader/i.test(m.text())) errors.push(m.text().slice(0, 900)); });
const LANTERNS = process.env.LANTERNS ?? join(homedir(), "Documents", "LanternLive");
await page.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, feed: { updated: new Date().toISOString(), lanes: [], decisions: [], coordinators: [], merges: [], checks: [], iterations: [] } }) }));
await page.route("http://127.0.0.1:47821/**", async (route) => {
  const u = new URL(route.request().url()), p = u.pathname === "/projects/model" ? u.searchParams.get("path") : null, file = p ? join(LANTERNS, p) : "", cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
  if (route.request().method() === "GET" && file && existsSync(file)) return route.fulfill({ status: 200, headers: { ...cors, "content-type": "model/gltf-binary" }, body: readFileSync(file) });
  return route.abort();
});
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await seedBoard(page, readBoard("pst"));
await page.evaluate(() => { for (const k of ["polio.light.lab.v1", "polio.light.stage.v1", "polio.sandbox.day.v1", "polio.sandui.v1"]) localStorage.removeItem(k); });
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
await page.waitForFunction(() => { window.__home?.leave?.(); return !!window.__floatModels?.view; }, null, { timeout: 400_000, polling: 1000 });
await page.waitForTimeout(1500);
page.on("framenavigated", (f) => { if (f === page.mainFrame()) console.log("  (the page loaded again)", f.url()); }); page.on("crash", () => console.log("  (the page crashed)"));
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const shot = async (n, scale) => { if (!SHOTS) return; mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: `${SHOTS}/${n}.png`, ...scale }).catch(() => {}); };
const said = (n) => { const seen = [...new Set(errors.splice(0))].filter((e) => !/net::|Failed to load|favicon|404|403/.test(e)); const loud = seen.filter((e) => !/Program Info Log: \(\d|deprecated/.test(e)); if (loud.length) console.log(`  [${n}]`, loud.slice(0, 4).join("\n   ")); return seen.filter((e) => /Shader Error|GL_INVALID|not valid|feedback loop|TypeError|ReferenceError/i.test(e)); };
/* how bright a piece of the picture is, 0 to 255 (the page's own pixels) */
const bright = async (x, y, w, h) => { const b = await page.screenshot({ clip: { x, y, width: w, height: h } }); return page.evaluate(async (s) => { const i = new Image(); i.src = `data:image/png;base64,${s}`; await i.decode(); const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const g = c.getContext("2d"); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data, t = [0, 0, 0]; for (let k = 0; k < d.length; k += 4) { t[0] += d[k]; t[1] += d[k + 1]; t[2] += d[k + 2]; } return t.map((v) => Math.round((v * 4) / d.length)); }, b.toString("base64")); };

const MODEL = process.env.MODEL ?? "creatures/spider/orb/spider_orb.glb", id = await F("sandbox", [{ name: MODEL.split("/").pop().replace(".glb", ""), url: H + encodeURIComponent(MODEL), ext: "glb" }]);
await page.waitForFunction((i) => !!window.__floatModels.sandboxState(i)?.mainAt, id, { timeout: 300_000, polling: 1000 }).catch(() => null);
await page.waitForTimeout(4000); said("before");
await shot("0-before");
const has = await page.locator("[data-light-key]").count(); check("The sandbox's bar has the light key", has > 0);
if (has && ONLY.includes("light")) {
  await page.locator("[data-light-key]").first().click(); await page.waitForSelector("[data-light-panel]", { timeout: 60_000 }).catch(() => null); await page.waitForFunction((i) => window.__floatModels.light(i)?.built > 0, id, { timeout: 60_000 }).catch(() => null); await page.waitForTimeout(5000);
  const s = await F("light", id); console.log("  state", JSON.stringify(s)); await shot("1-light");
  check("The panel opens and the light is traced", s?.active && s.built > 0 && (await page.locator("[data-light-panel]").count()) === 1, `active ${s?.active} built ${s?.built} panels ${await page.locator("[data-light-panel]").count()}`);
  check("No drawing program fails", said("light").length === 0);
} else if (has) { await F("lightSet", { lab: { on: true } }); await page.waitForTimeout(6000); said("on"); }
if (has && ONLY.includes("blocks")) {
  for (const b of (process.env.BLOCKS ?? "gold_block,lava_still").split(",")) { await F("lightSet", { show: { block: b } }); await page.waitForTimeout(2500); await F("lightSet", { look: id }); await page.waitForTimeout(6000); await shot(`2-${b}`); }
  const s = await F("light", id); console.log("  state", JSON.stringify(s)); check("The lava on the stage lights what is near it", s.lamps > 0); check("No program fails with the blocks", said("blocks").length === 0);
}
/* ONLY=alone MODEL=<gun.glb>: a metal model by itself is not black */
if (ONLY.includes("alone")) { await page.waitForTimeout(3000); const b = await bright(Math.round(W * 0.3), Math.round(HH * 0.3), Math.round(W * 0.35), Math.round(HH * 0.35)); await shot("7-alone"); console.log("  alone", b.join(" ")); }
/* ONLY=pics OUT=<dir>: every take of every block from the same place, for the rounds */
if (has && ONLY.includes("pics")) {
  mkdirSync(process.env.OUT, { recursive: true }); await F("pause", id, true); await F("lightSet", { lab: { want: "best" } }); await page.addStyleTag({ content: "[data-thought-label],[data-play-hotbar]{display:none!important}" });
  const { KIT } = await import("../src/features/models/light/kit/kit.ts"), only = process.env.BLOCKS?.split(",");
  for (const b of KIT) { if (only && !only.includes(b.id)) continue; await F("lightSet", { show: { block: b.id, lava: "B" } }); await page.waitForTimeout(1200);
    for (let i = 0; i < 4; i++) { await F("lightSet", { look: id, take: i }); await page.waitForTimeout(2300); await page.screenshot({ path: `${process.env.OUT}/${b.id}_${"ABCD"[i]}.webp.png`, clip: { x: 400, y: 112, width: 900, height: 640 } }); } }
  console.log("  pics", JSON.stringify((await F("light", id)).cost));
}
if (has && ONLY.includes("split")) { await F("lightSet", { lab: { split: true, at: 0.5, against: "all" } }); await page.waitForTimeout(3000); check("The split line stands in the view", (await page.locator("[data-light-split-line]").count()) === 1); await shot("3-split"); await F("lightSet", { lab: { split: false } }); }
if (has && ONLY.includes("lamps")) {
  await page.evaluate(() => localStorage.setItem("x", "1")); if (!(await page.locator("[data-light-panel]").count())) await page.locator("[data-light-key]").first().click(); await page.waitForTimeout(800);
  await page.locator("[data-light-hour]").fill("22"); await page.waitForTimeout(4000); await shot("4-night"); const a = await F("light", id);
  await page.locator('[data-light-add="warm"]').click(); await page.locator('[data-light-add="green"]').click(); await page.waitForTimeout(5000); const b = await F("light", id); await shot("5-lamps");
  check("Two lamps more light the night", b.lamps > a.lamps && (await F("lightSet", {})).puts.length === 2, `${a.lamps} then ${b.lamps}, ${(await F("lightSet", {})).puts.length} placed`); said("lamps");
  const was = (await F("lightSet", {})).puts, at = (await F("lightSpots", id)).find((p) => p.x > 420 && p.x < W * 0.55 && p.y > 120 && p.y < HH * 0.75);
  if (at) { await page.mouse.move(at.x, at.y); await page.mouse.down(); await page.mouse.move(at.x + 70, at.y + 10, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(600); }
  const now = (await F("lightSet", {})).puts, a0 = was.find((p) => p.id === at?.id), a1 = now.find((p) => p.id === at?.id); check("A lamp is dragged to another block", !!a1 && (a0.x !== a1.x || a0.z !== a1.z), at ? `${a0.x},${a0.z} to ${a1.x},${a1.z}` : "no lamp in view");
  for (const t of ["half", "light"]) { await page.locator(`[data-light-tier="${t}"]`).click(); await page.waitForTimeout(3500); const s = await F("light", id); check(`${t}: it goes on drawing for less`, s.cost.tier === t && s.traced[0] < W * 0.6 && said(t).length === 0, `card ${s.cost.gpu} ms`); await shot(`8-${t}`); }
  await page.locator('[data-light-tier="auto"]').click(); await page.locator("[data-light-hour]").fill("10.5");
}
if (has && ONLY.includes("gun")) {
  await F("lightSet", { lab: { on: process.env.GUNLAB === "1", split: false }, show: { block: null } }); if (await page.locator("[data-light-panel]").count()) await page.locator("[data-light-key]").first().click();
  await F("fly", id, "walk"); await page.waitForFunction((i) => !!window.__floatModels.playHand?.(i), id, { timeout: 60_000 }).catch(() => null); await page.waitForTimeout(2000);
  for (let i = 0; i < 12 && !/^gun1911/.test((await F("playHand", id))?.item ?? ""); i++) { await F("playSlot", id, 0); await page.waitForTimeout(200); }
  await page.waitForTimeout(3000); const item = (await F("playHand", id))?.item; check("The 1911 is in the hand", /^gun1911/.test(item ?? ""), String(item));
  const box = [Math.round(W * 0.48), Math.round(HH * 0.42), Math.round(W * 0.26), Math.round(HH * 0.36)], lit = {};
  for (const [n, h] of [["day", 10.5], ["evening", 17.6], ["night", 23]]) { await F("lightHour", h); await page.waitForTimeout(3500); lit[n] = await bright(...box); await shot(`6-gun-${n}`); }
  console.log("  gun", JSON.stringify(lit), JSON.stringify(await F("light", id))); const sum = (a) => a[0] + a[1] + a[2];
  await F("lightHour", 10.5); await F("lightSet", { lab: { on: true } }); await page.waitForTimeout(5000); await shot("6-gun-lab");
  check("The gun in the hand goes dark with the night", sum(lit.night) < sum(lit.day) * 0.6); check("No program fails with the gun", said("gun").length === 0); await F("lightHour", 10.5);
}
check("No errors on the page", said("end").length === 0);
clearTimeout(watchdog); await browser.close(); process.exit(done());
