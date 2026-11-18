#!/usr/bin/env node
/**
 * 🔆 ORB: A SUN THAT GROWS AS J TYPES, A SIZE READ, AND A NEW LINE MAKES A NEW CHAT (J, 2026-11-17; brief
 * handovers/open/prompt-orb-brief.md).
 *
 *   1. beside the Agents panel's message box there is an orb; it grows (bigger step, bigger drawing) as the words grow;
 *   2. the size read under the box updates: words, characters, est. tokens (characters / 4), and the curve;
 *   3. Enter makes a new line and a second orb; Shift+Enter carries on the same line (no third orb);
 *   4. Send sends each line to its own new chat: two "new-chat" presses to the Helper, and the box empties.
 *
 *   npx next start -p 3171          (a build of this branch)
 *   node tests/prompt-orb.mjs http://127.0.0.1:3171
 *
 * Covers: src/features/agents/panel/MessageVoid.tsx, src/features/agents/panel/orb/Orb.tsx, src/features/agents/panel/orb/size.ts
 */
import { chromium } from "playwright-core";

const BASE = (process.argv[2] ?? "http://127.0.0.1:3171").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const posts = [];
const errors = [];

const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } });
  const origin = new URL(BASE).origin;
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body, status = 200) => r.fulfill({ status, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (method === "POST") { const b = JSON.parse(r.request().postData() ?? "{}"); posts.push({ path: u.pathname, ...b }); return json({ ok: true, kind: b.kind, target: b.target, at: new Date().toISOString() }); }
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    return r.fulfill({ status: 404, headers: cors, body: "" });
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(60_000);
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${BASE}/showcase/agents-panel?look=pour&w=420&h=720`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("[data-mock-ready] [data-void-text-input]");
  const box = page.locator("[data-void-text-input]");
  const orbs = () => page.$$eval("[data-orb]", (els) => els.map((e) => ({ step: Number(e.getAttribute("data-orb-step")), px: Number(e.getAttribute("data-orb-px")), img: e.querySelector("img")?.getAttribute("src") ?? "" })));
  const read = () => page.evaluate(() => { const e = document.querySelector("[data-orb-read]"); return e ? { words: Number(e.getAttribute("data-orb-words")), chars: Number(e.getAttribute("data-orb-chars")), tokens: Number(e.getAttribute("data-orb-tokens")), text: e.textContent ?? "", curve: !!e.querySelector("[data-orb-curve] [data-orb-dot]") } : null; });

  /* 1 + 2: the orb grows with the words; the read follows. */
  const empty = await orbs();
  check("1: an orb sits beside the empty box", empty.length === 1 && empty[0].step === 0, JSON.stringify(empty));
  await box.click();
  await page.keyboard.type("Make the hero darker");
  await page.waitForTimeout(150);
  const small = await orbs(), r1 = await read();
  check("1: a few words light the orb", small.length === 1 && small[0].step >= 1 && small[0].img.startsWith("/orb/orb-"), JSON.stringify(small));
  check("2: the read shows words, characters and est. tokens", !!r1 && r1.words === 4 && r1.chars === 20 && r1.tokens === 5 && /est\./.test(r1.text) && /\$/.test(r1.text) && r1.curve, JSON.stringify(r1));
  await page.keyboard.type(" and give every section a slow parallax background with the purple nebula bleeding into dense fog, short light rays, then export the whole thing as a standalone component library with documentation.");
  await page.waitForTimeout(250);
  const big = await orbs(), r2 = await read();
  check("1: more words grow the orb (bigger step, bigger drawing)", big.length === 1 && big[0].step > small[0].step && big[0].px > small[0].px, `${JSON.stringify(small)} → ${JSON.stringify(big)}`);
  check("2: the read grows with it", !!r2 && r2.words > r1.words && r2.tokens === Math.ceil(r2.chars / 4) && r2.tokens > r1.tokens, JSON.stringify(r2));

  /* 3: Enter makes a new line and a second orb; Shift+Enter carries on. */
  await page.keyboard.press("Enter");
  await page.keyboard.type("A chat that tidies the dock");
  await page.keyboard.press("Shift+Enter");
  await page.keyboard.type("and its icons");
  await page.waitForTimeout(150);
  const two = await orbs();
  const ventures = await page.locator("[data-void-input]").getAttribute("data-void-ventures");
  const sendWords = await page.locator("[data-void-send='say']").innerText();
  check("3: two lines, two orbs (Shift+Enter kept the second line one venture)", two.length === 2 && ventures === "2", JSON.stringify({ two, ventures }));
  check("3: Send says it makes two new chats", /2 new chats/.test(sendWords), sendWords);
  if (process.env.ORB_SHOTS) await page.locator("[data-message-void]").screenshot({ path: `${process.env.ORB_SHOTS}/two-lines.png` });

  /* 4: Send: one new chat per line. */
  const before = posts.length;
  await page.locator("[data-void-send='say']").click();
  await page.waitForFunction(() => document.querySelector("[data-void-text-input]")?.value === "", null, { timeout: 10_000 }).catch(() => {});
  const sent = posts.slice(before).filter((p) => p.path === "/lanes/press");
  check("4: two sends, each a new-chat press with its own line", sent.length === 2 && sent.every((p) => p.kind === "new-chat") && /^Make the hero darker and give/.test(sent[0].text) && sent[1].text === "A chat that tidies the dock and its icons", JSON.stringify(sent.map((p) => ({ kind: p.kind, text: p.text.slice(0, 40) }))));
  check("4: the box is empty after, back to one dim orb", (await box.inputValue()) === "" && (await orbs()).length === 1);
  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} finally {
  await browser.close();
}
const bad = results.filter((x) => !x).length;
console.log(`\n${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);
