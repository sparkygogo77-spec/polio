#!/usr/bin/env node
/**
 * 🌊 SIMVIEW3 part B in a real Builder (J, 2 Dec: "ensure things have free random will"; 03:32: "i want to see the status
 * of what its thinking"): a mammoth's sandbox with a spider and a shark (in the lake), all left alone for 60 s. Each
 * picks at least 3 different actions by itself, no two 10 s windows of its life alike back to back, each choice with a
 * reason; a label over each creature says what it is thinking; the spider's pane shows its needs.
 *
 *   node --import ../shared/pw-args.mjs tests/simview3-will-live.mjs http://localhost:3339
 *
 * Red on base: no mind (the state has no log), so nothing to read.
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3339").replace(/\/$/, "");
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const SHOTS = process.env.SHOTS ?? "";
const { check, done } = checker();
const browser = await chromium.launch();
const watchdog = setTimeout(() => { console.log("watchdog: 900 s"); void browser.close(); process.exit(1); }, 900_000);
const errors = [];
const page = await browser.newPage({ viewport: { width: 1200, height: 700 } });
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
await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 300_000 });
await page.waitForTimeout(1500);
const take = (name, path) => ({ name, url: H + encodeURIComponent(path), ext: "glb" });
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const id = await F("sandbox", [take("mammoth_r3_t2", "creatures/mammoth/mammoth_r3_t2.glb"), take("spiderlegs_orb_weaver", "creatures/spider/legs/spiderlegs_orb_weaver.glb"), take("megalodon_r3_t1", "creatures/shark/megalodon_r3_t1.glb")]);
const st0 = await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.guests.length === 2 && s.mainAt ? s : null; }, id, { timeout: 300_000, polling: 1000 }).then((h) => h.jsonValue()).catch(() => null);
check("1. The mammoth's sandbox opens with the spider and the shark", !!st0);
if (!st0) { clearTimeout(watchdog); await browser.close(); done(); process.exit(1); }
await page.waitForTimeout(62_000);
const s = await F("sandboxState", id), main = await F("mainNow", id);
const windows = (log, upTo, win = 10) => { const out = []; for (let a = 0; a < upTo; a += win) { const prev = [...log].reverse().find((y) => y.t < a); out.push(log.filter((x) => (x.t >= a && x.t < a + win) || x === prev).map((x) => x.action).join(",")); } return out; };
const lives = [{ who: "mammoth (main)", log: main?.log ?? [] }, ...s.guests.map((g) => ({ who: g.name, log: g.log ?? [], water: g.water, inWater: g.inWater }))];
let n = 2;
for (const l of lives) {
  const t0 = l.log[0]?.t ?? 0, rel = l.log.map((x) => ({ ...x, t: x.t - t0 })).filter((x) => x.t < 60);
  const acts = new Set(rel.map((x) => x.action));
  const w = windows(rel, Math.min(60, rel.at(-1)?.t ?? 0));
  const same = w.findIndex((x, i) => i > 0 && x === w[i - 1]);
  check(`${n++}. ${l.who} left alone: ${acts.size} different actions by itself, no two 10 s windows alike back to back, each with a why${l.water ? " (in water: " + l.inWater + ")" : ""}`, acts.size >= 3 && same < 0 && rel.every((x) => / → /.test(x.why)) && (!l.water || l.inWater), JSON.stringify({ acts: [...acts], windows: w, last: rel.slice(-3) }));
}
const labels = await page.evaluate(() => [...document.querySelectorAll("[data-thought]")].map((d) => d.textContent));
check(`${n++}. A label over each creature says what it is thinking`, labels.length >= 3 && labels.every((t) => t && t.length > 3), JSON.stringify(labels));
const spider = s.guests.find((g) => /orb.weaver/.test(g.id));
await F("sandboxSelect", spider.id);
const pane = await page.waitForFunction((g) => { const p = document.querySelector(`[data-guest-pane="${g}"] [data-thoughts]`); return p ? { needs: p.querySelectorAll("[data-need]").length, thinks: p.querySelector("[data-thinks]")?.textContent } : null; }, spider.id, { timeout: 30_000 }).then((h) => h.jsonValue()).catch(() => null);
check(`${n++}. The spider's pane shows what it thinks and its five needs`, !!pane && pane.needs === 5 && !!pane.thinks, JSON.stringify(pane));
if (SHOTS) await page.screenshot({ path: `${SHOTS}/thoughts.png`, timeout: 90_000, animations: "disabled" }).catch((e) => console.log("picture not taken:", e.message.split("\n")[0]));
check(`${n++}. No page errors`, errors.length === 0, errors.slice(0, 3).join(" | "));
clearTimeout(watchdog);
await browser.close();
done();
