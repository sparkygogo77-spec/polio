#!/usr/bin/env node
/**
 * 🔨 ANVIL live (J, 11 Dec 2026): a gun opens in the lit sandbox on its anvil; it turns alone, comes nearer, a part is
 * picked and marked; left, it drops and lies flat; › steps to the next gun and stays there; a right click on the anvil
 * lists items; 1st person is you holding it; bare fists punch; a gun added to a creature's sandbox is no creature;
 * nothing on screen overlaps. With $SHOTS set, a picture per point.
 *
 *   START_DEV=1 node --import ../shared/pw-args.mjs tests/anvil-live.mjs http://localhost:3741
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";
import { describe, overlaps, panelBoxes } from "./lib/no-overlap.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3741").replace(/\/$/, "");
const LANTERNS = process.env.LANTERNS ?? "C:/Users/Josh/Documents/LanternLive";
const SHOTS = process.env.SHOTS ?? "";
const { check, done } = checker();
const browser = await chromium.launch();
const up = () => fetch(`${BASE}/api/version`).then((r) => r.ok, () => false);
if (process.env.START_DEV && !(await up())) {
  const { spawn } = await import("node:child_process");
  const port = new URL(BASE).port;
  const log = fs.openSync(path.resolve("../agents/running", `${port}.log`), "w");
  const p = spawn(`npx next dev --webpack -p ${port}`, { shell: true, windowsHide: true, detached: false, stdio: ["ignore", log, log], env: { ...process.env, POLIO_TURBO_ROOT: "C:/Users/Josh/Downloads" } });
  fs.writeFileSync(path.resolve("../agents/running", `${p.pid}.json`), JSON.stringify({ pid: p.pid, session: "ANVIL", purpose: `Builder dev server for lane ANVIL, port ${port} (tests/anvil-live.mjs)`, port: Number(port), log: `agents/running/${port}.log`, created: Date.now() }, null, 2));
  for (let i = 0; i < 120 && !(await up()); i++) await new Promise((r) => setTimeout(r, 2000));
}
const page = await browser.newPage({ viewport: { width: 1700, height: 950 } });
page.setDefaultTimeout(120_000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
/* J's creatures: the Helper's, or straight from his folder */
await page.route("http://127.0.0.1:47821/projects/model**", async (route) => {
  const p = new URL(route.request().url()).searchParams.get("path"), file = p ? path.join(LANTERNS, p) : "";
  if (file && fs.existsSync(file)) await route.fulfill({ status: 200, headers: { "content-type": "model/gltf-binary", "access-control-allow-origin": "*" }, body: fs.readFileSync(file) });
  else await route.abort();
});
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await seedBoard(page, readBoard("pst"));
const GUNS = ["A", "B", "C", "D", "E", "F"].map((t) => ({ name: `gun1911b_${t}`, url: `${BASE}/models/gun1911b_${t}.glb`, ext: "glb" }));
await page.evaluate((guns) => { for (const k of Object.keys(localStorage)) if (/^polio\.sandbox/.test(k)) localStorage.removeItem(k); localStorage.setItem("polio.sandbox.layout.v1", "icons"); sessionStorage.setItem("models.cycle", JSON.stringify(guns)); }, GUNS);
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
await page.waitForFunction(() => { window.__home?.leave?.(); return !!window.__floatModels?.view; }, null, { timeout: 400_000, polling: 1000 });
await page.waitForTimeout(1500);
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
/* a press that does not wait for a steady frame (a loaded PC draws a few a second) */
const tap = async (sel) => { await page.waitForSelector(sel, { timeout: 120_000, state: "attached" }); await page.$eval(sel, (e) => e.click()); };
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.png`, timeout: 120_000 }).catch(() => console.log("  (no picture " + n + ")")); };
const until = async (id, ok, ms = 60_000) => { const t = Date.now(); let s = null; while (Date.now() - t < ms) { s = await F("anvil", id); if (s && ok(s)) return s; await page.waitForTimeout(150); } return s; };
const clean = async () => describe(overlaps(await panelBoxes(page)));

/* 1: the gun opens on its anvil */
let id = await F("view", GUNS[4]);
let s = await until(id, (x) => x.state === "up" && x.item === "gun1911b_E" && x.y > 1.3, 240_000);
await page.waitForTimeout(2500);
check("1. A gun opens in the sandbox, up over its anvil at its own size, with Chud by it", s?.state === "up" && s.item === "gun1911b_E" && Math.max(...s.box) < 0.3 && s.person === "Chud", JSON.stringify(s));
const alive = await F("life", id);
check("1b. It has no life of its own and nothing over it but the villager's name", !alive && (await page.$$eval("[data-thought]", (l) => l.map((e) => e.textContent))).every((t) => t === "Chud"));
await shot("1-up");

/* 2: turned alone, nearer */
const cam = await F("camera", id);
const [cx, cy] = await F("anvilAt", id, 1.34);
await page.mouse.move(cx + 200, cy - 160); await page.mouse.down(); await page.mouse.move(cx + 320, cy - 100, { steps: 8 }); await page.mouse.up();
await page.waitForTimeout(700);
const s2 = await F("anvil", id), cam2 = await F("camera", id);
check("2. A drag turns the gun alone; the view stands still", s2.turn.some((v, i) => Math.abs(v - s.turn[i]) > 0.1) && Math.abs(cam2.azimuth - cam.azimuth) < 0.5, `${cam.azimuth} → ${cam2.azimuth}`);
await page.mouse.move(cx + 200, cy - 160); for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, -120); await page.waitForTimeout(60); }
await page.waitForTimeout(400);
const s3 = await F("anvil", id);
check("2b. The wheel comes nearer", s3.distance < s2.distance * 0.8, `${s2.distance} → ${s3.distance}`);

/* 3: a part is picked and marked */
let part = null;
for (const n of ["slide_mesh", "barrel_mesh", "root_mesh"]) { const at = await F("anvilPartAt", id, n); if (!at) continue; await page.mouse.click(at[0], at[1]); await page.waitForTimeout(400); part = await page.getAttribute("[data-anvil-part]", "data-anvil-part").catch(() => null); if (part) break; }
await shot("3-part");
const over3 = await clean();
check("3. A click picks a part of the gun", !!part, part ?? "none");
const marks0 = !process.env.NO_MARK; /* the mark's picture is very slow without a graphics card: NO_MARK=1 leaves 3b out */
if (part && marks0) { await tap("[data-anvil-mark]"); await page.waitForTimeout(4000); }
const marks = await page.evaluate(() => document.querySelectorAll("[data-model-board-markup]").length);
if (marks0) check("3b. Mark it puts a mark on that part and opens Mark models", marks === 1 && /1911/.test(await page.$eval("[data-float-model] ", (e) => e.textContent ?? "")), over3 || "no overlap");
await shot("3b-marked");
if (marks0) await tap("[data-model-board-markup-close]").catch(() => {});

/* 4: › steps to the next gun and stays */
await tap('[data-model-cycle-step="1"]');
await page.waitForTimeout(6000);
id = await page.evaluate(() => document.querySelector("[data-float-focused]")?.getAttribute("data-float-model"));
s = await until(id, (x) => x.item === "gun1911b_F" && x.state === "up", 120_000);
await page.waitForTimeout(2500);
check("4. › steps to the next gun and stays on it", (await page.textContent("[data-model-cycle-name]")) === "gun1911b_F" && s?.item === "gun1911b_F" && s.person !== "Chud", JSON.stringify({ item: s?.item, person: s?.person }));

/* 5: put down, it drops and lies flat */
await page.keyboard.press("Escape");
s = await until(id, (x) => x.state === "lying", 90_000);
await page.waitForTimeout(800);
check("5. Left, it drops and lies flat on the anvil's top", s?.state === "lying" && s.y > 1 && s.y < 1.05 && s.box[1] < 0.06, JSON.stringify({ y: s?.y, box: s?.box }));
await shot("5-lying");

/* 6: a right click on the anvil lists items; the lantern comes */
let at = await F("anvilAt", id, 0.75);
await page.mouse.click(at[0], at[1], { button: "right" });
const list = await page.waitForSelector("[data-model-grid=\"add\"]", { timeout: 90_000 }).then(() => page.$$eval("[data-grid-add]", (l) => l.map((e) => e.getAttribute("data-grid-add")))).catch(() => []);
await shot("6-list");
check("6. A right click on the anvil lists the items", list.includes("game:gun1911b_F") && list.some((n) => /lantern/.test(n)), list.join(", "));
await tap('[data-grid-add="game:dark_lantern"]').catch(() => {});
s = await until(id, (x) => x.item === "Dark Lantern" && x.state === "up", 60_000);
await page.waitForTimeout(2000);
check("6b. The lantern is up at its game size (a third of a block)", s?.item === "Dark Lantern" && Math.max(...s.box) < 0.5, JSON.stringify(s?.box));
await shot("6b-lantern");
await page.keyboard.press("Escape");
s = await until(id, (x) => x.state === "lying", 90_000);
await page.waitForTimeout(800);
await shot("6c-lantern-lying");
check("6c. It lies on its side", s?.state === "lying" && s.box[1] < 0.2, JSON.stringify(s?.box));

/* 7: 1st person is you holding it */
await page.mouse.click(...(await F("anvilAt", id, 0.75)), { button: "right" });
await tap('[data-grid-add="game:gun1911b_F"]');
await until(id, (x) => x.item === "gun1911b_F" && x.state === "up");
await tap('[data-model-follow="1P"]');
for (let i = 0; i < 60 && !(await F("playHand", id))?.gun?.modelLoaded; i++) await page.waitForTimeout(1500);
await page.waitForTimeout(2500);
s = await F("anvil", id);
let h = await F("playHand", id);
check("7. 1st person: you stand there with the gun in your hand, none left on the anvil", s.holding === "gun1911b_F" && h?.item === "gun1911b_F" && !!h.gun?.modelLoaded && !s.shown, JSON.stringify({ holding: s.holding, item: h?.item }));
await shot("7-first");
const wide = [];
for (const w of [1100, 1400, 1700]) { await page.setViewportSize({ width: w, height: 950 }); await page.waitForTimeout(1500); const o = await clean(); if (o) wide.push(`${w}: ${o}`); }

/* 8: bare fists */
await page.keyboard.press("h");
await page.waitForTimeout(500);
await shot("8-fists");
await F("playAttack", id, true);
let most = 0; for (let i = 0; i < 25; i++) { const p = await F("playHand", id); most = Math.max(most, p?.punch ?? 0); if (p?.punch > 0.6 && i < 20 && SHOTS && !fs.existsSync(`${SHOTS}/8b-punch.png`)) await shot("8b-punch"); await page.waitForTimeout(30); }
await F("playAttack", id, false);
h = await F("playHand", id);
check("8. H empties the hand and the fists punch", h?.item === "hand" && h.fists && h.punches >= 2 && most > 0.4, JSON.stringify({ item: h?.item, punches: h?.punches, most }));

/* 9: the lantern in hand, its settings open: nothing overlaps */
await tap('[data-model-follow="free"]'); await page.waitForTimeout(500);
await page.mouse.click(...(await F("anvilAt", id, 0.75)), { button: "right" });
await tap('[data-grid-add="game:dark_lantern"]').catch(() => {});
await until(id, (x) => x.item === "Dark Lantern" && x.state === "up", 20_000);
await tap('[data-model-follow="1P"]'); await page.waitForTimeout(3000);
for (const w of [1100, 1400, 1700]) { await page.setViewportSize({ width: w, height: 950 }); await page.waitForTimeout(1500); const o = await clean(); if (o) wide.push(`lantern ${w}: ${o}`); await shot(`9-lantern-${w}`); }
const words = await page.evaluate(() => { const l = [...document.querySelectorAll("[data-charge-pane] > *")].map((e) => e.getBoundingClientRect()).filter((r) => r.height > 0); return l.some((r, i) => i && r.top < l[i - 1].bottom - 1); });
check("9. No panel over another, 1100 to 1700 px wide, gun or lantern in hand; the lab's lines neither", !wide.length && !words, wide.join(" | "));

/* 10: a gun added to a creature's sandbox goes on the anvil, not among the creatures */
await tap('[data-model-follow="free"]');
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const croc = await F("sandbox", [{ name: "croc_r1_t1", url: H + encodeURIComponent("creatures/croc/croc_r1_t1.glb"), ext: "glb" }, GUNS[5]]);
s = await until(croc, (x) => x.item === "gun1911b_F" && x.state === "lying", 240_000);
const st = await F("sandboxState", croc);
await page.waitForTimeout(1500);
await shot("10-croc");
check("10. With a croc: the gun lies on the anvil and is no creature", s?.item === "gun1911b_F" && s.state === "lying" && st.guests.length === 0, JSON.stringify({ item: s?.item, state: s?.state, guests: st?.guests?.length }));
check("11. No page errors", !errors.length, errors.slice(0, 3).join(" | "));
await browser.close();
done();
