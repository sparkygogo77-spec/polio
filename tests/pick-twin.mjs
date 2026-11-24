#!/usr/bin/env node
/**
 * 🪞 TWIN: A PICKED PART LOOKS EXACTLY LIKE THE ORIGINAL ON THE BOARD (J, 18 Nov 2026: "this is what was put on the
 * board after trying the new button, this is the coordinator button its not the same quite yet"; his picture
 * handovers/open/qbar/j-pick-flag-broken.webp; brief handovers/open/pick-twin-brief.md).
 *
 *   1. the copy's picture matches the live part, pixel for pixel within a small tolerance: the green flag key,
 *      a coordinator chat pane and the side panel (icons, colours, glow, sizes; no 3 px boxes in the text colour);
 *   2. its inner parts draw nothing over the picture when idle (no fill, no line), and the picture has no frame
 *      of the board's own; a part's outline shows on hover;
 *   3. one pick lands one copy, and the same pick offered to land again (waiting in storage) is refused;
 *   4. the code map from Merges 119 stays: the copy and every measured inner part carry file:line.
 * Real presses only: live-safe (the live site is base, so a run there is the "before").
 *
 *   npx next dev --webpack -p 3233
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/pick-twin.mjs http://localhost:3233 [shots-dir]
 *
 * Covers: src/features/studio/interface/pick/snapshot.ts, src/features/studio/interface/pick/dissect.ts
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3233").replace(/\/$/, "");
const SHOTS = process.argv[3] ?? null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* A made feed: C15 with 36 questions and 46 finished chats (J's key), and one working chat for a pane. */
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase().replace(/\s+/g, "-"), state, kind: "lane", lastSeen: ago(k % 50), turns: 1, ...extra });
const C15 = row(15, "Coordinator 15", "work", { kind: "coordinator", lane: "coordinator-15", code: "C15", emoji: "🧭" });
const QBAR = row(16, "Qbar", "work", { code: "QBAR", emoji: "📶", runBy: C15.id, area: "Builder", note: "Building the queue bar.", steps: 50, budget: 120, contextPct: 15 });
const done = Array.from({ length: 46 }, (_, i) => row(100 + i, `Done ${i}`, "done", { code: `D${i}`, runBy: C15.id, report: "You get: a thing." }));
const FEED = {
  decisions: Array.from({ length: 36 }, (_, i) => ({ id: `q${i}`, order: i, about: "qbar", question: `Question ${i}?`, options: [{ key: "a", label: "A" }], answer: "", answeredAt: "", asked: ago(5), by: C15.id, chat: C15.id })),
  merges: [], checks: [], iterations: [],
  coordinators: [{ id: "c", name: "Coordinator", chats: [C15, QBAR, ...done] }],
};

const browser = await chromium.launch({ args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, deviceScaleFactor: 2, reducedMotion: "reduce" });
const origin = new URL(BASE).origin;
await ctx.route(`${HELPER}/**`, (r) => {
  const u = new URL(r.request().url()), method = r.request().method();
  const cors = { "access-control-allow-origin": origin, vary: "Origin" };
  const json = (b) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(b) });
  if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
  if (u.pathname === "/health") return json({ helper: true, paired: true });
  if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
  if (method === "POST") return json({ ok: true });
  if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
  return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><body>helper" });
});
await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch {} });
const page = await ctx.newPage();
page.setDefaultTimeout(30_000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));

await openBoard(page, BASE, "solface");
const key = page.locator("[data-agents-key]").first();
await key.waitFor({ timeout: 40_000 }).catch(() => {});
await page.waitForTimeout(1500);
const store = () => page.evaluate(() => window.__studioHistory?.doc?.() ?? null);
const picks = async () => ((await store())?.nodes ?? []).filter((n) => n.hooks?.["data-iface-pick"]);

/** Pick mode, the pointer on `find()`'s part, ↑ until the outline is its box; the live picture; then the click. */
async function pickAndShoot(find, label) {
  const target = await page.evaluateHandle(find);
  const rect = await target.evaluate((e) => { const r = e?.getBoundingClientRect(); return r ? { x: r.x, y: r.y, w: r.width, h: r.height } : null; });
  if (!rect) return { label, missing: true };
  await page.locator("[data-dissect-press]").click();
  const at = [rect.x + Math.min(rect.w / 2, 24), rect.y + Math.min(rect.h / 2, 12)];
  await page.mouse.move(at[0], at[1], { steps: 4 });
  await page.waitForSelector("[data-dissect-outline]", { timeout: 8000 }).catch(() => {});
  for (let i = 0; i < 14; i++) {
    const same = await page.evaluate((r) => { const o = document.querySelector("[data-dissect-outline]")?.getBoundingClientRect(); return !!o && Math.abs(o.width - r.w) < 2 && Math.abs(o.height - r.h) < 2 && Math.abs(o.x - r.x) < 2; }, rect);
    if (same) break;
    await page.keyboard.press("ArrowUp");
    await page.waitForTimeout(120);
  }
  /* The live part as it stands under the pointer at the take (the pick outline hidden for the shot only). */
  await page.addStyleTag({ content: "[data-dissect-outline],[data-dissect-tag]{opacity:0!important}" }).then((h) => h.evaluate((s) => s.setAttribute("data-twin-hide", "")));
  await page.waitForTimeout(150);
  const live = await page.screenshot({ clip: { x: rect.x, y: rect.y, width: rect.w, height: rect.h } });
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${label}-live.png`, clip: { x: rect.x, y: rect.y, width: rect.w, height: rect.h } });
  await page.evaluate(() => document.querySelector("style[data-twin-hide]")?.remove());
  const before = (await picks()).length;
  await page.mouse.click(at[0], at[1]);
  await page.waitForFunction((n) => (window.__studioHistory?.doc?.()?.nodes ?? []).filter((x) => x.hooks?.["data-iface-pick"]).length > n, before, { timeout: 25_000 }).catch(() => {});
  await page.waitForTimeout(2500);
  const all = await picks();
  const shot = all[all.length - 1];
  return { label, rect, live, shot, added: all.length - before };
}

/** How far the board copy's picture is from the live picture: mean channel difference and share of pixels clearly off. */
async function compare(liveBuf, shot, rect) {
  /* The copy's own picture, drawn at the live part's size on top of everything, photographed the same way. */
  const meta = await page.evaluate(({ id, r }) => {
    const img = document.querySelector(`[data-node-id="${id}"] img`);
    if (!img) return null;
    const show = document.createElement("img");
    show.src = img.src;
    show.setAttribute("data-twin-show", "");
    show.style.cssText = `position:fixed;left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px;z-index:2147483647;margin:0;border:0`;
    document.body.appendChild(show);
    return { border: getComputedStyle(img).borderTopWidth, seeThrough: !!img.closest("[data-see-through]") };
  }, { id: shot.id, r: rect });
  if (!meta) return null;
  await page.waitForTimeout(400);
  const copy = await page.screenshot({ clip: { x: rect.x, y: rect.y, width: rect.w, height: rect.h } });
  await page.evaluate(() => document.querySelector("[data-twin-show]")?.remove());
  const cmp = await ctx.newPage();
  const d = await cmp.evaluate(async ({ a, b }) => {
    const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
    const [A0, B0] = [await load(a), await load(b)];
    const w = A0.naturalWidth, h = A0.naturalHeight;
    const px = (i) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.drawImage(i, 0, 0, w, h); return g.getImageData(0, 0, w, h).data; };
    const A = px(A0), B = px(B0);
    let sum = 0, off = 0;
    for (let k = 0; k < A.length; k += 4) {
      const dr = Math.abs(A[k] - B[k]), dg = Math.abs(A[k + 1] - B[k + 1]), db = Math.abs(A[k + 2] - B[k + 2]);
      sum += (dr + dg + db) / 3;
      if (Math.max(dr, dg, db) > 64) off++;
    }
    const n = A.length / 4;
    return { mean: +(sum / n).toFixed(2), off: +(off / n * 100).toFixed(2), size: `${w}x${h}` };
  }, { a: `data:image/png;base64,${liveBuf.toString("base64")}`, b: `data:image/png;base64,${copy.toString("base64")}` });
  await cmp.close();
  if (SHOTS) (await import("node:fs")).writeFileSync(`${SHOTS}/${shot.id}-copy-at-size.png`, copy);
  return { ...d, ...meta };
}

/* Inner parts and the picture's frame, idle and on hover. */
async function lines(shot) {
  const st = await store();
  const secs = (st?.nodes ?? []).filter((n) => n.hooks?.["data-in"] === shot.hooks?.["data-pick-key"]);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);
  const idle = await page.evaluate((ids) => ids.map((id) => {
    const n = document.querySelector(`[data-node-id="${id}"]`);
    /* A selected part shows the selection's line: that is asked for. */
    if (n && (n.hasAttribute("data-picked") || n.querySelector("[data-picked]")?.closest("[data-node-id]") === n)) return { id, selected: true, line: true, fill: true, border: true };
    const d = document.querySelector(`[data-node-id="${id}"] [data-part-drawn]`);
    const p = document.querySelector(`[data-node-id="${id}"] [data-part]`);
    if (!d || !p) return { id, gone: true };
    const clear = (c) => c === "transparent" || /rgba\(.*,\s*0\)$/.test(c) || c === "rgba(0, 0, 0, 0)";
    const cs = getComputedStyle(d), ps = getComputedStyle(p);
    return { id, oc: cs.outlineColor, mark: d.parentElement?.getAttribute("data-point-mark"), line: cs.outlineStyle === "none" || clear(cs.outlineColor) || parseFloat(cs.outlineWidth) === 0, fill: clear(ps.backgroundColor) && ps.backgroundImage === "none", border: parseFloat(ps.borderTopWidth) === 0 || clear(ps.borderTopColor) };
  }), secs.map((s) => s.id));
  return { secs, idle };
}

const takes = [];
/* The green flag key (J's pick). */
takes.push(await pickAndShoot(() => document.querySelector("[data-agents-key]"), "flag-key"));
await page.mouse.move(1200, 700);
/* The side panel (before the agents panel opens over it). */
await page.keyboard.press("Escape");
for (let i = 0; i < 3 && !(await page.evaluate(() => [...document.querySelectorAll("[data-side-panel]")].some((e) => e.getBoundingClientRect().width > 40))); i++) {
  /* The coordinator's panel takes the side panel's place: the key closes it. */
  if (await page.locator("[data-manager-pane]").count()) await page.locator("[data-agents-key]").first().click().catch(() => {});
  await page.waitForTimeout(1500);
}
console.log("  side panel shown:", await page.evaluate(() => [...document.querySelectorAll("[data-side-panel]")].map((e) => Math.round(e.getBoundingClientRect().width)).join(",")), "panes", await page.locator("[data-manager-pane]").count());
takes.push(await pickAndShoot(() => [...document.querySelectorAll("[data-side-panel]")].find((e) => e.getBoundingClientRect().width > 40), "side-panel"));
await page.mouse.move(1200, 700);
/* A coordinator chat pane: the panel open on the left, the pane around its head row. */
await page.keyboard.press("Escape");
await page.keyboard.press("Escape");
/* The key opens and closes the panel: press until a pane shows (after a pick the first press can land on the pick's own leftovers). */
for (let i = 0; i < 3 && !(await page.locator("[data-manager-pane]").count()); i++) {
  await page.locator("[data-agents-key]").first().click().catch(() => {});
  await page.waitForSelector("[data-manager-pane]", { timeout: 8_000 }).catch(() => {});
}
await page.waitForTimeout(1200);
takes.push(await pickAndShoot(() => [...document.querySelectorAll("[data-manager-pane]")].find((e) => e.getBoundingClientRect().height > 30), "chat-pane"));
await page.mouse.move(1200, 700);

/* 🔍 FOCUS: a pick opens on its own now; the copies are compared on the board, where all three stand. */
await page.locator("[data-focus-press='board']").click({ timeout: 4000 }).catch(() => {});
await page.waitForTimeout(1200);

/* 1 and 2 for each. */
for (const t of takes) {
  if (t.missing || !t.shot) { check(`${t.label}: picked`, false, t.missing ? "part not found" : "no copy landed"); continue; }
  const c = await compare(t.live, t.shot, t.rect);
  check(`1 ${t.label}: the board copy's picture matches the live part`, !!c && c.mean < 12 && c.off < 6, JSON.stringify(c));
  check(`2 ${t.label}: the picture has no frame of the board's own`, !!c && c.seeThrough && parseFloat(c.border) === 0, `border ${c?.border}, see-through ${c?.seeThrough}`);
  const { secs, idle } = await lines(t.shot);
  check(`2 ${t.label}: its inner parts draw no line and no fill over the picture when idle`, secs.length > 0 && idle.every((i) => i.line && i.fill && i.border), `${secs.length} parts; ${JSON.stringify(idle.filter((i) => !(i.line && i.fill && i.border)).slice(0, 2))}`);
  check(`3 ${t.label}: one pick lands one copy`, t.added === 1, `${t.added} copies`);
  const where = t.shot.hooks?.["data-code"];
  const measured = secs.filter((s) => s.hooks?.["data-sure"] === "MEASURED");
  check(`4 ${t.label}: the copy and its measured parts keep file:line`, !!where && /:\d+$/.test(where) && !!t.shot.source?.file && measured.every((s) => /:\d+$/.test(s.hooks?.["data-code"] ?? "")), `${where}; ${measured.length} measured`);
  if (SHOTS) {
    const loc = page.locator(`[data-node-id="${t.shot.id}"]`);
    await loc.scrollIntoViewIfNeeded().catch(() => {});
    await page.mouse.click(5, 940).catch(() => {});
    await loc.screenshot({ path: `${SHOTS}/${t.label}-board.png` }).catch(() => {});
  }
}

/* 2: a part's outline shows on hover: the part under the pointer is one of the copy's own, and its mark shows. */
const flag = takes[0]?.shot;
if (flag) {
  const { secs } = await lines(flag);
  const loc = page.locator(`[data-node-id="${flag.id}"]`);
  await loc.scrollIntoViewIfNeeded().catch(() => {});
  const b = await loc.boundingBox().catch(() => null);
  if (b) await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 3 });
  await page.waitForTimeout(400);
  const hov = await page.evaluate(() => { const e = document.querySelector('[data-hover-depth="0"]'); const m = e?.querySelector(":scope > [data-hover-mark]"); return { id: e?.getAttribute("data-node-id") ?? null, op: m ? +getComputedStyle(m).opacity : -1 }; });
  check("2: an inner part's outline shows on hover", secs.some((s) => s.id === hov.id) && hov.op > 0, JSON.stringify(hov));
  await page.mouse.move(5, 940);
}

/* 3b: the same pick offered again by the other road (waiting in storage, landed on page load): it is on the document already, so nothing lands. */
if (flag) {
  const count = async () => ((await store())?.nodes ?? []).filter((n) => n.hooks?.["data-iface-pick"]).length;
  const had = await count();
  await page.evaluate(({ id, build }) => {
    localStorage.setItem("builder.dissect.pending", JSON.stringify({ build, at: Date.now(), pick: { id, name: "Agents key", w: 152, h: 56, code: { files: [], sure: "GUESSED", how: "" }, sections: [] }, pic: null }));
  }, { id: flag.hooks?.["data-pick-id"] ?? "pick-twin-3b", build: await page.evaluate(() => localStorage.getItem("builder.dissect.build")) });
  await page.reload();
  await page.waitForFunction(() => !!window.__studioHistory?.doc, null, { timeout: 40_000 }).catch(() => {});
  await page.waitForTimeout(4000);
  const now = await count();
  check("3b: the same pick offered again lands no second copy", now === had, `${had} before, ${now} after`);
}

check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
const bad = results.filter((x) => !x).length;
console.log(`
${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);
