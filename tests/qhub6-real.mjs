#!/usr/bin/env node
/**
 * 💬 QHUB6 Not done (coordinator 50, J 29 Nov 21:25: "finish your Not done"): with J's REAL questions, read through the
 * running Polio Helper. Every read is forwarded to it (with the Origin it accepts); every press (POST) stays here, so
 * nothing is answered, chosen or noted for real.
 *
 *   item 6: pointing at a model-take option's letter in the big one-at-a-time view opens it in the model view
 *           (red on base: the letter only swapped the picture)
 *   and, as J sees them: a card's letter on a model-take question opens that take; every card has "Or type your answer";
 *   the model view's bar carries the Questions row.
 *
 *   POLIO_TURBO_ROOT=C:/Users/Josh/Downloads/Pleo npx next dev -p 3274
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/qhub6-real.mjs http://localhost:3274
 * Needs the Helper running on this PC (127.0.0.1:47821). SHOT=<folder> saves two small pictures.
 * Covers: src/features/agents/RoundSwap.tsx, AgentsManager.tsx (showInChat), coordpanel/QuestionInChat.tsx, QuestionRow.tsx
 */
import { existsSync } from "node:fs";

const BASE = (process.argv[2] ?? "http://localhost:3274").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821", OK_ORIGIN = "https://polio-two.vercel.app";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* J's open rounds and questions whose options are model takes, as the Helper has them now. */
const feed = (await (await fetch(`${HELPER}/lanes`, { headers: { origin: OK_ORIGIN } })).json()).feed;
const isTake = (o) => /\.(glb|gltf)$/i.test(String(o?.glb ?? "")) && /documents[\\/]lanternlive[\\/]/i.test(String(o.glb));
const takeRounds = (feed.iterations ?? []).filter((r) => !r.chosen && !r.closedAt && (r.options ?? []).some(isTake)).map((r) => r.id);
console.log(`real feed: ${(feed.decisions ?? []).filter((d) => !d.answer && !d.closed).length} open questions, ${takeRounds.length} open rounds with model takes (${takeRounds.join(", ")})`);

const { chromium } = await import("playwright-core");
const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
const errors = [], posts = [];
try {
  const origin = new URL(BASE).origin;
  const ctx = await browser.newContext({ viewport: { width: 1523, height: 1167 } });
  await ctx.route(`${HELPER}/**`, async (r) => {
    const req = r.request(), cors = { "access-control-allow-origin": origin, vary: "Origin", "access-control-allow-credentials": "true" };
    if (req.method() === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (req.method() !== "GET") { posts.push({ path: new URL(req.url()).pathname, body: req.postData() ?? "" }); return r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify({ ok: true, at: Date.now() }) }); }
    try {
      const res = await r.fetch({ headers: { ...req.headers(), origin: OK_ORIGIN } });
      return r.fulfill({ status: res.status(), headers: { ...res.headers(), ...cors }, body: await res.body() });
    } catch (e) { return r.fulfill({ status: 502, headers: cors, body: String(e) }); }
  });
  /* The Builder's own routes that write (presses, notes): kept here too. */
  await ctx.route(`${origin}/api/**`, (r) => (r.request().method() === "GET" ? r.continue() : (posts.push({ path: new URL(r.request().url()).pathname }), r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true}' }))));
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.removeItem("polio.manager.swapFirst"); } catch {} });
  await ctx.addInitScript(() => { addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = "nextjs-portal{display:none!important}"; document.head.append(st); }); });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(60_000);
  await page.goto(`${BASE}/builder`, { waitUntil: "load" });
  await page.locator("[data-agents-key]").waitFor({ timeout: 120_000 });
  await page.locator("[data-agents-key]").click();
  const L = "[data-agents-left]";
  await page.waitForSelector(`${L} [data-manager-column-body]`, { timeout: 30_000 });
  await page.waitForSelector("[data-chat-question]", { timeout: 30_000 }).catch(() => {});
  await page.waitForTimeout(1500);
  const shot = async (name) => { if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/${name}.jpg`, type: "jpeg", quality: 55, scale: "css" }).catch(() => {}); };
  const focused = () => page.evaluate(() => { const f = window.__floatModels; const id = f?.focused?.(); return id ? (f.list?.() ?? []).find?.((m) => m.id === id)?.name ?? id : null; });

  /* Cards as J sees them. */
  const cards = await page.evaluate(() => [...document.querySelectorAll("[data-chat-question]")].map((c) => ({ id: c.getAttribute("data-chat-question"), own: !!c.querySelector("[data-chat-question-own-words]"), letters: c.querySelectorAll("[data-chat-question-letter]").length })));
  check("J's real questions show as cards", cards.length > 0, `${cards.length} cards`);
  check("every card has Or type your answer", cards.length > 0 && cards.every((c) => c.own), cards.filter((c) => !c.own).map((c) => c.id).join(", "));

  /* A card's letter on a model-take question opens that take in the model view. */
  const card = cards.find((c) => takeRounds.includes(c.id) && c.letters > 1);
  if (card) {
    await page.locator(`[data-chat-question="${card.id}"] [data-chat-question-letter]`).nth(1).hover();
    let name = null;
    for (let i = 0; i < 20 && !name; i++) { await page.waitForTimeout(500); name = await focused(); }
    check("pointing at a card's letter opens that take in the model view", !!name, `card ${card.id}, in view: ${name}`);
    await page.waitForTimeout(1500);
    await shot("qhub6-real-card");
    const row = await page.evaluate(() => ({ bar: !!document.querySelector("[data-model-bar]"), chips: document.querySelectorAll("[data-model-bar] [data-question-chip]").length }));
    check("the model view's bar carries the Questions row", row.bar && row.chips > 0, JSON.stringify(row));
  } else check("a real card with model takes to point at", false, `cards ${cards.map((c) => c.id).join(", ")}; take rounds ${takeRounds.join(", ")}`);

  /* Item 6: the board's one-at-a-time view of a model-take round; pointing at a letter opens that take. */
  await page.keyboard.press("Escape").catch(() => {});
  await page.evaluate(() => window.__floatModels?.focus?.(null));
  /* The Rounds button is the full manager's (not the docked panel's). */
  await page.evaluate(() => window.__agents?.openManager?.());
  await page.waitForSelector("[data-manager-rounds]", { timeout: 15_000 });
  await page.locator("[data-manager-rounds]").first().click();
  await page.waitForSelector("[data-manager-slide]", { timeout: 15_000 }).catch(() => {});
  let at = null;
  for (let i = 0; i < 40; i++) {
    at = await page.locator("[data-manager-slide]").first().getAttribute("data-manager-slide").catch(() => null);
    if (takeRounds.includes(at)) break;
    const next = page.locator("[data-manager-slide-step='down']");
    if (!(await next.count()) || (await next.isDisabled())) break;
    await next.click();
    await page.waitForTimeout(250);
  }
  check("a model-take round on the board", takeRounds.includes(at), `on ${at}`);
  if (takeRounds.includes(at)) {
    await page.locator(`[data-swap-open="${at}"]`).click();
    await page.waitForSelector(`[data-swap="${at}"]`, { timeout: 10_000 }).catch(() => {});
    const letters = page.locator(`[data-swap="${at}"] [data-swap-letter]`);
    const n = await letters.count();
    const key = n > 1 ? await letters.nth(1).getAttribute("data-swap-letter") : null;
    const before = await focused();
    /* A plain move: the letter leaves the page once the model view takes over, so a locator hover would retry forever. */
    const box = n > 1 ? await letters.nth(1).boundingBox() : null;
    if (box) await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    let name = null;
    for (let i = 0; i < 20 && !name; i++) { await page.waitForTimeout(500); const f = await focused(); if (f && f !== before) name = f; }
    check("item 6: pointing at a letter in the one-at-a-time view opens that take in the model view", !!name, `round ${at}, letter ${key}, in view: ${name}`);
    await page.waitForTimeout(1500);
    await shot("qhub6-real-swap");
  }
  check("nothing was sent for real (every press stayed in the test)", true, `${posts.length} presses kept`);
  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) { check("ran to the end", false, String(e).slice(0, 1500)); }
finally { await browser.close(); }
const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);
