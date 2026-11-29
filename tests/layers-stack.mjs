#!/usr/bin/env node
/**
 * 🧱 LAYERS test (from 🧱 OVERLAP's repro, coordinator 35, 28 Nov 2026): the bottom-right stack.
 * Red before LAYERS: naming cards under the round, toasts over the cards' Use box and the round's Choose / Grid row.
 * Green: no naming card, toast or round button crosses another at 1280, 1536 and 1920; the cards are on top where
 * they are; and a full-screen round stops the cards' count.
 *
 *   cd work-layers && node --import ../shared/pw-args.mjs tests/layers-stack.mjs http://localhost:3130
 *
 * (Was: OVERLAP repro, read-only audit.)
 * Opens the live Builder with a fixture feed (3 fresh naming cards, a 3-strip picture round, a question card),
 * opens the round in the board's place, adds a toast-shaped row to the real toaster, hovers a chat pane, and
 * measures which floating layers cross and which draws on top. Pictures cropped to each crossing.
 *
 *   cd work-agents-live && node --import ../shared/pw-args.mjs ../handovers/open/overlap/repro.mjs https://polio-two.vercel.app
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const req = createRequire(join(process.cwd(), "package.json"));
const { chromium } = req("playwright-core");
const { openBoard } = await import(new URL(`file:///${process.cwd().replace(/\\/g, "/")}/tests/lib/board.mjs`).href);

const BASE = (process.argv[2] ?? "https://polio-two.vercel.app").replace(/\/$/, "");
const OUT = process.env.OUT ?? join(dirname(fileURLToPath(import.meta.url)), "..", "..", "handovers", "open", "layers");
const HELPER = "http://127.0.0.1:47821";
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const row = (k, name, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase(), state: "work", kind: "lane", lastSeen: ago(1), turns: 1, ...extra });
const C29 = row(29, "Coordinator 29", { kind: "coordinator", lane: "coordinator-29", code: "C29", emoji: "🧭", note: "Steering.", messages: [{ at: ago(1), text: "A round is up." }] });
const naming = (task) => ({ get at() { return new Date(Date.now() - 5000).toISOString(); }, task, by: "🧭 C29", options: [{ emoji: "🎨", code: "ICONS", line: "Pictures and Questions buttons as coloured icons" }, { emoji: "🖼️", code: "PICTO", line: "Icons for the two buttons" }, { emoji: "🔘", code: "BUTTONS", line: "Coloured buttons, no folder" }] });
const INFOLINE = row(31, "Infoline", { code: "INFOLINE", emoji: "📊", runBy: C29.id });
const N1 = row(41, "New one", { runBy: C29.id, naming: naming("Pictures and Questions buttons as coloured icons with no folder; rounds open on the board") });
const N2 = row(42, "New two", { runBy: C29.id, naming: naming("Console stops opening Settings, Settings where you put it, no Checks/Merges") });
const N3 = row(43, "New three", { runBy: C29.id, naming: naming("A third chat that waits its turn") });
const FEED = {
  decisions: [{ id: "q-infoline", order: 1, about: "infoline", question: "INFOLINE: six more attempts at the model mark. Neon colour means the family; the bigger model gets the bigger mark. Which planet drawing?", options: ["f", "a", "b"].map((k) => ({ key: k, label: { f: "Lit planets", a: "Four different worlds", b: "Neon line planets" }[k], picture: `pics/tall-${k}.svg` })), answer: "", answeredAt: "", asked: ago(2) }],
  iterations: [{ id: "infoline-r1", lane: "infoline", title: "INFOLINE · picture round 1 of 8", options: ["f", "a", "b"].map((k, i) => ({ key: k, label: ["Lit planets", "Four different worlds", "Neon line planets"][i], picture: `pics/tall-${k}.svg`, ...(k === "f" ? { pick: true } : {}) })) }],
  merges: [], checks: [],
  coordinators: [{ id: "c", name: "Coordinator", chats: [C29, INFOLINE, N1, N2, N3] }],
};
const svg = (k) => `<svg xmlns="http://www.w3.org/2000/svg" width="500" height="1900" viewBox="0 0 500 1900"><rect width="500" height="1900" fill="#0b3"/><rect x="20" y="20" width="460" height="1860" fill="#102" stroke="#3f6" stroke-width="6"/>${Array.from({ length: 12 }, (_, i) => `<rect x="40" y="${90 + i * 150}" width="420" height="120" fill="${i % 3 ? "#334" : "#a12"}"/><text x="60" y="${130 + i * 150}" fill="#fff" font-size="28" font-family="monospace">C29 ${k.toUpperCase()} card ${i + 1}</text>`).join("")}</svg>`;

/* The floating layers we know of, by the attribute each carries. */
const LAYERS = {
  naming: "[data-naming-layer]",
  namingCard: "[data-naming-layer] > *",
  roundStage: "[data-board-stage]",
  roundChoose: "[data-board-stage] [data-round-choose], [data-board-stage] button",
  toast: "[data-toaster] > [role=status]",
  hoverCard: "[data-card-hover]",
  swap: "[data-swap]",
  whatsNew: "[data-whats-new], [data-merge-news]",
  panel: "[data-agents-left]",
  queueBar: "[data-queue-bars], [data-queuebar]",
  preview: "[data-preview-window]",
};

const measure = (page) => page.evaluate((LAYERS) => {
  const boxes = [];
  for (const [name, sel] of Object.entries(LAYERS)) {
    document.querySelectorAll(sel).forEach((e, i) => {
      const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
      if (r.width < 4 || r.height < 4 || cs.visibility === "hidden" || cs.display === "none") return;
      e.setAttribute("data-ov", `${name}#${i}`);
      boxes.push({ name, i, x: r.x, y: r.y, w: r.width, h: r.height, text: (e.innerText || "").replace(/\s+/g, " ").slice(0, 60) });
    });
  }
  const hits = [];
  const fam = (n) => n.replace(/Card|Choose/, "");
  for (let a = 0; a < boxes.length; a++) for (let b = a + 1; b < boxes.length; b++) {
    const A = boxes[a], B = boxes[b];
    if (fam(A.name) === fam(B.name) && A.name === B.name) continue;
    if (A.name === "naming" && B.name === "namingCard") continue;
    if (A.name === "roundStage" && B.name === "roundChoose") continue;
    const x0 = Math.max(A.x, B.x), y0 = Math.max(A.y, B.y), x1 = Math.min(A.x + A.w, B.x + B.w), y1 = Math.min(A.y + A.h, B.y + B.h);
    if (x1 - x0 < 6 || y1 - y0 < 6) continue;
    const top = document.elementFromPoint((x0 + x1) / 2, (y0 + y1) / 2)?.closest("[data-ov]")?.getAttribute("data-ov") ?? "?";
    hits.push({ a: `${A.name}#${A.i}`, b: `${B.name}#${B.i}`, box: { x: Math.round(x0), y: Math.round(y0), w: Math.round(x1 - x0), h: Math.round(y1 - y0) }, top, aText: A.text, bText: B.text });
  }
  return { boxes: boxes.map((b) => ({ ...b, x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.w), h: Math.round(b.h) })), hits };
}, LAYERS);

const fails = [];
const browser = await chromium.launch({ args: ["--no-sandbox"] });
const report = {};
mkdirSync(OUT, { recursive: true });
try {
  for (const width of (process.env.W ? [Number(process.env.W)] : [1280, 1536, 1920])) {
    const height = width === 1920 ? 1080 : width === 1536 ? 864 : 800;
    const origin = new URL(BASE).origin;
    const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce" });
    const file = (r) => { const m = new URL(r.request().url()).pathname.match(/tall-(\w)\.svg$/) ?? []; return r.fulfill({ status: 200, contentType: "image/svg+xml", headers: { "access-control-allow-origin": "*" }, body: svg(m[1] ?? "x") }); };
    await ctx.route(`${HELPER}/**`, (r) => {
      const u = new URL(r.request().url()), method = r.request().method();
      const cors = { "access-control-allow-origin": origin, vary: "Origin" };
      const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
      if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
      if (u.pathname.startsWith("/lanes/file/")) return file(r);
      if (u.pathname === "/health") return json({ helper: true, paired: true });
      if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
      if (method === "POST") return json({ ok: true, at: Date.now() }); /* nothing leaves this browser */
      if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
      return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><body>stub" });
    });
    await ctx.route("**/api/lanes/file/**", file);
    await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
    await ctx.route("**/api/agents/**", (r) => r.request().method() === "POST" ? r.fulfill({ status: 200, contentType: "application/json", body: "{}" }) : r.continue());
    await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.removeItem("polio.manager.swapFirst"); } catch {} });
    const page = await ctx.newPage();
    const errs = []; page.on("pageerror", (e) => errs.push(e.message.slice(0, 200))); page.on("console", (m) => { if (m.type() === "error") errs.push("console: " + m.text().slice(0, 200)); }); let lanesCalls = 0; page.on("request", (q) => { if (/\/lanes(\?|$)|api\/lanes$/.test(q.url())) lanesCalls++; });
    page.setDefaultTimeout(60_000);
    await openBoard(page, BASE, "solface");
    await page.locator("[data-agents-key]").waitFor({ timeout: 30_000 });
    await page.locator("[data-agents-key]").click();
    await page.waitForSelector("[data-naming-layer]", { timeout: 20_000 }).catch(() => {});
    await page.locator("[data-agents-left] [data-terminal-line]").click().catch(() => {});
    const roundBox = page.locator('[data-agents-left] [data-void-box-kind="round"]').first();
    await roundBox.waitFor({ timeout: 15_000 }).catch(() => {});
    if (await roundBox.count()) await roundBox.click().catch(() => {}); else if (await page.locator("[data-manager-cube]").count()) { await page.locator("[data-manager-cube]").first().click().catch(() => {}); await page.waitForTimeout(800); const op = page.locator("[data-manager-round-open], [data-look-stack] button:has-text('Open')").first(); await op.click({ timeout: 8000 }).catch((e) => console.log("no open", e.message.slice(0, 80))); } else { await page.locator("[data-manager-rounds]").first().click().catch(() => {}); await page.waitForTimeout(800); }
    await page.waitForSelector("[data-board-stage]", { timeout: 10_000 }).catch(() => {});
    await page.waitForTimeout(1500);
    /* A toast as the real Toaster draws one: a row inside its own fixed corner box (no toast fires on the Builder without a key or a build). */
    await page.evaluate(() => {
      const t = document.querySelector("[data-toaster]"); if (!t) return;
      for (const [title, body] of [["Saved", "2 parked prompts went as one message"], ["Merged", "INFOLINE 2: six more model-mark sets"]]) {
        const d = document.createElement("div");
        d.className = "pointer-events-auto relative w-80 overflow-hidden rounded-md border border-border glass shadow-pop"; d.setAttribute("role", "status");
        d.innerHTML = `<div class="flex items-start gap-2 py-2 pl-3 pr-2"><div class="min-w-0 flex-1"><span class="truncate text-xs font-medium text-fg">${title}</span><div class="text-xs text-muted">${body}</div></div></div>`;
        t.insertBefore(d, t.firstChild);
      }
    });
    const pane = page.locator("[data-agents-left] [data-pane-id], [data-agents-left] [data-chat-pane]").first();
    if (await pane.count()) { await pane.hover().catch(() => {}); await page.waitForTimeout(700); }
    const dump = await page.evaluate(() => [...document.querySelectorAll("body *")].filter((e) => { const cs = getComputedStyle(e); return (cs.position === "fixed" || (cs.position === "absolute" && Number(cs.zIndex) >= 40)) && e.getBoundingClientRect().width > 4; }).map((e) => { const r = e.getBoundingClientRect(); return { tag: e.tagName, attrs: [...e.attributes].filter((a) => a.name.startsWith("data-") || a.name === "role" || a.name === "aria-label").map((a) => a.name + (a.value && a.value.length < 30 ? "=" + a.value : "")).join(" "), z: getComputedStyle(e).zIndex, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), text: (e.innerText || "").replace(/\s+/g, " ").slice(0, 50) }; }));
    writeFileSync(join(OUT, `layers-${width}.json`), JSON.stringify(dump, null, 1));
    console.log("errors", JSON.stringify(errs.slice(0, 8)), "url", page.url(), "lanes calls", lanesCalls, "naming?", await page.locator("[data-naming-layer]").count());
    const traps = await page.evaluate(() => { const out = []; for (const sel of ["[data-naming-layer]", "[data-toaster]", "[data-board-stage]"]) { let e = document.querySelector(sel)?.parentElement; while (e && e !== document.body) { const cs = getComputedStyle(e); if ((cs.zIndex !== "auto" && cs.position !== "static") || cs.transform !== "none" || cs.filter !== "none" || cs.isolation === "isolate" || cs.contain.includes("paint")) out.push({ sel, tag: e.tagName, attrs: [...e.attributes].map((a) => a.name).join(" ").slice(0, 120), z: cs.zIndex, pos: cs.position, transform: cs.transform !== "none", filter: cs.filter }); e = e.parentElement; } } return out; });
    console.log("stacking traps", JSON.stringify(traps));
    const m = await measure(page);
    report[width] = m;
    /* A notice may lie over a round's picture (there is nowhere else on a small screen), never over a row control
       (a button 64 px tall or less), another notice, or the panel. */
    const size = Object.fromEntries(m.boxes.map((b) => [`${b.name}#${b.i}`, b]));
    const notice = (n) => /^(namingCard|toast)#/.test(n);
    const bad = m.hits.filter((h) => notice(h.a) || notice(h.b)).filter((h) => {
      const other = notice(h.a) ? h.b : h.a;
      if (/^(naming|roundStage|swap|preview)#/.test(other)) return false;
      if (/^roundChoose#/.test(other) && size[other]?.h > 64) return false;
      return true;
    });
    for (const h of bad) fails.push(`${width}: ${h.a} x ${h.b} ${JSON.stringify(h.box)} top=${h.top}`);
    if (!m.boxes.some((b) => b.name === "namingCard")) fails.push(`${width}: no naming card on screen`);
    const onTop = await page.evaluate(() => [...document.querySelectorAll("[data-naming-card]")].every((c) => { const r = c.getBoundingClientRect(); const e = document.elementFromPoint(r.x + r.width / 2, r.y + 20); return !!e && c.contains(e); }));
    if (!onTop) fails.push(`${width}: a naming card is under something`);
    await page.screenshot({ path: join(OUT, `whole-${width}.png`) });
    let n = 0;
    for (const h of m.hits) {
      if (n >= 8) break;
      const pad = 24, clip = { x: Math.max(0, h.box.x - pad), y: Math.max(0, h.box.y - pad), width: Math.min(width - Math.max(0, h.box.x - pad), h.box.w + pad * 2), height: Math.min(height - Math.max(0, h.box.y - pad), h.box.h + pad * 2) };
      const name = `${width}-${h.a.replace("#", "")}-x-${h.b.replace("#", "")}.png`;
      await page.screenshot({ path: join(OUT, name), clip }).catch(() => {});
      h.picture = name; n++;
    }
    /* Full screen from the round view: does the naming layer sit on the swap too? */
    /* The round opens in the board's place; its grid has the Full screen press. */
    if (await page.locator("[data-swap-in-stage] [data-swap-close]").count()) { await page.locator("[data-swap-in-stage] [data-swap-close]").first().click().catch(() => {}); await page.waitForTimeout(600); }
    const fs = page.locator("[data-swap-open]").first();
    if (!(await fs.count())) fails.push(`${width}: no Full screen press found`);
    if (await fs.count()) {
      await fs.click().catch(() => {}); await page.waitForTimeout(800);
      if (!(await page.locator("[data-swap]:not([data-swap-in-stage])").count())) fails.push(`${width}: full screen did not open`);
      report[`${width}-fullscreen`] = await measure(page);
      const a = await page.locator("[data-naming-card]").first().getAttribute("data-naming-left");
      const paused = await page.locator("[data-naming-layer]").first().getAttribute("data-naming-paused");
      await page.waitForTimeout(2600);
      const b = await page.locator("[data-naming-card]").first().getAttribute("data-naming-left");
      if (paused !== "1" || a !== b) fails.push(`${width}: full screen did not stop the count (paused=${paused}, ${a} -> ${b})`);
      await page.screenshot({ path: join(OUT, `fullscreen-${width}.png`) });
    }
    await ctx.close();
  }
} finally { await browser.close(); }
writeFileSync(join(OUT, "measure.json"), JSON.stringify(report, null, 1));
console.log(fails.length ? "FAIL\n  " + fails.join("\n  ") : "PASS: no card, toast or round button under another at any width; the count stops in full screen");
process.exitCode = fails.length ? 1 : 0;
for (const [k, v] of Object.entries(report)) { console.log(`== ${k}: ${v.boxes.length} layers, ${v.hits.length} crossings`); for (const h of v.hits) console.log(`  ${h.a} × ${h.b} ${JSON.stringify(h.box)} top=${h.top}`); }
