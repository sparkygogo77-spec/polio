#!/usr/bin/env node
/**
 * THE CAPTURE READS A PART PINNED TO THE WINDOW AT ITS WINDOW PLACE, AT ANY SCROLL.
 *
 * J (15 Nov 2026): sol face's top bar sat about 650px down its board. The
 * capture reads what a press shows after scrolling back to the top
 * (`capture-route.mjs`), and that read came before the page was there: its
 * reader (`dump.mjs`) gave every box its window place plus the scroll, which
 * is right for the flow and wrong for a part fixed to the window, so the
 * state's fixed parts were written as far down as the window had gone
 * (tests/pinned-states.mjs has the captures).
 *
 * Held here on a stand-in page read with the window 641px down:
 *   · a fixed top bar (top 14) and what it holds read at 14, as at the top;
 *   · a fixed full-window dialog reads at 0;
 *   · a fixed part inside a transformed box (which holds it to the page, not
 *     the window) still reads at its page place;
 *   · the flow reads the same as at the top.
 * And the state read itself starts at the top: after a press that scrolled
 * the page smoothly, the capture's way back (`toTopNow` in capture-route.mjs)
 * leaves the window at 0 before the read.
 *
 *   node tests/capture-pinned-read.mjs
 *
 * Covers: capture/site/capture/dump.mjs, capture/site/capture/capture-route.mjs
 */
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright-core");
const here = dirname(fileURLToPath(import.meta.url));
const { DUMP } = await import("../capture/site/capture/dump.mjs");

const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

const HTML = `<!doctype html><html style="scroll-behavior:smooth"><body style="margin:0">
<header id="bar" style="position:fixed;top:14px;left:0;right:0;height:78px;background:#123"><nav id="links" style="margin:20px 0 0 500px;height:20px;width:300px">a b c</nav></header>
<dialog id="viewer" open style="position:fixed;inset:0;width:100vw;height:100vh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:#000c"></dialog>
<main style="padding-top:120px">
  <section id="first" style="height:1200px;background:#234">first</section>
  <div id="trap" style="transform:translateX(0);height:400px;position:relative"><div id="trapped" style="position:fixed;top:30px;left:10px;width:50px;height:50px;background:red"></div></div>
  <section style="height:3000px">rest</section>
</main></body></html>`;
await page.setContent(HTML);

const find = (tree, pred) => { const out = []; const go = (e) => { if (!e || typeof e !== "object") return; if (pred(e)) out.push(e); for (const k of e.kids ?? []) go(k); }; go(tree); return out; };
const read = async (y) => {
  await page.evaluate((y) => { document.documentElement.style.scrollBehavior = "auto"; scrollTo(0, y); }, y);
  const got = await page.evaluate(DUMP, { sheets: [] });
  const top = (t, n = 0) => find(got.tree, (e) => e.t === t)[n]?.y;
  return { bar: top("header"), nav: top("nav"), dialog: top("dialog"), first: top("section"), trapped: find(got.tree, (e) => e.t === "div" && e.w === 50 && e.h === 50)[0]?.y };
};
const atTop = await read(0);
const down = await read(641);
check("the fixed top bar reads at 14 with the window 641px down", down.bar === 14, `at the top ${atTop.bar}, down ${down.bar}`);
check("what it holds reads where it did at the top", down.nav === atTop.nav, `at the top ${atTop.nav}, down ${down.nav}`);
check("the fixed full-window dialog reads at 0", down.dialog === 0, `down ${down.dialog}`);
check("a fixed part in a transformed box reads as it does at the top", down.trapped === atTop.trapped && typeof down.trapped === "number", `at the top ${atTop.trapped}, down ${down.trapped}`);
check("the flow reads the same", down.first === atTop.first, `at the top ${atTop.first}, down ${down.first}`);

/* The capture's way back to the top before a state is read: taken from capture-route.mjs as written there. */
const route = readFileSync(join(here, "..", "capture", "site", "capture", "capture-route.mjs"), "utf8");
const m = /const toTopNow = (async \(\) => \{[\s\S]*?\n\};)/.exec(route);
check("the capture has one way back to the top before a state is read (toTopNow)", !!m);
if (m) {
  await page.evaluate(() => { document.documentElement.style.scrollBehavior = "smooth"; scrollTo(0, 2400); });
  await page.waitForTimeout(1500);
  const fn = m[1].replace(/;$/, "");
  const after = await page.evaluate(`(${fn})().then(() => scrollY)`);
  check("after it, the window is at the top before the read (smooth scrolling on)", after === 0, `scrollY ${after}`);
  check("and the read goes through it", /await page\.evaluate\(toTopNow\);\s*\n\s*await markRoles\(\);/.test(route));
}

await browser.close();
const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
