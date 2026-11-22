/**
 * 👁️ WATCH (J, 22 Nov): each row in the Builder says what kind of agent it is, its model, its tokens (each number
 * labelled) and how live it is; one press opens its newest steps; helpers and background jobs sit under their chat.
 *
 * A Pleo folder in temp: one coordinator, two chats on different models (one stepped 5 s ago, one 3 min ago), a
 * transcript for the first chat with one helper (a subagent file) and one background job (agents/running/).
 * Part 1, no browser: the words (type, tokens, model, "last step 5 s ago", "quiet for 3 min"); the Helper's read
 * sums each request once, reads only what was appended, lists the helper and the job, and lets no pid, path or
 * prompt out; GET /lanes/watch answers the Builder and refuses another site.
 * Part 2, the Builder (skipped without a URL): with a Helper that has no /lanes/watch (an older one) every row still
 * shows its type, model, context and last step, and the opened line says what stays unseen; with the route, tokens
 * spent, the helper and the job show; the newest steps open on a press and nothing is open before it.
 *
 *   node tests/agent-watch.mjs                                  # part 1 only
 *   node --import file:///C:/Users/that_/Downloads/Pleo-laptop/Pleo/shared/pw-args.mjs tests/agent-watch.mjs http://localhost:3132
 * Covers: helper/server/watch.ts, helper/server/server.ts (/lanes/watch), src/features/agents/watch/
 */
import { appendFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";

const results = [];
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const B = "https://polio-two.vercel.app";
const COORD = "local_c22", A = "local_alpha", Z = "local_beta";

const usageLine = (id, u, model = "claude-fable-5-2") => JSON.stringify({ type: "assistant", timestamp: new Date().toISOString(), message: { id, model, role: "assistant", content: [{ type: "text", text: "SECRET-TRANSCRIPT-WORDS" }], usage: u } }) + "\n";
const U1 = { input_tokens: 10, cache_creation_input_tokens: 1000, cache_read_input_tokens: 50_000, output_tokens: 200 };
const U2 = { input_tokens: 5, cache_creation_input_tokens: 500, cache_read_input_tokens: 60_000, output_tokens: 300 };

function writeLanes(dir, now = Date.now()) {
  const iso = (ms) => new Date(now - ms).toISOString();
  const chat = (id, code, more) => ({ id, name: code, code, emoji: "", lane: code.toLowerCase(), kind: "lane", runBy: COORD, state: "working", sentAt: iso(600_000), lastSeen: iso(600_000), note: "", ...more });
  const lanes = { updated: iso(0), decisions: 0, coordinators: [{ id: "c22", name: "Coordinator 22", chats: [
    { id: COORD, name: "Coordinator 22", code: "C22", kind: "coordinator", state: "working", model: "Fable 5.2 medium", effort: "medium", sentAt: iso(900_000), lastSeen: iso(40_000), contextTokens: 300_000, contextPct: 30, log: [{ at: iso(40_000), text: "Start lane ALPHA", kind: "run" }] },
    chat(A, "ALPHA", { model: "Fable 5.2 medium", effort: "medium", contextTokens: 164_463, contextPct: 16.4, steps: 74,
      log: [{ at: iso(65_000), text: "Read the brief", kind: "read" }, { at: iso(30_000), text: "Edit the slider", kind: "edit" }, { at: iso(5_000), text: "Run the type check", kind: "run" }] }),
    chat(Z, "BETA", { model: "Opus 5.5 medium", effort: "medium", contextTokens: 52_000, contextPct: 5.2, log: [{ at: iso(180_000), text: "Build the site", kind: "run" }] }),
  ] }] };
  writeFileSync(join(dir, "handovers", "lanes.json"), JSON.stringify(lanes, null, 1));
}

function makePleo() {
  const dir = mkdtempSync(join(tmpdir(), "pleo-watch-"));
  for (const d of [["handovers"], ["agents", "hooks", "sessions"], ["agents", "running"], ["projects", "C--Pleo", "sess-alpha", "subagents"]]) mkdirSync(join(dir, ...d), { recursive: true });
  writeLanes(dir);
  writeFileSync(join(dir, "agents", "hooks", "sessions", "sess-alpha.json"), JSON.stringify({ session_id: "sess-alpha", hostId: A, lastSeen: new Date().toISOString(), cwd: "C:\\Users\\secret\\Pleo" }));
  writeFileSync(join(dir, "agents", "hooks", "sessions", "sess-old.json"), JSON.stringify({ session_id: "sess-old", hostId: "local_old", lastSeen: "2026-01-01T00:00:00Z" }));
  const transcript = join(dir, "projects", "C--Pleo", "sess-alpha.jsonl");
  /* The same request written twice (a transcript holds one line per block of a message): counted once. */
  writeFileSync(transcript, usageLine("msg_1", U1) + usageLine("msg_1", U1) + JSON.stringify({ type: "user", message: { content: "hello" } }) + "\n" + usageLine("msg_2", U2));
  const sub = join(dir, "projects", "C--Pleo", "sess-alpha", "subagents");
  writeFileSync(join(sub, "agent-h1.jsonl"), JSON.stringify({ type: "user", message: { role: "user", content: "SECRET-PROMPT read C:\\Users\\secret" } }) + "\n" + usageLine("sub_1", { input_tokens: 2, cache_creation_input_tokens: 30_000, cache_read_input_tokens: 0, output_tokens: 150 }, "claude-opus-5-5"));
  writeFileSync(join(sub, "agent-h1.meta.json"), JSON.stringify({ agentType: "Explore", description: "Find the row component", model: "claude-opus-5-5", toolUseId: "toolu_secret" }));
  writeFileSync(join(dir, "agents", "running", "4242.json"), JSON.stringify({ pid: 4242, session: "alpha", session_id: "sess-alpha", purpose: "Builder copy for ALPHA at C:\\Users\\secret\\Pleo\\work-alpha", port: 3999, created: Date.now() - 90_000, log: "agents/running/3999.log" }));
  return { dir, lanesFile: join(dir, "handovers", "lanes.json"), transcript, projects: join(dir, "projects") };
}

function get(port, path, origin) {
  return new Promise((resolve, reject) => {
    const r = request({ host: "127.0.0.1", port, path, headers: { host: `127.0.0.1:${port}`, ...(origin ? { origin } : {}) } }, (res) => {
      const parts = []; res.on("data", (c) => parts.push(c)); res.on("end", () => { const t = Buffer.concat(parts).toString("utf8"); let j = null; try { j = JSON.parse(t); } catch {} resolve({ status: res.statusCode, headers: res.headers, body: j, text: t }); });
    });
    r.on("error", reject); r.end();
  });
}

async function startHelper(lanesFile, builderOrigin = B) {
  const Sv = await import("../helper/server/server.ts");
  const Pa = await import("../helper/server/pairing.ts");
  return Sv.startHelperServer({ runner: { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) }, pairing: new Pa.Pairing({ show: () => {} }), port: 0, builderOrigin, lanes: { file: lanesFile, beats: join(lanesFile, "..", "beats") } });
}

async function partOne() {
  console.log("Part 1: the words, and the Helper's watch read");
  const W = await import("../src/features/agents/watch/watch.ts");
  const now = Date.parse("2026-11-22T12:00:00Z");
  check("a coordinator row is a coordinator, a lane a chat", W.typeOf({ kind: "coordinator", name: "Coordinator 22" }) === "coordinator" && W.typeOf({ kind: "lane", name: "ALPHA" }) === "chat");
  check("every type has its word and one line on what it means", ["coordinator", "chat", "helper", "job"].every((t) => W.TYPE_WORD[t] && W.TYPE_MEANS[t].length > 20) && W.TYPE_WORD.job === "background job");
  check("tokens read short: 164k, 8.3M, 950", W.tokens(164_463) === "164k" && W.tokens(8_285_220) === "8.3M" && W.tokens(950) === "950", `${W.tokens(164_463)} ${W.tokens(8_285_220)} ${W.tokens(950)}`);
  check("a model id reads as a name; written words stay", W.modelWords("claude-opus-5-5") === "Opus 5.5" && W.modelWords("Fable 5.2 medium", "medium") === "Fable 5.2 medium" && W.modelWords("Opus 5.5", "medium") === "Opus 5.5 medium");
  check("a row written 5 s ago says so", W.liveWords(now - 5000, now, true).words === "last step 5 s ago", W.liveWords(now - 5000, now, true).words);
  const q = W.liveWords(now - 180_000, now, true);
  check("a working row written 3 min ago says quiet", q.words === "quiet for 3 min" && q.quiet, q.words);
  check("a row that isn't working is never quiet", W.liveWords(now - 180_000, now, false).words === "last step 3 min ago");
  check("the last step is the newest log line", W.lastStepAt({ lastSeen: new Date(now - 60_000).toISOString(), whole: { messages: [], log: [{ at: new Date(now - 5000).toISOString(), text: "x", kind: "run" }] } }) === now - 5000);

  const H = await import("../helper/server/watch.ts");
  const { dir, lanesFile, transcript, projects } = makePleo();
  process.env.POLIO_CLAUDE_PROJECTS = projects;
  const helper = await startHelper(lanesFile);
  try {
    const dirs = H.watchDirsFor(lanesFile);
    const r = H.readWatch(dirs);
    const a = r.chats[A];
    const one = 10 + 1000 + 50_000 + 200, two = 5 + 500 + 60_000 + 300;
    check("spent so far: each request once (fresh + cache written + cache read + written)", a?.spent?.total === one + two && a.spent.calls === 2 && a.spent.out === 500, JSON.stringify(a?.spent));
    appendFileSync(transcript, usageLine("msg_3", { input_tokens: 1, output_tokens: 99 }));
    const r2 = H.readWatch(dirs);
    check("a line appended while it runs is added, nothing counted twice", r2.chats[A].spent.total === one + two + 100 && r2.chats[A].spent.calls === 3, JSON.stringify(r2.chats[A].spent));
    const h = a?.helpers?.[0];
    check("the chat's helper: its words, kind, model and tokens so far", a?.helpers.length === 1 && h.what === "Find the row component" && h.type === "Explore" && h.model === "claude-opus-5-5" && h.tokens === 30_152 && h.finished === false, JSON.stringify(h));
    check("a chat not heard from in a day is not read", !("local_old" in r.chats));
    const j = r.jobs[0];
    check("the background job belongs to its chat, with its port", r.jobs.length === 1 && j.chat === A && j.port === 3999 && j.lane === "alpha", JSON.stringify(j));

    const g = await get(helper.port, "/lanes/watch", B);
    check("GET /lanes/watch answers the Builder", g.status === 200 && g.body?.ok === true && g.headers["access-control-allow-origin"] === B && g.body.chats[A]?.spent?.calls === 3, `${g.status}`);
    check("no pid, path, prompt or transcript words leave the PC", !/"pid"|:4242[,}]|secret|SECRET|\\\\|toolu_|\.jsonl|\.log/.test(g.text), g.text.slice(0, 200));
    check("the job's purpose keeps its words, the folder is cut", g.body.jobs[0].purpose === "Builder copy for ALPHA at …", g.body.jobs[0].purpose);
    const evil = await get(helper.port, "/lanes/watch", "https://evil.example");
    check("refused: another site's page", evil.status === 403, `${evil.status}`);
  } finally { await helper.close(); rmSync(dir, { recursive: true, force: true }); }
}

async function partTwo(BASE) {
  console.log("Part 2: the watch line on the chat rows");
  const { chromium } = await import("playwright-core");
  const { openBoard } = await import("./lib/board.mjs");
  const HELPER = "http://127.0.0.1:47821";
  const origin = new URL(BASE).origin;
  const { dir, lanesFile, projects } = makePleo();
  process.env.POLIO_CLAUDE_PROJECTS = projects;
  const helper = await startHelper(lanesFile, origin);
  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  const errors = [];
  let older = true, watchAsks = 0;
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    /* The Builder always asks 127.0.0.1:47821: hand each call to the Helper on its own port. While `older`, /lanes/watch is refused the way a Helper from before this change refuses it. */
    await ctx.route(`${HELPER}/**`, async (r) => {
      const u = new URL(r.request().url());
      if (u.pathname === "/lanes/watch") { watchAsks += 1; if (older) return r.abort("failed"); }
      try { await r.fulfill({ response: await r.fetch({ url: `http://127.0.0.1:${helper.port}${u.pathname}${u.search}`, headers: { ...r.request().headers(), host: `127.0.0.1:${helper.port}`, origin } }) }); }
      catch { await r.abort("connectionrefused"); }
    });
    await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: null }) }));
    await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.private", "off"); } catch {} });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(60_000);
    await openBoard(page, BASE, "solface");
    await page.locator("[data-agents-key]").waitFor({ timeout: 30_000 });
    await page.locator("[data-agents-key]").click();
    const row = (id) => page.locator(`[data-watch="${id}"]`).first();
    await row(A).waitFor({ timeout: 30_000 });
    const t0 = Date.now() - 1000;
    /* Fresh times, then one read of the feed (every 5 s): the row written 5 s ago is still seconds old when looked at. */
    writeLanes(dir);
    await page.waitForFunction((id) => /last step \d+ s ago/.test(document.querySelector(`[data-watch="${id}"] [data-watch-live]`)?.textContent ?? ""), A, { timeout: 45_000 }).catch(() => {});
    if (process.env.SHOT) await page.locator("[data-agents-left]").screenshot({ path: process.env.SHOT.replace(/\.png$/, "-older-helper.png") });

    const text = async (id, sel) => ((await row(id).locator(sel).first().textContent().catch(() => "")) ?? "").trim();
    check("a chat row says chat, with its drawn mark", (await row(A).getAttribute("data-watch-type")) === "chat" && (await text(A, "[data-watch-type-word]")) === "chat" && (await row(A).locator('svg[data-watch-mark="chat"]').count()) === 1);
    check("the coordinator's line says coordinator, with its own mark", (await row(COORD).getAttribute("data-watch-type")) === "coordinator" && (await row(COORD).locator('svg[data-watch-mark="coordinator"]').count()) === 1);
    check("each type's word carries one line on what it means", /its own session, does one job/.test((await row(A).locator("[data-watch-type-word]").first().getAttribute("title")) ?? ""));
    check("two chats, two models", (await text(A, "[data-watch-model]")) === "Fable 5.2 medium" && (await text(Z, "[data-watch-model]")) === "Opus 5.5 medium", `${await text(A, "[data-watch-model]")} / ${await text(Z, "[data-watch-model]")}`);
    check("tokens are labelled: context now 164k (16%)", (await text(A, "[data-watch-context]")) === "context now 164k (16%)", await text(A, "[data-watch-context]"));
    const liveA = await text(A, "[data-watch-live]"), liveZ = await text(Z, "[data-watch-live]");
    check("the row written 5 s ago says last step N s ago", /^last step \d+ s ago$/.test(liveA) && Number(/\d+/.exec(liveA)?.[0]) < 40, liveA);
    check("the row written 3 min ago says quiet, not an alarm", /^quiet for \d+ min$/.test(liveZ) && (await row(Z).locator("[data-watch-live]").getAttribute("data-quiet")) === "1", liveZ);
    check("nothing is open before a press", (await page.locator("[data-watch-lines]").count()) === 0);

    /* An older Helper: what needs no new route is there; the opened line says what stays unseen. */
    await page.waitForFunction(() => true, null, { timeout: 1000 });
    check("with an older Helper: no tokens spent, no helper or job rows, and no error", (await row(A).locator("[data-watch-spent]").count()) === 0 && (await page.locator("[data-watch-helper], [data-watch-job]").count()) === 0 && watchAsks > 0);
    await row(A).locator("[data-watch-press]").click();
    const lines = await row(A).locator("[data-watch-line]").allTextContents();
    check("a press opens its newest steps, newest first", lines.length === 3 && /Run the type check/.test(lines[0]) && /Read the brief/.test(lines[2]), lines.join(" | "));
    check("and what it is on now", /On now:\s*Run the type check/.test(await text(A, "[data-watch-on-now]")), await text(A, "[data-watch-on-now]"));
    check("it says thinking can't be shown, and promises none", /thinking is not saved/.test(await text(A, "[data-watch-thinking]")));
    check("it says what stays unseen until the Helper is updated", /Tokens spent, helpers and background jobs stay unseen/.test(await text(A, "[data-watch-old]")), await text(A, "[data-watch-old]"));

    /* The Helper with the route: within one slow read (15 s) the rest shows. */
    older = false;
    await row(A).locator("[data-watch-spent]").first().waitFor({ timeout: 25_000 }).catch(() => {});
    check("tokens spent so far, labelled", (await text(A, "[data-watch-spent]")) === "spent so far 112k", await text(A, "[data-watch-spent]"));
    const hl = row(A).locator("[data-watch-helper]").first();
    check("the helper is a small row under its chat: helper, its words, model, tokens", (await hl.count()) === 1 && /helper/.test((await hl.textContent()) ?? "") && /Find the row component/.test((await hl.textContent()) ?? "") && /Opus 5\.5/.test((await hl.textContent()) ?? "") && /spent so far 30k/.test((await hl.textContent()) ?? "") && (await hl.locator('svg[data-watch-mark="helper"]').count()) === 1, (await hl.textContent().catch(() => "")) ?? "");
    const jl = row(A).locator("[data-watch-job]").first();
    check("the background job is a small row under its chat, with its port and no tokens", (await jl.count()) === 1 && /background job/.test((await jl.textContent()) ?? "") && /port 3999/.test((await jl.textContent()) ?? "") && /no tokens/.test((await jl.textContent()) ?? "") && (await jl.locator('svg[data-watch-mark="job"]').count()) === 1, (await jl.textContent().catch(() => "")) ?? "");
    check("the other chat has no helper or job rows", (await row(Z).locator("[data-watch-helper], [data-watch-job]").count()) === 0);
    check("the unseen line is gone", (await row(A).locator("[data-watch-old]").count()) === 0);
    check("the watch read is the slow pace: no more than one ask every 15 s", watchAsks <= Math.ceil((Date.now() - t0) / 15_000) + 1, `${watchAsks} asks in ${Math.round((Date.now() - t0) / 1000)} s`);
    if (process.env.SHOT) await page.locator("[data-agents-left]").screenshot({ path: process.env.SHOT });
    check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
  } finally {
    await browser.close();
    await helper.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

await partOne();
const url = process.argv[2];
if (url) await partTwo(url.replace(/\/$/, ""));
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
