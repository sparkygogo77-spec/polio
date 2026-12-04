#!/usr/bin/env node
/**
 * 🛰 EXTPANEL (J, 1 Dec: "I want them to have their own coordinator panels you can interact with … watch them work in
 * real time or even create benchmark for them and of course customize it in the Builder"): Ergo and Gemini each get a
 * panel in the C-Panel, fed by the Helper's /ext doors over 🔌 EXTRUN's files (agents/ext/<agent>/…).
 *
 * Part 1 (no server): the Helper's doors on fixture files: state, log and frame as they change; J's line lands in
 * inbox.jsonl; a task file and the runner started; Stop; settings saved but never a key; the benchmark rows.
 * Part 2 (a dev server): the docked C-Panel's chips, a model's panel opened on a press, live as the files change,
 * a typed line landing in inbox.jsonl, the benchmark view.
 *
 *   node tests/extpanel.mjs                         part 1 only
 *   node tests/extpanel.mjs http://localhost:3336   both
 *
 * Red on base (helper/server/ext.ts and src/features/ext do not exist), green on claude/extpanel.
 * Covers: helper/server/ext.ts, helper/server/server.ts, src/features/ext/*, src/features/agents/AgentsManager.tsx
 */
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync, appendFileSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BASE = process.argv[2]?.replace(/\/$/, "") ?? null;
const ORIGIN = BASE ? new URL(BASE).origin : "https://polio-two.vercel.app";
const results = [];
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082", "hex");
const PNG2 = Buffer.concat([PNG, Buffer.from([0])]);

function call(port, method, path, { origin, body } = {}) {
  return new Promise((resolve, reject) => {
    const data = body === undefined ? null : Buffer.from(JSON.stringify(body));
    const r = request({ host: "127.0.0.1", port, method, path, headers: { host: `127.0.0.1:${port}`, ...(origin ? { origin } : {}), ...(data ? { "content-type": "application/json", "content-length": String(data.length) } : {}) } }, (res) => {
      const parts = []; res.on("data", (c) => parts.push(c)); res.on("end", () => { const buf = Buffer.concat(parts); let j = null; try { j = JSON.parse(buf.toString("utf8")); } catch {} resolve({ status: res.statusCode, body: j, buf, headers: res.headers }); });
    });
    r.on("error", reject); if (data) r.write(data); r.end();
  });
}

let E, Sv, Pa;
try { E = await import("../helper/server/ext.ts"); Sv = await import("../helper/server/server.ts"); Pa = await import("../helper/server/pairing.ts"); } catch (e) { check("helper/server/ext.ts loads", false, String(e.message).slice(0, 160)); }

const pleo = mkdtempSync(join(tmpdir(), "extpanel-"));
const ext = (a, f) => join(pleo, "agents", "ext", a, f);
const iso = (msAgo = 0) => new Date(Date.now() - msAgo).toISOString();
const status = (a, s) => writeFileSync(ext(a, "status.json"), JSON.stringify({ agent: a, model: a === "ergo" ? "amazon.ergo-v1:0" : "gemini-2.5-pro", state: "idle", task: null, step: 0, steps: 0, tokensIn: 0, tokensOut: 0, costUSD: 0, capUSD: 2, startedAt: null, updatedAt: iso(), lastFrame: null, lastMessage: "", blockedReason: null, ...s }));
const log = (a, kind, text, step = 1) => appendFileSync(ext(a, "log.jsonl"), JSON.stringify({ at: iso(), kind, text, step }) + "\n");
const frame = (a, buf) => { mkdirSync(join(pleo, "agents", "running", "render", a), { recursive: true }); writeFileSync(join(pleo, "agents", "running", "render", a, "latest.png"), buf); };
const spawned = [];
let h = null, port = 0;

try {
  mkdirSync(join(pleo, "handovers", "open", "extbench"), { recursive: true });
  writeFileSync(join(pleo, "handovers", "lanes.json"), JSON.stringify({ lanes: [] }));
  for (const a of ["ergo", "gemini", "claude"]) { mkdirSync(join(pleo, "agents", "ext", a), { recursive: true }); writeFileSync(ext(a, "log.jsonl"), ""); writeFileSync(ext(a, "inbox.jsonl"), ""); status(a, {}); }
  log("ergo", "msg", "start old-task.md"); log("ergo", "think", "old thinking from the last task");
  log("ergo", "msg", "start task-cube.md");
  log("ergo", "think", "A cube first, then bevel it. Saving to C:\\Users\\Josh\\Documents\\LanternLive\\ext\\ergo\\cube.blend");
  log("ergo", "tool", "blender_run: ok, 12 lines");
  status("ergo", { state: "working", task: "handovers/open/extbench/task-cube.md", step: 3, steps: 40, tokensIn: 12400, tokensOut: 3100, costUSD: 0.42, lastMessage: "Added a bevel" });
  frame("ergo", PNG);
  writeFileSync(join(pleo, "handovers", "open", "extbench", "task-cube.md"), "Model a shaded cube with a bevel.\n");
  writeFileSync(join(pleo, "agents", "ext-agent.mjs"), "// stand-in runner\n");
  writeFileSync(join(pleo, "handovers", "open", "extbench", "results.json"), JSON.stringify({ task: "handovers/open/extbench/task-cube.md", round: "extbench-1", runs: [
    { agent: "claude", model: "claude-opus-5-5", seconds: 312, costUSD: 1.1, steps: 18, faces: 2400, errors: 0, frames: ["agents/running/render/claude/step-018.png"] },
    { agent: "ergo", model: "amazon.ergo-v1:0", seconds: 205, costUSD: 0.42, steps: 24, faces: 1800, errors: 2, frames: ["agents/running/render/ergo/latest.png", "C:/Windows/win.ini"] },
    { agent: "gemini", model: "gemini-2.5-pro", seconds: 260, costUSD: 0.6, steps: 21, faces: 3100, errors: 1, frames: [] },
  ] }));

  if (E) {
    const env = { GEMINI_API_KEY: "x" };
    const home = join(pleo, "home");
    const r = E.readExt(pleo, env, home);
    const ergo = r.agents.find((a) => a.agent === "ergo"), gem = r.agents.find((a) => a.agent === "gemini");
    check("both outside models are listed, never the bench-only Claude", r.agents.map((a) => a.agent).join(",") === "ergo,gemini", r.agents.map((a) => a.agent).join(","));
    check("Ergo's state, task, step n of N, tokens and cost", ergo?.state === "working" && ergo.task === "task-cube.md" && ergo.step === 3 && ergo.steps === 40 && ergo.tokensIn === 12400 && ergo.costUSD === 0.42, JSON.stringify(ergo).slice(0, 200));
    check("its log runs from its last start, not the task before", ergo?.log.length === 3 && ergo.log[0].text.startsWith("start task-cube") && !ergo.log.some((l) => l.text.includes("old thinking")), String(ergo?.log.length));
    check("a path in the log is cut to its file name", ergo?.log[1].text.endsWith("cube.blend") && !ergo.log[1].text.includes("Users"), ergo?.log[1].text);
    check("key set / not set, never the key: Gemini set from its env, Ergo not", gem?.keySet === true && ergo?.keySet === false && !JSON.stringify(r).includes('"x"'));
    check("the briefs J can pick", r.briefs.includes("task-cube.md"), r.briefs.join(","));
    const b = E.readBench(pleo);
    check("the benchmark: three rows with time, cost, steps, faces, errors", b.rows.length === 3 && b.rows[1].seconds === 205 && b.rows[1].faces === 1800 && b.rows[1].errors === 2 && b.round === "extbench-1");
    check("a benchmark picture outside the render and bench folders is never offered", b.rows[1].pictures.join() === "agents/running/render/ergo/latest.png", b.rows[1].pictures.join());
  }

  if (Sv) {
    h = await Sv.startHelperServer({ runner: { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) }, pairing: new Pa.Pairing({ show: () => {} }), port: 0, builderOrigin: ORIGIN, lanes: { file: join(pleo, "handovers", "lanes.json"), beats: join(pleo, "beats") }, ext: { spawn: (script, args) => { spawned.push(args); return 4242; }, env: { GEMINI_API_KEY: "x", AWS_PROFILE: "x" }, home: join(pleo, "home") } });
    port = h.port ?? h.address?.().port;
    const g = await call(port, "GET", "/ext", { origin: ORIGIN });
    check("GET /ext answers the Builder", g.status === 200 && g.body?.agents?.length === 2 && g.headers["access-control-allow-origin"] === ORIGIN, String(g.status));
    check("any other origin is refused", (await call(port, "GET", "/ext", { origin: "https://evil.example" })).status === 403);
    const f = await call(port, "GET", "/ext/ergo/frame.png");
    check("its newest frame, for an <img>", f.status === 200 && f.headers["content-type"] === "image/png" && f.buf.equals(PNG));
    check("no frame is a 404; a path trick is refused", (await call(port, "GET", "/ext/gemini/frame.png")).status === 404 && (await call(port, "GET", "/ext/pic?p=..%2F..%2Fx.png")).status === 404);
    // live: the runner takes a step
    log("ergo", "frame", "agents/running/render/ergo/step-004.png", 4); status("ergo", { state: "working", step: 4, steps: 40, costUSD: 0.55 }); frame("ergo", PNG2);
    const g2 = await call(port, "GET", "/ext", { origin: ORIGIN });
    const e2 = g2.body?.agents?.find((a) => a.agent === "ergo");
    check("a step later the read moves: step 4, new cost, the frame line, a new frame version", e2?.step === 4 && e2.costUSD === 0.55 && e2.log.at(-1)?.kind === "frame" && e2.log.at(-1)?.text === "step-004.png" && e2.frameV >= g.body.agents[0].frameV);
    const say = await call(port, "POST", "/ext/ergo/say", { origin: ORIGIN, body: { text: "make the bevel wider" } });
    const inbox = readFileSync(ext("ergo", "inbox.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
    check("J's line lands in inbox.jsonl as one whole line {at, from, text}", say.status === 200 && inbox.length === 1 && inbox[0].from === "J" && inbox[0].text === "make the bevel wider" && !!Date.parse(inbox[0].at), JSON.stringify(inbox));
    check("a key typed into the chat line is refused, never written", (await call(port, "POST", "/ext/ergo/say", { origin: ORIGIN, body: { text: "use AKIAABCDEFGHIJKLMNOP" } })).status === 400 && !readFileSync(ext("ergo", "inbox.jsonl"), "utf8").includes("AKIA"));
    check("Start while it works is refused", (await call(port, "POST", "/ext/ergo/start", { origin: ORIGIN, body: { briefName: "task-cube.md" } })).status === 409);
    const st = await call(port, "POST", "/ext/gemini/start", { origin: ORIGIN, body: { briefName: "task-cube.md", capUSD: 1.5, steps: 30 } });
    const tasks = existsSync(ext("gemini", "tasks")) ? readdirSync(ext("gemini", "tasks")) : [];
    const task = tasks[0] ? readFileSync(join(ext("gemini", "tasks"), tasks[0]), "utf8") : "";
    check("Start writes the task file (cap, steps, brief) and starts the runner on it", st.status === 200 && st.body?.started === true && /^capUSD: 1\.5\nsteps: 30\n\nModel a shaded cube/.test(task) && spawned[0]?.[0] === "gemini" && spawned[0]?.[1].endsWith(tasks[0]), JSON.stringify(st.body));
    const sp = await call(port, "POST", "/ext/ergo/stop", { origin: ORIGIN, body: {} });
    check("Stop leaves stop.json for the runner", sp.status === 200 && existsSync(ext("ergo", "stop.json")));
    const se = await call(port, "POST", "/ext/gemini/settings", { origin: ORIGIN, body: { model: "gemini-2.5-flash", region: "us-east-2", capUSD: 3, steps: 50, systemPrompt: "You model low-poly creatures." } });
    const saved = JSON.parse(readFileSync(ext("gemini", "settings.json"), "utf8"));
    check("settings are saved on the PC", se.status === 200 && saved.model === "gemini-2.5-flash" && saved.capUSD === 3 && saved.systemPrompt.startsWith("You model"));
    check("a key in the settings is refused", (await call(port, "POST", "/ext/gemini/settings", { origin: ORIGIN, body: { systemPrompt: "key AIzaSyA1234567890abcdefghijklmnopqrstu" } })).status === 400);
    const bn = await call(port, "GET", "/ext/bench", { origin: ORIGIN });
    check("GET /ext/bench sends the rows", bn.status === 200 && bn.body?.rows?.length === 3);
  }

  /* ---------- Part 2: the panel in the Builder ---------- */
  if (BASE && h) {
    status("ergo", { state: "working", task: "handovers/open/extbench/task-cube.md", step: 4, steps: 40, tokensIn: 15000, tokensOut: 4000, costUSD: 0.55, lastMessage: "Bevelled" });
    try { rmSync(ext("ergo", "stop.json")); } catch {}
    const { chromium } = await import("playwright-core");
    const { openBoard } = await import("./lib/board.mjs");
    const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
    const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
    const errors = [];
    try {
      const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, reducedMotion: "reduce" });
      const cors = { "access-control-allow-origin": ORIGIN, vary: "Origin" };
      const FEED = { decisions: [], merges: [], checks: [], iterations: [], coordinators: [{ id: "c", name: "Coordinator", chats: [{ id: "local_00000056-0000-4000-8000-000000000000", name: "Coordinator 56", lane: "coordinator-56", code: "EXTS", emoji: "🛰", kind: "coordinator", state: "work", lastSeen: iso(60_000), turns: 1, note: "Steering.", messages: [{ at: iso(60_000), text: "On it." }] }] }] };
      await ctx.route("http://127.0.0.1:47821/**", async (r) => {
        const u = new URL(r.request().url()), method = r.request().method();
        if (u.pathname === "/ext" || u.pathname.startsWith("/ext/")) {
          if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
          const body = r.request().postData();
          const got = await call(port, method, u.pathname + u.search, { origin: r.request().headers().origin ?? (method === "GET" && !u.pathname.endsWith(".png") && u.pathname !== "/ext/pic" ? ORIGIN : undefined), body: body ? JSON.parse(body) : undefined });
          return r.fulfill({ status: got.status, headers: { ...cors, "content-type": got.headers["content-type"] ?? "application/json" }, body: got.buf });
        }
        const json = (b) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(b) });
        if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
        if (u.pathname === "/health") return json({ helper: true, paired: true });
        if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
        if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
        if (method === "POST") return json({ ok: true });
        return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><title>helper stub</title><body>helper" });
      });
      await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
      await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch {} });
      const page = await ctx.newPage();
      page.on("pageerror", (e) => errors.push(e.message));
      page.setDefaultTimeout(60_000);
      await openBoard(page, BASE, "solface");
      await page.locator("[data-agents-key]").click();
      const chips = await page.locator("[data-ext-chip]").first().waitFor({ timeout: 25_000 }).then(() => true).catch(() => false);
      /* 🏛 LIBRARY (J, 4 Dec): only a connected model (key and runner) has a chip. */
      check("the docked C-Panel shows a chip per outside model", chips && (await page.locator("[data-ext-chip]").count()) === 2, String(await page.locator("[data-ext-chip]").count()));
      await page.locator('[data-ext-chip="ergo"]').click();
      const panel = '[data-ext-panel="ergo"]';
      await page.locator(panel).waitFor({ timeout: 10_000 }).catch(() => {});
      const t = await page.locator(panel).innerText().catch(() => "");
      check("a press opens Ergo's panel: its name, state, task, step 4 of 40, tokens, cost", /Ergo/.test(t) && /working/.test(t) && /task-cube/.test(t) && /step 4 of 40/.test(t) && /15k in/.test(t) && /\$0\.55 of \$2\.00/.test(t), t.replace(/\s+/g, " ").slice(0, 220));
      const v1 = await page.locator(`${panel} [data-ext-frame]`).getAttribute("data-ext-frame").catch(() => "");
      const img = await page.locator(`${panel} [data-ext-frame] img`).evaluate((e) => e.complete && e.naturalWidth > 0).catch(() => false);
      check("its newest frame shows", !!v1 && img);
      // the runner takes a step
      await new Promise((r) => setTimeout(r, 1200));
      log("ergo", "tool", "render_preview: ok", 5); log("ergo", "frame", "agents/running/render/ergo/step-005.png", 5); frame("ergo", Buffer.concat([PNG2, Buffer.from([1])]));
      status("ergo", { state: "working", task: "handovers/open/extbench/task-cube.md", step: 5, steps: 40, tokensIn: 16000, tokensOut: 4200, costUSD: 0.61, lastMessage: "Rendered" });
      const moved = await page.waitForFunction(([p]) => /step 5 of 40/.test(document.querySelector(p)?.textContent ?? "") && /render_preview/.test(document.querySelector(`${p} [data-ext-log]`)?.textContent ?? ""), [panel], { timeout: 8000 }).then(() => true).catch(() => false);
      const v2 = await page.locator(`${panel} [data-ext-frame]`).getAttribute("data-ext-frame").catch(() => "");
      check("live: the step, the log and the frame move as the files change", moved && v2 !== v1, `${v1} → ${v2}`);
      await page.locator(`${panel} [data-ext-say-input]`).fill("make the tentacles longer");
      await page.locator(`${panel} [data-ext-say-input]`).press("Enter");
      const landed = await (async () => { for (let i = 0; i < 20; i++) { if (readFileSync(ext("ergo", "inbox.jsonl"), "utf8").includes("make the tentacles longer")) return true; await new Promise((r) => setTimeout(r, 250)); } return false; })();
      check("a typed line lands in Ergo's inbox.jsonl", landed);
      const mine = await page.waitForFunction(([p]) => [...document.querySelectorAll(`${p} [data-ext-log] li`)].some((l) => l.textContent?.includes("make the tentacles longer")), [panel], { timeout: 6000 }).then(() => true).catch(() => false);
      check("and shows in its stream as J's own line", mine);
      await page.locator(`${panel} [data-ext-gear]`).click();
      await page.locator(`${panel} [data-ext-size-pick="l"]`).click();
      await page.locator(`${panel} [data-ext-part="frame"]`).click();
      const lookNow = await page.evaluate(() => localStorage.getItem("polio.ext.look"));
      check("its look is J's: size and parts kept, the frame hidden on a press", (await page.locator(`${panel} [data-ext-frame]`).count()) === 0 && /"size":"l"/.test(lookNow ?? ""), lookNow ?? "");
      check("the panel says the key is set, never the key", (await page.locator(`${panel} [data-ext-key]`).getAttribute("data-ext-key")) === "set");
      await page.locator(`${panel} [data-ext-part="frame"]`).click();
      await page.screenshot({ path: process.env.EXTPANEL_SHOTS ? join(process.env.EXTPANEL_SHOTS, "extpanel-panel.png") : join(tmpdir(), "extpanel-panel.png") });
      await page.locator(`${panel} [data-ext-bench-open]`).click();
      const bench = await page.locator("[data-ext-bench-table]").waitFor({ timeout: 8000 }).then(() => true).catch(() => false);
      check("the benchmark view: Claude, Ergo and Gemini side by side, with verdict buttons", bench && (await page.locator("[data-ext-bench-row]").count()) === 3 && (await page.locator('[data-ext-verdict="ergo:Keep"]').count()) === 1);
      await page.screenshot({ path: process.env.EXTPANEL_SHOTS ? join(process.env.EXTPANEL_SHOTS, "extpanel-bench.png") : join(tmpdir(), "extpanel-bench.png") });
      /* A dev server compiling a chunk mid-load throws "Loading chunk … failed" and its HTML 404 as a bad token: not ours. */
      const ours = errors.filter((e) => !/Loading chunk|Invalid or unexpected token/.test(e));
      check("no page errors", ours.length === 0, ours.slice(0, 2).join(" | "));
    } finally { await browser.close(); }
  }
} finally {
  if (h) await (h.close?.() ?? h.stop?.());
  rmSync(pleo, { recursive: true, force: true });
}

const failed = results.filter((r) => !r).length;
console.log(`\n${failed ? `${failed} FAILED` : "all good"} — ${results.length - failed}/${results.length}`);
process.exit(failed ? 1 : 0);
