#!/usr/bin/env node
/**
 * 🎛 LIVETUNE live: the Tune panel in the sandbox and the chats' door (`window.__tune`).
 *
 *   node --import file:///C:/Users/Josh/Downloads/New%20folder/shared/pw-args.mjs tests/livetune-live.mjs [http://localhost:3383]
 *   (needs the Helper on :47821 for the model; SHOTS=<folder> saves a picture)
 *
 * Covers: src/features/tune/registry.ts src/features/tune/TunePanel.tsx src/features/tune/stageSettings.ts src/features/tune/door.ts
 * Red on base: no Tune button, no `window.__tune`.
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { addTuneAsk, tuneAsksAfter, tuneReply } from "../helper/server/tune.ts";

const BASE = (process.argv[2] ?? "http://localhost:3383").replace(/\/$/, "");
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const ME = "🎛 LIVETUNE";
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
/* The Helper's tune door, stood in for by its own code over a folder of this run (the real Helper answers the live Builder only). */
const TUNE = mkdtempSync(join(tmpdir(), "livetune-"));
await page.route("http://127.0.0.1:47821/lanes/tune**", async (route) => {
  const rq = route.request(), cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type" };
  if (rq.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
  const out = rq.method() === "POST" ? tuneReply(TUNE, JSON.parse(rq.postData() ?? "null")) : tuneAsksAfter(TUNE, Number(new URL(rq.url()).searchParams.get("after") ?? 0));
  await route.fulfill({ status: 200, headers: { ...cors, "content-type": "application/json" }, body: JSON.stringify(out) });
});
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await seedBoard(page, readBoard("pst"));
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
await page.waitForFunction(() => !!window.__home || !!window.__floatModels, null, { timeout: 300_000 });
await page.evaluate(() => window.__home?.leave?.());
await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 300_000 });
await page.waitForTimeout(3000);
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const T = (fn, ...a) => page.evaluate(([f, a]) => window.__tune[f](...a), [fn, a]);
const id = await F("sandbox", [{ name: "spidercrab_clips", url: H + encodeURIComponent("creatures/spidercrab/spidercrab_clips.glb"), ext: "glb" }]);
const st = await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.mainAt ? s : null; }, id, { timeout: 300_000, polling: 100 }).then((h) => h.jsonValue()).catch(() => null);
check("1. A sandbox opens with the spider crab", !!st);
const btn = page.locator("[data-tune-toggle]:visible").first();
check("2. The Tune button is in the sandbox's row, and the chats' door is open", (await btn.count()) === 1 && (await page.evaluate(() => typeof window.__tune?.set === "function")));
if (!(await btn.count())) { clearTimeout(watchdog); await browser.close(); done(); process.exit(1); }
const list = await T("list");
check("3. The registry lists the settings, each with a label, a default and its owner file", list.length >= 25 && list.every((s) => s.label && s.def !== undefined && /^src\//.test(s.owner)), `${list.length} settings`);

/* The panel: search, change, the sandbox follows. */
await btn.click();
await page.locator("[data-tune-search]").fill("size");
const slider = page.locator('input[data-tune-input="creature.size"]');
check("4. Search finds Size (groups open on a search)", (await slider.count()) === 1 && (await page.locator('[data-tune-row="creature.pace"]').count()) === 0);
const size0 = await F("size", id);
await slider.evaluate((el) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, "2"); el.dispatchEvent(new Event("input", { bubbles: true })); });
await page.waitForTimeout(300);
const size1 = await F("size", id);
check("5. Size moved in the panel: the creature in the sandbox is that size", Math.abs(size0 - 1) < 1e-6 && Math.abs(size1 - 2) < 1e-6, `${size0} → ${size1}`);
check("6. The changed row is lit and the button counts it", (await page.locator('[data-tune-row="creature.size"][data-changed="1"]').count()) === 1 && (await page.locator("[data-tune-count]").first().getAttribute("data-tune-count")) === "1");

/* The door: what doesn't fit is refused, the range holds; a chat sets one, the panel shows it with who. */
const bad = await T("set", "camera.turn", "fast", ME);
const far = await T("set", "camera.turn", 500, ME);
check("7. The door refuses what doesn't fit and clamps to the range", !bad.ok && far.ok && far.value === 3, JSON.stringify({ bad: bad.error, far: far.value }));
await T("reset", "camera.turn", ME);
const r = await T("set", "camera.fov", 70, ME);
await page.locator("[data-tune-search]").fill("field of view");
await page.waitForTimeout(300);
const shown = await page.locator('[data-tune-value="camera.fov"]').textContent();
const who = await page.locator('[data-tune-log-row="camera.fov"]').first().getAttribute("data-who");
check("8. A chat sets Field of view through the door: the panel shows 70 and who did it", r.ok && /70/.test(shown ?? "") && who === ME, `${shown} by ${who}`);
if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/tune.png`, timeout: 90_000, animations: "disabled" }).catch(() => {});

/* Undo, reset. */
await page.locator("[data-tune-undo]").click();
await page.waitForTimeout(200);
const fovBack = (await T("get", "camera.fov")).value;
check("9. Undo in the panel takes back the chat's change", fovBack === 40, String(fovBack));
await page.locator("[data-tune-search]").fill("size");
await page.locator('[data-tune-reset="creature.size"]').click();
await page.waitForTimeout(300);
check("10. Reset restores the default: the creature is its own size again", Math.abs((await F("size", id)) - 1) < 1e-6 && (await T("changed")).length === 0, JSON.stringify(await T("changed")));

/* Kept per sandbox. */
await T("set", "creature.pace", 0.5, ME);
const scope = await T("scope");
const kept = await page.evaluate((k) => localStorage.getItem(k), `polio.livetune.${scope.id}.v1`);
check("11. A change is kept under this sandbox's own key", scope.id === id && JSON.parse(kept ?? "{}")["creature.pace"] === 0.5, `${scope.id} ${kept}`);
await T("reset", "creature.pace");
/* A chat outside the browser: its ask goes through the Helper, the Builder does it and answers. */
const sent = () => { try { return JSON.parse(readFileSync(join(TUNE, "state.json"), "utf8")); } catch { return null; } };
const t0 = Date.now(); while (!sent() && Date.now() - t0 < 20_000) await page.waitForTimeout(300);
check("12. The Builder sends its settings to the Helper for chats to read", (sent()?.settings?.length ?? 0) >= 25 && sent().scope === id, `${sent()?.settings?.length} settings`);
const ask = addTuneAsk(TUNE, { who: ME, op: "set", key: "creature.size", value: 1.5 });
const t1 = Date.now(); while (!sent()?.results?.[String(ask.id)] && Date.now() - t1 < 20_000) await page.waitForTimeout(300);
const res = sent()?.results?.[String(ask.id)];
check("13. A chat's ask left with the Helper is done on the Builder: the creature is that size, logged with who", !!res?.ok && Math.abs((await F("size", id)) - 1.5) < 1e-6 && (await T("log")).at(-1)?.who === ME, JSON.stringify(res));
const bad2 = addTuneAsk(TUNE, { who: ME, op: "set", key: "no.such", value: 1 });
const t2 = Date.now(); while (!sent()?.results?.[String(bad2.id)] && Date.now() - t2 < 20_000) await page.waitForTimeout(300);
check("14. An ask for a setting that isn't there comes back refused, in words", sent()?.results?.[String(bad2.id)]?.ok === false, JSON.stringify(sent()?.results?.[String(bad2.id)]));
await T("reset", "creature.size");
check("15. No page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
clearTimeout(watchdog);
await browser.close();
process.exit(done());
