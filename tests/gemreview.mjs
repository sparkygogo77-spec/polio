#!/usr/bin/env node
/**
 * ♊ GEMREVIEW: Gemini's drawings are made safe before the Builder shows them, and a review is prepared, never sent.
 *   1. safeSvg: scripts, handlers, outside links and fetching CSS are gone; the result is an <img> data address
 *   2. safeHtml: no script, form, link or meta of its own; the no-outside policy is first in the head
 *   3. the gate's fix lines: bullets and numbers only, at most 20
 *   4. agents/nano.mjs --review-diff on a throwaway git repo: keys, emails and PC folders taken out, it waits, nothing sent
 *   5. ♊ GEMREVIEW2: the coordinator Lead switch: Claude by default; Gemini (J's press, saved by the Helper) sends each plan
 *      to a stand-in Gemini page with no Send each time, no API call; a key is refused; POLIO_LEAD=gemini; each plan a new
 *      chat; a long prompt keeps its answer shape; the repo map; Auto (Gemini only when Claude is out); ticked fixes to
 *      Claude; a 2 KB cut never splits an emoji; Review a branch prepares (never sends)
 *   6. the PC readers (pc/read.ts, pcguard/guard.ts) list programs by Get-Process, CIM only for new ones, and still see cmd and parent
 * Part B (a dev server): the 🍌 panel, Review closed by default, words, an SVG <img> data address, a sandbox="" iframe, no
 *   overlap at two widths; the Lead switch in Settings saves through the Helper.
 *
 *   node --import ../shared/pw-args.mjs tests/gemreview.mjs [http://localhost:3828]
 *
 * Covers: src/features/ext/reviewSafe.ts, helper/server/geminiGate.ts (fixLines), agents/nano.mjs (harness copy), helper/coordinator/askGemini.ts, helper/server/nanolink.ts, helper/server/ext.ts, src/features/ext/leadSwitch.ts, src/features/ext/NanoPanel.tsx, src/features/ext/NanoReview.tsx, helper/pc/read.ts, helper/pcguard/guard.ts
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer, request } from "node:http";
import { chromium } from "playwright-core";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { JSDOM } from "jsdom";
import createDOMPurify from "dompurify";

const BASE = process.argv[2]?.replace(/\/$/, "") ?? null;
const until = async (fn, ms = 20_000) => { const t = Date.now(); while (Date.now() - t < ms) { const v = await fn(); if (v) return v; await new Promise((r) => setTimeout(r, 200)); } return null; };
const results = [];
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const S = await import("../src/features/ext/reviewSafe.ts");
const purify = createDOMPurify(new JSDOM("").window);

// 1
const svg = S.safeSvg(`<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" onload="alert(1)"><script>alert(2)</script><a href="https://evil.example"><rect width="5" height="5" style="fill:url(https://evil.example/x)"/></a><image href="https://evil.example/p.png"/><circle r="3" fill="red"/></svg>`, purify);
check("1 svg kept, its circle drawn", !!svg && /<circle/.test(svg));
check("1 no script, handler, outside link or fetching style", !!svg && !/script|onload|evil\.example/i.test(svg), svg);
check("1 drawn only as a data address", S.svgDataUrl(svg ?? "").startsWith("data:image/svg+xml;charset=utf-8,"));
check("1 not an svg: refused", S.safeSvg("<div>hi</div>", purify) === null);

// 2
const html = S.safeHtml(`<!doctype html><html><head><meta http-equiv="refresh" content="0;url=https://evil.example"><link rel=stylesheet href="https://evil.example/a.css"><style>body{color:red}</style><script>fetch("https://evil.example")</script></head><body onload="x()"><h1>Map</h1><form action="https://evil.example"><input name=a></form><a href="https://evil.example">link</a><img src="https://evil.example/p.png"><img src="data:image/png;base64,AAAA"></body></html>`, purify);
check("2 the page keeps its words and inline style", !!html && /<h1>Map<\/h1>/.test(html) && /color:red/.test(html), html?.slice(0, 200));
check("2 nothing that runs, posts or calls home", !!html && !/<script|<form|<input|<link|refresh|onload|evil\.example/i.test(html), html);
check("2 the policy is the first thing in its head", !!html && /<head[^>]*><meta http-equiv="Content-Security-Policy" content="default-src 'none'/.test(html));
check("2 a data picture stays", !!html && /data:image\/png/.test(html));

// 3
const G = await import("../helper/server/geminiGate.ts").catch((e) => ({ err: e }));
if (G.fixLines) {
  const lines = G.fixLines("Intro words\n1. Fix the **upload** wait in attach\n- Strip drawings from the text\n* ok\nplain line\n" + Array.from({ length: 30 }, (_, i) => `- fix number ${i} here`).join("\n"));
  check("3 list lines only, bold marks gone, at most 20", lines.length === 20 && lines[0] === "Fix the upload wait in attach" && lines[1] === "Strip drawings from the text", JSON.stringify(lines.slice(0, 3)));
} else check("3 the gate loads", false, String(G.err).slice(0, 200));

// 4
const tool = join(process.cwd(), "..", "agents", "nano.mjs");
if (existsSync(tool)) {
  const root = mkdtempSync(join(tmpdir(), "gemreview-")), repo = join(root, "repo");
  const git = (...a) => spawnSync("git", ["-C", repo, ...a], { encoding: "utf8" });
  spawnSync("git", ["init", "-q", "-b", "main", repo]);
  git("config", "user.email", "t@t.t"); git("config", "user.name", "t");
  writeFileSync(join(repo, "a.ts"), "export const a = 1;\n"); git("add", "."); git("commit", "-qm", "base");
  git("switch", "-qc", "feature");
  writeFileSync(join(repo, "a.ts"), `export const a = 2; // ask someone@example.com, key sk-${"a".repeat(30)}, file C:\\Users\\Someone\\Downloads\\New folder\\x.txt\n`); git("commit", "-qam", "change");
  const r = spawnSync(process.execPath, [tool, "--review-diff", "feature", "--repo", repo, "--base", "main"], { env: { ...process.env, NANO_ROOT: root }, encoding: "utf8" });
  const id = r.stdout.trim(), waiting = join(root, "agents", "ext", "nano", "waiting", `nano--${id}.json`);
  const job = existsSync(waiting) ? JSON.parse(readFileSync(waiting, "utf8")) : null;
  const md = job ? readFileSync(job.files[0], "utf8") : "";
  check("4 prepared and says NOT sent", r.status === 0 && /NOT sent/.test(r.stderr) && !!job, r.stderr.slice(0, 200));
  check("4 the files and size are on the job", job?.review?.files?.[0] === "a.ts" && job.review.bytes > 0 && /1 files/.test(job.note));
  check("4 key, email and PC folder taken out", /export const a = 2/.test(md) && !/someone@|sk-a{10}|Users[\\/]Someone/.test(md), md.slice(0, 300));
  check("4 nothing went to Gemini: no jobs or runs", !existsSync(join(root, "agents", "ext", "nano", "runs.jsonl")) && !existsSync(join(root, "agents", "ext", "nano", "jobs")));
  const r2 = spawnSync(process.execPath, [tool, "--refresh", id], { env: { ...process.env, NANO_ROOT: root }, encoding: "utf8" });
  check("4 Refresh diff makes it again, same id, still waiting", r2.status === 0 && r2.stdout.trim() === id && readdirSync(join(root, "agents", "ext", "nano", "waiting")).includes(`nano--${id}.json`), r2.stderr.slice(0, 200));
  try { rmSync(root, { recursive: true, force: true }); } catch {}
} else console.log("  (skip 4: no harness agents/nano.mjs beside this checkout)");

// 5 ♊ GEMREVIEW2: Gemini as the coordinator's Lead, through a stand-in Gemini page and the real Helper server
const GEMINI = `<!doctype html><meta charset=utf-8><title>Gemini</title><body><div id=chat></div>
<rich-textarea><div class="ql-editor" contenteditable="true" role="textbox"></div></rich-textarea>
<button aria-label="Upload & tools">+</button><button class=send-button aria-label="Send message" disabled>send</button>
<script>
  const ed = document.querySelector(".ql-editor"), send = document.querySelector(".send-button");
  window.__heard = [];
  ed.addEventListener("input", () => { send.disabled = !ed.textContent.trim(); });
  send.addEventListener("click", () => {
    const words = ed.textContent; window.__heard.push(words); ed.textContent = ""; send.disabled = true;
    const r = document.createElement("model-response"); r.textContent = '{"lanes":[{"lane":"lead-test","files":["src/a.ts"]}]}'; document.getElementById("chat").append(r);
    const stop = document.createElement("button"); stop.setAttribute("aria-label", "Stop response"); document.body.append(stop);
    setTimeout(() => stop.remove(), 800);
  });
</script>`;
const gem = createServer((req, res) => { res.writeHead(200, { "content-type": "text/html" }); res.end(GEMINI); });
await new Promise((r) => gem.listen(0, "127.0.0.1", r));
const GURL = `http://127.0.0.1:${gem.address().port}/app`;
const browser = await chromium.launch();
const gctx = await browser.newContext();
const pleo = mkdtempSync(join(tmpdir(), "gemlead-"));
let gpage = null, opened = 0, h = null;
const openPage = async () => { opened++; gpage = await gctx.newPage(); await gpage.goto(GURL); return gpage; };
const ORIGIN = BASE ? new URL(BASE).origin : "https://polio-two.vercel.app";
function call(port, method, path, body, origin = ORIGIN) {
  return new Promise((resolve, reject) => {
    const data = body === undefined ? null : Buffer.from(JSON.stringify(body));
    const r = request({ host: "127.0.0.1", port, method, path, headers: { host: `127.0.0.1:${port}`, ...(origin ? { origin } : {}), ...(data ? { "content-type": "application/json", "content-length": String(data.length) } : {}) } }, (res) => {
      const parts = []; res.on("data", (c) => parts.push(c)); res.on("end", () => { const buf = Buffer.concat(parts); let j = null; try { j = JSON.parse(buf.toString("utf8")); } catch {} resolve({ status: res.statusCode, body: j, buf, type: res.headers["content-type"] }); });
    });
    r.on("error", reject); if (data) r.write(data); r.end();
  });
}
try {
  const Sv = await import("../helper/server/server.ts"), Pa = await import("../helper/server/pairing.ts"), A = await import("../helper/coordinator/askGemini.ts");
  mkdirSync(join(pleo, "handovers"), { recursive: true }); writeFileSync(join(pleo, "handovers", "lanes.json"), JSON.stringify({ lanes: [] }));
  h = await Sv.startHelperServer({ runner: { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) }, pairing: new Pa.Pairing({ show: () => {} }), port: 0, builderOrigin: ORIGIN,
    lanes: { file: join(pleo, "handovers", "lanes.json"), beats: join(pleo, "beats") },
    ext: { env: {}, home: join(pleo, "home"), jobsEveryMs: 200, nano: { openPage, url: GURL, env: {} } } });
  const lead = await call(h.port, "GET", "/ext/nano/lead");
  check("5 the Lead is Claude until J presses Gemini", lead.body?.lead === "claude" && lead.body.fromEnv === false, JSON.stringify(lead.body));
  const asked = [];
  const ask = A.leadAsk({ pleo, env: {}, claude: async (p) => (asked.push("claude"), "claude plan"), gemini: A.geminiAsk({ pleo, repo: process.cwd(), deps: { openPage, url: GURL, env: {} } }) });
  check("5 Claude plans by default; Gemini's page never opens", (await ask("plan this", { model: "m" })) === "claude plan" && opened === 0);
  check("5 another site cannot flip the switch", (await call(h.port, "POST", "/ext/nano/lead", { lead: "gemini" }, "https://evil.example")).status === 403);
  check("5 only claude, gemini or auto", (await call(h.port, "POST", "/ext/nano/lead", { lead: "gpt" })).status === 400);
  const on = await call(h.port, "POST", "/ext/nano/lead", { lead: "gemini" });
  check("5 J's press saves Gemini in the Helper's settings", on.body?.lead === "gemini" && JSON.parse(readFileSync(join(pleo, "agents", "ext", "nano", "settings.json"), "utf8")).lead === "gemini");
  const realFetch = globalThis.fetch; let fetched = 0; globalThis.fetch = (...a) => { fetched++; return realFetch(...a); };
  const plan = await ask("plan the review lanes", { model: "claude-opus" }).catch((e) => `ERR ${e.message}`);
  globalThis.fetch = realFetch;
  const heard = gpage ? await gpage.evaluate(() => window.__heard) : [];
  check("5 with the switch on, the plan goes to Gemini's page with no Send press, and its answer comes back", /"lead-test"/.test(plan) && asked.length === 1 && heard.length === 1, plan.slice(0, 120));
  check("5 the page heard the Lead words and the plan", /Polio Lead Coordinator/.test(heard[0] ?? "") && /plan the review lanes/.test(heard[0] ?? ""));
  check("5 no API: no key in its env, no web call from the Helper", fetched === 0);
  const P = await import("../helper/coordinator/lead.ts");
  check("5 lead.ts reads Gemini's answer as lanes", P.parseLead(plan)?.lanes?.[0]?.lane === "lead-test");
  const keyed = await ask(`use key sk-${"a".repeat(30)}`, { model: "m" }).then(() => "sent", (e) => e.message);
  check("5 a key-shaped plan is refused before it leaves", /key/.test(keyed) && (await gpage.evaluate(() => window.__heard.length)) === 1, keyed);
  await call(h.port, "POST", "/ext/nano/lead", { lead: "claude" });
  check("5 back to Claude: no restart needed", (await ask("again", { model: "m" })) === "claude plan");
  const envAsk = A.leadAsk({ pleo, env: { POLIO_LEAD: "gemini" }, claude: async () => "claude plan", gemini: async () => "gemini plan" });
  check("5 POLIO_LEAD=gemini leads with Gemini", (await envAsk("x", { model: "m" })) === "gemini plan");
  // ♊ GEMREVIEW2 (code review fixes and Auto)
  check("5 Gemini is shown the repo's folders (it cannot open files)", /You cannot open the repo's files/.test(heard[0] ?? "") && /src\/features\//.test(heard[0] ?? ""));
  await call(h.port, "POST", "/ext/nano/lead", { lead: "gemini" });
  const plan2 = await ask("plan a second thing", { model: "m" }).catch((e) => `ERR ${e.message}`);
  const leadRuns = readFileSync(join(pleo, "agents", "ext", "nano", "runs.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l)).filter((r) => r.from === "coordinator");
  check("5 each plan opens a new Gemini chat (never one long chat a deletion can break)", /"lead-test"/.test(plan2) && leadRuns.length === 2 && leadRuns.every((r) => r.fresh === true && !r.intoChat), JSON.stringify(leadRuns.map((r) => [r.fresh, r.intoChat])));
  const long = ["HEAD line", ...Array.from({ length: 4000 }, (_, i) => `- lane-${i} (claude/lane-${i}): src/features/x${i}/a.ts, src/features/x${i}/b.ts`), "Answer with JSON only, in this shape:", '{"lanes":[]}'].join("\n");
  const fit = A.fitPrompt(long, 30_000);
  check("5 a prompt too long for Gemini keeps its head and its answer shape, the list's middle is cut", fit.length <= 30_000 && fit.startsWith("HEAD line") && fit.endsWith('{"lanes":[]}') && /characters of the list cut/.test(fit), `${long.length} → ${fit.length}`);
  check("5 Auto is a saved choice", (await call(h.port, "POST", "/ext/nano/lead", { lead: "auto" })).body?.lead === "auto");
  const said = [];
  const autoAsk = (fail) => A.leadAsk({ pleo, env: {}, said: (l) => said.push(l), claude: async () => { if (fail) throw new Error(fail); return "claude plan"; }, gemini: async () => "gemini plan" });
  check("5 Auto: Claude plans while it can", (await autoAsk(null)("x", { model: "m" })) === "claude plan");
  check("5 Auto: Claude out of its limit → this plan goes to Gemini, and says so", (await autoAsk("the lead's call failed: Claude AI usage limit reached")("x", { model: "m" })) === "gemini plan" && /Gemini \(Lead: Auto\)/.test(said[0] ?? ""));
  check("5 Auto: any other Claude failure is not hidden by Gemini", /bad json/.test(await autoAsk("bad json from the lead")("x", { model: "m" }).catch((e) => e.message)));
  check("5 Auto: Claude's own Usage help is not a limit", !A.claudeOut(new Error("the lead's call ended with 1: Usage: claude [options] [command] [prompt]")) && A.claudeOut(new Error("Claude AI usage limit reached|1797")));
  const panelRuns = (await call(h.port, "GET", "/ext/nano")).body?.runs ?? [];
  check("5 Lead plans stay out of the 🍌 list and its chat picker", leadRuns.length === 2 && panelRuns.every((r) => r.from !== "coordinator"), `${panelRuns.length}`);
  const autoEnv = await call(h.port, "GET", "/ext/nano/lead");
  check("5 the Helper reports Auto", autoEnv.body?.lead === "auto");
  await call(h.port, "POST", "/ext/nano/lead", { lead: "claude" });
  // ♊ GEMREVIEW2: ticked fixes to Claude, and a branch review prepared from the Builder (never sent)
  {
    const G2 = await import("../helper/server/geminiGate.ts");
    const runsFile = join(pleo, "agents", "ext", "nano", "runs.jsonl");
    const rid = "rv-fix";
    writeFileSync(runsFile, readFileSync(runsFile, "utf8") + JSON.stringify({ id: rid, at: new Date().toISOString(), prompt: "review", picturesIn: [], fresh: true, from: "J", state: "done", pictures: [], text: "1. Wait for uploads before sending 😀\n2. Keep drawings out of the note\n3. Check the spinner is gone" }) + "\n");
    await call(h.port, "POST", "/ext/nano/fixes", { id: rid });
    check("5 Hand ticked to Claude refuses when nothing is ticked", (await call(h.port, "POST", "/ext/nano/fixes-to-claude", {})).status === 400);
    await call(h.port, "POST", "/ext/nano/tick", { n: 0, done: true }); await call(h.port, "POST", "/ext/nano/tick", { n: 2, done: true });
    const handed = await call(h.port, "POST", "/ext/nano/fixes-to-claude", {});
    const note = readFileSync(join(pleo, "handovers", "gemini-context.md"), "utf8");
    check("5 the ticked fixes (only those) go into Claude's note, marked as Gemini's lines", handed.body?.ok && /OUTSIDE WORDS/.test(note) && /1\. Wait for uploads/.test(note) && /2\. Check the spinner/.test(note) && !/Keep drawings out/.test(note), note.slice(0, 300));
    writeFileSync(runsFile, readFileSync(runsFile, "utf8") + JSON.stringify({ id: "rv-long", at: new Date().toISOString(), prompt: "review", picturesIn: [], fresh: true, from: "J", state: "done", pictures: [], text: "😀".repeat(1500) }) + "\n");
    await call(h.port, "POST", "/ext/nano/to-claude", { id: "rv-long" });
    const cut = readFileSync(join(pleo, "handovers", "gemini-context.md"), "utf8");
    check("5 the 2 KB cut never splits an emoji", Buffer.byteLength(cut) <= G2.CONTEXT_MAX && /cut to 2 KB/.test(cut) && !/\uFFFD/.test(cut) && !/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/.test(cut));
    const tool = join(process.cwd(), "..", "agents", "nano.mjs");
    if (existsSync(tool)) {
      mkdirSync(join(pleo, "agents"), { recursive: true }); writeFileSync(join(pleo, "agents", "nano.mjs"), readFileSync(tool));
      const repo = join(pleo, "work-revtest"), git = (...a) => spawnSync("git", ["-C", repo, ...a], { encoding: "utf8" });
      spawnSync("git", ["init", "-q", "-b", "main", repo]); git("config", "user.email", "t@t.t"); git("config", "user.name", "t");
      writeFileSync(join(repo, "a.ts"), "export const a = 1;\n"); git("add", "."); git("commit", "-qm", "base");
      git("switch", "-qc", "claude/revtest"); writeFileSync(join(repo, "a.ts"), "export const a = 2;\n"); git("commit", "-qam", "change");
      check("5 Review a branch refuses odd names", (await call(h.port, "POST", "/ext/nano/review", { branch: "../x", repo: "work-revtest" })).status === 400 && (await call(h.port, "POST", "/ext/nano/review", { branch: "claude/revtest", repo: "C:\\Windows" })).status === 400);
      const rv = await call(h.port, "POST", "/ext/nano/review", { branch: "claude/revtest", base: "main", repo: "work-revtest" });
      const heldNow = (await call(h.port, "GET", "/ext/nano")).body?.held ?? [];
      const job = heldNow.find((x) => x.review?.branch === "claude/revtest");
      check("5 Review a branch prepares it on J's waiting list, nothing sent", rv.body?.ok && !!job && /waits/.test(rv.body.says), JSON.stringify(rv.body).slice(0, 200));
    } else console.log("  (skip Review a branch: no harness agents/nano.mjs beside this checkout)");
  }
  const words = readFileSync("src/features/ext/leadSwitch.ts", "utf8");
  check("5 the switch's words say plainly every plan goes to Gemini, no Send each time", /every coordinator plan goes to Gemini in your Brave/.test(words) && /no Send each time/.test(words) && /default: "claude"/.test(words));
} catch (e) { check("part 5 ran", false, String(e?.stack ?? e).slice(0, 500)); }

// 6 ♊ GEMREVIEW2: the PC readers list programs by Get-Process with one cached snapshot (CIM only for programs not seen before)
if (process.platform === "win32") {
  try {
    const Rd = await import("../helper/pc/read.ts"), Gd = await import("../helper/pcguard/guard.ts");
    check("6 no whole Win32_Process list each look", !/Get-CimInstance Win32_Process -ErrorVariable bad \|/.test(readFileSync("helper/pc/read.ts", "utf8")) && !/Win32_Process -Filter \$f/.test(readFileSync("helper/pcguard/guard.ts", "utf8")));
    check("6 a raw control character in a command line no longer loses the whole look", Rd.parsePs('{"cmd":"a\u0001b"}'.replace("\\u0001", "\u0001")).cmd === "a b");
    const g = Gd.windowsReader();
    await g.read(); const t0 = Date.now(); const a = await g.read(); const ms = Date.now() - t0; g.close();
    const me = a?.procs.find((p) => p.pid === process.pid);
    check("6 the guard still sees this node with its parent, command line and path", !!me && me.ppid > 0 && /gemreview/.test(me.cmd ?? "") && /node\.exe$/i.test(me.path ?? ""), JSON.stringify(me)?.slice(0, 200));
    check("6 the guard's second look is quick (cached)", ms < 2500, `${ms} ms`);
    const r = Rd.procReader();
    await r.read(); const b = await r.read(); const self = r.pids()[0]; r.close();
    const mine = b.procs.find((p) => p.pid === process.pid);
    check("6 the PC page's list has every program, its own reader and this node with cmd and parent", b.procs.length > 20 && b.procs.some((p) => p.pid === self) && !!mine?.cmd && mine.ppid > 0 && mine.memBytes > 0, `${b.procs.length}`);
  } catch (e) { check("part 6 ran", false, String(e?.stack ?? e).slice(0, 300)); }
}

/* Part B (a dev server): the 🍌 panel's Review view, closed until pressed; text, an SVG as an <img>, a page in a sandbox. */
if (BASE && h) {
  const nanoDir = join(pleo, "agents", "ext", "nano"), code = join(nanoDir, "code");
  mkdirSync(code, { recursive: true });
  writeFileSync(join(code, "r1-1.svg"), `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" onload="alert(1)"><script>alert(2)</script><circle cx="20" cy="20" r="12" fill="orange"/></svg>`);
  writeFileSync(join(code, "r1-2.html"), `<!doctype html><html><head><script>top.location="https://evil.example"</script></head><body><h1>Plan page</h1></body></html>`);
  const run = { id: "r1", at: new Date().toISOString(), prompt: "review the gemreview branch", title: "Review: gemreview", picturesIn: [], fresh: true, from: "J", state: "done", pictures: [], text: "Looks fine.\n1. Wait for uploads before sending\n- Keep drawings out of the note",
    drawings: [{ lang: "svg", path: "agents/ext/nano/code/r1-1.svg", bytes: 160 }, { lang: "html", path: "agents/ext/nano/code/r1-2.html", bytes: 140 }], step: "Gemini answered in words and 2 drawings (open Review)", ms: 4000 };
  writeFileSync(join(nanoDir, "runs.jsonl"), JSON.stringify(run) + "\n");
  const { openBoard } = await import("./lib/board.mjs");
  const { panelBoxes, overlaps, describe, NANO_PANELS } = await import("./lib/no-overlap.mjs");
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
    await page.locator("[data-ext-nano-chip]").first().click();
    const panel = page.locator("[data-nano-panel]");
    check("B the 🍌 panel opens with the finished run", await panel.locator("[data-nano-run='done']").first().waitFor({ timeout: 25_000 }).then(() => true).catch(() => false));
    check("B the Review view is closed by default", (await page.locator("[data-nano-review]").count()) === 0);
    await panel.locator("[data-nano-review-open]").click();
    const review = page.locator("[data-nano-review='r1']");
    check("B Review opens beside the make column", await review.waitFor({ timeout: 10_000 }).then(() => true).catch(() => false));
    check("B Gemini's words show as text", /Wait for uploads before sending/.test(await review.locator("[data-nano-review-text]").innerText().catch(() => "")));
    const src = await review.locator("img[data-nano-svg]").getAttribute("src", { timeout: 15_000 }).catch(() => "");
    check("B the SVG is an <img> with a data address, nothing that runs", src.startsWith("data:image/svg+xml") && !/script|onload/i.test(decodeURIComponent(src)), src.slice(0, 80));
    const frame = review.locator("iframe[data-nano-html]");
    const sb = await frame.getAttribute("sandbox", { timeout: 15_000 }).catch(() => null), doc = (await frame.getAttribute("srcdoc").catch(() => "")) ?? "";
    check("B the page draws in an iframe with sandbox=\"\" and no script", sb === "" && /Plan page/.test(doc) && !/<script/i.test(doc), `${sb} ${doc.slice(0, 80)}`);
    rmSync(join(pleo, "handovers", "gemini-fixes.md"), { force: true }); rmSync(join(pleo, "handovers", "gemini-context.md"), { force: true });
    page.setDefaultTimeout(15_000);
    /* The board opens Home over everything when its workspace looks bare a few seconds (home/boardShows.ts#land): not this
       panel's doing, so it is kept out of these steps. */
    await page.addStyleTag({ content: "[data-home-layer]{display:none!important}" });
    let stepB = "Queue fixes";
    try {
    await review.locator("[data-nano-queue-fixes]").click();
    const fixRows = review.locator("[data-nano-fix]");
    await fixRows.first().waitFor({ timeout: 10_000 }).catch(() => null);
    stepB = "tick"; await fixRows.filter({ hasText: "Wait for uploads before sending" }).first().locator("input").click();
    stepB = "Hand ticked";
    await review.locator("[data-nano-ticked-to-claude]:not([disabled])").click({ timeout: 10_000 });
    const handedB = await until(async () => { try { return /Wait for uploads before sending/.test(readFileSync(join(pleo, "handovers", "gemini-context.md"), "utf8")) && /J ticked/.test(readFileSync(join(pleo, "handovers", "gemini-context.md"), "utf8")); } catch { return false; } }, 10_000);
    check("B Queue fixes, tick one, Hand ticked to Claude: it is in Claude's note", !!handedB);
    } catch (e) { check(`B the fixes steps (stuck at ${stepB})`, false, String(e.message).split("\n")[0]); }
    const form = panel.locator("[data-nano-review-branch]");
    await form.locator("[data-nano-review-branch-name]").fill("claude/some-branch");
    await form.locator("[data-nano-review-branch-go]").click();
    const saidB = await until(async () => { const t = await panel.locator("[data-nano-said]").innerText().catch(() => ""); return /Not prepared|prepared and waits/.test(t) ? t : null; }, 20_000);
    check("B Ask Gemini to review a branch answers in the panel (here: no checkout, so not prepared)", /Not prepared: no checkout work-editable-fix/.test(saidB ?? ""), saidB ?? "");
    for (const w of [1500, 1000]) {
      await page.setViewportSize({ width: w, height: 950 }); await page.waitForTimeout(400);
      /* Clicks scroll the panel's body under its head, which clips it (no pixels shared on screen); measure from the top. */
      await page.evaluate(() => { for (const el of document.querySelectorAll("[data-nano-main], [data-nano-review]")) { el.scrollTop = 0; if (el.parentElement) el.parentElement.scrollTop = 0; } });
      const bad = overlaps(await panelBoxes(page, NANO_PANELS));
      check(`B no overlap at ${w} px`, bad.length === 0, describe(bad));
    }
    if (process.env.GEMREVIEW_SHOT) await panel.screenshot({ path: process.env.GEMREVIEW_SHOT }).catch(() => null);
    await review.locator("[data-nano-review-close]").click();
    check("B × closes it again", (await page.locator("[data-nano-review]").count()) === 0);
    /* The Builder's settings drawer (Ctrl+, the top bar's Settings key). */
    await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded" });
    const row = page.locator("[data-setting='coordinator.lead']");
    for (let i = 0; i < 4 && !(await row.isVisible()); i++) { await page.waitForTimeout(2500); await page.keyboard.press("Control+Comma"); await row.waitFor({ timeout: 2500 }).catch(() => null); }
    check("B Settings has the Lead switch (Claude, Gemini, Auto) with its plain words", await row.waitFor({ timeout: 10_000 }).then(() => true).catch(() => false) && /no Send each time/.test(await row.innerText()) && (await row.getByText("Auto", { exact: true }).count()) > 0);
    await row.getByText("Gemini", { exact: true }).first().click({ timeout: 10_000 });
    const saved = await until(async () => { try { return JSON.parse(readFileSync(join(nanoDir, "settings.json"), "utf8")).lead === "gemini"; } catch { return false; } }, 10_000);
    check("B pressing Gemini saves it in the Helper", !!saved);
    check("B no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
    await ctx.close();
  } catch (e) { check("part B ran", false, String(e?.stack ?? e).slice(0, 600)); if (process.env.GEMREVIEW_SHOT) await browser.contexts().at(-1)?.pages()[0]?.screenshot({ path: process.env.GEMREVIEW_SHOT.replace(/\.png$/, "-fail.png") }).catch(() => null); }
}
await h?.close?.();
await browser.close();
gem.close();
try { rmSync(pleo, { recursive: true, force: true }); } catch {}

const bad = results.filter((x) => !x).length;
console.log(`\n${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);
