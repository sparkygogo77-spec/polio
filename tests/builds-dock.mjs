#!/usr/bin/env node
/**
 * DOCK (J, 17 Nov 2026): "a panel always present with access to my most recent + active coordinator and im connected
 * to the helper with a button only if its not already connected which should solely just be the pairing code button
 * and entry popup".
 *
 *   1. pure: the rows are every live coordinator, newest first, then the most recently retired one;
 *   2. the panel is on the Builds page, fixed on the right edge: still in view after scrolling to the bottom;
 *   3. the coordinator rows show (emoji, code word, colour) and a press opens that coordinator's panel in the Builder;
 *   4. Helper connected (its page says this browser is paired): a "connected" mark, no button;
 *   5. not connected: only the Pairing code button; it opens a popup with the Helper's own code box, which takes a
 *      code and sends it to the Helper; paired, the popup closes and the mark shows.
 *
 * The Helper (127.0.0.1:47821) is a stand-in routed by the test.
 *
 *   npx next start -p 3297
 *   node tests/builds-dock.mjs http://127.0.0.1:3297
 *
 * Covers: src/features/builds/dock/BuildsDock.tsx, src/features/builds/dock/rows.ts, src/features/builds/BuildsPage.tsx
 */
import { existsSync } from "node:fs";
import { chromium } from "playwright-core";

const BASE = (process.argv[2] ?? "http://127.0.0.1:3297").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const tryImport = async (p) => { try { return await import(p); } catch (e) { check(`${p} loads`, false, String(e?.message ?? e).split("\n")[0].slice(0, 140)); return null; } };

/* ------------------------------------------------------------ the made feed */
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase().replace(/\s+/g, "-"), state, kind: "lane", lastSeen: ago(k), turns: 1, ...extra });
const C13 = row(13, "Coordinator 13", "work", { kind: "coordinator", code: "PIONEER", emoji: "🧽" });
const C14 = row(14, "Coordinator 14", "work", { kind: "coordinator", code: "STEER", emoji: "🧭", colour: "blue" });
const C9 = row(9, "Coordinator 9", "done", { kind: "coordinator", code: "OLD", emoji: "🪨" });
const C8 = row(8, "Coordinator 8", "done", { kind: "coordinator", code: "OLDER", lastSeen: ago(900) });
const LANE = row(21, "Some lane", "work", { code: "LANE", runBy: C14.id });
const FEED = { decisions: [], merges: [], checks: [], iterations: [], coordinators: [{ id: "c", name: "Coordinator", chats: [C13, C14, C9, C8, LANE] }] };

/* ------------------------------------------------------------ 1. pure */
const R = await tryImport("../src/features/builds/dock/rows.ts");
const M = await tryImport("../src/features/agents/manager.ts");
const L = await tryImport("../src/features/agents/lanes.ts");
if (R?.dockRows && M && L) {
  const rows = R.dockRows(M.columnsOf(L.readFeed(FEED)));
  const said = rows.map((r) => `${r.label}:${r.kind}${r.newest ? "*" : ""}`).join(" | ");
  check("1: the live coordinators newest first, the newest marked, then the most recently retired", rows.length === 3 && rows[0].id === C14.id && rows[0].newest && rows[1].id === C13.id && rows[2].id === C9.id && rows[2].kind === "last", said);
  check("1: each row carries its emoji and code word", /🧭 STEER/.test(rows[0].label) && /🧽 PIONEER/.test(rows[1].label), said);
  check("1: no feed, no rows", R.dockRows(M.columnsOf(null)).length === 0);
  check("1: connected is the Helper's own page saying paired, not a read of /health", R.pairedHere?.({ frame: "live", refused: false }) === true && R.pairedHere({ frame: "pair", refused: false }) === false && R.pairedHere({ frame: "live", refused: true }) === false);
}

/* ------------------------------------------------------------ the Helper stand-in */
const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
const errors = [];
/** The Helper's page: "live" posts that this browser is paired; "pair" shows its code box, which POSTs /pair. */
const dockPage = (state, builder) => `<!doctype html><title>helper dock</title><body>
<h1>Agents</h1>
<section data-pair ${state === "pair" ? "" : "hidden"}><input data-pair-code><button data-pair-send>Pair</button><p data-pair-say></p></section>
<script>
const tell = (s) => parent.postMessage({ source: "polio-dock", kind: "pair-state", state: s }, ${JSON.stringify(builder)});
tell(${JSON.stringify(state)});
document.querySelector("[data-pair-send]").onclick = async () => {
  const code = document.querySelector("[data-pair-code]").value.replace(/\\s+/g, "");
  const r = await fetch("/pair", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code }) }).then((x) => x.json());
  document.querySelector("[data-pair-say]").textContent = r.ok ? "Paired." : "Not paired";
  if (r.ok) tell("live");
};
</script>`;
async function standIn(ctx, origin, o) {
  await ctx.route(`${HELPER}/**`, async (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    /* As on the https site: Chrome refuses the Builder's own reads of 127.0.0.1 while the Helper's page still loads in a frame. */
    if (o.blocked && r.request().frame() === r.request().frame().page().mainFrame()) return r.abort();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname === "/health") return json({ helper: true, paired: o.paired });
    if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
    if (u.pathname === "/pair" && method === "POST") { const b = JSON.parse(r.request().postData() ?? "{}"); o.sent.push(b.code); if (b.code === "123456") o.paired = true; return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: b.code === "123456" }) }); }
    if (u.pathname === "/dock") return r.fulfill({ status: 200, contentType: "text/html", body: dockPage(o.paired ? "live" : "pair", origin) });
    if (method === "POST") return json({ ok: true });
    return r.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><title>helper</title>" });
  });
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
  await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
}
const origin = new URL(BASE).origin;
const fresh = async (o) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  await standIn(ctx, origin, o);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(30_000);
  await page.goto(`${BASE}/builds`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("[data-builds-dock]", { timeout: 30_000 }).catch(() => {});
  /* The live build sends the panel's HTML before React takes it over (hydration): a press before then does nothing.
   * Wait until React holds the panel, as a person's first press would after the page settles. */
  await page.waitForFunction(() => { const e = document.querySelector("[data-builds-dock]"); return !!e && Object.keys(e).some((k) => k.startsWith("__reactFiber")); }, null, { timeout: 30_000 }).catch(() => {});
  return { ctx, page };
};

try {
  /* 2-4: paired. */
  {
    const o = { paired: true, sent: [] };
    const { ctx, page } = await fresh(o);
    const dock = page.locator("[data-builds-dock]");
    check("2: the panel is on the Builds page", (await dock.count()) === 1);
    await page.waitForSelector("[data-builds-dock-coord]", { timeout: 15_000 }).catch(() => {});
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(300);
    const box = await page.evaluate(() => { const e = document.querySelector("[data-builds-dock]"); const r = e.getBoundingClientRect(); const bar = document.querySelector("[data-app-topbar]")?.getBoundingClientRect().bottom ?? 0; return { pos: getComputedStyle(e).position, x: r.x, r: r.right, top: r.top, bar, b: r.bottom, vw: innerWidth, vh: innerHeight }; });
    check("2: fixed on the right edge under the top bar, still in view after scrolling to the bottom", box.pos === "fixed" && Math.abs(box.r - box.vw) < 2 && Math.abs(box.top - box.bar) <= 1 && box.b >= box.vh - 1, JSON.stringify(box));
    const ids = await page.locator("[data-builds-dock-coord]").evaluateAll((els) => els.map((e) => `${e.getAttribute("data-builds-dock-coord")}:${e.getAttribute("data-kind")}`));
    check("3: the coordinator rows show: the two live ones and the last retired one", ids.join() === [`${C14.id}:active`, `${C13.id}:active`, `${C9.id}:last`].join(), ids.join());
    const first = await page.locator(`[data-builds-dock-coord="${C14.id}"]`).innerText().catch(() => "");
    check("3: a row says its number, emoji and code word", /C14/.test(first) && /🧭/.test(first) && /STEER/.test(first), first.replace(/\s+/g, " "));
    await page.waitForSelector("[data-builds-dock-connected]", { timeout: 15_000 }).catch(() => {});
    check("4: connected: the connected mark shows", (await page.locator("[data-builds-dock-connected]").count()) === 1);
    check("4: connected: no Pairing code button", (await page.locator("[data-builds-dock-pair]").count()) === 0);
    /* 3: a press opens that coordinator's panel in the Builder. */
    await page.locator(`[data-builds-dock-coord="${C13.id}"]`).click();
    await page.waitForURL(/\/builder/, { timeout: 30_000 }).catch(() => {});
    const opened = await page.waitForSelector(`[data-agents-left][data-coord="${C13.id}"]`, { timeout: 60_000 }).then(() => true).catch(() => false);
    check("3: a press opens the Builder with that coordinator's panel", /\/builder/.test(page.url()) && opened, page.url());
    await ctx.close();
  }

  /* 5: not paired; 5b: the same with the Builder's own reads of the Helper refused (the live site). */
  for (const blocked of [false, true]) {
    const o = { paired: false, sent: [], blocked };
    const tag = blocked ? "5b (Builder's reads refused)" : "5";
    const { ctx, page } = await fresh(o);
    const btn = page.locator("[data-builds-dock-pair]");
    await btn.waitFor({ timeout: 15_000 }).catch(() => {});
    check(`${tag}: not connected: the Pairing code button shows, and no connected mark`, (await btn.count()) === 1 && /Pairing code/.test(await btn.innerText()) && (await page.locator("[data-builds-dock-connected]").count()) === 0);
    const helperButtons = await page.locator("[data-builds-dock] button").evaluateAll((els) => els.filter((e) => !e.hasAttribute("data-builds-dock-coord")).map((e) => e.innerText.trim()));
    check(`${tag}: it is the panel's only Helper control`, helperButtons.length === 1 && helperButtons[0] === "Pairing code", helperButtons.join(" | "));
    check(`${tag}: the popup is closed until pressed`, (await page.locator('[data-builds-dock-popup="open"]').count()) === 0);
    await btn.click();
    await page.waitForSelector('[data-builds-dock-popup="open"]', { timeout: 5000 }).catch(() => {});
    const frame = page.frameLocator("[data-builds-dock-frame]");
    const code = frame.locator("[data-pair-code]");
    const seen = await code.isVisible().catch(() => false);
    const fb = await page.evaluate(() => { const r = document.querySelector("[data-builds-dock-frame]").getBoundingClientRect(); return { w: r.width, h: r.height }; });
    check(`${tag}: pressed, the popup shows the Helper's code box`, seen && fb.w > 200 && fb.h > 150, JSON.stringify(fb));
    await code.fill("123 456");
    await frame.locator("[data-pair-send]").click();
    await page.waitForSelector("[data-builds-dock-connected]", { timeout: 15_000 }).catch(() => {});
    check(`${tag}: the code is sent to the Helper`, o.sent.at(-1) === "123456", o.sent.join());
    check(`${tag}: paired, the popup closes and the connected mark takes the button's place`, (await page.locator('[data-builds-dock-popup="open"]').count()) === 0 && (await page.locator("[data-builds-dock-connected]").count()) === 1 && (await btn.count()) === 0);
    await ctx.close();
  }
  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} finally {
  await browser.close();
}
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
