#!/usr/bin/env node
/**
 * 🪐 ORRERY (J, 18 Nov 2026: "make the coordinators the sun in the middle, the rings instead of coordinators become
 * each chat, the orbs on each are the work of each chats"; "I also cant freely completely tilt the rings over the
 * suns axis"). The ring board at the top left of the coordinator panel:
 *
 *   1. the sun is the coordinator: one sun, in its seat colour, named C15 under it;
 *   2. one ring per chat not hidden or archived (🟢 ORBS, 20 Nov: a finished one too, green), each named by its code word;
 *   3. each chat's work rides its ring as planets: its task, its questions, rounds, checks and the merges that name it;
 *      a finished piece is "done" (glows), one waiting on J is "wait" (pulses);
 *   4. a press on a ring pins that chat's pane, as a press on its orb did;
 *   5. a drag turns the rings past 180° with no stop, and the turn is kept after a reload.
 *
 *   node tests/orrery.mjs [base-url]      (default http://localhost:3193)
 *
 * Covers: src/features/agents/LanesBoard.tsx, src/features/agents/lanes.ts, src/features/agents/boardTune.ts
 */
import { existsSync } from "node:fs";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3193").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* ------------------------------------------------------------ the made feed: coordinator 15 and its chats */
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase().replace(/\s+/g, "-"), state, kind: "lane", lastSeen: ago(k), turns: 1, ...extra });
const C15 = row(15, "Coordinator 15", "work", { kind: "coordinator", lane: "coordinator-15", code: "C15", emoji: "🧭", colour: "green" });
const A = row(31, "Orrery lane", "work", { code: "ORRERY", emoji: "🪐", runBy: C15.id, note: "Builds the ring board.", begun: 1 });
const B = row(32, "Sun merge", "need", { code: "SUNMERGE", emoji: "☀️", runBy: C15.id, note: "Turns the sun into a Merge button.", begun: 2 });
const C = row(33, "Quiet lane", "park", { code: "QUIET", emoji: "🌙", runBy: C15.id, begun: 3 });
const DONE = row(34, "Done lane", "done", { code: "DONELANE", runBy: C15.id });
const HID = row(35, "Hidden lane", "work", { code: "HIDDEN", runBy: C15.id, hidden: true });
const FEED = {
  decisions: [{ id: "q-orrery", order: 1, about: "orrery-lane", question: "Planets or moons?", options: [{ key: "a", label: "Planets" }, { key: "b", label: "Moons" }], answer: "", answeredAt: "", asked: ago(5) }],
  merges: [{ n: 120, title: "ORRERY: the ring board as an orrery", state: "live", at: ago(3), note: "" }, { n: 119, title: "Something else", state: "ready", at: ago(4), note: "" }],
  checks: [{ id: "k1", lane: "SUNMERGE", what: "Look at the sun", checked: true }],
  iterations: [{ id: "r1", lane: "ORRERY", title: "Planet look", options: [{ key: "a", label: "A", picture: "handovers/open/orrery/a.png" }], pick: "a", chosen: "" }],
  coordinators: [{ id: "c", name: "Coordinator", chats: [C15, A, B, C, DONE, HID] }],
};
const WANT = { [A.id]: { n: 4, done: 1, wait: 2 }, [B.id]: { n: 2, done: 1, wait: 1 }, [C.id]: { n: 1, done: 0, wait: 0 } };

/* ------------------------------------------------------------ 1. pure: the work of a chat */
try {
  const L = await import("../src/features/agents/lanes.ts");
  check("pure: tilt wraps all the way round", typeof L.wrapTurn === "function" && L.wrapTurn(222) === -138 && L.wrapTurn(-200) === 160, String(L.wrapTurn?.(222)));
  const feed = L.readFeed(FEED);
  const c = feed.coordinators[0];
  const ring = L.workingChats?.(c).map((x) => x.id) ?? [];
  check("pure: the rings are every chat not hidden (a finished one too)", [...ring].sort().join() === [A.id, B.id, C.id, DONE.id, C15.id].sort().join() || [...ring].sort().join() === [A.id, B.id, C.id, DONE.id].sort().join(), ring.join());
  const w = L.workOf?.(feed, c.chats.find((x) => x.id === A.id)) ?? [];
  check("pure: the orrery lane's work is its task, its question, its round and its live merge", w.map((p) => `${p.kind}:${p.state}`).join() === "task:open,question:wait,round:wait,merge:done", w.map((p) => `${p.kind}:${p.state}`).join());
} catch (e) { check("pure: lanes.ts loads", false, String(e?.message ?? e).split("\n")[0]); }

/* ------------------------------------------------------------ 2. in the Builder */
const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
const errors = [];
async function standIn(ctx, origin) {
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
    if (method === "POST") return json({ ok: true });
    if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
    return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><title>helper stub</title><body>helper" });
  });
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
}
const cameraOf = async (page) => (await page.getAttribute("[data-manager-orbs] svg[data-camera]", "data-camera").catch(() => null)) ?? "";

try {
  const ctx = await browser.newContext({ viewport: { width: 1523, height: 1167 } });
  await standIn(ctx, new URL(BASE).origin);
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.private", "off"); } catch {} });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(60_000);
  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-key]").click({ timeout: 150_000 });
  const shown = await page.locator("[data-manager-orbs] [data-lanes-board]").waitFor({ timeout: 30_000 }).then(() => true).catch(() => false);
  check("the ring board is at the top of the coordinator panel", shown);
  await page.waitForTimeout(800);
  /* SHOT=<file.png>: the plain picture for J (the before/after pair), the Builder as it is at his window size. */
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });

  /* 1: the sun */
  const suns = await page.$$eval("[data-manager-orbs] [data-orrery-sun]", (els) => els.map((e) => ({ id: e.getAttribute("data-orrery-sun"), name: e.getAttribute("data-name"), colour: e.getAttribute("data-colour") })));
  const sunName = await page.locator("[data-manager-orbs] [data-orrery-sun-name]").first().textContent().catch(() => "");
  check("1: one sun, the coordinator, named C15 under it, in its seat colour", suns.length === 1 && /C15/.test(sunName ?? "") && /^#[0-9a-f]{6}$/i.test(suns[0]?.colour ?? ""), JSON.stringify(suns) + " " + sunName);

  /* 2: the rings */
  const rings = await page.$$eval("[data-manager-orbs] [data-orrery-ring]", (els) => els.map((e) => ({ id: e.getAttribute("data-orrery-ring"), planets: Number(e.getAttribute("data-planets")) })));
  check("2: a ring per chat not hidden (a finished one too; the hidden one has none)", rings.map((r) => r.id).sort().join() === [A.id, B.id, C.id, DONE.id].sort().join(), rings.map((r) => r.id).join());
  const names = await page.$$eval("[data-manager-orbs] [data-orrery-ring-name]", (els) => els.map((e) => e.textContent ?? ""));
  check("2: each ring is named by its emoji and code word", ["ORRERY", "SUNMERGE", "QUIET"].every((c) => names.some((n) => n.includes(c))), names.join(" | "));

  /* 3: the planets */
  for (const [id, want] of Object.entries(WANT)) {
    const got = await page.$$eval(`[data-manager-orbs] [data-orrery-planet][data-of="${id}"]`, (els) => els.map((e) => e.getAttribute("data-state")));
    check(`3: ${id.slice(6, 14)} carries ${want.n} planets (${want.done} done, ${want.wait} waiting)`, got.length === want.n && got.filter((s) => s === "done").length === want.done && got.filter((s) => s === "wait").length === want.wait, got.join());
  }
  const p0 = await page.getAttribute(`[data-manager-orbs] [data-orrery-planet][data-of="${A.id}"]`, "transform").catch(() => null);
  await page.waitForTimeout(700);
  const p1 = await page.getAttribute(`[data-manager-orbs] [data-orrery-planet][data-of="${A.id}"]`, "transform").catch(() => null);
  check("3: the planets move round their ring", !!p0 && !!p1 && p0 !== p1, `${p0} → ${p1}`);

  /* 4: a press on a ring pins its chat */
  const seg = page.locator(`[data-manager-orbs] [data-orrery-ring-name="${B.id}"]`);
  await seg.click({ force: true }).catch(() => {});
  await page.waitForTimeout(400);
  check("4: a press on a ring pins that chat's pane", (await page.locator(`[data-manager-pane="${B.id}"][data-pinned="1"]`).count()) === 1);

  /* 5: the tilt */
  const before = await cameraOf(page);
  const turn = await page.locator("[data-manager-orbs] [data-lanes-turn]").boundingBox();
  if (turn) {
    const x = turn.x + 6, y = turn.y + 6;
    await page.mouse.move(x, y); await page.mouse.down();
    for (let k = 1; k <= 20; k++) await page.mouse.move(x, y + k * 20);
    await page.mouse.up();
  }
  await page.waitForTimeout(400);
  const after = await cameraOf(page);
  const pitch = (s) => Number(s.split(",")[0]);
  /* 400 px down is 200° of tilt: from 22° to 222°, which is −138° once wrapped. */
  check("5: a drag tilts the rings past 180° with no stop", pitch(before) === 22 && pitch(after) === -138, `${before} → ${after}`);
  await page.reload();
  await page.locator("[data-agents-key]").click().catch(() => {});
  await page.locator("[data-manager-orbs] [data-lanes-board]").waitFor({ timeout: 30_000 }).catch(() => {});
  check("5: the turn is kept after a reload", (await cameraOf(page)) === after, await cameraOf(page));

  /* 6 (J, 18 Nov: "trying to drag the rings gives me the stop sign and stops"): a real mouse drag that starts ON a
     ring or ON a ring's name tilts the rings, and never starts the browser's own drag (the stop sign) or a selection. */
  await page.waitForSelector("[data-manager-orbs] [data-ring-seg]", { timeout: 30_000 }).catch(() => {});
  await page.evaluate(() => { window.__nativeDrags = 0; window.addEventListener("dragstart", () => { window.__nativeDrags++; }, true); });
  const ringAt = () => page.evaluate((id) => {
    /* A point on the ring's own stroke, near the middle of its nearest piece, in screen pixels. */
    const segs = [...document.querySelectorAll(`[data-manager-orbs] [data-ring-seg="${id}"] path`)].filter((p, k) => k % 2 === 0);
    for (const p of segs.sort((a, b) => Number(b.parentElement?.getAttribute("data-z") ?? 0) - Number(a.parentElement?.getAttribute("data-z") ?? 0))) {
      const q = p.getPointAtLength(p.getTotalLength() / 2), m = p.getScreenCTM();
      if (!m) continue;
      const s = new DOMPoint(q.x, q.y).matrixTransform(m);
      const hit = document.elementFromPoint(s.x, s.y);
      if (hit?.closest(`[data-ring-seg="${id}"]`)) return { x: s.x, y: s.y };
    }
    return null;
  }, A.id);
  const nameAt = () => page.evaluate((id) => { const e = document.querySelector(`[data-manager-orbs] [data-orrery-ring-name="${id}"]`); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, C.id);
  for (const [what, at] of [["a ring", ringAt], ["a ring's name", nameAt]]) {
    const p = await at();
    const was = await cameraOf(page);
    if (p) {
      await page.mouse.move(p.x, p.y); await page.mouse.down();
      for (let k = 1; k <= 10; k++) await page.mouse.move(p.x + k * 6, p.y + k * 6);
      await page.mouse.up();
    }
    await page.waitForTimeout(300);
    const now = await cameraOf(page);
    const native = await page.evaluate(() => ({ drags: window.__nativeDrags, sel: String(window.getSelection?.() ?? "") }));
    check(`6: a mouse drag starting on ${what} tilts the rings (60 px down is 30°)`, !!p && pitch(now) === ((((pitch(was) + 30 + 180) % 360) + 360) % 360) - 180, `at ${JSON.stringify(p)}: ${was} → ${now}`);
    check(`6: … and starts no browser drag (the stop sign) and selects nothing`, native.drags === 0 && native.sel === "", JSON.stringify(native));
  }
  await ctx.close();
} catch (e) {
  check("the Builder run", false, String(e?.message ?? e).split("\n")[0]);
} finally {
  await browser.close();
}
check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
