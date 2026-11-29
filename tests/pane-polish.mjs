#!/usr/bin/env node
/**
 * 💠 POLISH2 (J's 15-mark Mark up of the coordinator panel, 18 Nov 2026, 07:21 UTC;
 * Pleo/handovers/open/pane-polish-brief.md). One check for each thing J marked. Real pointer and presses only.
 *
 *   1. (marks 7, 10, 15) the head has no question button and no turns count;
 *   2. (mark 8) the head says the name once: "C15", never "C15 🧭 C15";
 *   3. (marks 3, 9, 14) an age reads "5h" / "5m", small and thick, at the foot right of its box;
 *   4. (mark 4) a chat pane has no turns count;
 *   5. (marks 1, 12) no state dot; the usage dot sits inside the PC-use bar, lit and pulsing while the chat's turn
 *      runs, dark while it is idle; hovering the bar says the chat's usage;
 *   6. (mark 2) no "Builder" / "Blender" tag on a pane;
 *   7. (mark 6) the PC-use bar is one long bar; its three looks draw (a is the default);
 *   8. (mark 5) the cube is solid, red, green and light blue, on no yellow chip, no taller than 20 px;
 *   9. (mark 11) one border round the column, the same on every side, beside the head and beside the chats;
 *  10. (mark 13) hovering a chat's info row shows its first open question's pictures right of the column, without
 *      opening anything; a press to expand runs the pane down to the foot of the column's bottom chat pane.
 *
 * Then J's second Mark up (18 Nov 2026, 16:42 UTC; Pleo/handovers/open/markup-1642-coordinator.md), its mark numbers:
 *
 *  m2. the terminal row at the foot has no terminal picture and no word: a blank line with a blinking cursor, its
 *      buttons at the right, New coordinator among them;
 *  m3. the C-number in a better face; after it a folder for each build its chats work on;
 *  m5, m6. no All / Builder / Blender chips (nor the long one beside them);
 *  m7. the model button says "O5.5M" / "F5.2H";
 *  m8. no blue "Open" link: the chat's own icon opens it;
 *  m9. the message line is slimmer, with no boxed end and no arrow;
 *  m10. the PC-use bar is shorter (132 px at most);
 *  m11. Save as a note, Start a new chat: one picture button each, named on hover, with no "..." to open first.
 *
 *   npx next dev --webpack -p 3196     (or a build of this branch)
 *   node tests/pane-polish.mjs http://localhost:3196
 *   SHOT=<folder> saves after.png and look-a/b/c.png at 1523×1167.
 *
 * Covers: src/features/agents/AgentsManager.tsx, src/features/agents/panel/PanePolish.tsx
 */
import { existsSync, mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3196").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const SHOT = process.env.SHOT || "";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* The pure part. */
try {
  const P = await import("../src/features/agents/panel/PanePolish.tsx").catch(() => null);
  if (P) check("3: \"5 min\" reads \"5m\", \"5 h\" reads \"5h\", \"12 s\" \"12s\", \"3 d\" \"3d\"", P.tightAge("5 min") === "5m" && P.tightAge("5 h") === "5h" && P.tightAge("12 s") === "12s" && P.tightAge("3 d") === "3d");
} catch { /* a .tsx this node cannot load: the page checks say the same */ }

const MB = 1048576;
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase().replace(/\s+/g, "-"), state, kind: "lane", lastSeen: ago(k), turns: 1, ...extra });
const C15 = row(5, "Coordinator 15", "work", { kind: "coordinator", lane: "coordinator-15", code: "C15", emoji: "🧭", turns: 0, note: "Steering the panel polish.", messages: [{ at: ago(3), text: "POLISH2 is building." }] });
const ORBART = row(300, "Orbart", "work", { code: "ORBART", emoji: "🌌", runBy: C15.id, area: "Blender", model: "Opus 5.5", effort: "medium", note: "Blender frames: sun in purple nebula fog for the orb.", turns: 2, steps: 64, budget: 120, contextTokens: 212000, contextPct: 41, history: [{ at: ago(301), text: "Rendered take 3 of the sun." }] });
const TWIN = row(240, "Twin", "work", { code: "TWIN", emoji: "👯", runBy: C15.id, area: "Builder", model: "Fable 5.2 high", note: "Two boards side by side.", turns: 1, steps: 20, budget: 120, contextPct: 12, history: [{ at: ago(241), text: "Type check clean." }] });
const FIT = row(360, "Fit", "done", { code: "FIT", emoji: "📐", runBy: C15.id, area: "Blender", note: "Fit the model to its frame.", turns: 1, contextPct: 63 });
const K3D = row(2900, "K3d", "need", { code: "K3D", emoji: "🧊", runBy: C15.id, area: "Blender", note: "Which key shape?", turns: 1 });
const DOCK = row(3000, "Leftdock", "park", { code: "LEFTDOCK", emoji: "⚓", runBy: C15.id, area: "Builder", note: "Parked until the panel settles.", turns: 1 });
const VOID = row(3100, "Void", "done", { code: "VOID", emoji: "⬛", runBy: C15.id, area: "Builder", note: "The black void under the messages.", turns: 1 });
const CHATS = [ORBART, TWIN, FIT, K3D, DOCK, VOID];
const FEED = {
  decisions: [{ id: "q-k3d", order: 1, about: "k3d", question: "Which key shape for the 3D keys?", options: [{ key: "a", label: "Round", picture: "pics/shot-a.svg" }, { key: "b", label: "Square", picture: "pics/shot-b.svg" }, { key: "c", label: "Bevel", picture: "pics/shot-c.svg" }], answer: "", answeredAt: "", asked: ago(50) }],
  iterations: [{ id: "void-look", lane: "void", title: "The void: which fade?", options: ["a", "b"].map((k) => ({ key: k, label: `Fade ${k}`, picture: `pics/shot-${k}.svg` })) }],
  merges: [], checks: [],
  coordinators: [{ id: "c", name: "Coordinator", chats: [C15, ...CHATS] }],
};
let pcReads = 0;
const pcNow = () => {
  pcReads += 1;
  const wave = [0, 60, 20, 110, 80, 150, 120, 200, 170][pcReads % 9] * MB;
  return { ok: true, at: Date.now(), memTotal: 32 * 1024 * MB, owners: [
    { key: ORBART.id, title: "Orbart", memBytes: 700 * MB + wave, cpu: 5, startedAt: Date.now() - 40 * 60_000, kinds: [{ kind: "shell", count: 2, memBytes: 434 * MB, cpu: 4 }, { kind: "node", count: 1, memBytes: 266 * MB + wave, cpu: 1 }] },
    { key: TWIN.id, title: "Twin", memBytes: 310 * MB + wave / 2, cpu: 2, startedAt: Date.now() - 12 * 60_000, kinds: [{ kind: "node", count: 1, memBytes: 310 * MB + wave / 2, cpu: 2 }] },
    { key: VOID.id, title: "Void", memBytes: 90 * MB, cpu: 0, startedAt: Date.now() - 3 * 3600_000, kinds: [{ kind: "browser", count: 1, memBytes: 90 * MB, cpu: 0 }] },
  ] };
};
const svg = (k) => { const fill = { a: "#d33", b: "#3a3", c: "#33d" }[k] ?? "#888"; return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800"><rect width="1200" height="800" fill="${fill}"/><rect x="${100 + "abc".indexOf(k) * 300}" y="300" width="200" height="200" fill="#fff"/></svg>`; };

const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
const errors = [];
const presses = [];
const pane = (x) => `[data-agents-left] [data-manager-pane="${x.id}"]`;
const HEAD = "[data-agents-left] [data-manager-head]";

async function open(look) {
  const origin = new URL(BASE).origin;
  const ctx = await browser.newContext({ viewport: { width: 1523, height: 1167 }, reducedMotion: "no-preference" });
  const file = (r) => r.fulfill({ status: 200, contentType: "image/svg+xml", headers: { "access-control-allow-origin": "*" }, body: svg((new URL(r.request().url()).pathname.match(/shot-(\w)\.svg$/) ?? [])[1]) });
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname.startsWith("/lanes/file/")) return file(r);
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json(pcNow());
    if (method === "POST") { try { presses.push({ path: u.pathname, ...JSON.parse(r.request().postData() || "{}") }); } catch {} return json({ ok: true, at: Date.now() }); }
    if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
    return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><title>helper stub</title><body>helper" });
  });
  await ctx.route("**/api/lanes/file/**", file);
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
  await ctx.addInitScript((l) => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.private", "off"); if (l) localStorage.setItem("polio.manager.pcbar", l); else localStorage.removeItem("polio.manager.pcbar"); } catch {} }, look);
  /* A dev server's own badge sits bottom left over everything; the live Builder has none. */
  await ctx.addInitScript(() => { addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = "nextjs-portal{display:none!important}"; document.head.append(st); }); });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(`${e.message} @ ${String(e.stack).split(/\n/).slice(1, 4).join(" ")}`));
  page.setDefaultTimeout(60_000);
  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-key]").waitFor({ timeout: 30_000 });
  await page.locator("[data-agents-key]").click();
  await page.waitForSelector(pane(ORBART), { timeout: 20_000 });
  /* the PC's cost has been read at least once */
  await page.waitForSelector(`${pane(ORBART)} [data-manager-kind]`, { timeout: 15_000 }).catch(() => {});
  return { ctx, page };
}

try {
  const { ctx, page } = await open("");
  await page.mouse.move(1200, 700);
  await page.waitForTimeout(400);
  if (SHOT) { mkdirSync(SHOT, { recursive: true }); await page.screenshot({ path: `${SHOT}/after.png` }); }

  /* 1 and 2: the head */
  const head = await page.evaluate((sel) => { const h = document.querySelector(sel); return h ? { q: h.querySelectorAll("[data-manager-questions]").length, turns: h.querySelectorAll("[data-manager-turns]").length, c: h.querySelector("[data-manager-cnumber]")?.textContent ?? "", names: (h.textContent.match(/C15/g) ?? []).length, emoji: h.textContent.includes("🧭") } : null; }, HEAD);
  check("1: the head has no question button and no turns count", !!head && head.q === 0 && head.turns === 0, JSON.stringify(head));
  check("2: the head says C15 once, with no repeated icon and name after it", !!head && head.c === "C15" && head.names === 1 && !head.emoji, JSON.stringify(head));

  /* 3: ages */
  const ages = await page.evaluate((sel) => {
    const at = (e, box) => { const r = e.getBoundingClientRect(), b = box.getBoundingClientRect(), cs = getComputedStyle(e); return { t: e.textContent, size: parseFloat(cs.fontSize), weight: Number(cs.fontWeight), mono: /mono|consolas|menlo/i.test(cs.fontFamily), fromBottom: Math.round(b.bottom - r.bottom), fromRight: Math.round(b.right - r.right), boxH: Math.round(b.height) }; };
    const h = document.querySelector(sel), ha = h?.querySelector("[data-manager-age]");
    const panes = [...document.querySelectorAll("[data-agents-left] [data-manager-pane]")].map((p) => { const a = p.querySelector("[data-manager-pane-head] [data-manager-age]"); return a ? at(a, p.querySelector("[data-manager-pane-head]")) : null; });
    return { head: h && ha ? at(ha, h) : null, panes };
  }, HEAD);
  const tight = (a) => !!a && /^\d+[smhd]$/.test(a.t) && a.size <= 11 && a.weight >= 800 && !a.mono;
  check("3: every age reads like \"5h\" or \"5m\", small (11 px or less), thick (800), not the terminal font", tight(ages.head) && ages.panes.length === 5 && ages.panes.every(tight), JSON.stringify({ head: ages.head, pane: ages.panes[0] }));
  check("3: the head's age sits in the bottom right of the head; a pane's at the foot right of its row", !!ages.head && ages.head.fromBottom <= 16 && ages.head.fromRight <= 18 && ages.head.fromBottom < ages.head.boxH / 3 && ages.panes.every((a) => a && a.fromBottom <= 3 && a.fromRight <= 2), JSON.stringify({ head: ages.head, pane: ages.panes[0] }));

  /* 4, 5, 6: a pane's head row */
  const rows = await page.evaluate(() => [...document.querySelectorAll("[data-agents-left] [data-manager-pane]")].map((p) => {
    const bar = p.querySelector("[data-manager-pill]"), dot = bar?.querySelector("[data-manager-usage]"), cs = dot ? getComputedStyle(dot) : null;
    return { state: p.getAttribute("data-state"), turns: p.querySelectorAll("[data-manager-turns]").length, dots: p.querySelectorAll("[data-manager-dot]").length, area: p.querySelectorAll("[data-manager-area]").length, usage: dot?.getAttribute("data-manager-usage") ?? "", pulse: cs ? cs.animationName !== "none" : false, bg: cs?.backgroundColor ?? "", barW: Math.round(bar?.getBoundingClientRect().width ?? 0), look: bar?.getAttribute("data-manager-pcbar") ?? "" };
  }));
  check("4: no chat pane shows a turns count", rows.length === 5 && rows.every((r) => r.turns === 0), JSON.stringify(rows.map((r) => r.turns)));
  const lum = (c) => { const m = c.match(/\d+(\.\d+)?/g)?.map(Number) ?? [0, 0, 0]; return (m[0] + m[1] + m[2]) / 3; };
  check("5: no state dot; the usage dot is inside the PC-use bar, lit and pulsing on a working chat, dark and still on an idle one",
    rows.every((r) => r.dots === 0 && (r.state === "work" ? r.usage === "on" && r.pulse && lum(r.bg) > 110 : r.usage === "off" && !r.pulse && lum(r.bg) < 60)), JSON.stringify(rows.map((r) => [r.state, r.usage, r.pulse, r.bg])));
  await page.locator(`${pane(ORBART)} [data-manager-pill]`).hover();
  const said = await page.locator(`${pane(ORBART)} [data-manager-usage-words]`).textContent({ timeout: 3000 }).catch(() => "");
  check("5: hovering the bar says the chat's usage (tokens, context) and each kind's share on the PC", /212k tokens/.test(said ?? "") && /41% of its context/.test(said ?? "") && (await page.locator(`${pane(ORBART)} [data-manager-shares]`).count()) === 1, said ?? "");
  await page.mouse.move(1200, 700);
  check("6: no Builder or Blender tag on a pane", rows.every((r) => r.area === 0));
  check("7 and m10: the PC-use bar is one bar, shorter now (90 to 132 px), look a by default, RAM in words on it", rows.every((r) => r.barW >= 90 && r.barW <= 132 && r.look === "a") && /MB|GB/.test((await page.locator(`${pane(ORBART)} [data-manager-mem]`).textContent()) ?? ""), JSON.stringify(rows.map((r) => r.barW)));

  /* 8: the cube */
  const cube = await page.evaluate((sel) => { const b = document.querySelector(`${sel} [data-manager-cube]`); if (!b) return null; const cs = getComputedStyle(b), r = b.getBoundingClientRect(); return { bg: cs.backgroundColor, h: Math.round(r.height), fills: [...b.querySelectorAll("polygon")].map((p) => p.getAttribute("fill")), opacity: [...b.querySelectorAll("polygon")].map((p) => getComputedStyle(p).fillOpacity), lucide: b.querySelectorAll("svg.lucide").length }; }, pane(VOID));
  check("8: the cube is solid with red, green and light blue faces, on no yellow chip, 20 px tall or less", !!cube && /rgba\(0, 0, 0, 0\)|transparent/.test(cube.bg) && cube.h <= 20 && cube.h >= 16 && cube.lucide === 0 && ["#ff4d4d", "#3ddc6a", "#7fd4ff"].every((f) => cube.fills.includes(f)) && cube.opacity.every((o) => Number(o) === 1), JSON.stringify(cube));

  /* 9: the column's edge */
  const edge = await page.evaluate(() => {
    const col = document.querySelector("[data-agents-left] [data-manager-column]"), inner = col?.querySelector("[data-manager-ring-inner]"), head = col?.querySelector("[data-manager-head]"), body = col?.querySelector("[data-manager-column-body]");
    if (!col || !inner || !head || !body) return null;
    const side = (e) => { const cs = getComputedStyle(e); return ["Top", "Right", "Bottom", "Left"].map((s) => `${cs[`border${s}Width`]} ${cs[`border${s}Style`]} ${cs[`border${s}Color`]}`); };
    const c = col.getBoundingClientRect(), h = head.getBoundingClientRect(), b = body.getBoundingClientRect();
    /* 💠 RIM: docked, the edge is the motion boxes' rim sprite over the column, the same on every side */
    return { rim: !!col.querySelector(":scope > [data-coord-rim]"), col: side(col), inner: side(inner).map((s) => s.split(" ")[0]), headGap: [Math.round(h.left - c.left), Math.round(c.right - h.right)], bodyGap: [Math.round(b.left - c.left), Math.round(c.right - b.right)] };
  });
  check("9: one border round the column: the same on all four sides, no second ring inside it, the head and the chats meeting it alike",
    !!edge && new Set(edge.col).size === 1 && (parseFloat(edge.col[0]) > 0 || edge.rim) && edge.inner.every((w) => w === "0px") && edge.headGap.join() === edge.bodyGap.join() && edge.headGap[0] === edge.headGap[1], JSON.stringify(edge));

  /* 10: the first open question's pictures on hover; the pane's reach on expand */
  await page.locator(`${pane(K3D)} [data-manager-name]`).hover();
  await page.waitForSelector('[data-manager-peek-pictures="q-k3d"]', { timeout: 4000 }).catch(() => {});
  const peek = await page.evaluate(() => { const p = document.querySelector("[data-manager-peek-pictures]"), col = document.querySelector("[data-agents-left] [data-manager-column]"); if (!p || !col) return null; const r = p.getBoundingClientRect(); return { id: p.getAttribute("data-manager-peek-pictures"), imgs: p.querySelectorAll("img").length, left: Math.round(r.left), colRight: Math.round(col.getBoundingClientRect().right), inView: r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth, takes: getComputedStyle(p).pointerEvents, stage: document.querySelectorAll("[data-board-stage]").length, page: document.querySelectorAll("[data-agents-left] [data-manager-question]").length }; });
  check("10: hovering K3D's info row shows its first open question's three pictures right of the column", !!peek && peek.id === "q-k3d" && peek.imgs === 3 && peek.left >= peek.colRight && peek.inView, JSON.stringify(peek));
  check("10: nothing opened for it: no slides in the board's place, and it never takes the pointer", !!peek && peek.stage === 0 && peek.takes === "none", JSON.stringify(peek));
  if (SHOT) await page.screenshot({ path: `${SHOT}/hover-pictures.png` });
  await page.locator(`${pane(VOID)} [data-manager-name]`).hover();
  await page.waitForSelector('[data-manager-peek-pictures="void-look"]', { timeout: 4000 }).catch(() => {});
  check("10: a chat with no picture question shows its first open picture round instead; one with neither shows nothing", (await page.locator('[data-manager-peek-pictures="void-look"] img').count()) === 2 && (await page.locator(`${pane(TWIN)} [data-manager-name]`).hover().then(() => page.waitForTimeout(250)).then(() => page.locator("[data-manager-peek-pictures]").count())) === 0);
  /* fold ORBART (the top pane), then press it open */
  /* J's second Mark up */
  const L = "[data-agents-left]";
  const term = await page.evaluate((L) => {
    const row = document.querySelector(`${L} [data-terminal-row]`), line = row?.querySelector("[data-terminal-line]"), caret = line?.querySelector("[data-terminal-caret]"), nc = row?.querySelector("[data-terminal-new-coord]");
    return row && line ? { svgs: line.querySelectorAll("svg").length, words: line.textContent.trim(), caret: caret ? getComputedStyle(caret).animationName : "", caretW: Math.round(caret?.getBoundingClientRect().width ?? 0), ncRight: nc ? Math.round(row.getBoundingClientRect().right - nc.getBoundingClientRect().right) : -1, ncAfter: nc ? nc.getBoundingClientRect().left >= line.getBoundingClientRect().right - 1 : false, ncSays: nc?.getAttribute("title") ?? "" } : null;
  }, L);
  check("m2: the terminal row has no terminal picture and no word: a blank line with a blinking cursor", !!term && term.svgs === 0 && term.words === "" && term.caret === "pane-caret" && term.caretW >= 5, JSON.stringify(term));
  check("m2: New coordinator is a button at the right of that line", !!term && term.ncAfter && term.ncRight >= 0 && term.ncRight <= 60 && term.ncSays === "New coordinator", JSON.stringify(term));
  await page.locator(`${L} [data-terminal-new-coord]`).click();
  const ncBox = await page.locator(`${L} [data-terminal-new-coord-box] [data-manager-new-coord-start]`).count();
  await page.locator(`${L} [data-terminal-new-coord]`).click();
  check("m2: pressed, it opens the new coordinator's box over the line; pressed again, the box goes", ncBox === 1 && (await page.locator(`${L} [data-terminal-new-coord-box]`).count()) === 0 && (await page.locator(`${L} [data-docked-stage]`).getAttribute("data-docked-stage")) === "chats");
  await page.mouse.move(1200, 700);
  const head2 = await page.evaluate((sel) => { const h = document.querySelector(sel), c = h?.querySelector("[data-manager-cnumber]"), b = [...(h?.querySelectorAll("[data-manager-build]") ?? [])]; return c ? { font: getComputedStyle(c).fontFamily, builds: b.map((x) => x.getAttribute("data-manager-build")), says: b.map((x) => x.getAttribute("title")), after: b.every((x) => x.getBoundingClientRect().left >= c.getBoundingClientRect().right), svg: b.every((x) => x.querySelector("svg")) } : null; }, HEAD);
  check("m3: the C-number is in the head's own face; after it one folder for each build worked on (Builder, Blender), named on hover", !!head2 && /Bahnschrift/.test(head2.font) && head2.builds.join() === "Builder,Blender" && head2.after && head2.svg && /Blender: 2 chats/.test(head2.says.join("|")), JSON.stringify(head2));
  check("m5, m6: no All / Builder / Blender chips", (await page.locator(`${L} [data-manager-area-filter], ${L} [data-manager-area-pick]`).count()) === 0 && (await page.locator(`${L} [data-manager-pane]`).count()) === 5);
  const chips = [await page.locator(`${pane(ORBART)} [data-manager-chip-open]`).textContent(), await page.locator(`${pane(TWIN)} [data-manager-chip-open]`).textContent()].map((t) => (t ?? "").trim());
  check("m7: the model button says \"O5.5M\" and \"F5.2H\"", chips[0] === "O5.5M" && chips[1] === "F5.2H", JSON.stringify(chips));
  const opens = await page.evaluate((sel) => { const p = document.querySelector(sel), a = [...p.querySelectorAll("a")]; const icon = p.querySelector("[data-manager-name] a[data-manager-open-chat]"); return { worded: a.filter((x) => /open/i.test(x.textContent)).length, links: p.querySelectorAll("[data-manager-open-chat]").length, icon: !!icon?.querySelector("[data-manager-emoji]"), href: icon?.getAttribute("href") ?? "" }; }, pane(ORBART));
  check("m8: no \"Open\" link; the chat's own icon is the link that opens it", opens.worded === 0 && opens.links === 1 && opens.icon && opens.href.endsWith(ORBART.id), JSON.stringify(opens));
  const line = await page.evaluate((sel) => { const p = document.querySelector(sel), f = p.querySelector("[data-manager-bar]"), i = f.querySelector("input"), cs = getComputedStyle(i), keys = [...f.querySelectorAll("button")]; return { h: Math.round(f.getBoundingClientRect().height), inputBorder: cs.borderTopWidth, text: f.textContent.replace(/[›\s]/g, ""), more: p.querySelectorAll("[data-manager-say-more], [data-manager-say-menu]").length, keys: keys.map((k) => ({ as: k.getAttribute("data-manager-say-as") ?? (k.hasAttribute("data-manager-say-send") ? "send" : ""), says: k.getAttribute("title") ?? "", w: Math.round(k.getBoundingClientRect().width), svg: k.querySelectorAll("svg").length, words: k.textContent.trim() })) }; }, pane(ORBART));
  check("m9: the message line is slimmer (20 px or less), nothing boxed inside it, no arrow character", line.h <= 20 && line.h >= 16 && line.inputBorder === "0px" && line.text === "", JSON.stringify({ h: line.h, b: line.inputBorder, t: line.text }));
  check("m11: Save as a note and Start a new chat are one picture button each on the line, named on hover, with no \"...\" to open first", line.more === 0 && ["note", "new-chat", "send"].every((k) => line.keys.some((x) => x.as === k && x.svg === 1 && x.words === "" && x.w <= 22 && x.says.length > 6)) && /Save as a note/.test(line.keys.find((x) => x.as === "note")?.says ?? "") && /Start a new chat/.test(line.keys.find((x) => x.as === "new-chat")?.says ?? ""), JSON.stringify(line.keys));
  await page.locator(`${pane(TWIN)} [data-manager-say]`).fill("keep the left board still");
  await page.locator(`${pane(TWIN)} [data-manager-say-as="note"]`).click();
  await page.waitForTimeout(400);
  const kept = presses.find((x) => x.kind === "note" && x.target === TWIN.id);
  check("m11: with words on the line, the note button saves them as a note for that chat", !!kept && kept.text === "keep the left board still" && (await page.locator(`${pane(TWIN)} [data-manager-say]`).inputValue()) === "", JSON.stringify(presses.slice(-2)));
  await page.mouse.move(1200, 700);
  if (SHOT) await page.screenshot({ path: `${SHOT}/after-2.png` });

  const headRow = page.locator(`${pane(ORBART)} [data-manager-pane-head] [data-manager-name]`);
  /* a hovered pane shows its Timeline line, which moves the rows: let the pointer settle before each press */
  const press = async () => { await headRow.hover(); await page.waitForTimeout(300); await headRow.click(); };
  await press();
  await page.mouse.move(1200, 700);
  await page.waitForTimeout(250);
  const before = await page.evaluate((sel) => { const ps = [...document.querySelectorAll("[data-agents-left] [data-manager-pane]")]; return { open: document.querySelector(sel)?.getAttribute("data-open"), span: Math.round(ps[ps.length - 1].getBoundingClientRect().bottom - document.querySelector(sel).getBoundingClientRect().top) }; }, pane(ORBART));
  await press();
  await page.waitForTimeout(350);
  const after = await page.evaluate((sel) => { const p = document.querySelector(sel), r = p.getBoundingClientRect(), bar = p.querySelector("[data-manager-bar]")?.getBoundingClientRect(); return { reach: Number(p.getAttribute("data-manager-reach") ?? 0), h: Math.round(r.height), bottom: Math.round(r.bottom), barBottom: Math.round(bar?.bottom ?? 0), past: p.querySelectorAll("[data-manager-pane-past]").length }; }, pane(ORBART));
  check("10: pressed open, the pane's terminal runs down to the foot of the column's bottom chat pane", before.open === "0" && after.reach >= before.span - 2 && before.span > 150 && Math.abs(after.h - after.reach) <= 3 && after.past === 1 && after.bottom - after.barBottom <= 40, JSON.stringify({ before, after }));
  if (SHOT) await page.screenshot({ path: `${SHOT}/expanded.png` });
  await ctx.close();

  /* 7: the three looks of the bar */
  for (const look of ["a", "b", "c"]) {
    const o = await open(look);
    if (look === "c") await o.page.waitForFunction((sel) => Number(document.querySelector(`${sel} [data-manager-pcbar-trail]`)?.getAttribute("data-manager-pcbar-trail") ?? 0) >= 4, pane(ORBART), { timeout: 40_000 }).catch(() => {});
    await o.page.mouse.move(1200, 700);
    await o.page.waitForTimeout(300);
    const got = await o.page.evaluate((sel) => { const b = document.querySelector(`${sel} [data-manager-pill]`); return b ? { look: b.getAttribute("data-manager-pcbar"), dot: b.querySelectorAll("[data-manager-usage]").length, mem: b.querySelector("[data-manager-mem]")?.textContent ?? "", fill: b.querySelectorAll("[data-manager-pill-bar]").length, ring: b.querySelector("[data-manager-pcbar-context]")?.getAttribute("data-manager-pcbar-context") ?? "", last: b.querySelector("[data-manager-pcbar-last]")?.textContent ?? "", trail: Number(b.querySelector("[data-manager-pcbar-trail]")?.getAttribute("data-manager-pcbar-trail") ?? 0) } : null; }, pane(ORBART));
    const ok = !!got && got.look === look && got.dot === 1 && /MB|GB/.test(got.mem) && (look === "a" ? got.fill === 1 : look === "b" ? got.ring === "41" && /Rendered take 3/.test(got.last) : got.trail >= 4);
    check(`7: look ${look} draws (${look === "a" ? "RAM, its bar, CPU" : look === "b" ? "RAM, the context ring, the last step" : "RAM over the turn as a line, RAM now"})`, ok, JSON.stringify(got));
    if (SHOT) await o.page.screenshot({ path: `${SHOT}/look-${look}.png` });
    await o.ctx.close();
  }

  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) {
  check("ran to the end", false, String(e?.stack ?? e).slice(0, 1600));
} finally {
  await browser.close();
}
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
