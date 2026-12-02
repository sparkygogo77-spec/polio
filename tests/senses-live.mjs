#!/usr/bin/env node
/**
 * 👁 SENSES live (J, 2 Dec): a sandbox with the spider crab and a titanoboa. The snake's two sight cones come from its
 * head and turn with it; dragging the cone's end handle with the mouse changes how far it sees; every strike that lands
 * has its striking part within reach of the other's body (none from afar).
 *
 *   node tests/senses-live.mjs [http://localhost:3358]     (needs the Helper on :47821 for the models)
 *
 * Red on base: no senseState hook (flat rings, circle-range strikes).
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3358").replace(/\/$/, "");
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const SHOTS = process.env.SHOTS ?? "";
const { check, done } = checker();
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
await page.evaluate(() => { try { for (const k of ["polio.sandbox.sizes.v1", "polio.sandbox.v1", "polio.sandbox.senses.v1", "polio.sandbox.tune.v1"]) localStorage.removeItem(k); } catch { /* fresh */ } });
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
await page.evaluate(() => window.__home?.leave?.());
await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 300_000 });
await page.waitForTimeout(1500);

const take = (name, path) => ({ name, url: H + encodeURIComponent(path), ext: "glb" });
const CRAB = take("spidercrab_clips", "creatures/spidercrab/spidercrab_clips.glb");
const SNAKE = take("titanoboa_r1_t1", "creatures/titanoboa/titanoboa_r1_t1.glb");
const shot = (path) => page.screenshot({ path, timeout: 90_000, animations: "disabled", caret: "initial" }).catch((e) => console.log("picture not taken:", e.message.split("\n")[0]));
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const ok = await page.evaluate(() => ["senseState", "senseSet", "tuneSet", "fightSet"].every((k) => typeof window.__floatModels[k] === "function"));
check("1. The sandbox has senses (hook)", ok);
if (!ok) { clearTimeout(watchdog); await browser.close(); done(); process.exit(1); }

const id = await F("sandbox", [CRAB, SNAKE]);
const st0 = await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.guests.length === 1 && s.mainAt ? s : null; }, id, { timeout: 300_000, polling: 1000 }).then((h) => h.jsonValue()).catch(() => null);
check("2. The spider crab's sandbox opens with the titanoboa", !!st0);
if (!st0) { clearTimeout(watchdog); await browser.close(); done(); process.exit(1); }
const snake = st0.guests[0].id;
await F("fightSet", id, { rings: ["all", true] });
/* Its pane: the Titanoboa tile (the camera goes to it). */
await page.locator("[data-behaviour-pane] button", { hasText: "Titanoboa" }).first().click({ timeout: 30_000 }).catch((e) => console.log("tile:", e.message.split("\n")[0]));
await page.waitForTimeout(3000);

const S = (m) => F("senseState", id, m);
const a = await S(snake);
const yawOf = (d) => Math.atan2(d[0], d[2]);
const wrap = (x) => { x %= Math.PI * 2; if (x > Math.PI) x -= Math.PI * 2; if (x < -Math.PI) x += Math.PI * 2; return x; };
const axis = a ? (a.axis * Math.PI) / 180 : 0;
const follows = (s) => s && s.eyes.length === 2 && s.eyes.every((e) => Math.min(Math.abs(wrap(yawOf(e.dir) - (s.heading + s.headYaw) - axis)), Math.abs(wrap(yawOf(e.dir) - (s.heading + s.headYaw) + axis))) < 0.05);
check("3. The snake has two sight cones, one per eye, turned out to each side of its head (a snake: side eyes, small overlap)", !!a && a.species === "snake" && follows(a), JSON.stringify(a && { species: a.species, half: a.half, axis: a.axis, eyes: a.eyes, heading: a.heading, headYaw: a.headYaw }));
await page.waitForTimeout(6000);
const b = await S(snake);
check("4. As its head and body turn, the cones turn with them", follows(b) && (Math.abs(wrap(b.heading + b.headYaw - a.heading - a.headYaw)) > 0.01 ? Math.abs(wrap(yawOf(b.eyes[0].dir) - yawOf(a.eyes[0].dir))) > 0.01 : true), JSON.stringify({ before: [a?.heading, a?.headYaw, a?.eyes[0].dir], after: [b?.heading, b?.headYaw, b?.eyes[0].dir] }));
const crab = await S("main");
check("5. The spider crab reads as a crab (stalk eyes) with its claw as its striking part", !!crab && crab.species === "crab" && crab.tip[1] > 0, JSON.stringify(crab && { species: crab.species, tip: crab.tip, tipAt: crab.tipAt, core: crab.core, parts: crab.parts }));
if (SHOTS) await shot(`${SHOTS}/1-cones.png`);

/* A real mouse drag of the cone's end handle, outward along the cone. */
await F("senseSet", id, snake, { see: 6 });
/* Held still while J drags (Play off). */
await F("pause", id, true);
await F("senseLook", id, snake);
await page.waitForTimeout(1500);
const h = await S(snake);
const from = h?.handles?.see?.screen, eye = h?.eyeScreen;
let dragged = null;
if (from && eye) {
  const to = [from[0] + (from[0] - eye[0]) * 0.6, from[1] + (from[1] - eye[1]) * 0.6];
  const on = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName, from);
  await page.mouse.move(from[0], from[1]); await page.mouse.down();
  for (let k = 1; k <= 6; k++) { await page.mouse.move(from[0] + (to[0] - from[0]) * k / 6, from[1] + (to[1] - from[1]) * k / 6); await page.waitForTimeout(150); }
  await page.mouse.up();
  await page.waitForTimeout(800);
  dragged = { on, before: h.see, after: (await S(snake))?.see, own: (await S(snake))?.own };
}
await F("pause", id, false);
check("6. Dragging the cone's end handle with the mouse makes it see further (saved as its own value)", !!dragged && dragged.after > dragged.before + 0.5 && dragged.own?.see > 6, JSON.stringify({ from, eye, ...dragged }));
if (SHOTS) await shot(`${SHOTS}/2-dragged.png`);

/* Fights: every hit's striking part touches the body (within its reach); nothing from afar. */
await F("matchup", id, ["main"], [snake]);
const fs = await page.waitForFunction((i) => { const s = window.__floatModels.fightState(i); return s && s.events.filter((e) => e.kind === "hit" || e.kind === "whiff").length >= 3 ? s : null; }, id, { timeout: 300_000, polling: 1000 }).then((h) => h.jsonValue()).catch(() => null) ?? await F("fightState", id);
const reachOf = { main: crab?.reach ?? 0.1, [snake]: h?.reach ?? 0.1 };
const hits = fs.events.filter((e) => e.kind === "hit");
check("7. Every strike that landed had its striking part within reach of the other's body (none from afar)", hits.every((e) => e.gap <= (reachOf[e.from] ?? 0.1) + 1e-6) && fs.events.some((e) => e.kind === "hit" || e.kind === "whiff"),
  JSON.stringify(fs.events.filter((e) => e.kind === "hit" || e.kind === "whiff").slice(-8).map((e) => ({ k: e.kind, from: e.from.slice(0, 10), gap: e.gap === undefined ? null : Math.round(e.gap * 100) / 100 }))) + " reach " + JSON.stringify(reachOf));
if (SHOTS) await shot(`${SHOTS}/3-fight.png`);
const t = await F("tuneSet", id, { reach: 2, damage: 1.5 }), back = await F("tuneSet", id, null);
check("8. Settings change and Reset to Minecraft puts 1× back", t?.reach === 2 && t?.damage === 1.5 && Object.values(back ?? {}).every((v) => v === 1), JSON.stringify({ t, back }));
await F("fightSet", id, { rings: ["all", false] });
await page.waitForTimeout(800);
check("9. No page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
clearTimeout(watchdog);
await browser.close();
process.exit(done());
