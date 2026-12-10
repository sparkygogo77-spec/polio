#!/usr/bin/env node
/**
 * ♊ NEONFIX2 (J, 10 Dec 2026 06:12, on a black "This page couldn't load" screen: "right clicking certain parts crashed
 * the builder?"). The sweep: right-click every different thing on the Builder page (a point every 36 px, one press per
 * kind of thing under it, then every part on the board), with the C-Panel open and then each thing its head opens.
 * After each press: the page still stands, no menu was closed by its guard, nothing threw.
 *
 *   npx next dev --webpack -p 3289
 *   node --import "file:///C:/Users/Josh/Downloads/New folder/shared/pw-args.mjs" tests/neonfix2-sweep.mjs http://localhost:3289
 *
 * Covers: src/core/context-menu/{MenuGuard.tsx,ContextMenuProvider.tsx}, src/features/studio/radial/RadialMenu.tsx,
 *         src/features/studio/page/StudioPage.tsx
 */
const BASE = process.argv[2];
if (!BASE) { console.log("give the Builder's address"); process.exit(0); }
const VERBOSE = process.argv.includes("--verbose");
const { openPanel } = await import("./lib/bezel-panel.mjs");
const { browser, page, errors } = await openPanel(BASE, null, { kept: false });
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const consoleErrors = [];
page.on("console", (m) => { if (m.type() === "error" && /\[menu\]|is not a function|Cannot read|is not iterable|undefined/.test(m.text())) consoleErrors.push(m.text().slice(0, 300)); });
const crashed = () => page.evaluate(() => /couldn.t load|Application error/i.test(document.body.innerText));
const bad = [];
let presses = 0;

/** What is under a point, as a short name: its nearest few data- marks and its tag. */
const kindAt = (x, y) => page.evaluate(([x, y]) => {
  const e = document.elementFromPoint(x, y);
  if (!e) return null;
  const marks = [];
  for (let n = e, i = 0; n && n !== document.body && i < 6; n = n.parentElement, i++) {
    const names = [...n.attributes].filter((a) => a.name.startsWith("data-") && !/^data-(node-id|radix)/.test(a.name)).map((a) => (/^(data-(shard|line-cell|head-open|agents-key|part-kind|feature|kind|role|tab))$/.test(a.name) ? `${a.name}=${a.value}` : a.name));
    marks.push(`${n.tagName.toLowerCase()}${names.length ? `[${names.join(",")}]` : ""}`);
  }
  return marks.join("<");
}, [x, y]);

async function press(x, y, what) {
  const before = errors.length, beforeC = consoleErrors.length;
  await page.mouse.click(x, y, { button: "right" });
  await page.waitForTimeout(260);
  presses++;
  const down = await crashed();
  const caught = await page.locator("[data-menu-guard-caught]").count().catch(() => 0);
  if (down || caught || errors.length > before || consoleErrors.length > beforeC) {
    bad.push({ what, x, y, down, caught, errors: errors.slice(before), console: consoleErrors.slice(beforeC) });
    console.log(`   !! ${what} at ${x},${y}: ${down ? "PAGE DOWN " : ""}${caught ? "menu closed by its guard " : ""}${errors.slice(before).join(" | ").slice(0, 300)} ${consoleErrors.slice(beforeC).join(" | ").slice(0, 300)}`);
  } else if (VERBOSE) console.log(`   ${what.slice(0, 110)}`);
  if (down) { await page.reload(); await page.waitForTimeout(4000); return; }
  await page.keyboard.press("Escape");
  await page.waitForTimeout(60);
  await page.keyboard.press("Escape");
}

async function sweep(label) {
  const seen = new Set();
  const { w, h } = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
  const start = presses, startBad = bad.length;
  for (let y = 10; y < h; y += 36) for (let x = 10; x < w; x += 36) {
    const k = await kindAt(x, y);
    if (!k || seen.has(k)) continue;
    seen.add(k);
    await press(x, y, `${label}: ${k}`);
  }
  check(`${label}: right-clicking each of its ${presses - start} kinds of thing leaves the Builder standing`, bad.length === startBad, bad.slice(startBad).map((b) => b.what).join(" ; ").slice(0, 400));
}

try {
  await sweep("C-Panel open");
  /* every part on the board, whatever it is */
  const nodes = await page.evaluate(() => (window.__studioNodes?.() ?? []).map((n) => {
    const r = document.querySelector(`[data-node-id="${CSS.escape(n.id)}"]`)?.getBoundingClientRect();
    if (!r || r.width < 6 || r.height < 6) return null;
    const x = Math.round(r.x + Math.min(r.width / 2, 12)), y = Math.round(r.y + Math.min(r.height / 2, 12));
    if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return null;
    return { id: n.id, label: n.label ?? "", x, y };
  }).filter(Boolean));
  const startBad = bad.length;
  for (const n of nodes) await press(n.x, n.y, `part ${n.label} ${n.id}`);
  check(`the board: right-clicking each of its ${nodes.length} parts in view leaves the Builder standing`, nodes.length > 0 && bad.length === startBad, bad.slice(startBad).map((b) => b.what).join(" ; ").slice(0, 400));
  /* each thing the C-Panel's head opens */
  const heads = await page.evaluate(() => [...document.querySelectorAll("[data-agents-left] [data-head-open]")].map((e) => e.getAttribute("data-head-open")));
  for (const head of heads) {
    const key = page.locator(`[data-agents-left] [data-head-open="${head}"]`).first();
    if (!(await key.count())) continue;
    await key.click().catch(() => {});
    await page.waitForTimeout(700);
    await sweep(`${head} open`);
    await page.keyboard.press("Escape");
    const again = page.locator(`[data-agents-left] [data-head-open="${head}"]`).first();
    if (await again.count()) await again.click().catch(() => {});
    await page.waitForTimeout(400);
  }
  check("no page errors in the whole sweep", errors.length === 0, errors.slice(0, 3).join(" | ").slice(0, 400));
} catch (e) {
  check("the sweep finished", false, String(e.message).slice(0, 400));
} finally {
  await browser.close();
}
if (bad.length) console.log(JSON.stringify(bad, null, 1).slice(0, 4000));
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed (${presses} right-clicks)`);
process.exit(failed ? 1 : 0);
