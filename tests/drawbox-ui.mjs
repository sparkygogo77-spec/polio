#!/usr/bin/env node
/**
 * 🔲 DRAWBOX in the Builder, with real pointer drags: the button beside Mark up, a centre-out drag makes a box, the round
 * handle rounds it, a drag inside it makes a part on the grid, the prompt and attempts, the draft staying through a reload,
 * and Send carrying every box as one `drawbox` press with a picture (the Helper is answered here, nothing is saved).
 *   node --import ../shared/pw-args.mjs tests/drawbox-ui.mjs http://localhost:3644
 *
 * Covers: src/features/drawbox/DrawboxLayer.tsx, src/features/drawbox/DrawboxButton.tsx, src/features/drawbox/send.ts, src/features/markup/index.ts
 */
import { chromium } from "playwright-core";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3644").replace(/\/$/, "");
let pass = 0, fail = 0;
const check = (name, cond, info = "") => { if (process.env.STEP) console.log("step", name); if (cond) { pass++; console.log(`ok - ${name}`); } else { fail++; console.log(`not ok - ${name} ${info}`); } };

const t0 = Date.now(); const log = (w) => process.env.STEP && console.log(((Date.now() - t0) / 1000).toFixed(1), w);
const browser = await chromium.launch();
log("launched");
const page = await browser.newPage({ viewport: { width: 1400, height: 860 } });
page.setDefaultTimeout(30_000);
const sent = [];
await page.route("http://127.0.0.1:47821/**", async (route) => {
  const r = route.request();
  if (r.method() === "POST" && r.url().endsWith("/lanes/press")) { sent.push(JSON.parse(r.postData() ?? "{}")); return route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ ok: true, at: new Date().toISOString() }) }); }
  if (r.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST" } });
  return route.abort();
});
try {
  await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
  log("version"); await seedBoard(page, readBoard("pst")); log("seeded");
  await page.evaluate(() => { try { localStorage.removeItem("polio.drawbox.v1"); } catch { /* fresh */ } });
  await page.goto(`${BASE}/builder`, { waitUntil: "load", timeout: 300_000 });
  log("builder"); await page.evaluate(() => { window.__home?.leave?.(); }); log("left home");
  const button = page.locator("[data-drawbox-button]").first();
  await page.locator("[data-markup-button]").first().waitFor({ state: "attached", timeout: 120_000 }); await page.waitForTimeout(1500);
  await page.evaluate(() => { window.__home?.leave?.(); }); await page.waitForTimeout(500);
  /* 🎯 CROSSCHIP (J, 11 Dec: one drawing tool): no button of its own until a box is drawn; its command starts it. */
  check("no Draw a box button in the top bar with no boxes waiting", (await button.count()) === 0);
  /* The key works once the page is live: pressed until the palette is there. */
  for (let i = 0; i < 20 && !(await page.locator("[cmdk-input]").isVisible().catch(() => false)); i++) { await page.keyboard.press("Control+k"); await page.waitForTimeout(1500); }
  await page.keyboard.type("Draw a box: prompt inside it"); await page.waitForTimeout(600);
  await page.keyboard.press("Enter"); log("tool on");
  await page.locator('[data-drawbox-layer="on"]').waitFor({ timeout: 10_000 });

  /* 1. Centre-out drag. */
  const c = [640, 420];
  await page.mouse.move(c[0], c[1]); await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(c[0] + 25 * i, c[1] + 15 * i);
  await page.mouse.up();
  const one = await page.locator('[data-drawbox-box="1"]').boundingBox();
  check("a centre-out drag makes a box centred where the press was", !!one && Math.abs(one.x + one.width / 2 - c[0]) <= 4 && Math.abs(one.y + one.height / 2 - c[1]) <= 4 && one.width >= 390 && one.height >= 230, JSON.stringify(one));
  check("the new box is picked and shows its controls", await page.locator('[data-drawbox-controls="1"]').isVisible());
  await page.keyboard.type("music player, cards slide in");
  await page.locator("[data-drawbox-more]").click(); await page.locator("[data-drawbox-more]").click();

  /* 2. Rounding: drag the round handle in. */
  const h = await page.locator("[data-drawbox-round-handle]").boundingBox();
  await page.mouse.move(h.x + 7, h.y + 7); await page.mouse.down();
  for (let i = 1; i <= 6; i++) await page.mouse.move(h.x + 7 - 12 * i, h.y + 7 + 12 * i);
  await page.mouse.up();
  const round = await page.evaluate(() => { const el = document.querySelector('[data-drawbox-box="1"]'); return { round: Number(el.dataset.drawboxRound), radius: parseFloat(getComputedStyle(el).borderTopLeftRadius) }; });
  check("the round handle rounds the corners", round.round > 0.25 && round.radius > 25, JSON.stringify(round));

  /* 3. A box inside it: nested, on the grid, held inside. */
  await page.mouse.move(one.x + 60, one.y + 60); await page.mouse.down();
  for (let i = 1; i <= 5; i++) await page.mouse.move(one.x + 60 + 8 * i, one.y + 60 + 6 * i);
  await page.mouse.up();
  await page.keyboard.type("record icon, spins");
  const inner = await page.evaluate(() => { const el = document.querySelector('[data-drawbox-box="2"]'); return el ? { parent: el.dataset.drawboxParent, l: parseFloat(el.style.left), t: parseFloat(el.style.top) } : null; });
  const outer = await page.evaluate(() => { const el = document.querySelector('[data-drawbox-box="1"]'); return { l: parseFloat(el.style.left), t: parseFloat(el.style.top) }; });
  check("a drag inside a box makes a part nested in it", inner?.parent === "1", JSON.stringify(inner));
  check("the part snaps to the parent's grid", !!inner && (inner.l - outer.l) % 8 === 0 && (inner.t - outer.t) % 8 === 0, JSON.stringify({ inner, outer }));
  check("only the picked box shows controls", (await page.locator("[data-drawbox-controls]").count()) === 1 && await page.locator('[data-drawbox-controls="2"]').isVisible());

  /* 5. The draft stays: Done, reload, the boxes are still there. */
  await page.locator("[data-drawbox-toggle]").click();
  await page.locator('[data-drawbox-layer="draft"]').waitFor({ timeout: 5000 });
  await page.reload({ waitUntil: "load" });
  await page.waitForTimeout(3000); await page.evaluate(() => window.__home?.leave?.()); await page.waitForTimeout(500);
  await page.locator('[data-drawbox-box="2"]').waitFor({ timeout: 60_000 });
  check("the boxes stay as a draft through a reload", (await page.locator("[data-drawbox-box]").count()) === 2);

  /* 4. Send: one drawbox press with every box. */
  await page.locator("[data-drawbox-send]").click();
  await page.waitForFunction(() => /Sent/.test(document.querySelector("[data-drawbox-said]")?.textContent ?? "") || !document.querySelector("[data-drawbox-box]"), null, { timeout: 60_000 }).catch(() => {});
  const p = sent.find((x) => x.kind === "drawbox");
  check("Send makes one drawbox press", !!p, JSON.stringify(sent.map((x) => x.kind)));
  if (p) {
    const [a, b] = p.boxes;
    check("the press carries every box with place, size, roundness, nesting, prompt and attempts",
      p.boxes.length === 2 && a.prompt === "music player, cards slide in" && a.iterations === 5 && a.round > 0.25 && a.parent === null && b.parent === 1 && b.prompt === "record icon, spins" && a.box.w >= 390 && Array.isArray(a.children) && a.children[0] === 2,
      JSON.stringify(p.boxes.map(({ line, ...r }) => r)).slice(0, 600));
    check("the press says where it was drawn and has a picture", !!p.where?.surface && p.where.page === "/builder" && !!p.picture?.data && p.picture.data.length > 1000, JSON.stringify(p.where));
    check("the look came from the panel under it", typeof a.look?.fill === "string" && a.customLook === false, JSON.stringify(a.look));
  }
  check("after sending, the draft is cleared", (await page.locator("[data-drawbox-box]").count()) === 0);
} catch (e) { fail++; console.log(`not ok - run: ${e.message}`); }
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
