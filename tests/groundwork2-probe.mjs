#!/usr/bin/env node
/**
 * ⚡ GROUNDWORK2 (15 Dec 2026): what makes the open C-Panel commit while awake, by component.
 *
 * GROUNDWORK's idle probe (tests/builderfast-probe.mjs) counts React commits a
 * second (16.3 in the C-Panel, live and on its branch) but not who caused them.
 * This one opens the whole-screen manager on a stand-in Helper, keeps the page
 * awake (a mouse move every second), and for every commit names the components
 * whose own state or hooks changed (the ones that asked to redraw), and how many
 * components rendered with them.
 *
 *   PW_DEV=3811 node --import ../shared/pw-args.mjs tests/groundwork2-probe.mjs http://localhost:3811 [seconds]
 */
import { existsSync } from "node:fs";
import { chromium } from "playwright-core";

const BASE = (process.argv[2] ?? "http://localhost:3811").replace(/\/$/, "");
const SECS = Number(process.argv[3] ?? 8);
const HELPER = "http://127.0.0.1:47821";
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const C9 = { id: "local_00000009-0000-4000-8000-000000000000", name: "Coordinator 9", lane: "coordinator", state: "work", kind: "coordinator", code: "PIONEER", emoji: "🧽", turns: 2, model: "Opus 5.5", effort: "medium", lastSeen: ago(1), note: "Steering.", messages: [{ at: ago(3), text: "Hello." }] };
const L1 = { id: "local_00000011-0000-4000-8000-000000000000", name: "A lane", lane: "a-lane", state: "work", kind: "lane", code: "LANE", emoji: "🎛️", turns: 1, model: "Opus 5.5", effort: "medium", runBy: C9.id, lastSeen: ago(2), note: "Working.", history: [{ at: ago(9), text: "Started.", public: true }] };
const LANES = Array.from({ length: 12 }, (_, i) => ({ ...L1, id: `local_000000${String(20 + i)}-0000-4000-8000-000000000000`, name: `Lane ${i + 1}`, lane: `lane-${i + 1}`, code: `LANE${i + 1}`, lastSeen: ago(2 + i) }));
const FEED = { decisions: [], merges: [], checks: [], iterations: [], coordinators: [{ id: "c-all", name: "Coordinator 9", chats: [C9, ...LANES] }] };

/* Before React loads: a devtools hook that, per commit, names who changed (state or hooks) and counts who rendered. */
const INIT = () => {
  const p = (window.__gw2 = { on: false, commits: 0, asked: {}, rendered: {} });
  const nameOf = (f) => { const t = f.type; if (!t || typeof t === "string") return null; return t.displayName || t.name || t.render?.displayName || t.render?.name || t.type?.name || null; };
  /* Fibers of the last committed tree: a fiber met again is a subtree this commit never touched (React shares it). */
  let before = new WeakSet();
  /* `live` false: an untouched subtree, walked only so every fiber of this tree is known next time. */
  const walk = (f, up, seen, now, live) => {
    while (f) {
      now.add(f);
      const touched = live && !before.has(f);
      const n = touched ? nameOf(f) : null;
      const did = !!n && (!f.alternate || (f.flags & 1) !== 0); /* mounted, or PerformedWork */
      if (did) { seen.r.add(n); if (!up) seen.a.add(f.alternate ? n : `${n} (mounted)`); if (n.length <= 2 && !p.code?.[n]) { p.code = p.code ?? {}; const t = f.type.render ?? f.type.type ?? f.type; let o = f.return, up2 = []; while (o && up2.length < 4) { const nn = nameOf(o); if (nn && nn.length > 2) up2.push(nn); o = o.return; } let h = f.child; while (h && typeof h.type !== "string") h = h.child; const el = h?.stateNode; p.code[n] = `under ${up2.join(" < ")}: ${el?.outerHTML?.slice(0, 200) ?? "?"} in ${el?.parentElement?.outerHTML?.slice(0, 120) ?? "?"}`; } }
      if (f.child) walk(f.child, n ? did : up, seen, now, touched);
      f = f.sibling;
    }
  };
  /* Each renderer gets its own id: the page's React DOM, and react-three-fiber's own for every 3D canvas. */
  const names = new Map(); let ids = 0;
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = { supportsFiber: true, renderers: new Map(), inject(r) { ids += 1; names.set(ids, r?.rendererPackageName ?? "?"); return ids; }, onCommitFiberRoot(_id, root) {
    if (names.get(_id) !== "react-dom") { if (p.on) p.other = (p.other ?? 0) + 1; return; }
    /* The dev server's own overlay (Next's badge, in a shadow root) is not the Builder. */
    const c = root.containerInfo; if (c && c !== document && (c.getRootNode?.() instanceof ShadowRoot || c.closest?.("nextjs-portal") || !document.body.contains(c) || c.parentNode instanceof ShadowRoot)) return;
    if (!p.on) return; p.commits++;
    const seen = { a: new Set(), r: new Set() };
    const now = new WeakSet();
    try { walk(root.current.child, false, seen, now, true); } catch { /* a tree mid-change */ }
    before = now;
    for (const k of seen.a) p.asked[k] = (p.asked[k] ?? 0) + 1;
    const sig = [...seen.a].filter((k) => !/^(ta|m|Presence|Tooltip\w*|Popover\w*|Popper\w*|Primitive.*|Slot.*|Dialog\w*)$/.test(k)).sort().slice(0, 6).join(", ") || `(library) ${[...seen.a].sort().slice(0, 5).join(", ")}`;
    p.sigs = p.sigs ?? {}; p.sigs[sig] = (p.sigs[sig] ?? 0) + 1;
    for (const k of seen.r) p.rendered[k] = (p.rendered[k] ?? 0) + 1;
  }, onCommitFiberUnmount() {}, onPostCommitFiberRoot() {}, onScheduleFiberRoot() {}, checkDCE() {}, isDisabled: false };
};

const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
try {
  const origin = new URL(BASE).origin;
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 } });
  /* REAL=1: J's own Helper answers the reads (his chats, as GROUNDWORK measured); every write is refused here. */
  if (process.env.REAL) await ctx.route(`${HELPER}/**`, (r) => (r.request().method() === "GET" || r.request().method() === "OPTIONS" ? r.continue() : r.abort()));
  else await ctx.route(`${HELPER}/**`, async (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) }).catch(() => {});
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
    if (u.pathname === "/drive/next") { await new Promise((res) => setTimeout(res, 30_000)); return json({}); }
    if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
    if (method === "POST") return json({ ok: true });
    return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><title>dock stub</title><body>dock" });
  });
  if (!process.env.REAL) await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
  await ctx.addInitScript(INIT);
  const page = await ctx.newPage();
  page.setDefaultTimeout(60_000);
  await page.goto(`${BASE}/builder`, { waitUntil: "load" });
  await page.locator("[data-agents-button]").first().click();
  /* DOCKED=1: the left panel only (GROUNDWORK's "cpanel" state); else the whole-screen manager. */
  if (process.env.DOCKED) await page.locator("[data-agents-left]").waitFor({ timeout: 60_000 });
  else {
    await page.waitForFunction(() => typeof window.__agents?.openManager === "function");
    await page.evaluate(() => window.__agents.openManager());
    await page.locator("[data-agents-manager]").waitFor({ timeout: 30_000 });
  }
  await page.waitForTimeout(5000);
  await page.evaluate(() => { window.__gw2.on = true; });
  for (let i = 0; i < SECS; i++) { await page.mouse.move(900 + (i % 2) * 7, 500); await page.waitForTimeout(1000); }
  const r = await page.evaluate(() => { const p = window.__gw2; p.on = false; return p; });
  const top = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n);
  console.log(`commits ${(r.commits / SECS).toFixed(1)}/s over ${SECS} s (React DOM); other renderers (3D canvases) ${((r.other ?? 0) / SECS).toFixed(1)}/s`);
  console.log("\ntop of each redraw (whose parent did not redraw), a second:");
  for (const [k, n] of top(r.asked, 20)) console.log(`  ${(n / SECS).toFixed(1).padStart(5)}  ${k}`);
  console.log("\ncommits by what started them, a second:");
  for (const [k, n] of top(r.sigs ?? {}, 15)) console.log(`  ${(n / SECS).toFixed(1).padStart(5)}  ${k}`);
  for (const [k, v] of Object.entries(r.code ?? {})) console.log(`  ${k} = ${v}`);
  console.log("\nrendered, a second:");
  for (const [k, n] of top(r.rendered, 30)) console.log(`  ${(n / SECS).toFixed(1).padStart(5)}  ${k}`);
} catch (e) { console.log("probe failed:", String(e.message).split("\n")[0]); process.exitCode = 1; }
await browser.close();
