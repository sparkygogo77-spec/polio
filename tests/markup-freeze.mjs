#!/usr/bin/env node
/**
 * ⌨️🧊 PASTEUP part 2 (J, 27 Nov 2026: "I need a setting to automatically start these two because i was trying to get
 * to a popup that only exists on hover … the page needs to freeze when i select with a command like markup").
 *
 *   P2.1 a key starts Mark up (default Alt+M) and one starts the crosshair (Alt+X), with the pointer not moving; never
 *        while typing in a box; both set in Settings → Mark up;
 *   P2.2 while Mark up is on, the page is frozen: a popup shown on hover (by script, by CSS :hover, and a Builder
 *        tooltip) stays through pointer moves and strokes, and goes once Mark up closes; the Settings switch turns it off.
 *
 *   npx next dev --webpack -p 3114   (this branch)
 *   node tests/markup-freeze.mjs http://localhost:3114
 *
 * Covers: src/features/markup/freeze.ts, startKeys.ts, store.ts, index.ts, MarkupButton.tsx, MarkupLayer.tsx
 */
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3114").replace(/\/$/, "");
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const errors = [];

/** Three hover-only popups J could be after: one shown by script on enter/leave, one by CSS :hover, both at (300, 300). */
const plant = (page) => page.evaluate(() => {
  document.getElementById("t-host")?.remove();
  const host = document.createElement("div");
  host.id = "t-host";
  host.innerHTML = `<style>#t-css .t-pop{display:none}#t-css:hover .t-pop{display:block}</style>
    <div id="t-js" style="position:fixed;left:260px;top:260px;width:80px;height:80px;background:#333;z-index:60"></div>
    <div id="t-js-pop" style="position:fixed;left:350px;top:260px;width:120px;height:40px;background:#f0f;z-index:60;display:none">script popup</div>
    <div id="t-css" style="position:fixed;left:255px;top:255px;width:90px;height:90px;z-index:59"><div class="t-pop" style="position:absolute;left:0;top:100px;width:120px;height:40px;background:#0ff">css popup</div></div>`;
  document.body.appendChild(host);
  const t = document.getElementById("t-js"), pop = document.getElementById("t-js-pop");
  t.addEventListener("mouseenter", () => { pop.style.display = "block"; });
  t.addEventListener("mouseleave", () => { pop.style.display = "none"; });
  /* The CSS one sits under the script one: the script one's box is inside it, so :hover reaches it through the chain. */
  document.getElementById("t-css").appendChild(t);
  t.style.left = "260px"; t.style.top = "260px";
});
const popups = (page) => page.evaluate(() => ({
  js: getComputedStyle(document.getElementById("t-js-pop")).display !== "none",
  css: getComputedStyle(document.querySelector("#t-css .t-pop")).display !== "none",
  tip: [...document.querySelectorAll("[data-radix-popper-content-wrapper], [role='tooltip']")].some((e) => e.getBoundingClientRect().width > 0),
}));
const markupOn = (page) => page.locator("[data-markup-layer]").count().then((n) => n > 0);
const stroke = async (page) => { await page.mouse.move(700, 500); await page.mouse.down(); await page.mouse.move(820, 540, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(400); };

let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined, args: (process.env.CHROMIUM_ARGS ?? "").split(" ").filter(Boolean) });
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, reducedMotion: "reduce" });
  await ctx.route("http://127.0.0.1:47821/**", (r) => r.abort());
  await ctx.route("https://api.github.com/**", (r) => r.abort());
  const page = await ctx.newPage();
  page.setDefaultTimeout(120_000);
  page.on("pageerror", (e) => errors.push(e.message));
  await openBoard(page, BASE, "solface");
  await page.waitForFunction(() => document.querySelectorAll("[data-node-id]").length > 5, null, { timeout: 180_000 }).catch(() => {});
  await page.waitForTimeout(1500);

  /* ---- P2.1: the keys. */
  await page.evaluate(() => { const i = document.createElement("input"); i.id = "t-typing"; i.style.cssText = "position:fixed;left:10px;bottom:10px;z-index:99"; document.body.appendChild(i); i.focus(); });
  await page.keyboard.press("Alt+m");
  check("P2.1: Alt+M while typing in a box does not start Mark up", !(await markupOn(page)));
  await page.evaluate(() => { document.getElementById("t-typing").blur(); document.getElementById("t-typing").remove(); });
  await plant(page);
  await page.mouse.move(300, 300); await page.waitForTimeout(300);
  await page.keyboard.press("Alt+m");
  await page.waitForTimeout(500);
  check("P2.1: Alt+M starts Mark up with the pointer where it is", await markupOn(page));
  await page.keyboard.press("Alt+m");
  await page.waitForTimeout(400);
  check("P2.1: Alt+M again closes it", !(await markupOn(page)));
  await page.keyboard.press("Alt+x");
  await page.waitForTimeout(400);
  const pickOn = await page.evaluate(() => document.documentElement.style.cursor === "crosshair");
  check("P2.1: Alt+X starts the crosshair", pickOn);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  const groups = await page.evaluate(() => JSON.parse(localStorage.getItem("builder.settings") ?? "{}"));
  void groups;
  /* Settings → Mark up holds the three, with their defaults. */
  await page.keyboard.press("Control+,");
  await page.waitForTimeout(800);
  const text = await page.evaluate(() => document.body.innerText);
  check("P2.1: Settings has a Mark up section with both keys and the freeze switch", /Key that starts Mark up/.test(text) && /Key that starts the crosshair/.test(text) && /Freeze the page when Mark up starts/.test(text));
  await page.keyboard.press("Escape");
  await page.waitForTimeout(400);

  /* ---- P2.2: frozen while Mark up is on. */
  await plant(page);
  await page.mouse.move(298, 298); await page.mouse.move(300, 300); await page.waitForTimeout(300);
  const before = await popups(page);
  check("P2.2 (setup): both hover popups are showing under the pointer", before.js && before.css, JSON.stringify(before));
  await page.keyboard.press("Alt+m");
  await page.waitForTimeout(500);
  await page.mouse.move(320, 320, { steps: 4 }); await page.mouse.move(600, 420, { steps: 6 });
  await stroke(page);
  const during = await popups(page);
  check("P2.2: with Mark up on, the script popup stays through moves and a stroke", during.js, JSON.stringify(during));
  check("P2.2: and the CSS :hover popup stays too", during.css, JSON.stringify(during));
  check("P2.2: the page says it is frozen", await page.evaluate(() => document.documentElement.hasAttribute("data-page-frozen")));
  await page.keyboard.press("Escape");
  await page.waitForTimeout(400);
  await page.mouse.move(900, 600, { steps: 4 });
  await page.waitForTimeout(300);
  const after = await popups(page);
  check("P2.2: once Mark up closes the page moves again: the popups go", !after.js && !after.css && !(await page.evaluate(() => document.documentElement.hasAttribute("data-page-frozen"))), JSON.stringify(after));

  /* A Builder tooltip (Radix) under the pointer stays through a stroke. */
  const btn = await page.locator("[data-markup-button]").first().boundingBox();
  await page.mouse.move(btn.x + btn.width / 2, btn.y + btn.height / 2);
  await page.waitForFunction(() => [...document.querySelectorAll("[data-radix-popper-content-wrapper], [role='tooltip']")].some((e) => e.getBoundingClientRect().width > 0), null, { timeout: 5000 }).catch(() => {});
  const tipBefore = (await popups(page)).tip;
  await page.keyboard.press("Alt+m");
  await page.waitForTimeout(500);
  await stroke(page);
  const tipDuring = (await popups(page)).tip;
  check("P2.2: a Builder tooltip shown on hover stays while Mark up is on and J draws", tipBefore && tipDuring, `before ${tipBefore}, during ${tipDuring}`);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(400);

  /* The switch off: Mark up no longer freezes. */
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("builder.settings") ?? "{}"); s.state = s.state ?? {}; s.state.values = { ...(s.state.values ?? {}), "markup.freeze": false }; localStorage.setItem("builder.settings", JSON.stringify(s)); });
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(2500);
  await plant(page);
  await page.mouse.move(298, 298); await page.mouse.move(300, 300); await page.waitForTimeout(300);
  await page.keyboard.press("Alt+m");
  await page.waitForTimeout(500);
  await page.mouse.move(600, 420, { steps: 6 });
  await stroke(page);
  const off = await popups(page);
  check("P2.2: with the switch off, Mark up leaves the page as it was (the popups close)", !off.js && !off.css && !(await page.evaluate(() => document.documentElement.hasAttribute("data-page-frozen"))), JSON.stringify(off));
  await page.keyboard.press("Escape");

  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) {
  check("ran to the end", false, String(e?.message ?? e).split("\n")[0]);
} finally {
  await browser?.close();
}
const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
