#!/usr/bin/env node
/**
 * 🔀 SWAP (J, 18 Nov 2026, ~7:28 pm; Pleo/handovers/open/swap-rounds-brief.md): a picture round full screen, swapping
 * between its options so the differences jump out. Real keys and presses only.
 *
 *   1. one option's picture fills the screen (over the nebula and the panel), at its true aspect, a slim strip at the foot;
 *   2. ← / → and 1–4 and the strip's letters swap at once, no slide or fade, the picture in exactly the same place;
 *   3. Space held flicks back to the option seen before, let go to return;
 *   4. the strip: letter and label in view, Choose and Tweak for it, Esc leaves;
 *   5. ticked "Open rounds full screen": a round opened from the Rounds tab or a big box comes straight here.
 *
 *   npx next dev --webpack -p 3193     (or a build of this branch)
 *   node tests/round-swap.mjs http://127.0.0.1:3193
 *
 * Covers: src/features/agents/RoundSwap.tsx, src/features/agents/AgentsManager.tsx
 */
import { existsSync } from "node:fs";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://127.0.0.1:3193").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase().replace(/\s+/g, "-"), state, kind: "lane", lastSeen: ago(k), turns: 1, ...extra });
const C15 = row(15, "Coordinator 15", "work", { kind: "coordinator", lane: "coordinator-15", code: "C15", note: "Steering.", messages: [{ at: ago(3), text: "A round is up." }] });
const QBAR = row(31, "Qbar", "work", { code: "QBAR", runBy: C15.id, area: "Builder" });
const COLOURS = { a: "#d33", b: "#3a3", c: "#33d", d: "#dd3" };
const FEED = {
  decisions: [{ id: "q-pic", order: 1, about: "qbar", question: "Which bar?", options: [{ key: "a", label: "Thin bar", picture: "pics/a.svg" }, { key: "b", label: "Thick bar", picture: "pics/b.svg" }], answer: "", answeredAt: "", asked: ago(5) }],
  iterations: [{ id: "qbar-look-1", lane: "qbar", title: "Queue bar look", options: ["a", "b", "c", "d"].map((k, i) => ({ key: k, label: ["Flat", "Glass", "Rounded", "Outline"][i], picture: `pics/${k}.svg` })) }],
  merges: [], checks: [],
  coordinators: [{ id: "c", name: "Coordinator", chats: [C15, QBAR] }],
};
/* Plain page shots, all one size (1200×800, 3:2), each its own colour with a mark in a different place. */
const svg = (k) => `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800"><rect width="1200" height="800" fill="${COLOURS[k] ?? "#888"}"/><rect x="${100 + "abcd".indexOf(k) * 220}" y="300" width="200" height="200" fill="#fff"/></svg>`;

const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
const errors = [];
const posts = [];
const box = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom }; }, sel);
/* What is drawn where the picture shows: the one visible picture's key, its box and its drawn size. */
const seen = (page) => page.evaluate(() => {
  const on = [...document.querySelectorAll("[data-swap-picture]")].filter((e) => getComputedStyle(e).visibility === "visible");
  const e = on[0]; if (!e) return { n: 0 };
  const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
  return { n: on.length, key: e.getAttribute("data-swap-picture"), x: r.x, y: r.y, w: r.width, h: r.height, fit: cs.objectFit, nat: e.naturalWidth ? `${e.naturalWidth}x${e.naturalHeight}` : "", moving: cs.transitionDuration !== "0s" || cs.animationName !== "none" };
});

try {
  const origin = new URL(BASE).origin;
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  const file = (r) => { const k = (new URL(r.request().url()).pathname.match(/\/(\w)\.svg$/) ?? [])[1]; return r.fulfill({ status: 200, contentType: "image/svg+xml", headers: { "access-control-allow-origin": "*" }, body: svg(k) }); };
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
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.removeItem("polio.manager.swapFirst"); } catch {} });
  /* A dev server's own badge sits bottom left over everything; the live Builder has none. */
  await ctx.addInitScript(() => { addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = "nextjs-portal{display:none!important}"; document.head.append(st); }); });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(`${e.message} @ ${String(e.stack).split(/\n/).slice(1, 4).join(" ")}`));
  page.setDefaultTimeout(60_000);
  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-key]").waitFor({ timeout: 30_000 });
  await page.locator("[data-agents-key]").click();
  await page.waitForSelector("[data-agents-left] [data-manager-rounds]", { timeout: 20_000 });
  await page.locator("[data-agents-left] [data-manager-rounds]").first().click();
  await page.waitForSelector("[data-manager-slides] [data-swap-open]", { timeout: 15_000 }).catch(() => {});
  check("the round view has a Full screen press", (await page.locator("[data-manager-slides] [data-swap-open]").count()) === 1);
  await page.locator("[data-manager-slides] [data-swap-open]").click();
  await page.waitForSelector("[data-swap]", { timeout: 10_000 }).catch(() => {});
  await page.waitForFunction(() => [...document.querySelectorAll("img[data-swap-picture]")].every((i) => i.complete && i.naturalWidth > 0), null, { timeout: 10_000 }).catch(() => {});
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/swap-a.png` });

  /* 1: the whole screen, the picture at its true aspect, nothing but the strip */
  const all = await box(page, "[data-swap]"), strip = await box(page, "[data-swap-strip]"), stage = await box(page, "[data-swap-stage]");
  const top = await page.evaluate(() => { const e = document.elementFromPoint(20, 20), f = document.elementFromPoint(1420, 860); return [!!e?.closest("[data-swap]"), !!f?.closest("[data-swap]")]; });
  check("1: the view covers the whole screen, over the nebula and the panel", !!all && all.x === 0 && all.y === 0 && all.w === 1440 && all.h === 900 && top.every(Boolean), JSON.stringify(all));
  check("1: only a slim strip at the foot; the picture has the rest", !!strip && !!stage && strip.h <= 48 && strip.b === 900 && stage.h === 900 - strip.h && stage.w === 1440, `strip ${JSON.stringify(strip)} stage ${JSON.stringify(stage)}`);
  const A = await seen(page);
  check("1: one picture shows, A, drawn whole at its true aspect", A.n === 1 && A.key === "a" && A.fit === "contain" && A.nat === "1200x800", JSON.stringify(A));

  /* 2: swap with → , the number keys and the letters: instant, same place */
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
  check("2: the round view behind did not step (← → are the swap's own)", (await page.getAttribute("[data-manager-slides]", "data-slide-at")) !== null && (await page.locator("[data-swap]").count()) === 1);

  /* 3: Space held flicks back to the one seen before (D), let go to come back to C */
  await page.keyboard.down("Space");
  await page.waitForTimeout(80);
  const held = await seen(page), heldLabel = (await page.textContent("[data-swap-label]")) ?? "";
  await page.keyboard.up("Space");
  await page.waitForTimeout(80);
  const back = await seen(page);
  check("3: Space held shows the option seen before (D)", held.key === "d" && held.x === C.x && /^D/.test(heldLabel.trim()), `${JSON.stringify(held)} "${heldLabel}"`);
  check("3: let go, back to C", back.key === "c");

  /* 4: the strip says the letter and label, Choose and Tweak for it */
  const label = ((await page.textContent("[data-swap-label]")) ?? "").trim();
  check("4: the strip shows the letter and a short label of the option in view", label === "C Rounded", label);
  check("4: Choose and Tweak are for the option in view", (await page.getAttribute("[data-swap-choose]", "data-swap-choose")) === "c" && (await page.textContent("[data-swap-choose]"))?.trim() === "Choose C" && (await page.getAttribute("[data-swap-tweak]", "data-swap-tweak")) === "c");
  await page.locator("[data-swap-tweak]").click();
  await page.locator("[data-swap-tweak-words]").fill("the corners less round");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(400);
  const tw = posts.find((p) => p.path === "/lanes/press" && p.kind === "note" && p.target === "qbar-look-1");
  check("4: Tweak sends J's words for C to the coordinator, on the round", !!tw && /^Tweak C \(Rounded\): the corners less round$/.test(tw.text), JSON.stringify(tw ?? posts.at(-1)));
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);
  check("4: Esc leaves the full-screen view, back on the round", (await page.locator("[data-swap]").count()) === 0 && (await page.locator("[data-manager-slides]").count()) === 1);

  /* 5: ticked, a round opened from anywhere comes straight to the view */
  await page.locator("[data-manager-slides] [data-swap-open]").click();
  await page.locator("[data-swap-first] input").check();
  await page.keyboard.press("Escape");
  await page.locator("[data-manager-slides-back]").click();
  await page.waitForTimeout(200);
  await page.locator("[data-agents-left] [data-manager-rounds]").first().click();
  const straight = await page.waitForSelector("[data-swap]", { timeout: 5000 }).then(() => true).catch(() => false);
  check("5: ticked, the Rounds tab opens the round straight full screen", straight);
  /* Choose from the strip: the same press the round's card sends */
  await page.keyboard.press("2");
  await page.locator("[data-swap-choose]").click();
  await page.waitForTimeout(400);
  const ch = posts.find((p) => p.path === "/lanes/press" && p.kind === "choose");
  check("4: Choose sends the round's own answer (choose, the round, B)", !!ch && ch.target === "qbar-look-1" && ch.option === "b", JSON.stringify(ch ?? null));
  if ((await page.locator("[data-swap]").count())) await page.keyboard.press("Escape");
  if ((await page.locator("[data-manager-slides-back]").count())) await page.locator("[data-manager-slides-back]").click();
  /* a picture question from the three big boxes, the same way */
  await page.locator("[data-agents-left] [data-terminal-line]").click().catch(() => {});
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
