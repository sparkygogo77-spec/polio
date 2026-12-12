#!/usr/bin/env node
/**
 * 🤖 GEMINIMAKE (J, 11 Dec 2026: "add a model design we have for a polish design, new variations, or new designs for
 * completely new ideas … use the same chat for it or allow me to select chats … im not sure what its going to do when i
 * press make"). A stand-in Gemini whose chats have their own /app/<id> links, like gemini.google.com:
 *   A  the words: Polish / Variations / New ideas leads, Make allowed with a model and no words, the chat list, the
 *      line that says what Make will do
 *   H  the Helper: two new chats get two links; a Make naming the first chat's link goes back into that chat (its
 *      earlier answer is on the page) and the run says so; a foreign link is refused; a chat's job file can name one
 *   B  (a dev server) the Nano Banana panel: Add a model puts our model's picture in the tray named, Polish is picked,
 *      the line says "new chat"; Make sends the Polish words with the model's name; then an earlier chat picked from
 *      the list gets the next Make
 *
 *   node --import ../shared/pw-args.mjs tests/geminimake.mjs                         A and H
 *   node --import ../shared/pw-args.mjs tests/geminimake.mjs http://localhost:3318   all
 *
 * Covers: src/features/ext/nanoMake.ts, NanoModels.tsx, NanoPanel.tsx, helper/server/nanolink.ts, helper/server/ext.ts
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
const until = async (fn, ms = 20_000) => { const t = Date.now(); while (Date.now() - t < ms) { const v = await fn(); if (v) return v; await new Promise((r) => setTimeout(r, 200)); } return null; };
function call(port, method, path, body, origin = ORIGIN) {
  return new Promise((resolve, reject) => {
    const data = body === undefined ? null : Buffer.from(JSON.stringify(body));
    const r = request({ host: "127.0.0.1", port, method, path, headers: { host: `127.0.0.1:${port}`, ...(origin ? { origin } : {}), ...(data ? { "content-type": "application/json", "content-length": String(data.length) } : {}) } }, (res) => {
      const parts = []; res.on("data", (c) => parts.push(c)); res.on("end", () => { const buf = Buffer.concat(parts); const text = buf.toString("utf8"); let j = null; try { j = JSON.parse(text); } catch {} resolve({ status: res.statusCode, body: j, text, buf, type: res.headers["content-type"] }); });
    });
    r.on("error", reject); if (data) r.write(data); r.end();
  });
}

/* ---------- A: the words ---------- */
const M = await import("../src/features/ext/nanoMake.ts");
{
  const p = M.fullPrompt("polish", "", ["Spider look take 7"]);
  check("A Polish names our model and keeps it blocky", /^Polish our model design \(Spider look take 7\)/.test(p) && /blocky/.test(p), p);
  check("A Variations and New ideas say 4 and what kind", /4 new variations/.test(M.fullPrompt("variations", "", [])) && /completely new designs/.test(M.fullPrompt("new", "", [])));
  check("A J's own words follow the lead; Just my words sends only them", /\n\nmore teeth$/.test(M.fullPrompt("polish", "more teeth", [])) && M.fullPrompt("words", "more teeth", ["x"]) === "more teeth");
  check("A Make: a kind with a picture needs no words; Just my words does", M.canMake("polish", "", 1) && !M.canMake("words", "", 1) && !M.canMake("polish", "", 0));
  const runs = [
    { id: "3", at: "2026-12-11T10:05:00Z", prompt: "deeper blue", state: "done", chatUrl: "https://gemini.google.com/app/aaaa1111", pictures: ["x"] },
    { id: "2", at: "2026-12-11T10:00:00Z", prompt: "kraken on magma", state: "done", chatUrl: "https://gemini.google.com/app/bbbb2222", pictures: ["y", "z"] },
    { id: "1", at: "2026-12-11T09:55:00Z", prompt: "mosasaurus blocky", state: "done", chatUrl: "https://gemini.google.com/app/aaaa1111", pictures: ["w"] },
  ];
  const o = M.chatOptions(runs, "https://gemini.google.com/app/aaaa1111");
  check("A chats: new, the same chat (named by its first ask), each earlier chat once", o.length === 3 && o[0].value === "new" && o[1].value === "here" && /mosasaurus/.test(o[1].word) && o[2].value === "https://gemini.google.com/app/bbbb2222" && /2 pictures/.test(o[2].word), JSON.stringify(o.map((x) => x.word)));
  check("A the chat link Make sends: none for new, the link for the others, none on an old Helper", M.chatUrlFor("new", o, true) === undefined && M.chatUrlFor("here", o, true) === "https://gemini.google.com/app/aaaa1111" && M.chatUrlFor(o[2].value, o, true) === o[2].url && M.chatUrlFor(o[2].value, o, false) === undefined);
  const w1 = M.makeWill({ kind: "polish", pick: "new", opts: o, pictures: 1, models: 1, helperPicks: true, words: "" });
  const w2 = M.makeWill({ kind: "variations", pick: o[2].value, opts: o, pictures: 0, models: 0, helperPicks: true, words: "x" });
  check("A the line says what Make will do", /new Gemini chat/.test(w1) && /polished/.test(w1) && /our model/.test(w1) && /send into the chat “kraken on magma”/.test(w2) && /4 variations/.test(w2), `${w1} | ${w2}`);
}

/* ---------- the stand-in Gemini: each chat its own link ---------- */
const chats = new Map(); // id → [answer texts]
const page = (answers) => `<!doctype html><meta charset=utf-8><title>Gemini</title><body>
<div id=chat>${answers.map((a) => `<model-response>${a.replace(/</g, "&lt;")}</model-response>`).join("")}</div>
<div id=previews></div>
<rich-textarea><div class="ql-editor" contenteditable="true" role="textbox"></div></rich-textarea>
<input type=file class=hidden-file-input multiple accept="image/*" style="display:none">
<button aria-label="Upload & tools">+</button>
<button class=send-button aria-label="Send message" disabled>send</button>
<script>
  const ed = document.querySelector(".ql-editor"), send = document.querySelector(".send-button"), input = document.querySelector("input[type=file]");
  window.__files = [];
  ed.addEventListener("input", () => { send.disabled = !ed.textContent.trim(); });
  input.addEventListener("change", () => { for (const f of input.files) { window.__files.push(f.name); const d = document.createElement("div"); d.className = "file-preview"; d.textContent = f.name; document.getElementById("previews").append(d); } });
  send.addEventListener("click", () => {
    const words = ed.innerText.trim(), n = window.__files.length;
    ed.textContent = ""; send.disabled = true; window.__files = []; document.getElementById("previews").innerHTML = "";
    let id = (location.pathname.match(/\\/app\\/([\\w-]+)/) || [])[1];
    if (!id) { id = "c" + Math.random().toString(36).slice(2, 10); history.replaceState(null, "", "/app/" + id); }
    const text = "chat " + id + " · seen " + document.querySelectorAll("model-response").length + " before · got " + n + " pictures: " + words;
    fetch("/say?id=" + id, { method: "POST", body: text });
    const r = document.createElement("model-response"); r.textContent = text; document.getElementById("chat").append(r);
    setTimeout(() => { const c = document.createElement("canvas"); c.width = 320; c.height = 240; const g = c.getContext("2d"); g.fillStyle = "#3af"; g.fillRect(0, 0, 320, 240); const img = new Image(); img.src = c.toDataURL("image/png"); r.append(img); }, 800);
  });
</script>`;
const gem = createServer((req, res) => {
  const u = new URL(req.url, "http://x");
  if (req.method === "POST" && u.pathname === "/say") { let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => { const id = u.searchParams.get("id"); if (!chats.has(id)) chats.set(id, []); chats.get(id).push(b); res.end("ok"); }); return; }
  const id = (u.pathname.match(/^\/app\/([\w-]+)$/) || [])[1];
  res.writeHead(200, { "content-type": "text/html" }); res.end(page(id ? chats.get(id) ?? [] : []));
});
await new Promise((r) => gem.listen(0, "127.0.0.1", r));
const GURL = `http://127.0.0.1:${gem.address().port}/app`;

const browser = await chromium.launch();
const gctx = await browser.newContext();
const pleo = mkdtempSync(join(tmpdir(), "geminimake-"));
let h = null;
const runOf = async (p, id) => until(async () => { const s = await call(p, "GET", "/ext/nano"); const x = s.body?.runs?.find((y) => y.id === id); return x && x.state !== "working" && x.state !== "waiting" ? x : null; }, 30_000);
try {
  const Sv = await import("../helper/server/server.ts"), Pa = await import("../helper/server/pairing.ts"), N = await import("../helper/server/nanolink.ts");
  mkdirSync(join(pleo, "handovers"), { recursive: true }); mkdirSync(join(pleo, "agents", "ext"), { recursive: true });
  writeFileSync(join(pleo, "handovers", "lanes.json"), JSON.stringify({ lanes: [] }));
  const openPage = async () => { const g = await gctx.newPage(); await g.goto(GURL); return g; };
  h = await Sv.startHelperServer({ runner: { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) }, pairing: new Pa.Pairing({ show: () => {} }), port: 0, builderOrigin: ORIGIN,
    lanes: { file: join(pleo, "handovers", "lanes.json"), beats: join(pleo, "beats") }, ext: { env: {}, home: join(pleo, "home"), nano: { openPage, url: GURL } } });
  const p = h.port;
  check("H chat links: Gemini's own /app/<id> only, cleaned", N.chatLink(`${GURL}/abcd1234?x=1#y`, GURL) === `${GURL}/abcd1234` && N.chatLink("https://evil.example/app/abcd1234", GURL) === null && N.chatLink(`${GURL}`, GURL) === null && N.chatLink("https://gemini.google.com/u/1/app/f00dbeef") === "https://gemini.google.com/u/1/app/f00dbeef");
  await call(p, "POST", "/ext/nano/open", {});
  let r = await call(p, "GET", "/ext/nano");
  check("H the door says it can pick a chat", r.body?.chats === true, r.text.slice(0, 120));

  r = await call(p, "POST", "/ext/nano/make", { prompt: "first: a blocky mosasaurus", fresh: true });
  const a = await runOf(p, r.body?.id);
  r = await call(p, "POST", "/ext/nano/make", { prompt: "second: a kraken", fresh: true });
  const b = await runOf(p, r.body?.id);
  check("H two new chats, two different links", a?.state === "done" && b?.state === "done" && a.chatUrl && b.chatUrl && a.chatUrl !== b.chatUrl && /\/app\/c\w+$/.test(a.chatUrl), `${a?.chatUrl} ${b?.chatUrl} ${a?.error ?? ""}`);
  r = await call(p, "GET", "/ext/nano");
  check("H the door says which chat the window shows now (the second)", r.body?.chatNow === b?.chatUrl, `${r.body?.chatNow}`);

  r = await call(p, "POST", "/ext/nano/make", { prompt: "polish it", fresh: false, chatUrl: a?.chatUrl, pictures: [{ mime: "image/png", data: PNG.toString("base64") }] });
  const c = await runOf(p, r.body?.id);
  check("H a Make naming the first chat goes back into it (its earlier answer seen)", c?.state === "done" && c.chatUrl === a?.chatUrl && c.intoChat === a?.chatUrl && /seen 1 before · got 1 pictures: polish it/.test(c.text ?? ""), `${c?.chatUrl} · ${c?.text?.slice(0, 120)} ${c?.error ?? ""}`);
  check("H the first chat now holds both asks", (chats.get(a?.chatUrl?.split("/").pop()) ?? []).length === 2);

  r = await call(p, "POST", "/ext/nano/make", { prompt: "x", chatUrl: "https://evil.example/app/abcd1234" });
  check("H a link that is not one of Gemini's chats is refused", r.status === 400 && /not one of Gemini's chats/.test(r.body?.error ?? ""), r.text.slice(0, 120));

  /* 🧳 GEMPACK: a chat's job waits for J's press (tests/gempack.mjs); press Send as he would. */
  const pressSend = async (id) => { const x = await until(async () => (await call(p, "GET", "/ext/nano")).body?.held?.find((y) => y.id === id), 15_000); return call(p, "POST", "/ext/nano/send", { id, rev: x?.rev }); };
  const jobs = join(pleo, "agents", "ext", "nano", "jobs"); mkdirSync(jobs, { recursive: true });
  writeFileSync(join(jobs, "chat-1.json"), JSON.stringify({ prompt: "from a chat, into the kraken chat", chatUrl: b?.chatUrl, from: "GEMINIMAKE" }));
  await pressSend("nano--chat-1");
  const ans = await until(() => existsSync(join(jobs, "chat-1.answer.json")) && JSON.parse(readFileSync(join(jobs, "chat-1.answer.json"), "utf8")), 30_000);
  check("H a chat's job file can name a chat too", ans?.ok && ans.chatUrl === b?.chatUrl && /seen 1 before/.test(ans.text), JSON.stringify(ans)?.slice(0, 200));
} catch (e) { check("part H ran", false, String(e?.stack ?? e).slice(0, 400)); }

/* ---------- B: the panel on a dev server, its Helper calls sent to the test Helper ---------- */
if (BASE && h) {
  const { openBoard } = await import("./lib/board.mjs");
  try {
    const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, reducedMotion: "reduce" });
    const cors = { "access-control-allow-origin": ORIGIN, vary: "Origin" };
    const FEED = { decisions: [], merges: [], checks: [], iterations: [], coordinators: [] };
    const MODELS = { ok: true, blender: true, projects: [{ id: "lanterns", name: "Lanterns", count: 2, groups: [{ name: "creatures", models: [
      { name: "spider_look_r3_7.glb", path: "creatures/Spider/spider_look_r3_7.glb", ext: "glb", size: 1, at: 2000 },
      { name: "mammoth_r3_t6_baby.glb", path: "creatures/Mammoth/mammoth_r3_t6_baby.glb", ext: "glb", size: 1, at: 1000 }] }] }] };
    await ctx.route("http://127.0.0.1:47821/**", async (rt) => {
      const u = new URL(rt.request().url()), method = rt.request().method();
      const json = (b) => rt.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(b) });
      if (method === "OPTIONS") return rt.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
      if (u.pathname === "/ext" || u.pathname.startsWith("/ext/")) {
        const body = rt.request().postData();
        const got = await call(h.port, method, u.pathname + u.search, body ? JSON.parse(body) : undefined, u.pathname === "/ext/nano/pic" ? null : ORIGIN);
        return rt.fulfill({ status: got.status, headers: { ...cors, "content-type": got.type ?? "application/json" }, body: got.buf });
      }
      if (u.pathname === "/projects/models") return json(MODELS);
      if (u.pathname === "/projects/preview") return rt.fulfill({ status: 200, contentType: "image/png", headers: cors, body: PNG });
      if (u.pathname === "/health") return json({ helper: true, paired: true });
      if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
      if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
      if (method === "POST") return json({ ok: true });
      return rt.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><title>helper stub</title><body>helper" });
    });
    await ctx.route("**/api/lanes", (rt) => rt.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
    await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch {} });
    const pg = await ctx.newPage();
    const errors = []; pg.on("pageerror", (e) => errors.push(e.message));
    pg.setDefaultTimeout(60_000);
    await openBoard(pg, BASE, "solface");
    await pg.locator("[data-agents-key]").click();
    const chip = pg.locator("[data-ext-nano-chip]").first();
    const shown = await chip.waitFor({ timeout: 25_000 }).then(() => true).catch(() => false);
    check("B the 🍌 chip shows", shown);
    if (shown) {
      await chip.click();
      const panel = pg.locator("[data-nano-panel]");
      await pg.locator("[data-nano-state^='ready']").waitFor({ timeout: 15_000 }).catch(() => null);
      await panel.locator("[data-nano-add-model]").click();
      const tile = panel.locator("[data-nano-model='creatures/Spider/spider_look_r3_7.glb']");
      check("B Add a model lists our models as pictures, newest first", await tile.waitFor({ timeout: 15_000 }).then(() => true).catch(() => false) && (await panel.locator("[data-nano-model]").first().getAttribute("data-nano-model")) === "creatures/Spider/spider_look_r3_7.glb");
      await tile.click();
      const named = await panel.locator("[data-nano-tray-model]").first().waitFor({ timeout: 10_000 }).then(() => panel.locator("[data-nano-tray-model]").first().getAttribute("data-nano-tray-model")).catch(() => null);
      check("B the model's picture is in the tray, named, and Polish is picked", /Spider/.test(named ?? "") && (await panel.locator("[data-nano-kind='polish']").getAttribute("aria-checked")) === "true", named);
      await panel.locator("[data-nano-chat]").selectOption("new");
      const will = await panel.locator("[data-nano-will]").innerText();
      check("B the line says Make opens a new chat for a polished version of our model", /new Gemini chat/.test(will) && /polished/.test(will) && /our model/.test(will), will.slice(0, 200));
      check("B Make is ready with no words typed", await panel.locator("[data-nano-make]").isEnabled());
      await pg.screenshot({ path: join(process.cwd(), "..", "handovers", "open", "geminimake", "panel-before-make.png") }).catch(() => null);
      const before = new Set([...chats.keys()]);
      await panel.locator("[data-nano-make]").click();
      const fresh = await until(() => [...chats.keys()].find((k) => !before.has(k)), 30_000);
      const asked = fresh ? chats.get(fresh)[0] : "";
      check("B Make sent the Polish words with our model's name and its picture, into a new chat", /seen 0 before · got 1 pictures: Polish our model design \(Spider/.test(asked), asked.slice(0, 160));
      await until(async () => (await panel.locator("[data-nano-run='done']").count()) >= 4, 30_000);
      /* pick the first (mosasaurus) chat from the list */
      const opts = await panel.locator("[data-nano-chat] option").evaluateAll((os) => os.map((o) => ({ v: o.value, t: o.textContent })));
      const mosa = opts.find((o) => /first: a blocky mosasaurus/.test(o.t ?? ""));
      check("B the chat list holds every earlier chat by its first ask", !!mosa && opts[0].v === "new" && opts.some((o) => o.v === "here"), JSON.stringify(opts.map((o) => o.t)));
      if (mosa) {
        await panel.locator("[data-nano-chat]").selectOption(mosa.v);
        await panel.locator("[data-nano-kind='variations']").click();
        await panel.locator("[data-nano-prompt]").fill("darker sea");
        const will2 = await panel.locator("[data-nano-will]").innerText();
        check("B the line names the picked chat", /send into the chat “first: a blocky mosasaurus”/.test(will2) && /4 variations/.test(will2), will2.slice(0, 200));
        const n0 = (chats.get(mosa.v.split("/").pop()) ?? []).length;
        await panel.locator("[data-nano-make]").click();
        const got = await until(() => { const l = chats.get(mosa.v.split("/").pop()) ?? []; return l.length > n0 ? l[l.length - 1] : null; }, 30_000);
        check("B Make went into that earlier chat", /got 0 pictures: Make 4 new variations[\s\S]*darker sea/.test(got ?? ""), (got ?? "").slice(0, 160));
      }
      check("B Use this chat is on each finished run", (await panel.locator("[data-nano-use-chat]").count()) >= 3);
      const box = await panel.boundingBox();
      check("B the panel sits inside the window", !!box && box.x >= 0 && box.x + box.width <= 1500 && box.width > 300, JSON.stringify(box));
      await pg.screenshot({ path: join(process.cwd(), "..", "handovers", "open", "geminimake", "panel-after.png") }).catch(() => null);
    }
    check("B no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
    await ctx.close();
  } catch (e) { check("part B ran", false, String(e?.stack ?? e).slice(0, 400)); }
}

await h?.close?.();
await browser.close();
gem.close();
try { rmSync(pleo, { recursive: true, force: true }); } catch {}
const bad = results.filter((x) => !x).length;
console.log(`\n${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);
