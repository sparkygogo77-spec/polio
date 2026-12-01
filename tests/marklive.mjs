#!/usr/bin/env node
/**
 * 🎚️ MARKLIVE (J, 1 Dec 2026 via coordinator 56): the crosshair on a control keeps it live, and a swap is queued.
 *   1. For a button, a link and a slider: the crosshair's press opens the live card naming the right kind, and does
 *      not press the control itself.
 *   2. Each then works as in use: the button and the link fire their own handlers, the slider moves with the keys.
 *   3. Picking another kind (button → switch) puts a working stand-in in its place (it switches on).
 *   4. "Queue" saves the swap as a Mark up mark: the queue lists it, with the control's words and the new kind.
 *   5. No page errors.
 *
 * Red on base: no [data-live-control] (the crosshair takes a picture of the part onto a board).
 *
 *   npx next dev --webpack -p 3321
 *   node tests/marklive.mjs http://localhost:3321
 *
 * Covers: src/features/markup/LiveControl.tsx, src/features/studio/interface/pick/PickMode.tsx
 */
import { checker, openPanel } from "./lib/bezel-panel.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3321").replace(/\/$/, "");
const { check, done } = checker();
const { browser, page, errors, shoot } = await openPanel(BASE, process.argv[3] ?? null, { kept: false });
try {
  /* Three plain controls of the page's kind, in the Builder (the card is read from the element, never from a page). */
  await page.evaluate(() => {
    const box = document.createElement("div");
    box.id = "marklive-fixture";
    box.style.cssText = "position:fixed;left:420px;top:180px;z-index:50;display:flex;flex-direction:column;gap:14px;padding:12px;background:#222;color:#fff";
    box.innerHTML = `<button type="button" id="ml-btn">Save draft</button><a id="ml-link" href="#nowhere">Open the guide</a><input id="ml-range" type="range" min="0" max="10" value="5" aria-label="Volume">`;
    document.body.appendChild(box);
    window.__ml = { btn: 0, link: 0 };
    box.querySelector("#ml-btn").addEventListener("click", () => window.__ml.btn++);
    box.querySelector("#ml-link").addEventListener("click", (e) => { e.preventDefault(); window.__ml.link++; });
  });
  const grab = async (sel) => {
    await page.evaluate(() => window.__liveControl && document.querySelector("[data-live-control-close]")?.click());
    await page.locator("[data-dissect-press]").first().click();
    await page.waitForTimeout(400);
    const b = await page.locator(sel).boundingBox();
    await page.mouse.move(b.x + b.width / 2 - 3, b.y + b.height / 2);
    await page.waitForTimeout(250);
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.waitForTimeout(400);
    await page.mouse.down(); await page.mouse.up();
    await page.waitForTimeout(500);
    return page.evaluate(() => window.__liveControl.state());
  };

  /* ------------------------------------------------------------ button */
  const s1 = await grab("#ml-btn");
  check("1. the crosshair on a button opens the live card: a button", s1?.from === "button" && s1.words === "Save draft", JSON.stringify(s1));
  check("1. …and the crosshair's press did not press it", (await page.evaluate(() => window.__ml.btn)) === 0);
  await page.locator("#ml-btn").click();
  check("2. the button still works as in use", (await page.evaluate(() => window.__ml.btn)) === 1);
  await page.locator("[data-live-control-kind='switch']").click();
  const sw = page.locator("[data-live-standin] [role=switch]");
  check("3. picking a switch puts a working switch in its place", (await sw.count()) === 1);
  await sw.click();
  check("3. …and it switches on", (await sw.getAttribute("aria-checked")) === "true");
  await shoot("1-button-to-switch");
  await page.locator("[data-live-control-queue]").click();
  await page.waitForTimeout(300);
  const q = await page.evaluate(() => window.__liveControl.queued());
  check("4. the swap is saved in Mark up's queue", q.some((w) => /"Save draft" a switch instead of a button/.test(w ?? "")), JSON.stringify(q.slice(-2)));
  check("4. …and the card says so", (await page.locator("[data-live-control-saved]").count()) === 1);

  /* ------------------------------------------------------------ link */
  const s2 = await grab("#ml-link");
  check("1. the crosshair on a link opens the live card: a link", s2?.from === "link", JSON.stringify(s2));
  await page.locator("#ml-link").click();
  check("2. the link still works as in use", (await page.evaluate(() => window.__ml.link)) === 1);
  await page.locator("[data-live-control-kind='button']").click();
  await page.locator("[data-live-standin-press]").click();
  check("3. as a button it presses", (await page.locator("[data-live-standin-said]").count()) === 1);

  /* ------------------------------------------------------------ slider */
  const s3 = await grab("#ml-range");
  check("1. the crosshair on a slider opens the live card: a slider", s3?.from === "slider", JSON.stringify(s3));
  await page.locator("#ml-range").focus();
  await page.keyboard.press("ArrowRight");
  check("2. the slider still moves", (await page.locator("#ml-range").inputValue()) === "6");
  await page.locator("[data-live-control-kind='stepper']").click();
  await page.locator("[data-live-standin-more]").click();
  check("3. as a stepper it steps", (await page.locator("[data-live-standin-stepper]").getAttribute("data-live-standin-stepper")) === "1");
  await shoot("2-slider-to-stepper");
  await page.locator("[data-live-control-queue]").click();
  const q2 = await page.evaluate(() => window.__liveControl.queued());
  check("4. a second swap is queued too", q2.some((w) => /a stepper instead of a slider/.test(w ?? "")), JSON.stringify(q2.slice(-1)));

  check("5. no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
} finally {
  await browser.close();
}
done();
