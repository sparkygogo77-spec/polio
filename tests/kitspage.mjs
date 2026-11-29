#!/usr/bin/env node
/**
 * 🧰 KITSPAGE: EVERY KIT WITH ITS OWN ICON AND A PAGE SAYING WHAT IT DOES (J, 28 Nov 2026: "the kits have their own
 * icons and descriptions of what exactly they do on a page yet?"; brief Pleo/handovers/open/kitspage-brief.md).
 *
 *   0. (node) "Started with kit builder-lane." names the builder kit; a kit folder the code never heard of is added
 *      with its own name, icon and colour from its kit.json; kit.json `write` paths read as plain words;
 *   1. (node) the Helper's /lanes/kits says, per kit, what it may change and when its files last changed;
 *   2. the Kits button opens a page: every kit (the new one too) with its icon, what it does, what it may change,
 *      the chats on it now, and when it last changed;
 *   3. a "Started with kit X" line on a chat pane wears X's icon, and a press opens the page lit at X;
 *   4. the tree look still stands every kit, the new one too.
 *
 *   npx next dev --webpack -p 3256
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/kitspage.mjs http://localhost:3256 [shots-dir]
 *
 * Covers: src/features/agents/skilltree/kits.ts, src/features/agents/skilltree/KitIcon.tsx, src/features/agents/skilltree/KitText.tsx, src/features/agents/skilltree/SkillTree.tsx, src/features/agents/skilltree/store.ts, src/features/agents/panel/PanePolish.tsx, src/features/agents/AgentsManager.tsx, helper/server/kits.ts
 */
import { mkdirSync, mkdtempSync, utimesSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";
import { checker } from "./header-lib.mjs";

const args = process.argv.slice(2);
const BASE = (args[0] ?? "http://localhost:3256").replace(/\/$/, "");
const SHOTS = args[1] ?? null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const HELPER = "http://127.0.0.1:47821";
const { check, done } = checker();

/* ---- 0: without a browser ---- */
let K = null;
try { K = await import("../src/features/agents/skilltree/kits.ts"); } catch { /* none on base */ }
const has = (f) => !!K && typeof K[f] === "function";
check("0. a 'Started with kit builder-lane.' line names the builder kit", has("kitMentions") && JSON.stringify(K.kitMentions("Started with kit builder-lane.").map((m) => m.id)) === '["builder-lane"]', has("kitMentions") ? JSON.stringify(K.kitMentions("Started with kit builder-lane.")) : "no kitMentions");
const merged = has("mergeKits") ? K.mergeKits([{ id: "sound-lane", words: 12, carries: "Sounds.", may: ["work-<code>/"], changed: "2026-11-27T10:00:00Z", name: "Sound", icon: "palette", colour: "#ff33aa", does: "Makes the game's sounds." }]) : [];
const snd = merged.find((k) => k.id === "sound-lane");
check("…a new kit folder is added with its own name, icon, colour and words", !!snd && snd.name === "Sound" && snd.icon === "palette" && snd.colour === "#ff33aa" && merged.some((k) => k.id === "builder-lane"), JSON.stringify(snd));
check("…kit.json paths read as plain words", has("mayWords") && JSON.stringify(K.mayWords(["work-<code>/", "handovers/open/<lane>*", "mods/polio-console/"])) === '["its own copy of the code","its own notes","the Polio console"]', has("mayWords") ? JSON.stringify(K.mayWords(["work-<code>/", "handovers/open/<lane>*", "mods/polio-console/"])) : "no mayWords");

/* ---- the stand-in Pleo folder ---- */
const root = mkdtempSync(join(tmpdir(), "kitspage-"));
const handovers = join(root, "handovers");
mkdirSync(join(handovers, "open"), { recursive: true });
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const kit = (id, meta, when) => {
  const dir = join(root, ".claude", "skills", `kit-${id}`);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "SKILL.md"), `---\nname: kit-${id}\ndescription: The ${id} card.\n---\n\none two three\n`);
  writeFileSync(join(dir, "kit.json"), JSON.stringify(meta));
  for (const f of ["SKILL.md", "kit.json"]) utimesSync(join(dir, f), when, when);
};
const TWO_DAYS = new Date(Date.now() - 2 * 86_400_000 - 3_600_000);
kit("builder-lane", { kit: "builder-lane", budget: 120, write: ["work-<code>/", "handovers/open/<lane>*"] }, TWO_DAYS);
kit("research-lane", { kit: "research-lane", budget: 40, write: ["handovers/open/<lane>*"] }, TWO_DAYS);
kit("sound-lane", { kit: "sound-lane", budget: 60, name: "Sound", icon: "palette", colour: "#ff33aa", does: "Makes the game's sounds and plays them to J.", write: ["work-<code>/"] }, new Date());
const C = { id: uid(38), name: "Coordinator 38", lane: "coordinator-38", code: "C38", emoji: "🧭", kind: "coordinator", state: "work", lastSeen: ago(1), turns: 1 };
const PAGE = { id: uid(51), name: "Kits page", lane: "kitspage", code: "KITSPAGE", emoji: "🧰", kind: "lane", kit: "builder-lane", state: "work", runBy: C.id, lastSeen: ago(1), turns: 1, note: "Started with kit builder-lane.", last: "Drawing the Kits page.", history: [{ at: ago(2), text: "Started with kit builder-lane." }] };
const SND = { id: uid(52), name: "Sound", lane: "sound", code: "SOUND", emoji: "🔊", kind: "lane", kit: "sound-lane", state: "work", runBy: C.id, lastSeen: ago(2), turns: 1 };
writeFileSync(join(handovers, "lanes.json"), JSON.stringify({ updated: ago(0), decisions: [], merges: [], checks: [], iterations: [], coordinators: [{ id: "c38", name: "Coordinator 38", chats: [C, PAGE, SND] }] }, null, 1));
const LANES = join(handovers, "lanes.json");

/* ---- 1: the Helper's route, read straight ---- */
const H = await import("../helper/server/kits.ts");
const read = H.readKitsFor(LANES).kits;
const rb = read.find((k) => k.id === "builder-lane"), rs = read.find((k) => k.id === "sound-lane");
check("1. /lanes/kits says what each kit may change and when it last changed", !!rb && JSON.stringify(rb.may) === '["work-<code>/","handovers/open/<lane>*"]' && typeof rb.changed === "string" && Math.abs(Date.parse(rb.changed) - TWO_DAYS.getTime()) < 5000, JSON.stringify(rb));
check("…and a kit's own name, icon and colour", !!rs && rs.name === "Sound" && rs.icon === "palette" && rs.colour === "#ff33aa" && /sounds/.test(rs.does ?? ""), JSON.stringify(rs));

const Sv = await import("../helper/server/server.ts");
const { Pairing } = await import("../helper/server/pairing.ts");
const runner = { subscribe: () => () => {}, snapshot: () => [], submit: async () => ({}), control: async () => ({ ok: true }) };
const live = await Sv.startHelperServer({ runner, pairing: new Pairing({ show() {} }), port: 0, builderOrigin: new URL(BASE).origin, lanes: { file: LANES, beats: join(root, "beats") } });
const call = (path, origin) => new Promise((resolve, reject) => {
  const req = request({ host: "127.0.0.1", port: live.port, path, headers: origin ? { origin } : {} }, (res) => { const parts = []; res.on("data", (c) => parts.push(c)); res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, buf: Buffer.concat(parts) })); });
  req.on("error", reject); req.end();
});
const browser = await chromium.launch({ args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 1600, height: 950 }, reducedMotion: "reduce" });
await ctx.route(`${HELPER}/**`, async (route) => {
  const r = route.request(), u = new URL(r.url());
  if (!(u.pathname === "/health" || u.pathname.startsWith("/lanes")) || r.method() !== "GET") return route.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><body>helper" });
  const res = await call(u.pathname + u.search, r.headers()["origin"] ?? new URL(BASE).origin);
  const headers = Object.fromEntries(Object.entries(res.headers).filter(([k]) => !["connection", "transfer-encoding", "keep-alive", "date"].includes(k)));
  return route.fulfill({ status: res.status, headers, body: res.buf });
});
await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: null, beats: [], now: Date.now() }) }));
await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.private", "off"); } catch {} });
const page = await ctx.newPage();
page.setDefaultTimeout(30_000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${n}.png`) }).catch(() => {}); };

try {
  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-key]").first().waitFor({ timeout: 60_000 }).catch(() => {});
  await page.waitForTimeout(1200);
  if (!(await page.locator("[data-agents-docked]").count())) await page.locator("[data-agents-key]").first().click().catch(() => {});
  await page.waitForSelector("[data-manager-pane-head]", { timeout: 40_000 }).catch(() => {});

  /* 2 */
  await page.locator("[data-head-skilltree]").first().click({ timeout: 10_000 }).catch(() => {});
  await page.waitForSelector("[data-kitspage-kit]", { timeout: 10_000 }).catch(() => {});
  await page.waitForFunction(() => !!document.querySelector('[data-kitspage-kit="sound-lane"]'), null, { timeout: 8000 }).catch(() => {});
  const cards = await page.evaluate(() => [...document.querySelectorAll("[data-kitspage-kit]")].map((e) => ({
    id: e.getAttribute("data-kitspage-kit"), icon: !!e.querySelector("header svg"), does: e.querySelector("[data-kitspage-does]")?.textContent ?? "",
    may: e.querySelector("[data-kitspage-may]")?.textContent ?? "", now: +(e.getAttribute("data-kitspage-now") ?? 0), changed: e.querySelector("[data-kitspage-changed]")?.textContent ?? "",
  })));
  const ids = cards.map((c) => c.id);
  check("2. the Kits button opens a page with every kit, the new one too", ["coordinator", "builder-lane", "console-lane", "harness-lane", "modelling-lane", "research-lane", "drawing-loop", "merge-request", "sound-lane", "core"].every((i) => ids.includes(i)), JSON.stringify(ids));
  check("…each with its icon and what it does", cards.length > 0 && cards.every((c) => c.icon && c.does.length > 10), JSON.stringify(cards.map((c) => `${c.id}:${c.icon}:${c.does.length}`)));
  const b = cards.find((c) => c.id === "builder-lane"), s = cards.find((c) => c.id === "sound-lane");
  check("…what it may change, in plain words", !!b && /its own copy of the code/.test(b.may) && /its own notes/.test(b.may), JSON.stringify(b));
  check("…the chats on it now", !!b && b.now === 1 && !!s && s.now === 1, JSON.stringify({ b: b?.now, s: s?.now }));
  check("…and when its file last changed (from the PC, not the list in the code)", !!b && /2 days ago/.test(b.changed) && !!s && /today/.test(s.changed), JSON.stringify({ b: b?.changed, s: s?.changed }));
  const sndLook = await page.evaluate(() => { const e = document.querySelector('[data-kitspage-kit="sound-lane"] header svg'); return e ? getComputedStyle(e).color : null; });
  check("…the new kit wears its own colour", sndLook === "rgb(255, 51, 170)", String(sndLook));
  await shot("page");

  /* 4 */
  await page.locator('[data-skilltree-look-key="tree"]').click().catch(() => {});
  await page.waitForTimeout(300);
  const nodes = await page.evaluate(() => [...document.querySelectorAll("[data-skilltree-node]")].map((e) => e.getAttribute("data-skilltree-node")));
  check("4. the tree look stands every kit, the new one too", nodes.includes("sound-lane") && nodes.includes("builder-lane") && nodes.includes("core"), JSON.stringify(nodes));
  await shot("tree");
  await page.locator("[data-skilltree-close]").click().catch(() => {});
  await page.waitForTimeout(300);

  /* 3 */
  const linkSel = '[data-kit-link="builder-lane"]';
  if (!(await page.locator(linkSel).count())) {
    await page.evaluate(() => document.querySelectorAll("[data-manager-history]").forEach((d) => { d.open = true; }));
    await page.waitForTimeout(200);
  }
  const link = await page.evaluate((sel) => { const e = [...document.querySelectorAll(sel)].find((x) => x.getClientRects().length); return e ? { text: e.textContent, icon: !!e.querySelector("svg") } : null; }, linkSel);
  check("3. a 'Started with kit builder-lane' line wears the builder kit's icon", !!link && link.icon && /kit builder-lane/.test(link.text), JSON.stringify(link));
  await page.evaluate((sel) => [...document.querySelectorAll(sel)].find((x) => x.getClientRects().length)?.click(), linkSel);
  await page.waitForSelector("[data-kitspage-lit]", { timeout: 5000 }).catch(() => {});
  const lit = await page.evaluate(() => document.querySelector("[data-kitspage-lit]")?.getAttribute("data-kitspage-kit") ?? null);
  check("…and a press opens the page lit at that kit", lit === "builder-lane", String(lit));
  await shot("from-line");
  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} finally {
  await browser.close();
  await live.close?.();
}
process.exit(done());
