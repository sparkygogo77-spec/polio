#!/usr/bin/env node
/**
 * 🔌 GEMINIDOOR (J, 9 Dec: "i got google ai studio and access to neon can i use code to import it give me an apparatus
 * within the builder to import my agents or the helper"): the ＋ Models door. One check per job of the brief, through
 * the real Helper server with a fake key store and a fake Google (a local server answering the Generative Language API):
 *   1. key door: paste once, kept in the store, used at once (no restart), Test says works/doesn't, never echoed
 *   2. model list from the API: Neon and Hydrogen show, with their token limits
 *   3. a model turned on is an agent (GET /ext lists it, connected); J's line gets an answer in its panel; a chat's job
 *      file gets an answer file
 *   4. compare: one prompt, both answers side by side
 *   5. the rerun bench (C75, J's 9 Dec follow-up): our real picture, texture and Blender jobs through one model beside
 *      what we used before, with time and cost; the practice model with no key; a real run over $1 waits for a yes
 * Optional part 2 (a dev server): the ＋ Models chip opens the door in the docked C-Panel.
 *
 *   node tests/geminidoor.mjs                         part 1
 *   node tests/geminidoor.mjs http://localhost:3695   both
 *
 * Covers: helper/server/gemini.ts, helper/server/ext.ts, helper/server/server.ts, src/features/ext/GeminiDoor.tsx, ExtSlot.tsx
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer, request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BASE = process.argv[2]?.replace(/\/$/, "") ?? null;
const ORIGIN = BASE ? new URL(BASE).origin : "https://polio-two.vercel.app";
const results = [];
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082", "hex");
/** Fake keys, plainly not real ones. */
const KEY = `fake-door-key-${"a1".repeat(12)}`;
const WRONG = `fake-door-key-${"z9".repeat(12)}`;

function call(port, method, path, body) {
  return new Promise((resolve, reject) => {
    const data = body === undefined ? null : Buffer.from(JSON.stringify(body));
    const r = request({ host: "127.0.0.1", port, method, path, headers: { host: `127.0.0.1:${port}`, origin: ORIGIN, ...(data ? { "content-type": "application/json", "content-length": String(data.length) } : {}) } }, (res) => {
      const parts = []; res.on("data", (c) => parts.push(c)); res.on("end", () => { const text = Buffer.concat(parts).toString("utf8"); let j = null; try { j = JSON.parse(text); } catch {} resolve({ status: res.statusCode, body: j, text }); });
    });
    r.on("error", reject); if (data) r.write(data); r.end();
  });
}
const until = async (fn, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { const v = await fn(); if (v) return v; await new Promise((r) => setTimeout(r, 100)); } return null; };

/* A fake Google: the model list and generateContent, answering only to KEY. */
const google = { calls: [] };
const fake = createServer((req, res) => {
  const parts = []; req.on("data", (c) => parts.push(c));
  req.on("end", () => {
    const key = req.headers["x-goog-api-key"];
    google.calls.push({ url: req.url, key });
    const send = (s, j) => { res.writeHead(s, { "content-type": "application/json" }); res.end(JSON.stringify(j)); };
    if (key !== KEY) return send(400, { error: { code: 400, message: "API key not valid. Please pass a valid API key.", status: "INVALID_ARGUMENT", details: [{ reason: "API_KEY_INVALID" }] } });
    if (req.method === "GET" && req.url.startsWith("/v1beta/models")) return send(200, { models: [
      { name: "models/gemini-4-neon", displayName: "Gemini 4 Neon", description: "fast", inputTokenLimit: 1048576, outputTokenLimit: 65536, supportedGenerationMethods: ["generateContent", "countTokens"] },
      { name: "models/gemini-4-hydrogen", displayName: "Gemini 4 Hydrogen", description: "deep", inputTokenLimit: 2097152, outputTokenLimit: 131072, supportedGenerationMethods: ["generateContent"] },
      { name: "models/text-embedding-9", displayName: "Embedding 9", supportedGenerationMethods: ["embedContent"] },
    ] });
    const m = /^\/v1beta\/models\/([^:]+):generateContent$/.exec(req.url);
    if (req.method === "POST" && m) {
      const body = JSON.parse(Buffer.concat(parts).toString("utf8"));
      const last = body.contents.at(-1).parts[0].text;
      if (body.generationConfig?.responseModalities?.includes("IMAGE")) return send(200, { candidates: [{ content: { parts: [{ text: "here it is" }, { inlineData: { mimeType: "image/png", data: PNG.toString("base64") } }] } }], usageMetadata: { promptTokenCount: 20, candidatesTokenCount: 1290 } });
      return send(200, { candidates: [{ content: { parts: [{ text: `${decodeURIComponent(m[1])} says: ${last} (turns ${body.contents.length})` }] } }], usageMetadata: { promptTokenCount: 7, candidatesTokenCount: 5 } });
    }
    send(404, { error: { message: "no" } });
  });
});
await new Promise((r) => fake.listen(0, "127.0.0.1", r));
const apiBase = `http://127.0.0.1:${fake.address().port}`;

/* A fake key store: what Windows Credential Manager would hold. */
const keyKept = { value: null };
const store = { read: async () => keyKept.value, write: async (k) => { keyKept.value = k; return true; }, clear: async () => { keyKept.value = null; return true; } };

const pleo = mkdtempSync(join(tmpdir(), "geminidoor-"));
let h = null;
const spawned = [];
try {
  const Sv = await import("../helper/server/server.ts"), Pa = await import("../helper/server/pairing.ts");
  mkdirSync(join(pleo, "handovers"), { recursive: true }); mkdirSync(join(pleo, "agents", "ext"), { recursive: true });
  // what our chats left: TEXTUREPASS's texture asks, the Blender benchmark's brief and Claude's take, the runner script
  mkdirSync(join(pleo, "handovers", "open", "research"), { recursive: true }); mkdirSync(join(pleo, "handovers", "open", "extbench", "claude"), { recursive: true });
  writeFileSync(join(pleo, "handovers", "open", "research", "genq-texturepass.json"), JSON.stringify({ lane: "TEXTUREPASS", asks: [
    { id: "t1", kind: "picture", prompt: "Mammoth fur: dense shaggy guard hair; seamless tileable square texture", models: ["black-forest-labs/flux-2-pro"], n: 4 },
    { id: "t2", kind: "picture", prompt: "Mammoth tusk ivory: creamy; seamless tileable square texture", models: ["black-forest-labs/flux-2-pro"], n: 4 }] }));
  writeFileSync(join(pleo, "handovers", "open", "extbench", "task-sphere.md"), "# Small test: one shaded object\nMake one sphere.");
  writeFileSync(join(pleo, "handovers", "open", "extbench", "claude", "step-009.png"), PNG);
  writeFileSync(join(pleo, "handovers", "open", "extbench", "results.json"), JSON.stringify({ results: [{ agent: "claude", model: "claude-opus-5-5 (subagent)", task: "handovers/open/extbench/task-sphere.md", seconds: 120, costUSD: 0, frames: ["handovers/open/extbench/claude/step-009.png"] }] }));
  writeFileSync(join(pleo, "agents", "ext-agent.mjs"), "// stand-in runner");
  writeFileSync(join(pleo, "handovers", "lanes.json"), JSON.stringify({ lanes: [] }));
  h = await Sv.startHelperServer({ runner: { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) }, pairing: new Pa.Pairing({ show: () => {} }), port: 0, builderOrigin: ORIGIN,
    lanes: { file: join(pleo, "handovers", "lanes.json"), beats: join(pleo, "beats") }, ext: { env: {}, home: join(pleo, "home"), door: { store, apiBase }, jobsEveryMs: 200, spawn: (script, args, cwd, env) => { spawned.push({ args, hasKey: env?.GEMINI_API_KEY === KEY }); return 4242; } } });
  const p = h.port;

  // 1. the key door
  let r = await call(p, "GET", "/ext/door");
  check("1 door answers: no key yet", r.status === 200 && r.body?.keySet === false, r.text.slice(0, 120));
  r = await call(p, "POST", "/ext/door/key", { key: WRONG });
  check("1 a wrong key is tested, not saved, and says why", r.body?.works === false && keyKept.value === null && /not valid/.test(r.body?.says ?? ""), r.body?.says);
  r = await call(p, "POST", "/ext/door/key", { key: KEY });
  check("1 the right key: works, kept in the store, used at once", r.body?.works === true && r.body?.saved === true && keyKept.value === KEY && r.body?.keySet === true && r.body?.keyFrom === "store", r.body?.says);
  check("1 the key is never echoed back", !r.text.includes(KEY) && !(await call(p, "GET", "/ext/door")).text.includes(KEY) && !(await call(p, "GET", "/ext")).text.includes(KEY));
  r = await call(p, "POST", "/ext/door/test", {});
  check("1 Test says works", r.body?.works === true && /Works/.test(r.body?.says ?? ""), r.body?.says);
  r = await call(p, "POST", "/ext/door/key", { key: "not a key!" });
  check("1 a non-key is refused before Google", r.status === 400);

  // 2. the model list
  r = await call(p, "GET", "/ext/door/models");
  const names = (r.body?.models ?? []).map((m) => m.name);
  const neon = (r.body?.models ?? []).find((m) => m.model === "gemini-4-neon");
  check("2 the list from the API shows Neon and Hydrogen", r.body?.ok && names.includes("Gemini 4 Neon") && names.includes("Gemini 4 Hydrogen"), names.join(", "));
  check("2 with each model's limits", neon?.inputTokenLimit === 1048576 && neon?.outputTokenLimit === 65536 && neon?.methods.includes("generateContent"));

  // 3. a model as an agent
  r = await call(p, "POST", "/ext/door/on", { model: "gemini-4-neon", on: true, name: "Gemini 4 Neon", inputTokenLimit: 1048576, outputTokenLimit: 65536 });
  const agent = r.body?.agent;
  check("3 turned on: an agent named for it", r.body?.ok && agent === "gemini-4-neon" && existsSync(join(pleo, "agents", "ext", agent, "status.json")), JSON.stringify(r.body?.agents));
  r = await call(p, "GET", "/ext");
  const a = (r.body?.agents ?? []).find((x) => x.agent === agent);
  check("3 its chip and panel: listed, connected (key set, no runner needed), its name", a && a.keySet && a.runner && a.name === "Gemini 4 Neon" && a.model === "gemini-4-neon", JSON.stringify(a && { keySet: a.keySet, runner: a.runner, name: a.name }));
  r = await call(p, "POST", `/ext/${agent}/say`, { text: "hello neon" });
  check("3 J's line in its panel is taken", r.body?.ok && r.body?.answering === true, r.text.slice(0, 120));
  const answered = await until(async () => { const j = (await call(p, "GET", "/ext")).body; const x = j?.agents?.find((y) => y.agent === agent); return x?.log?.some((l) => /gemini-4-neon says: hello neon/.test(l.text)) && x.state === "idle" ? x : null; });
  check("3 the answer lands in its panel's log, tokens counted", !!answered && answered.tokensIn === 7 && answered.tokensOut === 5, answered ? "" : "no answer in the log");
  /* 🧳 GEMPACK: a chat's job waits for J's press (tests/gempack.mjs); press Send as he would. */
  const pressSend = async (id) => { const x = await until(async () => (await call(p, "GET", "/ext/nano")).body?.held?.find((y) => y.id === id), 15_000); return call(p, "POST", "/ext/nano/send", { id, rev: x?.rev }); };
  mkdirSync(join(pleo, "agents", "ext", agent, "jobs"), { recursive: true });
  writeFileSync(join(pleo, "agents", "ext", agent, "jobs", "job-1.json"), JSON.stringify({ prompt: "write one line", from: "PANEQ" }));
  await pressSend(`${agent}--job-1`);
  const ans = await until(() => { try { return JSON.parse(readFileSync(join(pleo, "agents", "ext", agent, "jobs", "job-1.answer.json"), "utf8")); } catch { return null; } });
  check("3 a chat's job file round-trips: the answer file (with the talk so far)", ans?.ok && /gemini-4-neon says: write one line/.test(ans.text) && /turns 3/.test(ans.text), JSON.stringify(ans));
  r = await call(p, "GET", "/ext");
  check("3 the chat's job shows in its panel too", r.body?.agents?.find((x) => x.agent === agent)?.log?.some((l) => /^PANEQ: write one line/.test(l.text)));
  check("3 Google got the key only in its header, never in a URL", google.calls.length > 0 && google.calls.every((c) => !c.url.includes(KEY)));

  // 4. compare
  r = await call(p, "POST", "/ext/door/compare", { models: ["gemini-4-neon", "gemini-4-hydrogen"], prompt: "draw a lantern" });
  const both = r.body?.answers ?? [];
  check("4 compare: both answers side by side", both.length === 2 && /gemini-4-neon says: draw a lantern/.test(both[0]?.text) && /gemini-4-hydrogen says: draw a lantern/.test(both[1]?.text), JSON.stringify(both.map((x) => x.text ?? x.error)));
  r = await call(p, "POST", "/ext/door/compare", { models: ["gemini-4-neon"], prompt: "x" });
  check("4 compare wants two", r.status === 400);

  // 5. the rerun bench
  r = await call(p, "GET", "/ext/door/bench");
  const jobs = r.body?.jobs ?? [];
  check("5 the bench's jobs are ours: 2 textures, a picture, a Blender brief", jobs.filter((j) => j.kind === "texture").length === 2 && jobs.some((j) => j.kind === "image") && jobs.some((j) => j.kind === "modelling" && j.before.model.startsWith("claude") && j.before.seconds === 120 && /step-009/.test(j.before.picture)), jobs.map((j) => `${j.kind}:${j.title}`).join(" | "));
  r = await call(p, "POST", "/ext/door/bench", { model: "practice" });
  const prac = r.body?.run;
  check("5 practice run: no money, a picture per picture job, the mock runner models the brief", prac?.practice && prac.rows.length === 4 && prac.rows.filter((x) => x.job.kind !== "modelling").every((x) => x.now.state === "done" && x.now.costUSD === 0 && x.now.picture) && spawned.some((s) => s.args[0] === "mock"), JSON.stringify(prac?.rows?.map((x) => x.now.state)));
  const pic = prac?.rows?.[0]?.now?.picture;
  const picOk = pic ? await call(p, "GET", `/ext/pic?p=${encodeURIComponent(pic)}`) : null;
  check("5 its pictures are served to the Builder", picOk?.status === 200, String(picOk?.status));
  // the mock runner finishes: the modelling row fills in
  const mockTask = prac?.rows?.find((x) => x.job.kind === "modelling")?.now?.task;
  mkdirSync(join(pleo, "agents", "running", "render", "mock"), { recursive: true }); writeFileSync(join(pleo, "agents", "running", "render", "mock", "step-004.png"), PNG);
  writeFileSync(join(pleo, "agents", "ext", "mock", "status.json"), JSON.stringify({ agent: "mock", state: "done", task: `agents/ext/mock/tasks/${mockTask}`, seconds: 42, costUSD: 0, lastFrame: "agents/running/render/mock/step-004.png", lastMessage: "finished: a sphere" }));
  r = await call(p, "GET", "/ext/door/bench");
  const mrow = r.body?.runs?.[0]?.rows?.find((x) => x.job.kind === "modelling");
  check("5 the Blender row fills in from the runner: time, cost, its frame", mrow?.now?.state === "done" && mrow.now.seconds === 42 && /step-004/.test(mrow.now.picture ?? ""), JSON.stringify(mrow?.now));
  r = await call(p, "POST", "/ext/door/bench", { model: "gemini-4-neon" });
  check("5 a real run over $1 waits for J's yes", r.body?.needsYes === true && r.body?.estimateUSD > 1 && !google.calls.some((c) => /generateContent/.test(c.url) && c.at === "bench"), r.body?.says);
  const before = google.calls.length;
  r = await call(p, "POST", "/ext/door/bench", { model: "gemini-4-neon", yes: true });
  const real = r.body?.run;
  const tex = real?.rows?.find((x) => x.job.kind === "texture");
  check("5 with his yes: Gemini's pictures beside the before ones, time and cost each", tex?.now?.state === "done" && tex.now.picture && tex.now.costUSD > 0 && tex.now.seconds !== null && tex.job.before.model === "black-forest-labs/flux-2-pro" && tex.job.before.costUSD === 0.03 && google.calls.length - before === 3, JSON.stringify(tex?.now));
  const g = spawned.find((s) => s.args[0] === "gemini");
  check("5 Blender modelling goes to Gemini's runner with the picked model and the door's key", g?.hasKey && JSON.parse(readFileSync(join(pleo, "agents", "ext", "gemini", "settings.json"), "utf8")).model === "gemini-4-neon");
  r = await call(p, "POST", "/ext/door/bench", { model: "gemini-4-neon", jobs: [jobs.find((j) => j.kind === "texture").id] });
  check("5 a small real run (under $1) goes without asking", r.body?.ok && r.body.run.rows.length === 1);

  // turning off, forgetting
  r = await call(p, "POST", "/ext/door/on", { model: "gemini-4-neon", on: false });
  check("off: it leaves the door's list", r.body?.ok && !r.body.agents.length);
  r = await call(p, "POST", "/ext/door/forget", {});
  check("forget: the store is empty, no key", r.body?.keySet === false && keyKept.value === null);
} catch (e) { check("part 1 ran", false, String(e?.stack ?? e).slice(0, 300)); }

/* Part 2: the Builder (docked C-Panel), its /ext calls sent to the test Helper above (fake Google behind it). */
if (BASE && h) {
  const { chromium } = await import("playwright-core");
  const { openBoard } = await import("./lib/board.mjs");
  const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
  const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
  try {
    // part 1 ended with the key forgotten: J starts with no key, as he does now
    const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, reducedMotion: "reduce" });
    const cors = { "access-control-allow-origin": ORIGIN, vary: "Origin" };
    const FEED = { decisions: [], merges: [], checks: [], iterations: [], coordinators: [] };
    await ctx.route("http://127.0.0.1:47821/**", async (r) => {
      const u = new URL(r.request().url()), method = r.request().method();
      const json = (b) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(b) });
      if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
      if (u.pathname === "/ext" || u.pathname.startsWith("/ext/")) {
        const body = r.request().postData();
        const got = await call(h.port, method, u.pathname + u.search, body ? JSON.parse(body) : undefined);
        return r.fulfill({ status: got.status, headers: { ...cors, "content-type": "application/json" }, body: got.text });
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
    const chip = page.locator("[data-ext-door-chip]").first();
    const chipShown = await chip.waitFor({ timeout: 25_000 }).then(() => true).catch(() => false);
    check("B the ＋ Models chip shows beside the docked C-Panel", chipShown);
    if (chipShown) {
      await chip.click();
      const getKey = await page.locator("[data-door-getkey] a[href='https://aistudio.google.com/apikey']").waitFor({ timeout: 10_000 }).then(() => true).catch(() => false);
      check("B no key yet: the door says where to get one", getKey && (await page.locator("[data-door-key='unset']").count()) === 1);
      await page.locator("[data-door-bench-run]").click();
      const practiced = await page.locator("[data-door-bench-row][data-door-bench-state='done'] img").first().waitFor({ timeout: 15_000 }).then(() => true).catch(() => false);
      check("B practice rerun with no key: rows with before beside practice, pictures shown", practiced && (await page.locator("[data-door-bench-row]").count()) === 4);
      await page.locator("[data-door-key-input]").fill(KEY);
      await page.locator("[data-door-key-save]").click();
      await page.locator("[data-door-model='gemini-4-hydrogen']").waitFor({ timeout: 10_000 }).catch(() => {});
      check("B the key typed in the door works at once", keyKept.value === KEY && /Works/.test(await page.locator("[data-door-said]").innerText().catch(() => "")));
      check("B the door says key set and lists Neon and Hydrogen", (await page.locator("[data-door-key='store']").count()) === 1 && (await page.locator("[data-door-model='gemini-4-neon']").count()) === 1 && (await page.locator("[data-door-model='gemini-4-hydrogen']").count()) === 1);
      check("B the key field is a password field and empty", (await page.locator("[data-door-key-input]").getAttribute("type")) === "password" && (await page.locator("[data-door-key-input]").inputValue()) === "");
      await page.locator("[data-door-agent='gemini-4-neon']").click();
      const tile = await page.locator("[data-ext-chip='gemini-4-neon']").waitFor({ timeout: 15_000 }).then(() => true).catch(() => false);
      check("B Agent turns Neon into a chip beside the panel", tile);
      await page.locator("[data-door-pick='gemini-4-neon']").check(); await page.locator("[data-door-pick='gemini-4-hydrogen']").check();
      await page.locator("[data-door-prompt]").fill("name a lantern"); await page.locator("[data-door-run]").click();
      await page.locator("[data-door-answers='2']").waitFor({ timeout: 10_000 }).catch(() => {});
      const texts = await page.locator("[data-door-answer]").allInnerTexts();
      check("B compare shows both answers side by side", texts.length === 2 && /neon says: name a lantern/.test(texts[0]) && /hydrogen says: name a lantern/.test(texts[1]), texts.map((t) => t.slice(0, 60)).join(" | "));
      if (tile) {
        await page.locator("[data-ext-chip='gemini-4-neon']").click();
        const panel = page.locator("[data-ext-panel='gemini-4-neon']");
        await panel.locator("[data-ext-say-input]").fill("hello from the panel");
        await panel.locator("[data-ext-say-input]").press("Enter");
        const got = await panel.locator("[data-ext-line]", { hasText: "gemini-4-neon says: hello from the panel" }).first().waitFor({ timeout: 20_000 }).then(() => true).catch(() => false);
        check("B its panel: a line typed there gets Neon's answer in the log", got);
      }
      // 🧱 J's 6 Dec rule: every panel its own pixels. The door opens on the stage over the board, beside the C-Panel.
      await page.locator("[data-ext-door-chip]").first().click(); // the door again (the panel took the stage)
      await page.locator("[data-gemini-door]").waitFor({ timeout: 8000 }).catch(() => {});
      const { panelBoxes, overlaps, describe } = await import("./lib/no-overlap.mjs");
      for (const w of [1500, 1100]) {
        await page.setViewportSize({ width: w, height: 950 }); await page.waitForTimeout(400);
        const bad = overlaps(await panelBoxes(page, [["C-Panel", "[data-agents-left]"], ["model chips", "[data-ext-dock]"], ["model door", "[data-gemini-door]"]]));
        check(`B at ${w}px the door, the chips and the C-Panel don't overlap`, !bad.length, describe(bad));
      }
    }
    check("B no page errors", !errors.length, errors.slice(0, 2).join(" | "));
  } catch (e) { check("part 2 ran", false, String(e?.message ?? e).slice(0, 200)); } finally { await browser.close(); }
}
await h?.close(); fake.close();

rmSync(pleo, { recursive: true, force: true });
const bad = results.filter((x) => !x).length;
console.log(`\n${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);
