#!/usr/bin/env node
/**
 * 🅿️ PARK: PARK A PROMPT, AND THE BUILDER SAYS WHEN TO SEND THEM TOGETHER (J, 2026-11-20; brief
 * Pleo/handovers/open/park-brief.md).
 *
 *   1. a prompt with a pasted picture is parked from the coordinator's message box: a card with its first line, a
 *      picture thumb and the chat it is for; after a reload it is still there, picture and all;
 *   2. three small independent parked prompts get "Send these 3 together", in one highlighted group;
 *   3. a fourth that touches the same part as one of them gets "Too much for one message: split into 2", naming the part;
 *   4. one press on the group sends ONE message to the Helper: numbered items, the tray empties;
 *   5. a group with a picture goes as one message too, the picture in it.
 *
 *   npx next dev --webpack -p 3121     (or a build of this branch)
 *   node tests/park.mjs http://127.0.0.1:3121
 *
 * Covers: src/features/agents/park/park.ts, src/features/agents/park/ParkTray.tsx, src/features/agents/panel/MessageVoid.tsx
 */
import { chromium } from "playwright-core";

const BASE = (process.argv[2] ?? "http://127.0.0.1:3121").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const posts = [];
const errors = [];

const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 1000 } });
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
  page.setDefaultTimeout(120_000);
  page.on("pageerror", (e) => errors.push(e.message));
  const open = async () => {
    await page.goto(`${BASE}/showcase/agents-panel?look=pour&w=520&h=900`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("[data-mock-ready] [data-void-text-input]");
  };
  await open();
  const hasPark = await page.waitForSelector("[data-void-park]", { timeout: 15_000 }).then(() => true, () => false);
  check("0: the message box has a Park button beside Send", hasPark);
  if (!hasPark) throw new Error("no Park button: nothing more to test");
  page.setDefaultTimeout(20_000);

  const box = page.locator("[data-void-text-input]");
  const parkIt = async (words) => {
    const before = await page.locator("[data-park-card]").count();
    await box.fill(words);
    await page.locator("[data-void-park]").click();
    await page.waitForFunction((n) => document.querySelectorAll("[data-park-card]").length === n + 1, before);
  };
  const tray = () => page.evaluate(() => {
    const t = document.querySelector("[data-park-tray]");
    if (!t) return null;
    return {
      n: Number(t.getAttribute("data-park-tray")), tone: t.getAttribute("data-park-tone"), groups: Number(t.getAttribute("data-park-groups")),
      line: t.querySelector("[data-park-advice]")?.textContent ?? "",
      cards: [...t.querySelectorAll("[data-park-card]")].map((c) => ({ first: c.querySelector("[data-park-first]")?.textContent ?? "", target: c.querySelector("[data-park-target]")?.textContent ?? "", thumbs: [...c.querySelectorAll("[data-park-thumb]")].filter((i) => i.naturalWidth > 0).length, group: c.getAttribute("data-park-in-group") })),
      sizes: [...t.querySelectorAll("[data-park-group]")].map((g) => Number(g.getAttribute("data-park-group-size"))),
    };
  });
  /* A real picture on the clipboard, pasted into the box as a person would. */
  const pastePicture = () => page.evaluate(async () => {
    const c = document.createElement("canvas"); c.width = 320; c.height = 200;
    const g = c.getContext("2d"); g.fillStyle = "#3b6cff"; g.fillRect(0, 0, 320, 200); g.fillStyle = "#ffd166"; g.fillRect(40, 40, 120, 80);
    const blob = await new Promise((res) => c.toBlob(res, "image/png"));
    const dt = new DataTransfer(); dt.items.add(new File([blob], "shot.png", { type: "image/png" }));
    document.querySelector("[data-void-text-input]").dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
  });

  /* 1: park with a picture; reload; still there. */
  await box.fill("Make the hero title bigger");
  await pastePicture();
  await page.waitForSelector("[data-void-picture] img");
  await page.locator("[data-void-park]").click();
  await page.waitForSelector("[data-park-card]");
  const t1 = await tray();
  check("1: parked: a card with its first line, a picture thumb and its chat", !!t1 && t1.n === 1 && t1.cards[0].first === "Make the hero title bigger" && t1.cards[0].thumbs === 1 && /^for \S+/.test(t1.cards[0].target), JSON.stringify(t1));
  check("1: the box is empty again", (await box.inputValue()) === "" && (await page.locator("[data-void-picture]").count()) === 0);
  await open();
  await page.waitForSelector("[data-park-card] [data-park-thumb]");
  await page.waitForFunction(() => document.querySelector("[data-park-thumb]")?.naturalWidth > 0);
  const t1b = await tray();
  check("1: after a reload it is still there, picture and all", !!t1b && t1b.n === 1 && t1b.cards[0].first === "Make the hero title bigger" && t1b.cards[0].thumbs === 1, JSON.stringify(t1b));
  /* Edit puts it back in the box whole; Park again. */
  await page.locator("[data-park-edit]").click();
  await page.waitForSelector("[data-void-picture] img");
  check("1: Edit puts it back in the box, words and picture", (await box.inputValue()) === "Make the hero title bigger" && (await page.locator("[data-park-card]").count()) === 0);
  await page.locator("[data-void-park]").click();
  await page.waitForSelector("[data-park-card]");
  await page.locator("[data-park-delete]").click();
  await page.waitForFunction(() => !document.querySelector("[data-park-tray]"));
  check("1: × deletes it", (await tray()) === null);

  /* 2: three small independent prompts: send together. */
  await parkIt("Make the footer links grey");
  await parkIt("Round the corners of the menu");
  await parkIt("Add a tooltip to the Download button");
  const t2 = await tray();
  check("2: three small independent prompts: 'Send these 3 together', saving 2 messages", !!t2 && t2.tone === "together" && /Send these 3 together/.test(t2.line) && /saves 2 messages/.test(t2.line), t2?.line);
  check("2: the three cards are one highlighted group", !!t2 && t2.groups === 1 && t2.sizes[0] === 3 && t2.cards.every((c) => c.group === "1"), JSON.stringify(t2?.cards));
  if (process.env.PARK_SHOTS) await page.locator("[data-message-void]").screenshot({ path: `${process.env.PARK_SHOTS}/together.png` });

  /* 3: a fourth on the same part: split. */
  await parkIt("Make the footer taller");
  const t3 = await tray();
  check("3: two on the same part: 'Too much for one message: split into 2', naming the part", !!t3 && t3.tone === "split" && /Too much for one message: split into 2/.test(t3.line) && /same part: footer/.test(t3.line), t3?.line);
  check("3: the fourth card is in a group of its own", !!t3 && t3.groups === 2 && t3.cards[3].group === "2" && t3.sizes.join() === "3,1", JSON.stringify(t3?.sizes));
  if (process.env.PARK_SHOTS) await page.locator("[data-message-void]").screenshot({ path: `${process.env.PARK_SHOTS}/split.png` });
  await page.locator("[data-park-delete]").nth(3).click();
  await page.waitForFunction(() => document.querySelectorAll("[data-park-card]").length === 3);

  /* 4: the group goes as ONE message. */
  let before = posts.length;
  await page.locator("[data-park-send-group='1']").click();
  await page.waitForFunction(() => !document.querySelector("[data-park-tray]"));
  let sent = posts.slice(before).filter((p) => p.path === "/lanes/press");
  const text = sent[0]?.text ?? "";
  check("4: one press sends the group as one message", sent.length === 1 && sent[0].kind === "say", JSON.stringify(sent.map((p) => p.kind)));
  check("4: numbered items, every prompt whole", /1\. Make the footer links grey/.test(text) && /2\. Round the corners of the menu/.test(text) && /3\. Add a tooltip to the Download button/.test(text), text);
  check("4: the panel shows J what went", await page.evaluate(() => [...document.querySelectorAll("[data-void-line='you'] [data-void-text]")].some((e) => /3 parked prompts in one message/.test(e.textContent ?? ""))));

  /* 5: a group with a picture: still one message, the picture in it. */
  await box.fill("Use this picture for the header logo");
  await pastePicture();
  await page.waitForSelector("[data-void-picture] img");
  await page.locator("[data-void-park]").click();
  await page.waitForSelector("[data-park-card]");
  await parkIt("Make the sidebar narrower");
  before = posts.length;
  await page.locator("[data-park-send-group='1']").click();
  await page.waitForFunction(() => !document.querySelector("[data-park-tray]"));
  sent = posts.slice(before).filter((p) => p.path === "/lanes/press");
  const m = sent[0] ?? {};
  const pic = (m.edits ?? []).find((e) => e.picture);
  check("5: with a picture it is one message still", sent.length === 1 && m.kind === "markup" && m.format === 3, JSON.stringify(sent.map((p) => p.kind)));
  check("5: the picture is kept, and its item named", !!pic && pic.picture.mime.startsWith("image/") && pic.picture.data.length > 200 && /item 1/.test(pic.words) && /1\. Use this picture for the header logo \(picture 1 below\)/.test(m.note ?? "") && /2\. Make the sidebar narrower/.test(m.note ?? ""), JSON.stringify({ note: m.note, words: pic?.words }));

  check("no page errors", errors.length === 0, errors.join(" | "));
} catch (e) {
  check("the test ran to its end", false, e.message);
} finally {
  await browser.close();
}
const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
