#!/usr/bin/env node
/**
 * 🚀 RENDERFIX (J, 1 Dec 2026, on crab3r2_stilt's mottled leg: "the colour picker is laggy still and I'm having a hard
 * time separating the colour other than the one I can actually change here … figure out what is causing performance
 * issues the most"). Red on base, green on the branch:
 *
 *   0. pure (partPalette.ts): a two-tone mottled part is two colours with their shares; a soft gradient is one; specks fold;
 *   1. a press on a vertex-painted part shows each of its colours as its own swatch (crab3r2_stilt: 2 or more);
 *   2. the second swatch, chosen and changed, changes only that colour (the first stays), live on the model;
 *   3. a 60-move drag of the colour box: one React commit a move at most and the kept colours written once, not per move;
 *   4. the model view's stage is not measured every frame (the board pane's box read at most a few times a second);
 *   5. with no notice in the corner, the page's buttons are not measured for it;
 *   6. no page errors.
 *
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/renderfix.mjs http://localhost:3344 [--glb <file>]
 *
 * Uses J's crab3r2_stilt.glb from his LanternLive folder (read only). Numbers: tests/renderfix-probe.mjs.
 * Covers: src/features/models/partPalette.ts, src/features/models/viewer.ts, src/features/models/RoundDesk.tsx, src/features/models/float/FloatModels.tsx, src/core/toasts/Toaster.tsx
 */
import { chromium } from "playwright-core";
import fs from "node:fs";
import { checker } from "./header-lib.mjs";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3344").replace(/\/$/, "");
const gi = process.argv.indexOf("--glb");
const GLB = gi > 0 ? process.argv[gi + 1] : "C:/Users/Josh/Documents/LanternLive/creatures/spidercrab/takes_r3/crab3r2_stilt.glb";
const { check, done } = checker();
/** Two colours the same within rounding (sRGB ↔ linear on the way through the model). */
const near = (a, b) => !!a && !!b && [1, 3, 5].every((i) => Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)) <= 2);

/* ------------------------------------------------------------ 0. pure */
{
  const P = await import("../src/features/models/partPalette.ts").catch(() => null);
  if (!P) check("0: partPalette.ts exists", false, "missing (base)");
  else {
    const brown = [0.42, 0.3, 0.18], green = [0.3, 0.45, 0.2], rgb = [];
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 0.04;
    for (let i = 0; i < 700; i++) rgb.push(...brown.map((v) => v + rnd()));
    for (let i = 0; i < 300; i++) rgb.push(...green.map((v) => v + rnd()));
    for (let i = 0; i < 5; i++) rgb.push(0.95, 0.05, 0.9);
    const p = P.partPalette(rgb);
    check("0: a mottled brown/green part is two colours, biggest first, specks folded", p.centres.length === 2 && Math.abs(p.share[0] - 0.7) < 0.03 && p.centres[0][1] < p.centres[1][1] && p.assign[0] === 0 && p.assign[800] === 1, JSON.stringify({ c: p.centres, s: p.share }));
    const grad = []; for (let i = 0; i < 100; i++) grad.push(0.5 + i * 0.0008, 0.5, 0.5);
    check("0: a soft gradient is one colour", P.partPalette(grad).centres.length === 1);
    check("0: hex both ways", P.hexOf(P.rgbOf("#6b4a2e")) === "#6b4a2e" && P.isPartKey(P.partKey("leg", "#112233")) && !P.isPartKey("crab_shell"));
  }
}

if (!fs.existsSync(GLB)) { check(`the crab file is on this PC (${GLB})`, false); done(); process.exit(); }

/* ------------------------------------------------------------ the browser */
/* The real graphics card (as J sees it): headless software drawing runs ~2 frames a second, too slow to tell per frame from per half second. */
const browser = await chromium.launch({ args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.addInitScript(() => {
  try { localStorage.setItem("polio.helper.seen", "1"); localStorage.removeItem("polio.rounddesk.colours"); } catch {}
  const rf = (window.__rf = { commits: 0, writes: 0, paneReads: 0, cornerScans: 0, frames: 0 });
  const tickF = () => { rf.frames++; requestAnimationFrame(tickF); };
  requestAnimationFrame(tickF);
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = { supportsFiber: true, renderers: new Map(), inject() { return 1; }, onCommitFiberRoot() { rf.commits++; }, onCommitFiberUnmount() {}, onPostCommitFiberRoot() {}, onScheduleFiberRoot() {}, checkDCE() {}, isDisabled: false };
  const set = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) { if (k === "polio.rounddesk.colours") rf.writes++; return set.call(this, k, v); };
  const box = Element.prototype.getBoundingClientRect;
  Element.prototype.getBoundingClientRect = function () { if (this.hasAttribute?.("data-studio-scroll")) rf.paneReads++; return box.call(this); };
  const qa = Document.prototype.querySelectorAll;
  Document.prototype.querySelectorAll = function (s) { if (typeof s === "string" && s.includes("data-corner-avoid")) rf.cornerScans++; return qa.call(this, s); };
});
await page.route("http://127.0.0.1:47821/**", (r) => r.abort());
await page.route("**/renderfix-test/*.glb", (r) => r.fulfill({ status: 200, contentType: "model/gltf-binary", body: fs.readFileSync(GLB) }));

try {
  await openBoard(page, BASE, "solface");
  await page.waitForFunction(() => !!window.__floatModels, null, { timeout: 120_000 });
  /* 5. corner: nothing in it, two seconds */
  await page.evaluate(() => { window.__rf.cornerScans = 0; });
  await page.waitForTimeout(2000);
  const scans = await page.evaluate(() => window.__rf.cornerScans);
  check("5. with no notice in the corner, the page's buttons are not measured for it", scans === 0, `${scans} scans in 2 s`);

  const id = await page.evaluate(() => window.__floatModels.view({ name: "crab3r2_stilt", url: "/renderfix-test/crab3r2_stilt.glb", ext: "glb" }));
  await page.waitForFunction((x) => !!document.querySelector(`[data-split-host="${x}"] [data-float-ready]`), id, { timeout: 120_000 }).catch(() => {});
  await page.waitForTimeout(1500);
  /* 4. the stage fitter */
  await page.evaluate(() => { window.__rf.paneReads = 0; window.__rf.frames = 0; });
  await page.waitForTimeout(3000);
  const { paneReads: reads, frames } = await page.evaluate(() => window.__rf);
  check("4. the model view's stage is not measured every frame", frames >= 4 && reads <= Math.max(2, frames / 4) + 7, `${reads} reads of the board pane's box over ${frames} frames (3 s)`);

  /* 1. pick a painted part */
  await page.locator("[data-model-round-desk-open]").first().click();
  await page.waitForSelector("[data-model-round-desk]", { timeout: 10_000 });
  await page.evaluate((x) => window.__floatModels.holdAt(x, 0), id);
  const host = await page.locator(`[data-split-host="${id}"] canvas`).first().boundingBox();
  let picked = null, sw = 0;
  const spots = [];
  for (let gy = 1; gy < 10; gy++) for (let gx = 1; gx < 10; gx++) spots.push([gx / 10, gy / 10]);
  spots.sort((p, q) => Math.hypot(p[0] - 0.5, p[1] - 0.55) - Math.hypot(q[0] - 0.5, q[1] - 0.55));
  for (const [fx, fy] of spots) {
    await page.mouse.click(host.x + host.width * fx, host.y + host.height * fy);
    await page.waitForTimeout(150);
    picked = await page.locator("[data-model-round-desk-part]").getAttribute("data-model-round-desk-part").catch(() => null);
    sw = await page.locator("[data-part-swatch]").count();
    if (picked && sw >= 2) break;
  }
  check("1. a press on a painted part shows each of its colours as its own swatch", !!picked && sw >= 2, `${picked}: ${sw} swatches`);

  /* 2. the second colour alone */
  const before = await page.evaluate(([x, m]) => window.__floatModels.partColours?.(x, m), [id, picked]);
  if (sw >= 2) await page.locator("[data-part-swatch]").nth(1).click();
  /* 3. a 60-move drag */
  const drag = await page.evaluate(async () => {
    const el = document.querySelector("[data-model-round-desk-colour]");
    if (!el) return null;
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    await new Promise((r) => requestAnimationFrame(() => r()));
    window.__rf.commits = 0; window.__rf.writes = 0;
    for (let i = 0; i < 60; i++) {
      set.call(el, `#${(i * 4).toString(16).padStart(2, "0")}c8ff`);
      el.dispatchEvent(new Event("input", { bubbles: true }));
      await new Promise((r) => requestAnimationFrame(() => r()));
    }
    const during = { commits: window.__rf.commits, writes: window.__rf.writes };
    await new Promise((r) => setTimeout(r, 800));
    return { ...during, after: window.__rf.writes, value: el.value };
  });
  const after = await page.evaluate(([x, m]) => window.__floatModels.partColours?.(x, m), [id, picked]);
  check("2. the chosen colour changes alone, live on the model", !!before && !!after && near(after[0].hex, before[0].hex) && near(after[1].hex, drag?.value) && !near(before[1].hex, drag?.value),
    JSON.stringify({ before: before?.map((c) => c.hex), after: after?.map((c) => c.hex), value: drag?.value }));
  check("3. a drag: at most one React commit a move, and the colours kept once it rests (not per move)", !!drag && drag.commits <= 66 && drag.writes <= 1 && drag.after >= 1 && drag.after <= 2, JSON.stringify(drag));
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem("polio.rounddesk.colours") ?? "{}"));
  check("3. kept under the part and the colour it was", Object.keys(kept.crab3r2_stilt ?? {}).some((k) => k.startsWith(`${picked}|#`)), JSON.stringify(kept));
} catch (e) {
  check("the run finished", false, e.message);
}
check("6. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
done();
