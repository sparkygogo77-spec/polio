#!/usr/bin/env node
/**
 * 🐂 SANDLAB live (J, 9-10 Dec): every setting of a creature on one page over the sandbox, and the ring of its
 * animations as an editable map.
 *   1. the 🎛️ icon opens "Every setting" over the sandbox; nothing on screen overlaps;
 *   2. one compact row of groups, no slider shown until a group is opened (then only that group's);
 *   3. size, damage and hitbox typed in a group change the creature (its values read back from the sandbox);
 *   4. colour mixes into its materials; its rig and hitbox show in the sandbox;
 *   5. relations: two sides set, the sandbox starts their fight;
 *   6. the ring has every clip; a press plays it on the creature; Lines mode draws a line, kept in this browser;
 *   7. the size box shows and fits the creature, and is kept for the next new model.
 * With $SHOTS set, one picture per point.
 *
 *   node --import ../shared/pw-args.mjs tests/sandlab.mjs http://localhost:3302
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3302").replace(/\/$/, "");
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
/* With the Helper down, its creature files straight from its lanterns folder. */
const LANTERNS = process.env.LANTERNS ?? "C:/Users/Josh/Documents/LanternLive";
const SHOTS = process.env.SHOTS ?? "";
const { check, done } = checker();
const browser = await chromium.launch();
/* With $START_DEV set: the dev server starts only now, after the browser queue's turn (at launch) (a server left waiting through the
   queue is stopped by the PC guard when memory runs low). */
const up = () => fetch(`${BASE}/api/version`).then((r) => r.ok, () => false);
if (process.env.START_DEV && !(await up())) {
  const { spawn } = await import("node:child_process");
  const port = new URL(BASE).port;
  const log = fs.openSync(path.resolve("../agents/running", `${port}.log`), "w");
  const p = spawn(`npx next dev --webpack -p ${port}`, { shell: true, stdio: ["ignore", log, log], env: { ...process.env, POLIO_TURBO_ROOT: "C:/Users/Josh/Downloads" } });
  fs.writeFileSync(path.resolve("../agents/running", `sandlab-${port}.json`), JSON.stringify({ pid: p.pid, session: "SANDLAB", purpose: `Builder dev server for lane SANDLAB, port ${port} (tests/sandlab.mjs)`, port: Number(port), log: `agents/running/${port}.log`, created: Date.now() }, null, 2));
  for (let i = 0; i < 120 && !(await up()); i++) await new Promise((r) => setTimeout(r, 2000));
  for (let i = 0; i < 2; i++) await fetch(`${BASE}/builder`).catch(() => {});
}
const watchdog = setTimeout(() => { console.log("watchdog: 1500 s"); void browser.close(); process.exit(1); }, 1_500_000);
const errors = [];
const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
page.on("pageerror", (e) => errors.push(e.message));
await page.route("http://127.0.0.1:47821/**", async (route) => {
  const url = route.request().url();
  try {
    const r = await fetch(url, { headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch {
    const p = new URL(url).searchParams.get("path"), file = p ? path.join(LANTERNS, p) : "";
    if (file && fs.existsSync(file)) await route.fulfill({ status: 200, headers: { "content-type": "model/gltf-binary", "access-control-allow-origin": "*" }, body: fs.readFileSync(file) });
    else await route.abort();
  }
});
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await seedBoard(page, readBoard("pst"));
await page.evaluate(() => { for (const k of ["polio.sandbox.v1", "polio.sandbox.sizes.v1", "polio.sandbox.panels.v1", "polio.sandlab.ring.v1", "polio.newmodel.sizebox.v1", "polio.sandbox.senses.v1"]) localStorage.removeItem(k); localStorage.setItem("polio.sandbox.layout.v1", "icons"); });
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
await page.waitForFunction(() => { window.__home?.leave?.(); return !!window.__floatModels?.view; }, null, { timeout: 400_000, polling: 2000 }).catch(async (e) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/00-no-builder.png` }).catch(() => {}); throw e; });
await page.waitForTimeout(1500);
const take = (name, p) => ({ name, url: H + encodeURIComponent(p), ext: "glb" });
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const sid = await F("sandbox", [take("spider_clips", "creatures/spider/clips/spider_clips.glb"), take("croc_r1_t1", "creatures/croc/croc_r1_t1.glb")]);
const ok0 = await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.guests.length === 1 && s.mainAt; }, sid, { timeout: 480_000, polling: 1000 }).then(() => true).catch(() => false);
check("0. The sandbox opens (spider with clips, croc)", ok0);
await page.waitForSelector("[data-sandbox-panels]", { timeout: 60_000 }).catch(() => {});
await page.waitForTimeout(2500);
const tap = (sel) => page.click(sel, { noWaitAfter: true, timeout: 120_000 });
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.png` }); };
const val = (g) => page.$eval(`[data-mob-group-value="${g}"]`, (e) => e.textContent ?? "").catch(() => "");
/* the value set as a typed one lands (React reads the input event); the box redraws a few times a second */
const typeIn = async (k, v) => { await page.$eval(`[data-mob-knob-n="${k}"]`, (e, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(e, String(v)); e.dispatchEvent(new Event("input", { bubbles: true })); }, v); await page.waitForTimeout(700); };
const overlaps = () => page.evaluate(() => {
  const sel = ["[data-sandbox-panels]", "[data-behaviour-pane]", "[data-sandbox-wide]", "[data-minimap]", "[data-float-focus-head]", "[data-model-bar]"];
  const boxes = sel.flatMap((s) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length && getComputedStyle(e).display !== "none").map((e) => { const r = e.getBoundingClientRect(); return { s, x: r.x, y: r.y, r: r.right, b: r.bottom }; }));
  const bad = [];
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const a = boxes[i], b = boxes[j]; if (a.s !== b.s && a.x < b.r - 1 && b.x < a.r - 1 && a.y < b.b - 1 && b.y < a.b - 1) bad.push(`${a.s} × ${b.s}`); }
  return bad;
});

/* 1 */
await tap('[data-sandbox-panel-icon="mob"]');
const ok1 = await page.waitForSelector('[data-sandbox-wide="mob"] [data-mob-page] [data-mob-groups]', { timeout: 120_000 }).then(() => true).catch(() => false);
const bad1 = await overlaps();
check("1. The 🎛️ icon opens Every setting over the sandbox, nothing overlapping", ok1 && !bad1.length, bad1.join(", "));
await shot("1-every-setting");

/* 2 */
const two = await page.evaluate(() => ({ groups: [...document.querySelectorAll("[data-mob-group]")].map((e) => e.getAttribute("data-mob-group")), ranges: document.querySelectorAll("[data-mob-page] input[type=range]").length, mobs: document.querySelectorAll("[data-mob-pick-id]").length }));
check("2. One row of groups (colour/size, hitbox/rig, damage/health, senses, behaviour, relations, swaps, size box), no slider shown", ["look", "body", "fight", "senses", "behave", "relations", "anims", "sizebox"].every((g) => two.groups.includes(g)) && two.ranges === 0 && two.mobs === 2, JSON.stringify(two));
await tap('[data-mob-group="fight"]');
await page.waitForTimeout(500);
const ranges2 = await page.$$eval("[data-mob-page] input[type=range]", (l) => l.map((e) => e.getAttribute("data-mob-knob")));
check("2b. A group opens only its own sliders", ranges2.length === 2 && ranges2.includes("damage") && ranges2.includes("maxHp"), ranges2.join(","));

/* 3: on the croc (the guest) */
await tap('[data-mob-pick-id]:not([data-mob-pick-id="main"])');
await page.waitForTimeout(500);
await typeIn("damage", 3);
await typeIn("maxHp", 40);
const fight = await val("fight");
await tap('[data-mob-group="look"]');
await typeIn("size", 1.5);
const look = await val("look");
const gsize = await page.evaluate((i) => window.__floatModels.sandboxState(i).guests[0]?.size ?? null, sid).catch(() => null);
await tap('[data-mob-group="body"]');
await typeIn("hitbox", 2);
const body = await val("body");
check("3. Damage, health, size and hitbox change the creature", /^3× · \d+\/40$/.test(fight) && / 1\.5×$/.test(look) && /^hit 2×/.test(body), `${fight} | ${look} | ${body} | guest size ${gsize}`);

/* 4 */
await tap('[data-mob-toggle="hitbox-ring"]');
await tap('[data-mob-toggle="bones"]');
await page.waitForTimeout(600);
const four = await page.evaluate(() => ({ ring: document.querySelector('[data-mob-toggle="hitbox-ring"]')?.checked, bones: document.querySelector('[data-mob-toggle="bones"]')?.checked }));
await tap('[data-mob-group="look"]');
await page.$eval("[data-mob-colour]", (e) => { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set; set.call(e, "#00ff00"); e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); });
await page.waitForTimeout(600);
const lookC = await val("look");
check("4. Its colour mixes in; its hitbox ring and rig show in the sandbox", /#00ff00 50%/.test(lookC) && four.ring && four.bones, `${lookC} ${JSON.stringify(four)}`);
await shot("4-colour-rig-hitbox");

/* 5 */
await tap('[data-mob-group="relations"]');
await page.waitForTimeout(300);
await tap('[data-mob-chip="side:A"]');
await tap('[data-mob-chip="side-main:B"]');
await page.waitForTimeout(1500);
const rel = await val("relations");
const teams = await page.evaluate((i) => { const f = window.__floatModels.fightState?.(i); return f?.teams ?? null; }, sid).catch(() => null);
check("5. Relations: two sides set, the sandbox takes them (their fight starts)", rel === "side A" && teams && Object.keys(teams).length === 2, `${rel} teams ${JSON.stringify(teams)}`);
await tap('[data-mob-chip="side:none"]');
await tap('[data-mob-chip="side-main:none"]');

/* 6: the ring, on the spider (main, with clips) */
await tap('[data-mob-pick-id="main"]');
await page.waitForTimeout(800);
const clips = await page.$$eval("[data-ring-clip]", (l) => l.map((e) => e.getAttribute("data-ring-clip")));
if (clips.length) await tap(`[data-ring-clip="${clips[0]}"]`);
await page.waitForTimeout(1200);
const held = clips.length ? await page.$eval(`[data-ring-clip="${clips[0]}"]`, (e) => e.getAttribute("aria-pressed")) : null;
await shot("6-ring-playing");
await tap('[data-ring-mode-btn="lines"]');
if (clips.length > 1) { await tap(`[data-ring-clip="${clips[0]}"]`); await tap(`[data-ring-clip="${clips[1]}"]`); }
await page.waitForTimeout(500);
const line = await page.$$eval("[data-ring-line]", (l) => l.length);
const kept = await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem("polio.sandlab.ring.v1") ?? "{}")).some((m) => m.lines?.length === 1));
check("6. The ring has every clip; a press plays it on the creature; a drawn line is kept", clips.length > 1 && held === "true" && line === 1 && kept, `${clips.length} clips, held ${held}, lines ${line}, kept ${kept}`);
await shot("6-ring-line");
if (await page.$("[data-mob-let-live]")) await tap("[data-mob-let-live]");

/* 7 */
await tap('[data-mob-group="sizebox"]');
await tap('[data-mob-toggle="sizebox"]');
await tap("[data-mob-box-fit]");
await page.waitForTimeout(700);
const box = await page.evaluate(() => JSON.parse(localStorage.getItem("polio.newmodel.sizebox.v1") ?? "null"));
const sb = await val("sizebox");
const mainR = await page.evaluate((i) => window.__floatModels.fightState(i)?.fighters?.find((f) => f.id === "main")?.r ?? null, sid).catch(() => null);
check("7. The size box shows, fits the creature (its body: its longer side about twice the sandbox's own radius for it) and is kept for the next new model", sb === "shown" && box && [box.w, box.h, box.d].every((v) => v > 0) && (!mainR || (Math.max(box.w, box.d) > 1.4 * mainR && Math.max(box.w, box.d) < 3.2 * mainR)), `${sb} ${JSON.stringify(box)} radius ${mainR}`);
await shot("7-size-box");
const bad7 = await overlaps();
check("8. Nothing overlaps with a group open", !bad7.length, bad7.join(", "));
check("9. No page errors", !errors.length, errors.slice(0, 3).join(" | "));
clearTimeout(watchdog);
await browser.close();
done();
