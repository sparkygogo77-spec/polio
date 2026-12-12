#!/usr/bin/env node
/**
 * 🧳 GEMPACK (J, 11 Dec: "DO NOT prompt gemini until we have setup a proper permissory state for this through the builder
 * or helper"): nothing a chat writes reaches Gemini until J presses Send. Through the real Helper server, with stand-ins
 * for Gemini's page and Google's API:
 *   1. agents/nano.mjs's file, and job files dropped the old way on both roads, only wait: Gemini's page is never opened
 *   2. J's press sends those words with their picture and text file, once; the chat's answer file is written
 *   3. a changed prompt, a key in a file, a file outside the folder and another origin are refused
 *   4. Not now sends nothing and tells the chat · 5. parts: one press, one new chat each; a failed part waits again
 *   6. an API model's job waits too · 7. a Helper that stopped mid-send puts the prompt back
 * Part B (a dev server): the count on the 🍌 key, the list, reading a file, J's own wording, Send and Not now.
 *
 *   node --import ../shared/pw-args.mjs tests/gempack.mjs [http://localhost:3748]
 *
 * Covers: helper/server/geminiGate.ts, helper/server/nanolink.ts, helper/server/gemini.ts, helper/server/ext.ts, src/features/ext/GeminiWaiting.tsx, src/features/ext/NanoPanel.tsx, src/features/ext/ExtSlot.tsx
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer, request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";

const BASE = process.argv[2]?.replace(/\/$/, "") ?? null;
const ORIGIN = BASE ? new URL(BASE).origin : "https://polio-two.vercel.app";
const results = [];
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082", "hex");

function call(port, method, path, body, origin = ORIGIN) {
  return new Promise((resolve, reject) => {
    const data = body === undefined ? null : Buffer.from(JSON.stringify(body));
    const r = request({ host: "127.0.0.1", port, method, path, headers: { host: `127.0.0.1:${port}`, ...(origin ? { origin } : {}), ...(data ? { "content-type": "application/json", "content-length": String(data.length) } : {}) } }, (res) => {
      const parts = []; res.on("data", (c) => parts.push(c)); res.on("end", () => { const buf = Buffer.concat(parts); const text = buf.toString("utf8"); let j = null; try { j = JSON.parse(text); } catch {} resolve({ status: res.statusCode, body: j, text, buf, type: res.headers["content-type"] }); });
    });
    r.on("error", reject); if (data) r.write(data); r.end();
  });
}
const until = async (fn, ms = 20_000) => { const t = Date.now(); while (Date.now() - t < ms) { const v = await fn(); if (v) return v; await new Promise((r) => setTimeout(r, 200)); } return null; };

/* The stand-in Gemini page. ?out=1 is signed out. */
const GEMINI = `<!doctype html><meta charset=utf-8><title>Gemini</title><body>
<div id=chat></div>
<div id=previews></div>
<rich-textarea><div class="ql-editor" contenteditable="true" role="textbox"></div></rich-textarea>
<input type=file class=hidden-file-input multiple accept="image/*" style="display:none"><input type=file multiple accept=".txt,.md,.csv" style="display:none">
<button aria-label="Upload & tools">+</button>
<button class=send-button aria-label="Send message" disabled>send</button>
<script>
  if (location.search.includes("out=1")) { const a = document.createElement("button"); a.textContent = "Sign in"; document.body.prepend(a); }
  const ed = document.querySelector(".ql-editor"), send = document.querySelector(".send-button"), inputs = document.querySelectorAll("input[type=file]");
  window.__files = [];
  ed.addEventListener("input", () => { send.disabled = !ed.textContent.trim(); });
  for (const input of inputs) input.addEventListener("change", () => { for (const f of input.files) { window.__files.push(f.name); const d = document.createElement("div"); d.className = "file-preview"; d.textContent = f.name; document.getElementById("previews").append(d); } });
  send.addEventListener("click", () => {
    const words = ed.textContent.trim(), n = window.__files.length;
    ed.textContent = ""; send.disabled = true; const named = window.__files.join(","); if (window.__files.length) window.__all = (window.__all || []).concat(window.__files); window.__files = []; document.getElementById("previews").innerHTML = "";
    const r = document.createElement("model-response"); r.textContent = "got " + n + " files (" + named + "): " + words; document.getElementById("chat").append(r);
    const stop = document.createElement("button"); stop.setAttribute("aria-label", "Stop response"); document.body.append(stop);
    setTimeout(() => {
      const c = document.createElement("canvas"); c.width = 320; c.height = 240; const g = c.getContext("2d"); g.fillStyle = "#3af"; g.fillRect(0, 0, 320, 240); g.fillStyle = "#fc0"; g.fillRect(40, 40, 80, 80);
      const img = new Image(); img.src = c.toDataURL("image/png"); r.append(img); stop.remove();
    }, 1500);
  });
</script>`;
const gem = createServer((req, res) => { res.writeHead(200, { "content-type": "text/html" }); res.end(GEMINI); });
await new Promise((r) => gem.listen(0, "127.0.0.1", r));
const GURL = `http://127.0.0.1:${gem.address().port}/app`;


let googled = 0;
const google = createServer((req, res) => { if (/generateContent/.test(req.url)) googled++; res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify({ candidates: [{ content: { parts: [{ text: "neon says hi" }] } }], usageMetadata: { promptTokenCount: 3, candidatesTokenCount: 4 } })); });
await new Promise((r) => google.listen(0, "127.0.0.1", r));

const browser = await chromium.launch();
const gctx = await browser.newContext();
const pleo = mkdtempSync(join(tmpdir(), "gempack-"));
const nano = join(pleo, "agents", "ext", "nano"), waiting = join(nano, "waiting"), jobs = join(nano, "jobs");
const put = (file, j) => { mkdirSync(join(file, ".."), { recursive: true }); writeFileSync(file, typeof j === "string" ? j : JSON.stringify(j)); };
const read = (f) => { try { return JSON.parse(readFileSync(f, "utf8")); } catch { return null; } };
let h = null, opened = 0, gpage = null;
const held = async () => (await call(h.port, "GET", "/ext/nano")).body?.held ?? [];
const one = async (id) => until(async () => (await held()).find((x) => x.id === id), 10_000);
try {
  const Sv = await import("../helper/server/server.ts"), Pa = await import("../helper/server/pairing.ts"), G = await import("../helper/server/geminiGate.ts");
  put(join(pleo, "handovers", "lanes.json"), { lanes: [] });
  put(join(pleo, "agents", "ext", "door.json"), { on: [{ agent: "neon", model: "gemini-4-neon", name: "Neon", colour: "#fff" }] });
  put(join(waiting, "sent", "nano--half.json"), { prompt: "was going when the Helper stopped", at: "2026-12-11T01:00:00Z" });
  put(join(pleo, "pack", "notes.txt"), "his notes"); put(join(pleo, "pack", "code.txt"), "his code"); put(join(pleo, "pack", "secret.txt"), `x sk-ant-${"a".repeat(40)}`);
  writeFileSync(join(pleo, "ref.png"), PNG);
  const openPage = async () => { opened++; gpage = await gctx.newPage(); await gpage.goto(GURL); return gpage; };
  h = await Sv.startHelperServer({ runner: { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) }, pairing: new Pa.Pairing({ show: () => {} }), port: 0, builderOrigin: ORIGIN,
    lanes: { file: join(pleo, "handovers", "lanes.json"), beats: join(pleo, "beats") },
    ext: { env: {}, home: join(pleo, "home"), jobsEveryMs: 200, nano: { openPage, url: GURL }, door: { store: { read: async () => "AIza-test", write: async () => true, clear: async () => true }, apiBase: `http://127.0.0.1:${google.address().port}` } } });
  const p = h.port;

  // 1
  const { spawnSync } = await import("node:child_process");
  const tool = join(process.cwd(), "..", "agents", "nano.mjs"); // the harness's own copy
  let made = null;
  if (existsSync(tool)) {
    const r = spawnSync(process.execPath, [tool, "a blocky kraken", "--pic", join(pleo, "ref.png"), "--file", join(pleo, "pack", "notes.txt"), "--from", "TESTLANE", "--title", "Kraken"], { env: { ...process.env, NANO_ROOT: pleo }, encoding: "utf8" });
    made = r.stdout.trim();
    check("1 nano.mjs prepares and says it was not sent", r.status === 0 && /NOT sent/.test(r.stderr) && existsSync(join(waiting, `nano--${made}.json`)), r.stderr.slice(0, 160));
  } else { made = "kraken"; put(join(waiting, "nano--kraken.json"), { prompt: "a blocky kraken", title: "Kraken", from: "TESTLANE", at: new Date().toISOString(), pictures: [join(pleo, "ref.png")], files: [join(pleo, "pack", "notes.txt")] }); }
  put(join(jobs, "old-1.json"), { prompt: "dropped the old way", from: "OLDCHAT" });
  put(join(pleo, "agents", "ext", "neon", "jobs", "api-1.json"), { prompt: "one line please", from: "PANEQ" });
  const k = await one(`nano--${made}`), o = await one("nano--old-1"), a = await one("neon--api-1");
  check("1 all three wait, with who asked and what would go along", k?.from === "TESTLANE" && k.title === "Kraken" && k.attached.length === 2 && o?.from === "OLDCHAT" && a?.to === "Neon", JSON.stringify([k, o, a]).slice(0, 300));
  await new Promise((r) => setTimeout(r, 3500));
  check("1 nothing was sent: Gemini's page never opened, Google never called", opened === 0 && googled === 0 && !existsSync(join(nano, "runs.jsonl")), `${opened} ${googled}`);
  let r = await call(p, "GET", "/ext");
  check("1 the count for the key is told", r.body?.geminiWaits === 4, String(r.body?.geminiWaits));
  r = await call(p, "GET", `/ext/nano/held/text?id=nano--${made}&n=1`);
  check("1 an attached file can be read first", r.body?.text === "his notes", r.text.slice(0, 100));
  r = await call(p, "GET", `/ext/nano/held/pic?id=nano--${made}&n=1`, undefined, null);
  check("1 text is never served without the Builder's origin", r.status === 404);

  // 3
  r = await call(p, "POST", "/ext/nano/send", { id: k.id, rev: k.rev }, "https://evil.example");
  check("3 another origin cannot press Send", r.status === 403 || r.status === 401, String(r.status));
  r = await call(p, "POST", "/ext/nano/send", { id: k.id });
  check("3 a press without what he saw is refused", r.status === 409, r.text.slice(0, 100));
  writeFileSync(join(pleo, "pack", "notes.txt"), "his notes, changed by a chat");
  r = await call(p, "POST", "/ext/nano/send", { id: k.id, rev: k.rev });
  check("3 a file changed since he looked: refused", r.status === 409 && /changed/.test(r.body?.error ?? ""), r.text.slice(0, 100));
  put(join(waiting, "nano--key.json"), { prompt: "x", files: ["pack/secret.txt"] }); put(join(waiting, "nano--out.json"), { prompt: "x", files: [process.cwd().replace(/\\/g, "/") + "/package.json", "../../x.txt"] });
  for (const id of ["nano--key", "nano--out"]) { const x = await one(id); r = await call(p, "POST", "/ext/nano/send", { id, rev: x.rev }); check(`3 ${id}: cannot go, and says why`, !!x.stop && r.status === 400, x.stop); }
  check("3 still nothing sent", opened === 0 && googled === 0);

  // 2
  const k2 = await one(k.id);
  const both = await Promise.all([1, 2].map(() => call(p, "POST", "/ext/nano/send", { id: k2.id, rev: k2.rev, prompt: "a blocky kraken, but red" })));
  check("2 a double press sends once", both.filter((x) => x.body?.ok).length === 1, both.map((x) => x.status).join());
  let ans = await until(() => read(join(jobs, `${made}.answer.json`)), 40_000);
  check("2 it went with J's own words, the picture and the text file", ans?.ok && /got 2 files \(ref\.png,notes\.txt\): a blocky kraken, but red/.test(ans.text), JSON.stringify(ans)?.slice(0, 260));
  check("2 it no longer waits", !(await held()).some((x) => x.id === k.id));

  // 4
  r = await call(p, "POST", "/ext/nano/no", { id: "nano--old-1" });
  ans = read(join(jobs, "old-1.answer.json"));
  check("4 Not now: put away, kept, and the chat is told", r.body?.ok && ans?.ok === false && /Not now/.test(ans.error) && existsSync(join(waiting, "no", "nano--old-1.json")), r.text.slice(0, 100));

  // 5
  put(join(waiting, "nano--audit.json"), { prompt: "audit this part", title: "Audit", parts: [{ name: "Home", files: ["pack/notes.txt"] }, { name: "Board", files: ["pack/code.txt"] }], at: "2026-12-11T02:00:00Z" });
  const au = await one("nano--audit"), was = await gpage.evaluate(() => performance.timeOrigin);
  r = await call(p, "POST", "/ext/nano/send", { id: au.id, rev: au.rev });
  ans = await until(() => read(join(jobs, "audit.answer.json")), 60_000);
  check("5 parts: each got its own file and its own new chat", /2 Gemini chats/.test(r.body?.says ?? "") && ans?.parts?.length === 2 && /\(notes\.txt\)/.test(ans.parts[0].text) && /\(code\.txt\)/.test(ans.parts[1].text) && (await gpage.evaluate(() => performance.timeOrigin)) !== was && (await gpage.locator("model-response").count()) === 1, JSON.stringify(ans)?.slice(0, 260));
  put(join(waiting, "nano--lost.json"), { prompt: "audit", parts: [{ name: "Home", files: ["pack/notes.txt"] }, { name: "Board", files: ["pack/code.txt"] }] });
  const lo = await one("nano--lost");
  await gpage.route("**/app", (x) => x.fulfill({ status: 200, contentType: "text/html", body: GEMINI.replace("<script>", "<button>Sign in</button><script>") }), { times: 1 });
  await call(p, "POST", "/ext/nano/send", { id: lo.id, rev: lo.rev });
  const back = await until(async () => (await held()).find((x) => x.id === "nano--lost" && x.lastError), 60_000);
  ans = read(join(jobs, "lost.answer.json"));
  check("5 only the part that failed waits again, with the reason", back?.parts.length === 1 && back.parts[0].name === "Home" && /not signed in/.test(back.lastError) && ans?.ok === false && ans.parts.length === 1, JSON.stringify([back, ans])?.slice(0, 300));

  // 6
  check("6 the API model still was not asked", googled === 0);
  const a2 = await one("neon--api-1");
  await call(p, "POST", "/ext/nano/send", { id: a2.id, rev: a2.rev });
  ans = await until(() => read(join(pleo, "agents", "ext", "neon", "jobs", "api-1.answer.json")), 15_000);
  check("6 after his press it is, and the chat gets the answer", googled === 1 && ans?.ok && ans.text === "neon says hi", JSON.stringify(ans)?.slice(0, 200));

  // 7
  const half = await one("nano--half");
  check("7 a prompt the last Helper was sending when it stopped waits again and says so", /stopped/.test(half?.lastError ?? ""), half?.lastError);
  check("7 J's two pressed answers are not brought back", (G.recoverHeld(pleo), (await held()).every((x) => x.id !== k.id && x.id !== "nano--audit")));
} catch (e) { check("part 1 ran", false, String(e?.stack ?? e).slice(0, 500)); }

/* Part B: the Builder (docked C-Panel), its /ext calls sent to the test Helper above. */
if (BASE && h) {
  for (const f of ["key", "out", "half", "lost"]) rmSync(join(waiting, `nano--${f}.json`), { force: true });
  put(join(waiting, "nano--b1.json"), { prompt: "read these notes", title: "Usage logs", note: "You asked for this on 11 December.", from: "GEMPACK", files: ["pack/notes.txt"], at: "2026-12-11T03:00:00Z" });
  put(join(waiting, "nano--b2.json"), { prompt: "audit this part", title: "Code audit", from: "GEMPACK", parts: [{ name: "Home", files: ["pack/notes.txt"] }, { name: "Board", files: ["pack/code.txt"] }], at: "2026-12-11T04:00:00Z" });
  const { openBoard } = await import("./lib/board.mjs");
  try {
    const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, reducedMotion: "reduce" });
    const cors = { "access-control-allow-origin": ORIGIN, vary: "Origin" };
    const FEED = { decisions: [], merges: [], checks: [], iterations: [], coordinators: [] };
    await ctx.route("http://127.0.0.1:47821/**", async (r) => {
      const u = new URL(r.request().url()), method = r.request().method();
      const json = (b) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(b) });
      if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
      if (u.pathname === "/ext" || u.pathname.startsWith("/ext/")) {
        const body = r.request().postData();
        const got = await call(h.port, method, u.pathname + u.search, body ? JSON.parse(body) : undefined, u.pathname === "/ext/nano/pic" ? null : ORIGIN);
        return r.fulfill({ status: got.status, headers: { ...cors, "content-type": got.type ?? "application/json" }, body: got.buf });
      }
      if (u.pathname === "/health") return json({ helper: true, paired: true });
      if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
      if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
      if (method === "POST") return json({ ok: true });
      return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><title>helper stub</title><body>helper" });
    });
    await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
    await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch {} });
    const page = await ctx.newPage();
    const errors = []; page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(60_000);
    await openBoard(page, BASE, "solface");
    await page.locator("[data-agents-key]").click();
    const chip = page.locator("[data-ext-nano-chip]").first();
    const counted = await chip.locator("[data-gemini-waits='2']").waitFor({ timeout: 25_000 }).then(() => true).catch(() => false);
    check("B the 🍌 key says 2 wait", counted);
    await chip.click();
    const list = page.locator("[data-gemini-waiting='2']");
    check("B one list in the panel shows both", await list.waitFor({ timeout: 15_000 }).then(() => true).catch(() => false));
    const b1 = page.locator("[data-gemini-held='nano--b1']"), b2 = page.locator("[data-gemini-held='nano--b2']");
    check("B closed, a row has no Send", (await page.locator("[data-gemini-send]").count()) === 0);
    await b2.locator("[data-gemini-open]").click();
    check("B the audit says it opens 2 new chats, one per part", /opens 2 new chats/.test(await b2.locator("[data-gemini-will]").innerText()) && (await b2.locator("[data-gemini-part]").count()) === 2);
    await b1.locator("[data-gemini-open]").click();
    await b1.locator("[data-gemini-file='notes.txt']").click();
    check("B the file reads in place", /changed by a chat/.test(await b1.locator("[data-gemini-text]").innerText()));
    const shots = process.env.GEMPACK_SHOT;
    if (shots) await page.locator("[data-nano-panel]").screenshot({ path: shots }).catch(() => null);
    const box = await page.locator("[data-nano-panel]").boundingBox(), send = await b1.locator("[data-gemini-send]").boundingBox();
    check("B Send sits inside the panel", !!box && !!send && send.x >= box.x && send.x + send.width <= box.x + box.width);
    await b1.locator("[data-gemini-words]").fill("read these notes, shorter");
    await b1.locator("[data-gemini-send]").click();
    const got = await until(() => read(join(jobs, "b1.answer.json")), 40_000);
    check("B his Send sends his own wording", got?.ok && /notes\.txt\): read these notes, shorter/.test(got.text), JSON.stringify(got)?.slice(0, 200));
    await b2.locator("[data-gemini-open]").click();
    await b2.locator("[data-gemini-no]").click();
    check("B Not now empties the list and sends nothing", await page.locator("[data-gemini-waiting='0']").waitFor({ timeout: 10_000 }).then(() => true).catch(() => false) && read(join(jobs, "b2.answer.json"))?.ok === false);
    check("B no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
    await ctx.close();
  } catch (e) { check("part B ran", false, String(e?.stack ?? e).slice(0, 400)); }
}

await h?.close?.();
await browser.close();
gem.close(); google.close();
try { rmSync(pleo, { recursive: true, force: true }); } catch {}
const bad = results.filter((x) => !x).length;
console.log(`\n${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);
