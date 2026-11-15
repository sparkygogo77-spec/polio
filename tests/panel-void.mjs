#!/usr/bin/env node
/**
 * THE COORDINATOR PANEL'S VOID AND ITS FINISHED-WORK PAGE (J, 2026-11-15; lane VOID; readings 8 and 10 of
 * Pleo/handovers/open/dockleft/j-words.md).
 *
 *   A. every message of the coordinator, and every line of its log, is in the void whole and in order, newest at
 *      the bottom, past the five the feed reader keeps;
 *   B. a new message scrolls into view (the void sticks to the bottom);
 *   C. the panel's molten fade ends in pure black (#000) where the words sit, in each of the three looks, and the
 *      fade itself is lit;
 *   E. the Helper passes each chat's log[] to the Builder (time, words and kind per line), and the void shows its
 *      lines dimmer than messages;
 *   D. the finished-work page has one line per finished chat, newest first, each with its pictures on the line
 *      (every round that names it), the archived ones under a strip, and a picture opens big and closes.
 *
 *   npx next start -p 3613          (a build of this branch; `next dev` works too)
 *   node tests/panel-void.mjs http://127.0.0.1:3613
 *
 * Covers: src/features/agents/panel/voidFeed.ts, src/features/agents/panel/MessageVoid.tsx, src/features/agents/panel/ProductsPage.tsx, src/features/agents/panel/MockPage.tsx, src/features/agents/panel/fixture.ts, src/features/showcase/index.ts, helper/server/lanes.ts
 */
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { createJiti } from "jiti";

const here = dirname(fileURLToPath(import.meta.url));
const BASE = (process.argv[2] ?? "http://127.0.0.1:3613").replace(/\/$/, "");
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* ---------------------------------------------------------------- the pure part */
const jiti = createJiti(import.meta.url, { alias: { "@": join(here, "..", "src") } });
let V = null, F = null, L = null;
try {
  V = await jiti.import(join(here, "..", "src", "features", "agents", "panel", "voidFeed.ts"));
  F = await jiti.import(join(here, "..", "src", "features", "agents", "panel", "fixture.ts"));
  L = await jiti.import(join(here, "..", "src", "features", "agents", "lanes.ts"));
} catch (e) { check("the panel's pure part loads", false, String(e).slice(0, 160)); }

const row = F?.FIXTURE_COORD_ROW;
if (V && F && L) {
  const feed = L.readFeed(F.FIXTURE_RAW);
  const chat = feed.coordinators[0].chats.find((x) => x.id === F.FIXTURE_COORD_ID);
  const coord = V.withWholeLines(chat, row);
  check("A0 the feed reader keeps five messages; the void puts all of them back", chat.messages.length === 5 && coord.messages.length === row.messages.length && row.messages.length > 5, `${chat.messages.length} → ${coord.messages.length}`);
  const said = [{ at: row.messages[2].at.replace(/:00\.000Z$/, ":30.000Z"), kind: "say", text: "J's line", to: F.FIXTURE_COORD_ID }, { at: row.messages[2].at, kind: "say", text: "to someone else", to: "other" }];
  const lines = V.voidLines(coord, said);
  const want = [...row.messages.map((m) => ({ at: m.at, text: m.text, who: "them" })), ...row.log.map((m) => ({ at: m.at, text: m.text, who: "log" })), { at: said[0].at, text: "J's line", who: "you" }]
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  check("A1 every message and log line, whole, oldest first; J's typed line between them; another coordinator's not", JSON.stringify(lines.map((l) => [l.who, l.text])) === JSON.stringify(want.map((l) => [l.who, l.text])), `${lines.length} lines`);
  check("A2 You get: the sentence, not the Look at or Not done after it", V.youGet({ report: "You get: one press. Look at: the button. Not done: x" }) === "one press." && V.youGet({ last: "Plain last line" }) === "Plain last line." && V.youGet({ report: "You get - draw it; every stroke. Look at: y" }) === "draw it; every stroke.", V.youGet({ report: "You get: one press. Look at: the button." }));
  const p = V.productsOf(feed, chat);
  check("D0 one line per finished chat, newest first; the working chat and the coordinator are not lines", JSON.stringify(p.done.map((l) => l.chat.id)) === JSON.stringify(["tryit", "panes", "markup", "orbs"]), p.done.map((l) => l.chat.id).join(","));
  check("D0 pictures per line: every round that names the chat, the chosen one first", JSON.stringify(p.done.map((l) => l.pictures.length)) === "[2,0,3,0]" && p.done[0].pictures[0].key === "b" && p.done[0].pictures[0].chosen, JSON.stringify(p.done.map((l) => l.pictures.map((x) => x.key))));
  check("D0 the archived chat apart", p.archived.length === 1 && p.archived[0].chat.id === "console9" && p.archived[0].pictures.length === 1);
}

/* E: the Helper passes each chat's log to the Builder (ECHO writes it), each line as its time, words and kind only. */
try {
  const HL = await jiti.import(join(here, '..', 'helper', 'server', 'lanes.ts'));
  const fake = 'sk-' + 'a'.repeat(30);
  const served = HL.blankKeys(HL.forBuilder({ coordinators: [{ id: 'c', name: 'C', chats: [{ id: 'x', name: 'n', state: 'work', pid: 7, log: [{ at: '2026-11-15T10:00:00Z', text: 'Edited store.ts', kind: 'edit', pid: 9 }, { at: '2026-11-15T10:01:00Z', text: `ran with ${fake}`, kind: 'run' }] }] }] }));
  const x = served.coordinators[0].chats[0];
  check("E the Helper serves a chat's log to the Builder", Array.isArray(x.log) && x.log.length === 2 && x.log[0].text === 'Edited store.ts' && x.log[0].kind === 'edit', JSON.stringify(x.log));
  check("E each log line is its time, words and kind only; keys blanked; the chat's pid stays on the PC", JSON.stringify(Object.keys(x.log[0])) === JSON.stringify(['at', 'text', 'kind']) && !JSON.stringify(x).includes(fake) && !('pid' in x));
} catch (e) { check('E the Helper part loads', false, String(e).slice(0, 160)); }

/* ---------------------------------------------------------------- the page */
const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(AT && existsSync(AT) ? { executablePath: AT } : {}) });
const page = await browser.newPage({ viewport: { width: 1640, height: 800 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));

try {
  const r = await page.goto(`${BASE}/showcase/agents-panel?look=pour`, { waitUntil: "load", timeout: 120_000 });
  const ok = r?.ok() && await page.locator("[data-mock-ready] [data-message-void]").first().waitFor({ timeout: 60_000 }).then(() => true, () => false);
  check("the mock page draws the void", ok === true, `status ${r?.status()}`);
  if (ok && row) {
    const texts = await page.$$eval('[data-message-void] [data-void-line="them"] [data-void-text]', (els) => els.map((e) => e.textContent));
    check("A every message's whole text is in the DOM, in order", JSON.stringify(texts) === JSON.stringify(row.messages.map((m) => m.text)), `${texts.length} of ${row.messages.length}`);
    const logs = await page.$$eval('[data-message-void] [data-void-line="log"] [data-void-text]', (els) => els.map((e) => e.textContent));
    check("A and every log line", JSON.stringify(logs) === JSON.stringify(row.log.map((m) => m.text)));
    const order = await page.$$eval("[data-message-void] [data-void-at]", (els) => els.map((e) => Date.parse(e.getAttribute("data-void-at"))));
    const tone = await page.$eval('[data-message-void]', (el) => {
      const lum = (c) => { const [r, g, b] = c.match(/\d+/g).map(Number); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      const m = getComputedStyle(el.querySelector('[data-void-line="them"]')), l = getComputedStyle(el.querySelector('[data-void-line="log"]'));
      return { m: lum(m.color), l: lum(l.color), mf: parseFloat(m.fontSize), lf: parseFloat(l.fontSize) };
    });
    check('A log lines sit dimmer and smaller than messages', tone.l < tone.m * 0.75 && tone.lf < tone.mf, JSON.stringify(tone));
    check("A newest at the bottom", order.every((t, i) => i === 0 || t >= order[i - 1]));
    const atBottom = () => page.$eval("[data-message-void] ol", (el) => el.scrollHeight - el.scrollTop - el.clientHeight);
    check("B the void opens at the bottom", (await atBottom()) < 2, String(await atBottom()));
    for (let i = 0; i < 6; i++) await page.click("[data-mock-add]");
    await page.waitForTimeout(150);
    const seen = await page.$eval("[data-message-void] ol", (ol) => {
      const last = [...ol.querySelectorAll("[data-void-line]")].pop();
      const a = ol.getBoundingClientRect(), b = last.getBoundingClientRect();
      return { text: last.querySelector("[data-void-text]").textContent, inside: b.top >= a.top - 1 && b.bottom <= a.bottom + 1 };
    });
    check("B a new message scrolls into view", seen.inside && seen.text.startsWith("New message 6"), JSON.stringify(seen));
    /* Scrolled up, a new message waits under a "new" pill instead of pulling J down. */
    await page.$eval("[data-message-void] ol", (el) => { el.scrollTop = 0; el.dispatchEvent(new Event("scroll")); });
    await page.click("[data-mock-add]");
    await page.waitForTimeout(150);
    const pill = await page.$eval("[data-message-void]", (el) => ({ pill: el.querySelector("[data-void-unseen]")?.getAttribute("data-void-unseen") ?? null, top: el.querySelector("ol").scrollTop }));
    check("B scrolled up, a new message shows a pill and does not move J", pill.pill === "1" && pill.top < 5, JSON.stringify(pill));
  }

  /* C: each look, its words hidden, photographed; the black under the fade is exactly #000 and the fade is lit. */
  await page.goto(`${BASE}/showcase/agents-panel`, { waitUntil: "load", timeout: 120_000 });
  await page.locator("[data-mock-ready] [data-mock-look]").nth(2).waitFor({ timeout: 60_000 });
  await page.addStyleTag({ content: "[data-void-lines] > *, [data-void-unseen] { visibility: hidden !important } .molten *, .molten, .molten::before, .molten::after { animation-play-state: paused !important }" });
  await page.waitForTimeout(400);
  for (const look of ["pour", "rim", "ember"]) {
    const box = await page.$eval(`[data-mock-look="${look}"] [data-message-void]`, (el) => {
      const r = el.getBoundingClientRect(), cs = getComputedStyle(el), list = el.querySelector("ol").getBoundingClientRect();
      const bl = parseFloat(cs.borderLeftWidth), bt = parseFloat(cs.borderTopWidth);
      return { x: r.left + bl, y: r.top + bt, w: el.clientWidth, h: list.bottom - r.top - bt, sectionH: el.clientHeight, bg: cs.backgroundColor };
    });
    const shot = (await page.screenshot({ clip: { x: box.x, y: box.y, width: box.w, height: box.h } })).toString("base64");
    const m = await page.evaluate(async ({ b64, look, sectionH }) => {
      const img = new Image(); img.src = `data:image/png;base64,${b64}`; await img.decode();
      const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
      const g = c.getContext("2d"); g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data;
      const lit = (y0, y1, x0 = 0, x1 = c.width) => { let n = 0, all = 0; for (let y = Math.floor(y0); y < Math.floor(y1); y++) for (let x = Math.floor(x0); x < Math.floor(x1); x++) { const i = (y * c.width + x) * 4; all++; if (d[i] + d[i + 1] + d[i + 2] > 0) n++; } return { n, all }; };
      /* Where the words sit: below the fade, and for the rim its centre. */
      const black = look === "rim" ? lit(c.height * 0.32, c.height * 0.9, c.width * 0.3, c.width * 0.7) : lit(look === "ember" ? 66 : sectionH * 0.41, c.height);
      const top = lit(0, 24);
      return { black, top, h: c.height };
    }, { b64: shot, look, sectionH: box.sectionH });
    check(`C ${look}: the void is #000`, box.bg === "rgb(0, 0, 0)", box.bg);
    check(`C ${look}: the fade ends in pure black where the words sit`, m.black.all > 1000 && m.black.n === 0, `${m.black.n} of ${m.black.all} pixels not black`);
    check(`C ${look}: the fade is lit at the head`, m.top.n > m.top.all * 0.5, `${m.top.n} of ${m.top.all}`);
  }

  /* D: the products page. */
  await page.goto(`${BASE}/showcase/agents-panel?only=products`, { waitUntil: "load", timeout: 120_000 });
  await page.locator("[data-mock-ready] [data-products-page]").waitFor({ timeout: 60_000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  const lines = await page.$$eval("[data-products-list] > [data-products-line]", (els) => els.map((e) => ({ id: e.getAttribute("data-products-line"), pics: e.querySelectorAll("[data-products-thumb] img").length, got: e.querySelector("[data-products-got]").textContent, day: e.querySelector("[data-products-day]").textContent })));
  check("D each finished chat has one line, newest first", JSON.stringify(lines.map((l) => l.id)) === JSON.stringify(["tryit", "panes", "markup", "orbs"]), lines.map((l) => l.id).join(","));
  check("D each line carries its pictures", JSON.stringify(lines.map((l) => l.pics)) === "[2,0,3,0]", JSON.stringify(lines.map((l) => l.pics)));
  check("D each line says what J got in plain words, and its day", lines[0]?.got.startsWith("one press tries a Blender step") && !lines[0].got.includes("Look at") && lines.every((l) => /^\d{1,2} Nov$/.test(l.day)), JSON.stringify(lines[0]));
  const loaded = await page.$$eval("[data-products-list] [data-products-thumb] img", (imgs) => Promise.all(imgs.map((i) => (i.complete ? i.naturalWidth : new Promise((r) => { i.onload = () => r(i.naturalWidth); i.onerror = () => r(0); setTimeout(() => r(-1), 15000); })))));
  check("D the thumbnails load", loaded.length === 5 && loaded.every((w) => w > 0), JSON.stringify(loaded));
  check("D archived chats fold under a strip", (await page.$eval("[data-products-archived]", (d) => ({ n: d.getAttribute("data-products-archived"), open: d.open }))).n === "1" && !(await page.$eval("[data-products-archived]", (d) => d.open)));
  await page.click('[data-products-line="markup"] [data-products-thumb]');
  const big = await page.locator("[data-products-big]").getAttribute("data-products-big").catch(() => null);
  await page.keyboard.press("ArrowRight");
  const next = await page.locator("[data-products-big]").getAttribute("data-products-big").catch(() => null);
  await page.keyboard.press("Escape");
  const gone = await page.locator("[data-products-big]").count();
  check("D a thumbnail opens big, steps, and closes", big === "markup-pen:a" && next === "markup-pen:b" && gone === 0, `${big} → ${next}, ${gone} left`);
  check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
} catch (e) {
  check("the run finished", false, String(e).slice(0, 300));
} finally {
  await browser.close();
}

const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);
