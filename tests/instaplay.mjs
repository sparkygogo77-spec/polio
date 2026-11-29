#!/usr/bin/env node
/**
 * 🎮 INSTAPLAY (J, 29 Nov 2026, play-testing the new swings: "ITS TAKING ME BACK TO THIS MENU I DONT WANT THIS MENU TO
 * NAVIGATE JUST LET ME INSTA PLAY EACH FILE").
 *
 * A stand-in Helper over a LanternLive holding J's round 7 web-swing takes (L1–L4, copied from this PC; skipped when
 * absent). Play's sandbox, its Takes list:
 *   1. pressing a take puts J straight into playing it: the game takes the mouse, the menu goes, the take is in;
 *   2. N (still playing) goes to the next untested take and ticks the one just played; the menu stays away;
 *   3. ] goes to the next take, [ to the one before;
 *   4. R starts the take again at its start (not the tower);
 *   5. the strip in play names the take and the keys;
 *   6. no page errors.
 * Headless Chromium grants the mouse here through a stand-in for requestPointerLock (the real one needs a person).
 *
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/instaplay.mjs http://localhost:3276
 *
 * Covers: src/features/playtest/Playtest.tsx, src/features/playtest/PlayStage.ts
 */
import { copyFileSync, existsSync, mkdirSync, mkdtempSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checker, open } from "./header-lib.mjs";
import { rigGlb } from "./viewer-rig.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3276").replace(/\/$/, "");
const SRC = "C:/Users/Josh/Documents/LanternLive/movement/webswing/round-7/";
const TAKES = ["webswing_r7_l1", "webswing_r7_l2", "webswing_r7_l3", "webswing_r7_l4"];
if (!TAKES.every((t) => existsSync(`${SRC}${t}.glb`))) { console.log(`SKIP: J's round 7 takes are not on this PC (${SRC})`); process.exit(0); }
const { check, done } = checker();

const home = mkdtempSync(join(tmpdir(), "instaplay-"));
const dir = join(home, "Documents", "LanternLive", "movement", "webswing", "round-7");
mkdirSync(dir, { recursive: true });
for (const t of TAKES) copyFileSync(`${SRC}${t}.glb`, join(dir, `${t}.glb`));
const Sv = await import("../helper/server/server.ts");
const { Pairing } = await import("../helper/server/pairing.ts");
const helper = await Sv.startHelperServer({
  runner: { subscribe: () => () => {}, snapshot: () => [], submit: async () => ({}), control: async () => ({ ok: true }) }, pairing: new Pairing({ show() {} }), port: 0, builderOrigin: new URL(BASE).origin,
  modelHome: home, blender: "C:/fake/blender.exe", modelCache: join(home, "cache"), blenderRun: async () => ({ code: 1, err: "not here" }),
});
const call = (path, origin) => new Promise((resolve, reject) => {
  const req = request({ host: "127.0.0.1", port: helper.port, path, headers: origin ? { origin } : {} }, (res) => { const parts = []; res.on("data", (c) => parts.push(c)); res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, buf: Buffer.concat(parts) })); });
  req.on("error", reject); req.end();
});

const { page, errors, close } = await open(BASE);
/* The mouse is granted at once (headless has no person to grant it). */
await page.addInitScript(() => {
  let held = null;
  Object.defineProperty(Document.prototype, "pointerLockElement", { configurable: true, get: () => held });
  HTMLElement.prototype.requestPointerLock = function () { held = this; window.__locks = (window.__locks ?? 0) + 1; document.dispatchEvent(new Event("pointerlockchange")); return Promise.resolve(); };
  Document.prototype.exitPointerLock = function () { held = null; document.dispatchEvent(new Event("pointerlockchange")); };
});
await page.route("http://127.0.0.1:47821/projects/**", async (route) => {
  const r = route.request(), u = new URL(r.url());
  if (u.pathname === "/projects/preview") return route.fulfill({ status: 404, contentType: "application/json", body: '{"ok":false}' });
  const res = await call(u.pathname + u.search, r.headers()["origin"] ?? new URL(BASE).origin);
  const headers = Object.fromEntries(Object.entries(res.headers).filter(([k]) => !["connection", "transfer-encoding", "keep-alive", "date"].includes(k)));
  return route.fulfill({ status: res.status, headers, body: res.buf });
});
await page.route("**/instaplay-test/*.glb", (route) => route.fulfill({ status: 200, contentType: "model/gltf-binary", body: rigGlb({ fps: 24 }) }));

const state = () => page.evaluate(() => { const s = window.__playtest; return { menu: !!document.querySelector("[data-playtest-menu]"), take: s?.take?.name ?? null, x: s ? +s.player.pos[0].toFixed(1) : null, locks: window.__locks ?? 0, ticks: JSON.parse(localStorage.getItem("polio.playtest.tested.v1") ?? localStorage.getItem(Object.keys(localStorage).find((k) => /tested|ticks/i.test(k)) ?? "") ?? "[]"), strip: document.querySelector("[data-playtest-take-strip]")?.textContent ?? "" }; });
const until = (name) => page.waitForFunction((n) => window.__playtest?.take?.name === n, name, { timeout: 60_000 }).catch(() => {});

try {
  await page.goto(`${BASE}/models?model=${encodeURIComponent("/instaplay-test/walk.glb")}&name=walk`);
  await page.waitForSelector("[data-model-game]", { timeout: 90_000 });
  await page.locator("[data-model-game]").click();
  /* 🎮 PLAYTAKE: Play from a take opens in the game; Esc (the mouse let go) brings the menu. */
  await page.waitForFunction(() => !!window.__playtest, null, { timeout: 60_000 });
  await page.waitForTimeout(500);
  await page.evaluate(() => document.exitPointerLock());
  await page.waitForFunction(() => !!document.querySelector("[data-playtest-menu]"), null, { timeout: 30_000 });
  await page.locator('[data-playtest-takes] button', { hasText: "webswing_r7_l2" }).first().waitFor({ timeout: 60_000 });

  /* 1. One press: playing. */
  await page.locator('[data-playtest-takes] button', { hasText: "webswing_r7_l2" }).first().click();
  await until("webswing_r7_l2");
  await page.waitForTimeout(400);
  const a = await state();
  check("1. pressing a take puts J straight into playing it: the mouse is the game's, no menu, the take in, J at its start (x 90)", !a.menu && a.locks >= 1 && a.take === "webswing_r7_l2" && Math.abs(a.x - 90) < 4, JSON.stringify(a));

  /* 2. N: the next untested, the last one ticked. */
  await page.keyboard.press("KeyN");
  await until("webswing_r7_l3");
  await page.waitForTimeout(300);
  const b = await state();
  check("2. N goes to the next untested take (L3) and ticks L2; still playing, no menu", !b.menu && b.take === "webswing_r7_l3" && b.ticks.some((t) => /r7_l2/.test(t)) && Math.abs(b.x - 180) < 4, JSON.stringify(b));

  /* 3. ] and [. */
  await page.keyboard.press("BracketRight");
  await until("webswing_r7_l4");
  const c = await state();
  await page.keyboard.press("BracketLeft");
  await until("webswing_r7_l3");
  const d = await state();
  check("3. ] goes to the next take (L4), [ back to the one before (L3), no menu", c.take === "webswing_r7_l4" && d.take === "webswing_r7_l3" && !c.menu && !d.menu, JSON.stringify({ c: c.take, d: d.take }));

  /* 4. R: this take again, at its start. */
  await page.evaluate(() => { const p = window.__playtest.player; p.pos = [p.pos[0] + 30, p.pos[1], p.pos[2] + 30]; });
  await page.keyboard.press("KeyR");
  await page.waitForTimeout(300);
  const e = await state();
  check("4. R starts the take again at its start (L3 at x 180), not the tower", e.take === "webswing_r7_l3" && Math.abs(e.x - 180) < 4 && !e.menu, JSON.stringify(e));

  /* 5. The strip. */
  check("5. the strip in play names the take and its keys", /webswing_r7_l3/.test(e.strip) && /N/.test(e.strip) && /next untested/.test(e.strip) && /again/.test(e.strip), e.strip);
  await page.screenshot({ path: "C:/Users/Josh/Downloads/Pleo/handovers/open/takeview/instaplay.png" });
  check("6. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} finally {
  await close();
  helper.close?.();
}
done();
process.exit(0);
