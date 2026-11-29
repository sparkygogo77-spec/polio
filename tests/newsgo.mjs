#!/usr/bin/env node
/**
 * ✨ NEWSGO (J, 28 Nov 2026: "clicking on this also never always takes me to an example").
 *
 * For every line of the last 10 merges in `src/data/whats-new.json`, in a fresh Builder (real presses on the card):
 *   1. an added line, pressed, ends with its part outlined on screen: the line opens what shows it first (the
 *      coordinator panel, its terminal, Settings, a picture round, two columns), else a made-up example labelled
 *      "Demo";
 *   2. a removed line either outlines where the thing used to be, or says plainly that it is gone;
 *   3. a demo goes away with the card ("Got it").
 *
 * Red on the base branch (8 of 38 lines landed), green on claude/newsgo.
 *
 *   npx next dev --webpack -p 3134
 *   node --import file:///<Pleo>/shared/pw-args.mjs tests/newsgo.mjs http://localhost:3134 [merges=10]
 */
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright-core");
const BASE = (process.argv[2] ?? "http://localhost:3134").replace(/\/$/, "");
const N = Number(process.argv[3] ?? 10);
const here = dirname(fileURLToPath(import.meta.url));
const data = JSON.parse(readFileSync(join(here, "..", "src", "data", "whats-new.json"), "utf8"));
const merges = [...data.merges].sort((a, b) => a.merge - b.merge).slice(-N);
const from = merges[0].merge - 1;
const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY) : null;
const lines0 = merges.flatMap((m) => [
  ...m.added.map((a, i) => ({ key: `${m.merge}+${i}`, kind: "added", ...a })),
  ...m.removed.map((r, i) => ({ key: `${m.merge}-${i}`, kind: "removed", ...r })),
]);
const lines = ONLY ? lines0.filter((l) => ONLY.test(l.key)) : lines0;
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
const errors = [];

async function fresh() {
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
  /* No Helper: what a Builder with no chats running sees. */
  await ctx.route("http://127.0.0.1:47821/**", (r) => r.abort());
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(`${e.message} @ ${(e.stack ?? "").split(/\r?\n/).slice(1, 3).join(" ").trim().slice(0, 160)}`));
  await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded" });
  await page.evaluate((f) => { localStorage.setItem("polio.whatsnew.auto", "on"); localStorage.setItem("polio.whatsnew.merge", String(f)); }, from);
  await page.reload({ waitUntil: "load" });
  return { ctx, page };
}

/** Press a line; wait up to 12 s for its outline in the window, or its plain "gone" words. */
async function press(page, key) {
  const line = page.locator(`[data-merge-news-item="${key}"]`);
  await line.waitFor({ timeout: 60_000 });
  await line.click();
  const end = Date.now() + 12_000;
  let r;
  do {
    await page.waitForTimeout(300);
    r = await page.evaluate((k) => {
      const s = document.querySelector(`[data-merge-news-spot="${k}"]`)?.getBoundingClientRect();
      const spot = !!s && s.width > 12 && s.height > 12 && s.bottom > 0 && s.top < innerHeight && s.right > 0 && s.left < innerWidth;
      return { spot, says: document.querySelector(`[data-merge-news-where="${k}"]`)?.textContent ?? "", demo: document.querySelector("[data-merge-news-demo]")?.textContent ?? "" };
    }, key);
  } while (!r.spot && !/^Gone now/.test(r.says) && Date.now() < end);
  return r;
}

for (const l of lines) {
  const { ctx, page } = await fresh();
  const r = await press(page, l.key).catch((e) => ({ spot: false, says: `no line: ${e.message.slice(0, 60)}`, demo: "" }));
  const label = `${l.key} ${l.words.slice(0, 56)}`;
  if (l.kind === "added") check(`1. ${label}: pressed, its part is outlined on screen`, r.spot, r.spot ? (r.demo ? "demo" : "real") : r.says);
  else check(`2. ${label}: shows where it was, or says it is gone`, r.spot || /^Gone now/.test(r.says), r.spot ? "outlined" : r.says);
  if (process.env.SHOTS && !r.spot) await page.screenshot({ path: `${process.env.SHOTS}/miss-${l.key.replace(/[+]/, "p")}.png` });
  if (r.demo) check(`   …the made-up example is labelled Demo`, /^Demo/.test(r.demo), r.demo.slice(0, 60));
  await ctx.close();
}

{
  const demoLine = lines.find((l) => l.demo === "livework") ?? lines.find((l) => l.demo);
  if (demoLine) {
    const { ctx, page } = await fresh();
    await press(page, demoLine.key);
    const before = await page.locator("[data-merge-news-demo]").count();
    await page.locator("[data-merge-news-got]").click();
    await page.waitForTimeout(800);
    const after = await page.evaluate(() => ({ demo: document.querySelectorAll("[data-merge-news-demo], [data-merge-news-demo-frame]").length, cursors: document.querySelectorAll("[data-livework-cursor^='local_demo']").length }));
    check("3. Got it takes the demo away with the card", before === 1 && after.demo === 0 && after.cursors === 0, JSON.stringify({ before, ...after }));
    await ctx.close();
  }
}

check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
const bad = results.filter((x) => !x).length;
console.log(`\n${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);
