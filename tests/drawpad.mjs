#!/usr/bin/env node
/**
 * ✏️ DRAWPAD (J, 9 Dec 2026: "i cant acess draw i need it accessable within my normal worksapce somewhere create one").
 *
 *   1. the Builder's top bar has a Draw button; it opens the pad as a tab in the workspace
 *   2. a pen drag paints on the pad; Undo takes it off; Redo puts it back
 *   3. a box, an eraser stroke and placed text are drawn; a colour and a size are picked
 *   4. Save puts the drawing in the list; it survives a reload
 *   5. Send posts a snapshot press with a picture to the chosen chat (the Helper is stood in for)
 *   6. no part of the pad overlaps another
 *
 *   npx next dev --webpack -p 3714
 *   node --import "file:///C:/Users/Josh/Downloads/New folder/shared/pw-args.mjs" tests/drawpad.mjs http://localhost:3714
 */
import { existsSync } from "node:fs";

const BASE = (process.argv[2] ?? "http://localhost:3714").replace(/\/$/, "");
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const { chromium } = await import("playwright-core");
const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
try {
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 900 } });
  const presses = [];
  await ctx.route("http://127.0.0.1:47821/**", async (r) => {
    const req = r.request();
    const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST,OPTIONS" };
    if (req.method() === "OPTIONS") return r.fulfill({ status: 204, headers: cors });
    if (req.url().endsWith("/lanes/press") && req.method() === "POST") { presses.push(JSON.parse(req.postData() ?? "{}")); return r.fulfill({ status: 200, headers: { ...cors, "content-type": "application/json" }, body: JSON.stringify({ ok: true, at: new Date().toISOString() }) }); }
    return r.abort();
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(60_000);
  await page.goto(`${BASE}/builder`, { waitUntil: "load" });
  await page.evaluate(() => { localStorage.removeItem("polio.drawpad.saved"); localStorage.removeItem("polio.drawpad.draft"); localStorage.removeItem("polio.workspace.pages"); });
  await page.reload({ waitUntil: "load" });

  /* 1: the button (in the top bar, or its More menu at a narrow width). */
  let btn = page.locator("[data-drawpad-button]:visible").first();
  await btn.waitFor({ timeout: 90_000 }).catch(() => {});
  if (!(await btn.count())) {
    await page.getByRole("button", { name: /more/i }).first().click().catch(() => {});
    btn = page.locator("[data-drawpad-button]:visible").first();
  }
  check("1 the top bar has a Draw button", (await btn.count()) === 1);
  await btn.click();
  const canvas = page.locator("[data-workspace-page='/draw'] [data-drawpad-canvas]");
  await canvas.waitFor({ timeout: 60_000 }).catch(() => {});
  check("1 it opens the pad as a workspace tab", (await page.locator('[data-workspace-tab="/draw"]').count()) === 1 && (await canvas.count()) === 1);
  await page.waitForTimeout(500);

  const box = await canvas.boundingBox();
  const inked = () => canvas.evaluate((c) => { const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return n; });
  const drag = async (pts) => { await page.mouse.move(box.x + pts[0][0], box.y + pts[0][1]); await page.mouse.down(); for (const p of pts.slice(1)) await page.mouse.move(box.x + p[0], box.y + p[1], { steps: 6 }); await page.mouse.up(); };

  /* 2 */
  await drag([[60, 60], [160, 90], [260, 60]]);
  await page.waitForTimeout(150);
  const afterPen = await inked();
  check("2 a pen drag paints", afterPen > 200, String(afterPen));
  await page.locator("[data-drawpad-undo]").click();
  await page.waitForTimeout(150);
  check("2 Undo takes it off", (await inked()) === 0);
  await page.locator("[data-drawpad-redo]").click();
  await page.waitForTimeout(150);
  check("2 Redo puts it back", (await inked()) === afterPen);

  /* 3 */
  await page.locator("[data-drawpad-colour='#3dffae']").click();
  await page.locator("[data-drawpad-size='10']").click();
  await page.locator("[data-drawpad-tool='rect']").click();
  await drag([[80, 150], [280, 280]]);
  await page.waitForTimeout(150);
  const green = await canvas.evaluate((c) => { const g = c.getContext("2d"); const k = c.width / c.getBoundingClientRect().width; const d = g.getImageData(Math.round(80 * k), Math.round(200 * k), 1, 1).data; return [...d]; });
  check("3 a box in the picked colour", green[1] > 200 && green[0] < 120, JSON.stringify(green));
  const beforeErase = await inked();
  await page.locator("[data-drawpad-tool='eraser']").click();
  await drag([[60, 150], [300, 150]]);
  await page.waitForTimeout(150);
  check("3 the eraser takes ink off", (await inked()) < beforeErase);
  await page.locator("[data-drawpad-tool='text']").click();
  await page.mouse.click(box.x + 320, box.y + 60);
  await page.locator("[data-drawpad-text]").fill("mob here");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(150);
  check("3 text is placed", (await page.locator("[data-drawpad-text]").count()) === 0 && (await inked()) > 0);

  /* 4 */
  await page.locator("[data-drawpad-save]").click();
  check("4 Save puts it in the list", (await page.locator("[data-drawpad-open]").count()) === 1);
  const kept = await inked();
  await page.reload({ waitUntil: "load" });
  await canvas.waitFor({ timeout: 60_000 }).catch(() => {});
  await page.waitForTimeout(800);
  check("4 the drawing and the list survive a reload", (await page.locator("[data-drawpad-open]").count()) === 1 && Math.abs((await inked()) - kept) < kept * 0.05, `${await inked()} vs ${kept}`);

  /* 5 */
  await page.locator("[data-drawpad-note]").fill("brief for the new mob");
  await page.locator("[data-drawpad-sendbutton]").click();
  await page.locator("[data-drawpad-said]").filter({ hasText: /^Sent/ }).waitFor({ timeout: 20_000 }).catch(() => {});
  const p = presses[0] ?? {};
  check("5 Send posts a snapshot with a picture", p.kind === "snapshot" && p.target === "coordinator" && p.note === "brief for the new mob" && p.picture?.mime === "image/webp" && (p.picture?.data?.length ?? 0) > 500, JSON.stringify({ kind: p.kind, target: p.target, n: p.picture?.data?.length }));

  /* 6 */
  const overlaps = await page.evaluate(() => {
    const parts = ["[data-drawpad-tools]", "[data-drawpad-send]", "[data-drawpad-saved]", "[data-drawpad-paper]"].map((s) => document.querySelector(s)?.getBoundingClientRect()).filter(Boolean);
    let n = 0;
    for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) { const a = parts[i], b = parts[j]; if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) n++; }
    return n;
  });
  check("6 nothing on the pad overlaps", overlaps === 0, String(overlaps));
} finally {
  await browser.close();
}
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
