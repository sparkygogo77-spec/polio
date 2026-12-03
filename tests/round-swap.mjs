#!/usr/bin/env node
/**
 * 🔀 SWAP (J, 18 Nov 2026, ~7:28 and ~7:42 pm; Pleo/handovers/open/swap-rounds-brief.md): a picture round on the
 * nebula and full screen, swapping between its options so the differences jump out. Real keys and presses only.
 *
 *   1. one option's picture fills the screen (over the nebula and the panel), at its true aspect, a slim strip at the foot;
 *   2. ← / → and 1–4 and the strip's letters swap at once, no slide or fade, the picture in exactly the same place;
 *   3. Space held flicks back to the option seen before, let go to return;
 *   4. the strip: letter and label in view, Choose and Tweak for it, Esc leaves;
 *   5. ticked "Open rounds full screen": a round opened from the Rounds tab or a big box comes straight here;
 *   6. the round view: a plain grid on the nebula, no panel behind each option, as large as fits (tall pages 3 across);
 *   7. the round's title stays above;
 *   8. the big box's thumbnail is Claude's pick alone, and pressing it opens the round;
 *   9. an old side-by-side picture shows only its result (`crop`), J's drawing once behind "Your drawing";
 *   7:55 pm (a) Full screen works from the board's round view and from a round opened from the panel;
 *           (b) one view: a round or picture question pressed in the panel opens in place of the board, never in the panel;
 *           (c) the buttons in one row, the title full width under them (not a word a line between the buttons).
 *
 *   npx next dev --webpack -p 3193     (or a build of this branch)
 *   node tests/round-swap.mjs http://localhost:3193
 *
 * Covers: src/features/agents/RoundSwap.tsx, src/features/agents/AgentsManager.tsx, src/features/agents/lanes.ts
 */
import { existsSync } from "node:fs";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3193").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* The pure parts: the feed's crop and pick, and the grid's fit. */
try {
  const L = await import("../src/features/agents/lanes.ts");
  const [r] = L.readRounds([{ id: "r", crop: "right", drawing: "handovers/open/x/d.png", options: [{ key: "a", picture: "x/a.png" }, { key: "b", picture: "x/b.png", pick: true }] }]);
  check("9: a round's crop 'right' is the right half; its drawing is read; 8: pick: true on an option is the pick", JSON.stringify(r.crop) === '{"x":0.5,"y":0,"w":0.5,"h":1}' && r.drawing === "open/x/d.png" && r.pick === "b", JSON.stringify(r));
  check("9: a crop that is not one is left out", L.readCrop({ x: 0.6, y: 0, w: 0.6, h: 1 }) === undefined && L.readCrop("middle") === undefined);
} catch (e) { check("lanes.ts loads", false, String(e?.message ?? e).slice(0, 160)); }

const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase().replace(/\s+/g, "-"), state, kind: "lane", lastSeen: ago(k), turns: 1, ...extra });
const C15 = row(15, "Coordinator 15", "work", { kind: "coordinator", lane: "coordinator-15", code: "C15", note: "Steering.", messages: [{ at: ago(3), text: "A round is up." }] });
const QBAR = row(31, "Qbar", "work", { code: "QBAR", runBy: C15.id, area: "Builder" });
const COLOURS = { a: "#d33", b: "#3a3", c: "#33d", d: "#dd3" };
const FEED = {
  decisions: [{ id: "q-pic", order: 1, about: "qbar", question: "Which bar?", options: [{ key: "a", label: "Thin bar", picture: "pics/wide-a.svg" }, { key: "b", label: "Thick bar", picture: "pics/wide-b.svg" }], answer: "", answeredAt: "", asked: ago(5) }],
  iterations: [
    /* plain page shots, 3:2, the pick written on option C (lane rules, 18 Nov) */
    { id: "qbar-look-1", lane: "qbar", title: "Queue bar look", options: ["a", "b", "c", "d"].map((k, i) => ({ key: k, label: ["Flat", "Glass", "Rounded", "Outline"][i], picture: `pics/wide-${k}.svg`, ...(k === "c" ? { pick: true } : {}) })) },
    /* three tall pages */
    { id: "qbar-tall", lane: "qbar", title: "Tall pages", options: ["a", "b", "c"].map((k) => ({ key: k, label: `Tall ${k}`, picture: `pics/tall-${k}.svg` })) },
    /* an old drawing-loop round: J's drawing left, the result right, in every option */
    { id: "void-old", lane: "qbar", title: "The black void: which fade?", crop: "right", options: ["a", "b", "c"].map((k) => ({ key: k, label: `Fade ${k}`, picture: `pics/pair-${k}.svg` })) },
  ],
  merges: [], checks: [],
  coordinators: [{ id: "c", name: "Coordinator", chats: [C15, QBAR] }],
};
/* wide: 1200×800 page shots; tall: 700×1300; pair: 2400×800, a scribbled drawing (left) beside the result (right). */
const svg = (shape, k) => {
  const fill = COLOURS[k] ?? "#888", i = "abcd".indexOf(k);
  if (shape === "tall") return `<svg xmlns="http://www.w3.org/2000/svg" width="700" height="1300" viewBox="0 0 700 1300"><rect width="700" height="1300" fill="${fill}"/><rect x="250" y="${100 + i * 300}" width="200" height="200" fill="#fff"/></svg>`;
  if (shape === "pair") return `<svg xmlns="http://www.w3.org/2000/svg" width="2400" height="800" viewBox="0 0 2400 800"><rect width="1200" height="800" fill="#222"/><path d="M100 100 L1100 700 M1100 100 L100 700" stroke="#f00" stroke-width="30"/><rect x="1200" width="1200" height="800" fill="${fill}"/><rect x="${1300 + i * 220}" y="300" width="200" height="200" fill="#fff"/></svg>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800"><rect width="1200" height="800" fill="${fill}"/><rect x="${100 + i * 220}" y="300" width="200" height="200" fill="#fff"/></svg>`;
};

const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
const errors = [];
const posts = [];
const box = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom }; }, sel);
/* What is drawn where the picture shows: the one visible picture's key, its box, and the picture inside it. */
const seen = (page) => page.evaluate(() => {
  const on = [...document.querySelectorAll("[data-swap-picture]")].filter((e) => getComputedStyle(e).visibility === "visible");
  const e = on[0]; if (!e) return { n: 0 };
  const r = e.getBoundingClientRect(), cs = getComputedStyle(e), img = e.querySelector("img");
  return { n: on.length, key: e.getAttribute("data-swap-picture"), x: r.x, y: r.y, w: r.width, h: r.height, nat: img?.naturalWidth ? `${img.naturalWidth}x${img.naturalHeight}` : "", moving: cs.transitionDuration !== "0s" || cs.animationName !== "none" };
});
/* The round view's option cells and pictures. */
const grid = (page) => page.evaluate(() => {
  const g = document.querySelector("[data-manager-slide-options]"), area = g?.getBoundingClientRect();
  const pics = [...document.querySelectorAll("[data-manager-slide-picture]")].map((e) => { const r = e.getBoundingClientRect(), img = e.querySelector("img"), ir = img?.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), iw: Math.round(ir?.width ?? 0) }; });
  const cells = [...document.querySelectorAll("[data-manager-slide-option]")].map((e) => { const cs = getComputedStyle(e); return { bg: cs.backgroundColor, img: cs.backgroundImage, border: cs.borderTopWidth, cls: e.className }; });
  return { cols: Number(g?.getAttribute("data-manager-slide-options") ?? 0), area: area ? { w: Math.round(area.width), h: Math.round(area.height) } : null, pics, cells };
});

try {
  const origin = new URL(BASE).origin;
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  const file = (r) => { const m = new URL(r.request().url()).pathname.match(/\/(wide|tall|pair)-(\w)\.svg$/) ?? []; return r.fulfill({ status: 200, contentType: "image/svg+xml", headers: { "access-control-allow-origin": "*" }, body: svg(m[1], m[2]) }); };
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname.startsWith("/lanes/file/")) return file(r);
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
    if (method === "POST") { try { posts.push({ path: u.pathname, ...JSON.parse(r.request().postData() ?? "{}") }); } catch { /* not JSON */ } return json({ ok: true, at: Date.now() }); }
    if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
    return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><title>helper stub</title><body>helper" });
  });
  await ctx.route("**/api/lanes/file/**", file);
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); if (!sessionStorage.getItem("swap.test")) { localStorage.removeItem("polio.manager.swapFirst"); sessionStorage.setItem("swap.test", "1"); } } catch {} });
  /* A dev server's own badge sits bottom left over everything; the live Builder has none. */
  await ctx.addInitScript(() => { addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = "nextjs-portal{display:none!important}"; document.head.append(st); }); });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(`${e.message} @ ${String(e.stack).split(/\n/).slice(1, 4).join(" ")}`));
  page.setDefaultTimeout(60_000);
  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-key]").waitFor({ timeout: 30_000 });
  await page.locator("[data-agents-key]").click();
  await page.waitForSelector("[data-agents-left] [data-manager-rounds]", { timeout: 20_000 });

  /* 8: the big box's thumbnail is Claude's pick alone (C), and pressing it opens the round in the board's place */
  await page.locator("[data-agents-left] [data-terminal-line]").click().catch(() => {});
  await page.waitForSelector('[data-agents-left] [data-void-box-kind="round"]', { timeout: 15_000 }).catch(() => {});
  const thumbs = await page.$$eval('[data-agents-left] [data-void-box-kind="round"] img', (els) => els.map((e) => e.getAttribute("src") ?? ""));
  check("8: the round's thumbnail in the big boxes is Claude's pick alone (C)", thumbs.some((s) => /wide-c\.svg$/.test(s)) && !thumbs.some((s) => /wide-a\.svg$/.test(s)), thumbs.join(" | "));
  const roundBox = page.locator('[data-agents-left] [data-void-box-kind="round"]').filter({ has: page.locator('img[src$="wide-c.svg"]') }).first();
  await roundBox.click().catch(() => {});
  await page.waitForSelector('[data-board-stage] [data-manager-slide="qbar-look-1"]', { timeout: 10_000 }).catch(() => {});
  check("8: pressing the thumbnail opens that round's view", (await page.locator('[data-board-stage] [data-manager-slide="qbar-look-1"]').count()) === 1);
  await page.waitForFunction(() => [...document.querySelectorAll("[data-manager-slide-picture] img")].length >= 4 && [...document.querySelectorAll("[data-manager-slide-picture] img")].every((i) => i.complete && i.naturalWidth > 0), null, { timeout: 10_000 }).catch(() => {});
  await page.waitForTimeout(300);
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/grid-wide.png` });

  /* 6 and 7: a plain grid on the nebula, as large as fits; the title above */
  const g1 = await grid(page), stage = await box(page, "[data-board-stage]"), title = await box(page, "[data-board-stage] [data-manager-slide]");
  const slidesBg = await page.$eval("[data-board-stage] [data-manager-slides]", (e) => getComputedStyle(e).backgroundColor);
  check("6: no panel behind the options: the view and each option have no ground or frame", /rgba\(0, 0, 0, 0\)|transparent/.test(slidesBg) && g1.cells.length === 4 && g1.cells.every((c) => /rgba\(0, 0, 0, 0\)|transparent/.test(c.bg) && c.img === "none" && c.border === "0px" && !/molten/.test(c.cls)), `${slidesBg} ${JSON.stringify(g1.cells[0])}`);
  const fillW = g1.cols * (g1.pics[0]?.w ?? 0), rows = Math.ceil(4 / Math.max(1, g1.cols)), fillH = rows * ((g1.pics[0]?.h ?? 0) + 58);
  check("6: the four 3:2 pictures fill the space (full width or full height of the view)", !!g1.area && g1.pics.length === 4 && (fillW >= g1.area.w * 0.9 || fillH >= g1.area.h * 0.9) && Math.abs(g1.pics[0].w / g1.pics[0].h - 1.5) < 0.02, JSON.stringify({ cols: g1.cols, area: g1.area, pic: g1.pics[0] }));
  const veil = await page.evaluate(() => getComputedStyle(document.querySelector("[data-studio-scroll]")).visibility);
  check("6: the board's page steps out of sight, so the options sit on the nebula", veil === "hidden", veil);
  await page.locator("[data-board-stage] [data-manager-slides-expand]").click();
  await page.waitForTimeout(500);
  const panelGone = await page.evaluate(() => [...document.querySelectorAll("[data-agents-left] > *")].every((e) => getComputedStyle(e).visibility === "hidden"));
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/grid-expanded.png` });
  await page.locator("[data-board-stage] [data-manager-slides-expand]").click();
  await page.waitForTimeout(500);
  const panelBack = await page.evaluate(() => [...document.querySelectorAll("[data-agents-left] > *")].every((e) => getComputedStyle(e).visibility === "visible"));
  check("6: expanded, the panel steps out of sight too, and comes back when it shrinks", panelGone && panelBack, `${panelGone} ${panelBack}`);
  /* (c) the buttons in one row, the title full width under them, on one line */
  const bar = await box(page, "[data-board-stage] [data-manager-slides-bar]"), sl = await box(page, "[data-board-stage] [data-manager-slides]");
  check("7:55 (c): the buttons sit in one row", !!bar && bar.h <= 34, JSON.stringify(bar));
  check("7:55 (c): the title runs full width under the buttons, on one line", !!title && !!bar && !!sl && title.y >= bar.b - 1 && title.w >= sl.w - 40 && title.h <= 30, `title ${JSON.stringify(title)} slides ${JSON.stringify(sl)}`);
  check("7: the round's title stays above the pictures", !!title && g1.pics.every((p) => p.y >= title.b - 1), JSON.stringify(title));
  check("8: Claude's pick is marked under its picture", (await page.locator('[data-manager-slide-option="c"] [data-round-pick]').count()) === 1);

  /* 1-4 from the grid: pressing a picture opens it full screen at that option */
  await page.locator('[data-round-open="a"]').click();
  await page.waitForSelector("[data-swap]", { timeout: 10_000 }).catch(() => {});
  await page.waitForTimeout(200);
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/swap-a.png` });
  const all = await box(page, "[data-swap]"), strip = await box(page, "[data-swap-strip]"), st = await box(page, "[data-swap-stage]");
  const top = await page.evaluate(() => { const e = document.elementFromPoint(20, 20), f = document.elementFromPoint(1420, 860); return [!!e?.closest("[data-swap]"), !!f?.closest("[data-swap]")]; });
  check("1: pressing a picture opens the whole screen, over the nebula and the panel", !!all && all.x === 0 && all.y === 0 && all.w === 1440 && all.h === 900 && top.every(Boolean), JSON.stringify(all));
  check("1: only a slim strip at the foot; the picture has the rest", !!strip && !!st && strip.h <= 48 && strip.b === 900 && st.h === 900 - strip.h && st.w === 1440, `strip ${JSON.stringify(strip)} stage ${JSON.stringify(st)}`);
  const A = await seen(page);
  check("1: one picture shows, A, at its true aspect, as large as fits", A.n === 1 && A.key === "a" && A.nat === "1200x800" && Math.abs(A.w / A.h - 1.5) < 0.01 && (Math.abs(A.h - st.h) <= 1 || Math.abs(A.w - 1440) <= 1), JSON.stringify(A));

  await page.keyboard.press("ArrowRight");
  const B = await seen(page);
  check("2: → swaps to B at once (no slide or fade), in exactly the same place", B.n === 1 && B.key === "b" && !B.moving && B.x === A.x && B.y === A.y && B.w === A.w && B.h === A.h, JSON.stringify(B));
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/swap-b.png` });
  await page.keyboard.press("4");
  check("2: 4 swaps to D", (await seen(page)).key === "d");
  await page.keyboard.press("ArrowRight");
  check("2: → from D comes round to A", (await seen(page)).key === "a");
  await page.keyboard.press("ArrowLeft");
  check("2: ← from A comes round to D", (await seen(page)).key === "d");
  await page.locator("[data-swap-letter=c]").click();
  const C = await seen(page);
  check("2: pressing the strip's C swaps to C, same place", C.key === "c" && C.x === A.x && C.w === A.w && (await page.getAttribute("[data-swap-letter=c]", "aria-pressed")) === "true", JSON.stringify(C));
  check("2: the round view behind did not step (← → are the swap's own)", (await page.locator('[data-board-stage] [data-manager-slide="qbar-look-1"]').count()) === 1);

  await page.keyboard.down("Space");
  await page.waitForTimeout(80);
  const held = await seen(page), heldLabel = (await page.textContent("[data-swap-label]")) ?? "";
  await page.keyboard.up("Space");
  await page.waitForTimeout(80);
  const back = await seen(page);
  check("3: Space held shows the option seen before (D)", held.key === "d" && held.x === C.x && /^D/.test(heldLabel.trim()), `${JSON.stringify(held)} "${heldLabel}"`);
  check("3: let go, back to C", back.key === "c");

  const label = ((await page.textContent("[data-swap-label]")) ?? "").trim();
  check("4: the strip shows the letter and a short label of the option in view", label === "C Rounded", label);
  check("4: Choose and Tweak are for the option in view", (await page.getAttribute("[data-swap-choose]", "data-swap-choose")) === "c" && (await page.textContent("[data-swap-choose]"))?.trim() === "Pick" && (await page.getAttribute("[data-swap-tweak]", "data-swap-tweak")) === "c");
  await page.locator("[data-swap-tweak]").click();
  await page.locator("[data-swap-tweak-words]").fill("the corners less round");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(400);
  const tw = posts.find((p) => p.path === "/lanes/press" && p.kind === "note" && p.target === "qbar-look-1");
  check("4: Tweak sends J's words for C to the coordinator, on the round", !!tw && /^Tweak C \(Rounded\): the corners less round$/.test(tw.text), JSON.stringify(tw ?? posts.at(-1)));
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);
  check("4: Esc leaves the full-screen view, back on the round's grid", (await page.locator("[data-swap]").count()) === 0 && (await page.locator('[data-board-stage] [data-manager-slide="qbar-look-1"]').count()) === 1);

  /* 6: three tall pages side by side, full height */
  await page.locator("[data-board-stage] [data-manager-slide-step=down]").click();
  await page.waitForSelector('[data-board-stage] [data-manager-slide="qbar-tall"]', { timeout: 5000 }).catch(() => {});
  await page.waitForFunction(() => [...document.querySelectorAll("[data-manager-slide-picture] img")].every((i) => i.complete && i.naturalWidth > 0), null, { timeout: 10_000 }).catch(() => {});
  await page.waitForTimeout(300);
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/grid-tall.png` });
  const g2 = await grid(page);
  const tallH = (g2.pics[0]?.h ?? 0) + 58;
  check("6: three tall pages sit side by side, as large as the view allows (its full width or height)", g2.cols === 3 && g2.pics.length === 3 && new Set(g2.pics.map((p) => p.y)).size === 1 && !!g2.area && (tallH >= g2.area.h * 0.9 || 3 * g2.pics[0].w + 24 >= g2.area.w * 0.95) && Math.abs(g2.pics[0].w / g2.pics[0].h - 700 / 1300) < 0.02, JSON.stringify({ cols: g2.cols, area: g2.area, pic: g2.pics[0] }));

  /* 9: an old side-by-side round shows only the result half; J's drawing once, behind "Your drawing" */
  await page.locator("[data-board-stage] [data-manager-slide-step=down]").click();
  await page.waitForSelector('[data-board-stage] [data-manager-slide="void-old"]', { timeout: 5000 }).catch(() => {});
  await page.waitForFunction(() => [...document.querySelectorAll("[data-manager-slide-picture] img")].every((i) => i.complete && i.naturalWidth > 0), null, { timeout: 10_000 }).catch(() => {});
  await page.waitForTimeout(300);
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/grid-cropped.png` });
  const g3 = await grid(page);
  check("9: each option shows only its result half (3:2, not the 3:1 side-by-side)", g3.pics.length === 3 && g3.pics.every((p) => Math.abs(p.w / p.h - 1.5) < 0.02 && Math.abs(p.iw - 2 * p.w) <= 2), JSON.stringify(g3.pics[0]));
  check("9: J's drawing is behind one 'Your drawing' press, not in each option", (await page.locator("[data-round-drawing]").count()) === 1 && (await page.locator("[data-round-drawing-view]").count()) === 0);
  await page.locator("[data-round-drawing]").click();
  const dv = await page.evaluate(() => { const e = document.querySelector("[data-round-drawing-view] > div"); if (!e) return null; const r = e.getBoundingClientRect(), i = e.querySelector("img").getBoundingClientRect(); return { w: r.width, h: r.height, left: Math.round(i.left - r.left) }; });
  check("9: pressed, it shows the drawing once (the left half)", !!dv && Math.abs(dv.w / dv.h - 1.5) < 0.02 && dv.left === 0, JSON.stringify(dv));
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/your-drawing.png` });
  await page.locator("[data-round-drawing]").click();
  await page.locator('[data-round-open="b"]').click();
  await page.waitForSelector("[data-swap]", { timeout: 5000 }).catch(() => {});
  const cropped = await seen(page);
  check("9: full screen shows the result half alone too", cropped.key === "b" && Math.abs(cropped.w / cropped.h - 1.5) < 0.01, JSON.stringify(cropped));
  await page.keyboard.press("Escape");

  /* 7:55 (b): from the panel, a round opens in place of the board, never inside the panel; (a) Full screen works there */
  await page.locator("[data-board-stage] [data-manager-slides-back]").click();
  await page.waitForTimeout(200);
  if (await page.locator("[data-agents-left] [data-message-void]").count()) { await page.keyboard.press("Escape"); await page.waitForTimeout(400); }
  const paneCube = page.locator(`[data-agents-left] [data-manager-pane="${QBAR.id}"] [data-manager-cube]`).first();
  await paneCube.waitFor({ timeout: 10_000 }).catch(() => {});
  await paneCube.click().catch(() => {});
  await page.waitForSelector("[data-agents-left] [data-manager-cube-page]", { timeout: 5000 }).catch(() => {});
  const inPanel = await page.evaluate(() => { const c = document.querySelector("[data-agents-left] [data-manager-cube-page]"); return c ? { rows: c.querySelectorAll("[data-manager-round-away]").length, imgs: c.querySelectorAll("img").length, chooses: c.querySelectorAll("[data-manager-round-choose]").length } : null; });
  check("7:55 (b): the panel's To look at lists the rounds as lines, no pictures or options inside the panel", !!inPanel && inPanel.rows >= 3 && inPanel.imgs === 0 && inPanel.chooses === 0, JSON.stringify(inPanel));
  await page.locator('[data-agents-left] [data-manager-open-slides="qbar-tall"]').click().catch(() => {});
  await page.waitForSelector('[data-board-stage] [data-manager-slide="qbar-tall"]', { timeout: 5000 }).catch(() => {});
  const one = await page.evaluate(() => ({ board: !!document.querySelector('[data-board-stage] [data-manager-slide="qbar-tall"]'), cube: !!document.querySelector("[data-agents-left] [data-manager-cube-page]"), panelPics: document.querySelectorAll("[data-agents-left] [data-manager-slide-option], [data-agents-left] [data-manager-round-pictures]").length }));
  check("7:55 (b): pressed in the panel, the round opens in place of the board, and only there", one.board && !one.cube && one.panelPics === 0, JSON.stringify(one));
  await page.locator("[data-board-stage] [data-swap-open]").click().catch(() => {});
  const fsOk = await page.waitForSelector("[data-swap=qbar-tall]", { timeout: 5000 }).then(() => true).catch(() => false);
  await page.keyboard.press("ArrowRight").catch(() => {});
  const fsKey = fsOk ? (await seen(page)).key : "";
  check("7:55 (a): Full screen works on a round opened from the panel (and → swaps)", fsOk && fsKey === "b", `${fsOk} ${fsKey}`);
  if (fsOk) await page.keyboard.press("Escape");
  await page.locator("[data-board-stage] [data-manager-slides-back]").click().catch(() => {});
  await page.waitForTimeout(200);
  const paneQ = page.locator(`[data-agents-left] [data-manager-pane="${QBAR.id}"] [data-manager-pane-question="q-pic"]`).first();
  await paneQ.waitFor({ timeout: 5000 }).catch(() => {});
  await paneQ.click().catch(() => {});
  await page.waitForSelector('[data-board-stage] [data-manager-slide="q-pic"]', { timeout: 5000 }).catch(() => {});
  const qOne = await page.evaluate(() => ({ board: !!document.querySelector('[data-board-stage] [data-manager-slide="q-pic"]'), panelQ: document.querySelectorAll("[data-agents-left] [data-manager-question]").length, words: !!document.querySelector("[data-board-stage] [data-manager-slide-words]") }));
  check("7:55 (b): a picture question pressed on a chat's pane opens in place of the board, not in the pane", qOne.board && qOne.panelQ === 0, JSON.stringify(qOne));
  await page.locator("[data-board-stage] [data-manager-slides-back]").click().catch(() => {});
  await page.waitForTimeout(200);
  await page.locator("[data-agents-left] [data-manager-rounds]").first().click();
  await page.waitForSelector("[data-board-stage] [data-manager-slides]", { timeout: 5000 }).catch(() => {});

  /* 5: ticked, a round opened from anywhere comes straight to the view */
  await page.locator("[data-board-stage] [data-swap-open]").click();
  await page.locator("[data-swap-first] input").check();
  await page.keyboard.press("Escape");
  await page.locator("[data-manager-slides-back]").click();
  await page.waitForTimeout(200);
  await page.locator("[data-agents-left] [data-manager-rounds]").first().click();
  const straight = await page.waitForSelector("[data-swap]", { timeout: 5000 }).then(() => true).catch(() => false);
  check("5: ticked, the Rounds tab opens the round straight full screen", straight);
  await page.keyboard.press("2");
  await page.locator("[data-swap-choose]").dblclick(); /* 🧺 LEFTOVERS: the verdict Pick sends on its second press. */
  await page.waitForTimeout(400);
  const ch = posts.find((p) => p.path === "/lanes/press" && p.kind === "choose");
  check("4: Choose sends the round's own answer (choose, the round, B)", !!ch && ch.target === "qbar-look-1" && ch.option === "b", JSON.stringify(ch ?? null));
  if ((await page.locator("[data-swap]").count())) await page.keyboard.press("Escape");
  if ((await page.locator("[data-manager-slides-back]").count())) await page.locator("[data-manager-slides-back]").click();
  if (!(await page.locator("[data-agents-left] [data-message-void]").count())) await page.locator("[data-agents-left] [data-terminal-line]").click().catch(() => {});
  await page.waitForSelector('[data-agents-left] [data-void-box-kind="question"]', { timeout: 10_000 }).catch(() => {});
  await page.locator('[data-agents-left] [data-void-box-kind="question"]').first().click().catch(() => {});
  const fromBox = await page.waitForSelector("[data-swap=q-pic]", { timeout: 5000 }).then(() => true).catch(() => false);
  check("5: ticked, a picture question from the big boxes opens straight full screen", fromBox);
  if (fromBox) await page.keyboard.press("Escape");

  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) {
  check("ran to the end", false, String(e?.stack ?? e).slice(0, 1600));
} finally {
  await browser.close();
}
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
