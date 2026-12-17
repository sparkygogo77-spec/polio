#!/usr/bin/env node
/**
 * 🗂 RATEDRAWER (J, 17 Dec 2026): the rate drawer, the change boxes and the idle spin, in the model view.
 *
 *   0. pure (drawerRules.ts): versions newest first across the chat's rounds about the same thing; past 5 pruned (the
 *      one in view kept); what is new comes from `fresh`; a change finds the part it names;
 *   1. folded: a thin column on the right edge, the versions newest first, "+2" for the older ones; the model view ends
 *      where it starts (pushed, not covered), and no sandbox panel shares pixels with it;
 *   2. Rate opens it: it slides out, the model view steps over by the difference, the rating (1 to 10) is inside it and
 *      no longer in the take panel;
 *   3. a rating shows on its version's row;
 *   4. a press on an older version puts that version in view;
 *   5. the change boxes: one per new thing; a press lights the part on the model and says which; again puts it out;
 *   6. idle spin: a turntable left on stops once nobody has touched the Builder for the calm wait; frames drawn per
 *      second and the loop's frame time before and after;
 *   7. no page errors.
 *
 *   PW_DEV=3762 node --import file:///C:/Users/Josh/Downloads/New%20folder/shared/pw-args.mjs tests/ratedrawer.mjs http://localhost:3762
 *
 * Covers: src/features/models/float/drawerRules.ts, src/features/models/float/RateDrawer.tsx, src/features/models/float/FloatModels.tsx, src/features/hub/BehaviourPane.tsx, src/features/models/viewer.ts
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { openBoard } from "./lib/board.mjs";
import { rigGlb } from "./viewer-rig.mjs";
import { panelBoxes, overlaps, SANDBOX_PANELS } from "./lib/no-overlap.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3762").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const { check, done } = checker();
const LL = "C:/Users/Josh/Documents/LanternLive/rdtest/";
const opt = (key, extra = {}) => ({ key, label: key, picture: "x.png", model: `rd_m16_${key.toLowerCase()}`, glb: `${LL}rd_m16_${key.toLowerCase()}.glb`, ...extra });
const NEW = { id: "rdm16-3", lane: "gunrefine", title: "🔭 M16 round 3: the rear sight", at: "2026-12-17T01:00:00Z", options: [opt("G"), opt("H", { new: "Taller rear sight. Body plates thicker; New sling swivel" })] };
const MID = { id: "rdm16-2", lane: "gunrefine", title: "🔭 M16 round 2", at: "2026-12-16T01:00:00Z", options: [opt("D"), opt("E"), opt("F")] };
const OLD = { id: "rdm16-1", lane: "gunrefine", title: "🔭 M16 round 1", at: "2026-12-15T01:00:00Z", options: [opt("A"), opt("B")] };
const OTHER = { id: "rdak-1", lane: "gunrefine", title: "AK-74U redo", at: "2026-12-17T02:00:00Z", options: [{ key: "Z", label: "Z", picture: "x.png", model: "rd_ak_z", glb: `${LL}rd_ak_z.glb` }] };
const ROUNDS = [OTHER, NEW, MID, OLD];

/* ------------------------------------------------------------ 0. pure */
{
  const R = await import("../src/features/models/float/drawerRules.ts");
  const take = (o) => (o.glb ? { name: o.model, url: `/x/${o.model}.glb` } : null);
  const v = R.versionsOf(ROUNDS, "rd_m16_h", take);
  check("0a. versions newest first across the M16's rounds, not the AK's", v.map((x) => x.key).join("") === "HGFEDBA" && v[0].current, v.map((x) => x.key).join(""));
  const s = R.shownVersions(v, false), s2 = R.shownVersions(R.versionsOf(ROUNDS, "rd_m16_a", take), false);
  check("0b. past 5 pruned from view; the one in view kept", s.shown.length === 5 && s.hidden === 2 && s2.shown.length === 6 && s2.shown.at(-1).key === "A" && s2.hidden === 1, JSON.stringify([s.hidden, s2.shown.map((x) => x.key)]));
  const c = R.changesOf(NEW, { ...NEW.options[1], fresh: NEW.options[1].new }); /* the feed reads the chat's `new` as `fresh` */
  check("0c. what is new: the chat's fresh words, one box each", c.map((x) => x.says).join("|") === "Taller rear sight|Body plates thicker|New sling swivel", JSON.stringify(c));
  check("0d. a change finds the part it names", R.partsFor("Taller rear sight", ["m16_body", "m16_sight_rear", "m16_barrel"]).join() === "m16_sight_rear" && R.partsFor("Barrels longer", ["m16_barrel_1"]).join() === "m16_barrel_1" && R.partsFor("More shine", ["m16_body"]).length === 0);
}

/* ------------------------------------------------------------ the browser */
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const FEED = { decisions: [], merges: [], checks: [], iterations: ROUNDS, coordinators: [] };
const glb = rigGlb({ fps: 24 });
await page.route(`${HELPER}/**`, (r) => {
  const u = new URL(r.request().url()), method = r.request().method();
  const cors = { "access-control-allow-origin": new URL(BASE).origin, vary: "Origin" };
  const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
  if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type, x-polio-preview" }, body: "" });
  if (method === "POST") return json({ ok: true, at: new Date().toISOString() });
  if (u.pathname === "/health") return json({ helper: true, paired: true });
  if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
  if (u.pathname === "/projects/model") return r.fulfill({ status: 200, contentType: "model/gltf-binary", headers: cors, body: glb });
  return r.fulfill({ status: 404, headers: cors, body: "" });
});
await page.route(/\/api\/lanes(\/file)?(\?.*)?$/, (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
const urlOf = (k) => `${HELPER}/projects/model?project=lanterns&path=${encodeURIComponent(`rdtest/rd_m16_${k}.glb`)}`;
const box = (sel) => page.evaluate((s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r ? { l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width) } : null; }, sel);

let code = 1;
try {
  await page.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.removeItem("polio.ratedrawer.open"); } catch {} });
  await openBoard(page, BASE, "solface");
  await page.waitForFunction(() => { window.__home?.leave?.(); return !!window.__floatModels?.view; }, null, { timeout: 400_000, polling: 1000 });
  const id = await page.evaluate((u) => window.__floatModels.view({ name: "rd_m16_h", url: u, ext: "glb" }), urlOf("h"));
  await page.waitForSelector("[data-rate-drawer]", { timeout: 60_000 }).catch(() => {});
  await page.waitForFunction(() => document.querySelectorAll("[data-rate-drawer-version]").length > 0, null, { timeout: 30_000 }).catch(() => {});
  await page.waitForTimeout(800);

  /* 1 */
  const fold = await box("[data-rate-drawer]"), view1 = await box(`[data-float-model="${id}"]`);
  const chips = await page.$$eval("[data-rate-drawer-version]", (els) => els.map((e) => e.getAttribute("data-rate-drawer-version")));
  const older = await page.getAttribute("[data-rate-drawer-older]", "data-rate-drawer-older").catch(() => null);
  check("1. folded: a thin column, versions newest first, the older two pruned", (await page.getAttribute("[data-rate-drawer]", "data-rate-drawer")) === "folded" && fold?.w === 56 && chips.join() === "rdm16-3:H,rdm16-3:G,rdm16-2:F,rdm16-2:E,rdm16-2:D" && older === "2", JSON.stringify({ fold, chips, older }));
  check("1b. the model view ends where the drawer starts (pushed, not covered)", !!view1 && !!fold && Math.abs(view1.r - fold.l) <= 1, JSON.stringify({ view1, fold }));
  const bad1 = overlaps(await panelBoxes(page, SANDBOX_PANELS));
  check("1c. no panel shares pixels with another", bad1.length === 0, JSON.stringify(bad1));

  /* 2 */
  await page.click("[data-rate-drawer-open]");
  await page.waitForTimeout(500);
  const open = await box("[data-rate-drawer]"), view2 = await box(`[data-float-model="${id}"]`);
  const inDrawer = await page.evaluate(() => ({ rate: !!document.querySelector("[data-rate-drawer] [data-rate10]"), paneRate: !!document.querySelector("[data-behaviour-pane] [data-pane-verdict]") }));
  check("2. Rate slides it out; the model view steps over; the rating lives in it, not in the take panel", open?.w === 300 && !!view2 && Math.abs(view1.w - view2.w - 244) <= 2 && Math.abs(view2.r - open.l) <= 1 && inDrawer.rate && !inDrawer.paneRate, JSON.stringify({ open, view2, inDrawer }));
  const bad2 = overlaps(await panelBoxes(page, SANDBOX_PANELS));
  check("2b. open, still nothing overlaps", bad2.length === 0, JSON.stringify(bad2));

  /* 3 */
  await page.click('[data-rate-drawer] [data-rate-pip="8"]');
  await page.waitForTimeout(300);
  const row = await page.textContent('[data-rate-drawer-row="rdm16-3:H"]');
  check("3. the rating shows on its version's row", /8\/10/.test(row ?? ""), row ?? "");

  /* 5 (before stepping away) */
  const n = await page.getAttribute("[data-change-boxes]", "data-change-boxes").catch(() => null);
  await page.click('[data-change-box="1"]');
  await page.waitForTimeout(300);
  const lit = await page.evaluate((x) => ({ pressed: document.querySelector('[data-change-box="1"]')?.getAttribute("aria-pressed"), lit: document.querySelector("[data-change-lit]")?.getAttribute("data-change-lit"), marker: !!window.__floatModels.smart(x)?.marker }), id);
  await page.click('[data-change-box="1"]');
  await page.waitForTimeout(200);
  const out = await page.evaluate((x) => ({ pressed: document.querySelector('[data-change-box="1"]')?.getAttribute("aria-pressed"), marker: !!window.__floatModels.smart(x)?.marker }), id);
  check("5. a box per new thing; a press lights the part it names on the model; again puts it out", n === "3" && lit.pressed === "true" && lit.lit === "Body" && lit.marker && out.pressed === "false" && !out.marker, JSON.stringify({ n, lit, out }));
  const bad5 = overlaps(await panelBoxes(page, SANDBOX_PANELS));
  check("5b. the boxes share no pixels with another panel", bad5.length === 0, JSON.stringify(bad5));

  /* 6: the idle spin, measured on the view in control */
  const rate = (x) => page.evaluate(async (k) => {
    const st = window.__floatModels.smart(k); const d0 = st.counts.drawn, t0 = st.counts.ticks; const gaps = []; let last = performance.now();
    await new Promise((res) => { const end = last + 2000; const f = (now) => { gaps.push(now - last); last = now; if (now < end) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
    gaps.sort((a, b) => a - b);
    return { drawnPerS: (st.counts.drawn - d0) / 2, ticksPerS: (st.counts.ticks - t0) / 2, frameMs: Math.round(gaps[Math.floor(gaps.length / 2)] * 10) / 10, p95: Math.round(gaps[Math.floor(gaps.length * 0.95)] * 10) / 10, spin: st.turntable };
  }, x);
  await page.evaluate((x) => { const st = window.__floatModels.smart(x); st.paused = true; /* the clip held, so the spin is the only thing moving */ st.turntable = true; st.restAgain(); st.wakeLoop?.(); }, id);
  await page.waitForTimeout(500);
  const before = await rate(id);
  await page.evaluate(() => { window.__restMs = { calm: 1000 }; });
  await page.waitForFunction((x) => !window.__floatModels.smart(x).turntable, id, { timeout: 15_000 }).catch(() => {});
  await page.waitForTimeout(300);
  const after = await rate(id);
  const stopped = await page.evaluate((x) => window.__floatModels.smart(x).counts.spinStopped, id);
  await page.evaluate(() => { delete window.__restMs; });
  console.log(`  frame time: spinning ${before.drawnPerS} frames drawn/s, median ${before.frameMs} ms (p95 ${before.p95}); idle ${after.drawnPerS} drawn/s, median ${after.frameMs} ms (p95 ${after.p95})`);
  check("6. a turntable left on stops when nobody touches the Builder; drawing drops to (near) nothing", before.spin && before.drawnPerS > 10 && !after.spin && stopped >= 1 && after.drawnPerS < before.drawnPerS / 4, JSON.stringify({ before, after, stopped }));

  /* 4 */
  await page.mouse.move(700, 300);
  await page.click('[data-rate-drawer-row="rdm16-2:E"]');
  await page.waitForFunction(() => document.querySelector("[data-rate-drawer] header b")?.textContent === "rd_m16_e", null, { timeout: 20_000 }).catch(() => {});
  const now = await page.evaluate(() => ({ head: document.querySelector("[data-rate-drawer] header b")?.textContent, cur: document.querySelector('[data-rate-drawer-row][aria-current="true"]')?.getAttribute("data-rate-drawer-row") }));
  check("4. a press on an older version puts it in view", now.head === "rd_m16_e" && now.cur === "rdm16-2:E", JSON.stringify(now));

  /* 7 */
  check("7. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
  await page.screenshot({ path: process.env.RD_SHOT || "ratedrawer.png" });
  code = done();
} catch (e) {
  console.error(e);
  check("ran to the end", false, String(e).slice(0, 300));
  code = done() || 1;
} finally {
  await browser.close();
}
process.exit(code);
