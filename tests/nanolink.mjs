#!/usr/bin/env node
/**
 * 🍌 NANOLINK (J, 9 Dec: "connect … Nano banana 3 capabilities urgently and use it to generate images through the biulder
 * through my plan", "importing images into every prompt in the harness"): Nano Banana through Gemini's own page, on J's plan.
 * Through the real Helper server, with a stand-in Gemini page (same parts as gemini.google.com: rich-textarea .ql-editor,
 * hidden file inputs, "Send message", model-response, a picture that arrives after a "Stop response" spell):
 *   1. the door answers; Open reports signed in
 *   2. Make with two pasted pictures: both reach Gemini's upload, the words are typed, the picture it made is saved and
 *      served to an <img>
 *   3. Keep going with that picture (Edit this): same Gemini chat (no reload), the picture goes back in
 *   4. a chat's job file with a picture path waits for J's Send, then gets an answer file with the picture made
 *   6. background (J: "seamlessly run in the back within builder"): on by default, a job tucks the window away, Hide and
 *      the switch are kept
 *   5. a signed-out page fails with "not signed in"; a key-like prompt and another origin are refused
 * Optional part 2 (a dev server): the 🍌 chip opens the panel docked; a picture added, Make, the result, Edit this.
 *
 *   node --import ../shared/pw-args.mjs tests/nanolink.mjs                         part 1
 *   node --import ../shared/pw-args.mjs tests/nanolink.mjs http://localhost:3722   both
 *
 * Covers: helper/server/nanolink.ts, helper/server/ext.ts, helper/server/server.ts, src/features/ext/NanoPanel.tsx, ExtSlot.tsx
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
<input type=file class=hidden-file-input multiple accept="image/*" style="display:none">
<button aria-label="Upload & tools">+</button>
<button class=send-button aria-label="Send message" disabled>send</button>
<script>
  if (location.search.includes("out=1")) { const a = document.createElement("button"); a.textContent = "Sign in"; document.body.prepend(a); }
  const ed = document.querySelector(".ql-editor"), send = document.querySelector(".send-button"), input = document.querySelector("input[type=file]");
  window.__files = [];
  ed.addEventListener("input", () => { send.disabled = !ed.textContent.trim(); });
  input.addEventListener("change", () => { for (const f of input.files) { window.__files.push(f.name); const d = document.createElement("div"); d.className = "file-preview"; d.textContent = f.name; document.getElementById("previews").append(d); } });
  send.addEventListener("click", () => {
    const words = ed.textContent.trim(), n = window.__files.length;
    ed.textContent = ""; send.disabled = true; window.__files = []; document.getElementById("previews").innerHTML = "";
    const r = document.createElement("model-response"); r.textContent = "got " + n + " pictures: " + words; document.getElementById("chat").append(r);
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

const browser = await chromium.launch();
const gctx = await browser.newContext();
const pleo = mkdtempSync(join(tmpdir(), "nanolink-"));
let h = null, gpage = null;
try {
  const Sv = await import("../helper/server/server.ts"), Pa = await import("../helper/server/pairing.ts"), N = await import("../helper/server/nanolink.ts");
  mkdirSync(join(pleo, "handovers"), { recursive: true }); mkdirSync(join(pleo, "agents", "ext"), { recursive: true });
  writeFileSync(join(pleo, "handovers", "lanes.json"), JSON.stringify({ lanes: [] }));
  const openPage = async () => { gpage = await gctx.newPage(); await gpage.goto(GURL); return gpage; };
  h = await Sv.startHelperServer({ runner: { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) }, pairing: new Pa.Pairing({ show: () => {} }), port: 0, builderOrigin: ORIGIN,
    lanes: { file: join(pleo, "handovers", "lanes.json"), beats: join(pleo, "beats") }, ext: { env: {}, home: join(pleo, "home"), nano: { openPage, url: GURL } } });
  const p = h.port;

  // 1
  let r = await call(p, "GET", "/ext/nano");
  check("1 the door answers: window not open yet", r.status === 200 && r.body?.ok && r.body.open === false, r.text.slice(0, 120));
  r = await call(p, "POST", "/ext/nano/open", {});
  check("1 Open: the window is up and signed in", r.body?.ok && r.body.signedIn === true, r.text.slice(0, 160));

  // 2
  r = await call(p, "POST", "/ext/nano/make", { prompt: "a giant bioluminescent mosasaurus, blocky", fresh: true, pictures: [{ mime: "image/png", data: PNG.toString("base64") }, { mime: "image/png", data: PNG.toString("base64") }] });
  check("2 Make is taken", r.body?.ok && typeof r.body.id === "string", r.text.slice(0, 160));
  const id1 = r.body?.id;
  let run = await until(async () => { const s = await call(p, "GET", "/ext/nano"); const x = s.body?.runs?.find((y) => y.id === id1); return x && x.state !== "working" && x.state !== "waiting" ? x : null; });
  check("2 done with one picture made", run?.state === "done" && run.pictures.length === 1, JSON.stringify(run)?.slice(0, 240));
  check("2 both pictures reached Gemini's upload and the words were typed", /got 2 pictures: a giant bioluminescent mosasaurus, blocky/.test(run?.text ?? ""), run?.text);
  const pic = run?.pictures?.[0];
  r = pic ? await call(p, "GET", `/ext/nano/pic?p=${encodeURIComponent(pic)}`, undefined, null) : null;
  check("2 the picture is served to an <img> (no Origin) as a real PNG", r?.status === 200 && /image\/png/.test(r.type) && r.buf.subarray(1, 4).toString() === "PNG" && r.buf.length > 500, `${r?.status} ${r?.buf?.length}`);
  r = await call(p, "GET", `/ext/nano/pic?p=${encodeURIComponent("handovers/lanes.json")}`, undefined, null);
  check("2 nothing outside its folder is served", r.status === 404);

  // 3
  r = await call(p, "POST", "/ext/nano/make", { prompt: "same, but deeper blue", fresh: false, pictures: [{ path: pic }] });
  const id2 = r.body?.id;
  run = await until(async () => { const s = await call(p, "GET", "/ext/nano"); const x = s.body?.runs?.find((y) => y.id === id2); return x && x.state !== "working" && x.state !== "waiting" ? x : null; });
  const answers = await gpage.locator("model-response").count();
  check("3 Keep going: same chat (two answers on the page), the picture went back in", run?.state === "done" && answers === 2 && /got 1 pictures: same, but deeper blue/.test(run.text ?? "") && run.fresh === false, `${answers} answers · ${run?.text}`);

  // 6
  r = await call(p, "GET", "/ext/nano");
  check("6 background is on by default and the window was tucked away by the job", r.body?.background === true && r.body?.hidden === true, JSON.stringify({ b: r.body?.background, h: r.body?.hidden }));
  r = await call(p, "POST", "/ext/nano/open", { show: true });
  check("6 Show brings it forward", r.body?.ok && r.body.hidden === false && (await call(p, "GET", "/ext/nano")).body?.hidden === false, r.text.slice(0, 160));
  r = await call(p, "POST", "/ext/nano/window", { hide: true });
  check("6 Hide puts it back behind the Builder", r.body?.ok && r.body.hidden === true && /background/.test((await call(p, "GET", "/ext/nano")).body?.background === true ? "background" : ""), r.text.slice(0, 160));
  r = await call(p, "POST", "/ext/nano/window", { background: false });
  const kept = JSON.parse(readFileSync(join(pleo, "agents", "ext", "nano", "settings.json"), "utf8"));
  check("6 the switch is kept in settings.json", r.body?.background === false && kept.background === false, JSON.stringify(kept));
  await call(p, "POST", "/ext/nano/window", { background: true });

  // 4
  /* 🧳 GEMPACK: a chat's job waits for J's press (tests/gempack.mjs); press Send as he would. */
  const pressSend = async (id) => { const x = await until(async () => (await call(p, "GET", "/ext/nano")).body?.held?.find((y) => y.id === id), 15_000); return call(p, "POST", "/ext/nano/send", { id, rev: x?.rev }); };
  const jobs = join(pleo, "agents", "ext", "nano", "jobs"); mkdirSync(jobs, { recursive: true });
  const ref = join(pleo, "spider.png"); writeFileSync(ref, PNG);
  writeFileSync(join(jobs, "chat-1.json"), JSON.stringify({ prompt: "glacier crystal spider from this", pictures: [ref], fresh: true, from: "NANODESIGN" }));
  await pressSend("nano--chat-1");
  const ans = await until(() => existsSync(join(jobs, "chat-1.answer.json")) && JSON.parse(readFileSync(join(jobs, "chat-1.answer.json"), "utf8")), 30_000);
  check("4 a chat's job file with a picture gets an answer file with the picture made", ans?.ok && ans.pictures?.length === 1 && existsSync(ans.pictures[0]) && /got 1 pictures: glacier/.test(ans.text), JSON.stringify(ans)?.slice(0, 200));
  writeFileSync(join(jobs, "chat-2.json"), JSON.stringify({ prompt: "x", pictures: [join(pleo, "nope.png")] }));
  const bad = await pressSend("nano--chat-2");
  check("4 a missing picture path cannot be sent", bad.status === 400 && /picture/.test(bad.body?.error ?? ""), bad.text);

  // 5
  const out = await gctx.newPage(); await out.goto(GURL + "?out=1");
  check("5 a signed-out page is seen as signed out", (await N.signedIn(out)) === false);
  const fail = await N.driveOnce(out, { prompt: "x", pictures: [], fresh: false }, GURL + "?out=1", () => {}).then(() => null, (e) => e.message);
  check("5 a job there fails with 'not signed in'", /not signed in/.test(fail ?? ""), fail);
  await out.close();
  r = await call(p, "POST", "/ext/nano/make", { prompt: `use sk-ant-${"a".repeat(40)}` });
  check("5 a key-like prompt is refused", r.status === 400 && /key/.test(r.body?.error ?? ""), r.text.slice(0, 120));
  r = await call(p, "POST", "/ext/nano/make", { prompt: "x" }, "https://evil.example");
  check("5 another origin is refused", r.status === 403 || r.status === 401, String(r.status));
} catch (e) { check("part 1 ran", false, String(e?.stack ?? e).slice(0, 400)); }

/* Part 2: the Builder (docked C-Panel), its /ext calls sent to the test Helper above. */
if (BASE && h) {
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
    const shown = await chip.waitFor({ timeout: 25_000 }).then(() => true).catch(() => false);
    check("B the 🍌 Nano Banana chip shows beside the docked C-Panel", shown);
    if (shown) {
      await chip.click();
      const panel = page.locator("[data-nano-panel]");
      check("B the panel opens and says ready (signed in)", await page.locator("[data-nano-state^='ready']").waitFor({ timeout: 15_000 }).then(() => true).catch(() => false));
      const before = await panel.locator("[data-nano-run]").count();
      await panel.locator("input[type=file]").setInputFiles({ name: "ref.png", mimeType: "image/png", buffer: PNG });
      check("B a picture added sits in the prompt's tray", await panel.locator("[data-nano-tray='1']").waitFor({ timeout: 5000 }).then(() => true).catch(() => false));
      await panel.locator("[data-nano-prompt]").fill("kraken on magma floor");
      await panel.locator("[data-nano-make]").click();
      const made = await until(async () => (await panel.locator("[data-nano-run='done']").count()) > before && (await panel.locator("[data-nano-run='done']").first().locator("img").count()) > 0, 30_000);
      check("B Make: the result shows with its picture, newest first", !!made && /kraken on magma floor/.test(await panel.locator("[data-nano-run]").first().innerText()));
      await panel.locator("[data-nano-edit]").first().click();
      check("B Edit this: the picture goes in the tray and the same chat is picked", (await panel.locator("[data-nano-tray='1']").count()) === 1 && (await panel.locator("[data-nano-chat]").getAttribute("data-nano-chat")) !== "new");
      check("B the background switch is there and on, and the state says so", (await panel.locator("[data-nano-background]").isChecked()) && (await page.locator("[data-nano-state='ready · in the background']").count()) === 1);
      const box = await panel.boundingBox();
      check("B the panel sits inside the window", !!box && box.x >= 0 && box.x + box.width <= 1500 && box.width > 300, JSON.stringify(box));
      await page.screenshot({ path: join(process.cwd(), "..", "handovers", "open", "nanolink-panel.png") }).catch(() => null);
    }
    check("B no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
    await ctx.close();
  } catch (e) { check("part 2 ran", false, String(e?.stack ?? e).slice(0, 400)); }
}

await h?.close?.();
await browser.close();
gem.close();
try { rmSync(pleo, { recursive: true, force: true }); } catch {}
const bad = results.filter((x) => !x).length;
console.log(`\n${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);
