#!/usr/bin/env node
/**
 * ♊ NEONLEAD live run (brief item 7): one real note of J's through Neon in J's own Gemini (his Brave, signed in), a
 * picture of each step. NOT part of the suite: it sends one real message to his Gemini.
 *   · A copy of the Pleo files (goals, rules, chats, merges, ONE real note with its picture) in a temp folder, so the
 *     demo writes no real chat's mail and no real dispatch: what Neon would send is saved for J to read instead.
 *   · The Neon chat = the Gemini chat his window shows now (J, 16 Dec: "i started prompting inside the desert eagle one").
 *   · Pictures: handovers/open/neonlead/live/1-before.png (the Neon chat), 2-working.png, 3-answer.png, 4-builder.png
 *     (the 🍌 panel's Neon row with the round and the review, when a Builder URL is given).
 *
 *   PW_DEV=3873 node --import ../shared/pw-args.mjs tests/neonlead-live.mjs http://localhost:3873
 */
import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { chromium } from "playwright-core";

const BASE = process.argv[2]?.replace(/\/$/, "") ?? null;
const REAL = resolve(process.cwd(), "..");
const OUT = join(REAL, "handovers", "open", "neonlead", "live");
mkdirSync(OUT, { recursive: true });
const say = (s) => console.log(`[live] ${s}`);
const until = async (fn, ms) => { const t = Date.now(); while (Date.now() - t < ms) { const v = await fn(); if (v) return v; await new Promise((r) => setTimeout(r, 1000)); } return null; };

/* ---------- the copy ---------- */
const pleo = mkdtempSync(join(tmpdir(), "neonlive-"));
const H = join(pleo, "handovers");
mkdirSync(join(H, "open"), { recursive: true });
for (const f of ["GOALS.md", "lanes.json"]) copyFileSync(join(REAL, "handovers", f), join(H, f));
cpSync(join(REAL, "handovers", "open", "philosophies"), join(H, "open", "philosophies"), { recursive: true });
cpSync(join(REAL, "handovers", "merge-requests"), join(H, "merge-requests"), { recursive: true });
writeFileSync(join(H, "note-answers.json"), JSON.stringify({ notes: [] }));
const presses = JSON.parse(readFileSync(join(REAL, "handovers", "console-presses.json"), "utf8"));
const note = [...presses].reverse().find((p) => (p.kind === "markup" || p.kind === "note") && p.note && p.edits?.some((e) => e.picture && existsSync(join(REAL, "handovers", e.picture))));
if (!note) { console.log("no real note with a picture found"); process.exit(1); }
for (const e of note.edits ?? []) if (e.picture && existsSync(join(REAL, "handovers", e.picture))) { mkdirSync(dirname(join(H, e.picture)), { recursive: true }); copyFileSync(join(REAL, "handovers", e.picture), join(H, e.picture)); }
writeFileSync(join(H, "console-presses.json"), JSON.stringify([note]));
mkdirSync(join(pleo, "agents", "ext", "nano"), { recursive: true });
copyFileSync(join(REAL, "agents", "ext", "nano", "window.json"), join(pleo, "agents", "ext", "nano", "window.json"));
say(`the note: ${note.at} "${note.note.slice(0, 120)}"`);

/* ---------- J's Gemini window ---------- */
const port = JSON.parse(readFileSync(join(REAL, "agents", "ext", "nano", "window.json"), "utf8")).port;
const cdp = await chromium.connectOverCDP(`http://127.0.0.1:${port}`, { timeout: 8000 });
const gpage = cdp.contexts()[0].pages().find((p) => p.url().includes("gemini.google.com"));
if (!gpage) { console.log("J's Gemini window is not open"); process.exit(1); }
const N = await import("../helper/coordinator/neon.ts");
const chat = N.neonSettings(pleo) && (await import("../helper/server/nanolink.ts")).chatLink(gpage.url());
N.saveNeonSettings(pleo, { chatUrl: chat ?? "", on: false });
say(`the Neon chat: ${chat ?? "(a new one)"}`);
const shot = (name) => gpage.screenshot({ path: join(OUT, name) }).then(() => say(`picture ${name}`), (e) => say(`no picture ${name}: ${e.message}`));
await shot("1-before.png");

/* ---------- the Helper (this checkout), real roads ---------- */
const Sv = await import("../helper/server/server.ts"), Pa = await import("../helper/server/pairing.ts");
const ORIGIN = BASE ? new URL(BASE).origin : "https://polio-two.vercel.app";
const h = await Sv.startHelperServer({ runner: { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) }, pairing: new Pa.Pairing({ show: () => {} }), port: 0, builderOrigin: ORIGIN,
  lanes: { file: join(H, "lanes.json"), beats: join(pleo, "beats") }, ext: { env: {}, home: join(pleo, "home") } });
const call = (method, path, body) => new Promise((res, rej) => {
  const data = body === undefined ? null : Buffer.from(JSON.stringify(body));
  const r = request({ host: "127.0.0.1", port: h.port, method, path, headers: { host: `127.0.0.1:${h.port}`, origin: ORIGIN, ...(data ? { "content-type": "application/json", "content-length": String(data.length) } : {}) } }, (x) => { const p = []; x.on("data", (c) => p.push(c)); x.on("end", () => { const buf = Buffer.concat(p); let j = null; try { j = JSON.parse(buf.toString("utf8")); } catch {} res({ status: x.statusCode, body: j, buf, type: x.headers["content-type"] }); }); });
  r.on("error", rej); if (data) r.write(data); r.end();
});
let round = null;
try {
  say((await call("POST", "/ext/nano/neon/round", {})).body?.says ?? "?");
  await until(async () => { const v = (await call("GET", "/ext/nano/neon")).body; return v?.running ? true : null; }, 15_000);
  await new Promise((r) => setTimeout(r, 25_000));
  await shot("2-working.png");
  const v = await until(async () => { const x = (await call("GET", "/ext/nano/neon")).body; return x?.last && !x.running ? x : null; }, 20 * 60_000);
  round = v?.last;
  say(`round: ${round?.state} ${round?.error ?? ""} · ${round?.notes} note, ${round?.pictures} picture · sent ${round?.sent?.length ?? 0}`);
  await gpage.waitForTimeout(1500);
  await shot("3-answer.png");
  for (const f of [round?.promptFile, round?.answerFile].filter(Boolean)) copyFileSync(join(pleo, f), join(OUT, basename(f)));
  if (existsSync(join(H, "neon-dispatch.json"))) copyFileSync(join(H, "neon-dispatch.json"), join(OUT, "would-dispatch.json"));
  copyFileSync(join(H, "note-answers.json"), join(OUT, "would-note-answers.json"));
  writeFileSync(join(OUT, "round.json"), JSON.stringify({ note: { at: note.at, kind: note.kind, note: note.note }, round }, null, 2));

  /* ---------- the Builder's Neon row ---------- */
  if (BASE && round) {
    const browser = await chromium.launch();
    const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, reducedMotion: "reduce" });
    const cors = { "access-control-allow-origin": ORIGIN, vary: "Origin" };
    const FEED = { decisions: [], merges: [], checks: [], iterations: [], coordinators: [] };
    await ctx.route("http://127.0.0.1:47821/**", async (r) => {
      const u = new URL(r.request().url()), method = r.request().method();
      if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
      if (u.pathname.startsWith("/ext")) { const b = r.request().postData(); const got = await call(method, u.pathname + u.search, b ? JSON.parse(b) : undefined); return r.fulfill({ status: got.status, headers: { ...cors, "content-type": got.type ?? "application/json" }, body: got.buf }); }
      const json = (b) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(b) });
      if (u.pathname === "/health") return json({ helper: true, paired: true });
      if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
      return json({ ok: true });
    });
    await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
    await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch {} });
    const page = await ctx.newPage();
    page.setDefaultTimeout(60_000);
    const { openBoard } = await import("./lib/board.mjs");
    await openBoard(page, BASE, "solface");
    await page.addStyleTag({ content: "[data-home-layer]{display:none!important}" });
    await page.locator("[data-agents-key]").click();
    await page.locator("[data-ext-nano-chip]").first().click();
    await page.locator("[data-neon-open]").click();
    await page.locator("[data-neon-review-open]").click();
    await page.locator("[data-neon-review-row]").first().waitFor({ timeout: 20_000 }).catch(() => null);
    await page.locator("[data-nano-panel]").screenshot({ path: join(OUT, "4-builder.png") });
    say("picture 4-builder.png");
    await browser.close();
  }
} finally { await h.close(); } // J's Brave stays open: only this script's link to it ends with the script
say(`saved in ${OUT}`);
