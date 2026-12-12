/**
 * 🛑 RUNSTOP (J, 9 Dec: "sort by most recent, put all idle chats at the bottom, make sure stopping is instantaneous and
 * the active and busy chats are protected and accurately indcated for so i can clear all the ones making my pc
 * unbearable to use"). No browser. Fake chat programs (working, waiting, idle, finished, a coordinator) and:
 *   1. The Builder's order and words: working first, then idle, then finished, most recent first in each; a working
 *      chat and a coordinator are kept with "working: stop it from its chat"; "Stop all N idle · frees X"; an old
 *      Helper's old list says how old it is and shows no "stops within a minute".
 *   2. The Helper's live list: each chat's state read now from its status file, not the file's hours-old one; a chat
 *      that ended or that J just stopped is gone at once.
 *   3. The Helper's Stop: {pids} stops every idle one together, refuses working chats and coordinators, and a real
 *      process tree (a node parent with a node child) is gone in under 2 s.
 *   4. Through the Helper's HTTP door with a stand-in guard: GET is live, POST {pids} stops, the next GET lacks them.
 *
 *   node tests/runstop.mjs
 * Covers: helper/server/chatsNow.ts, helper/server/server.ts (/lanes/chats), helper/pcguard/guard.ts (liveChats,
 * forget), src/features/agents/running/running.ts
 */
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";

const results = [];
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const B = "https://polio-two.vercel.app";
const R = await import("../src/features/agents/running/running.ts");
const C = await import("../helper/server/chatsNow.ts");

const NOW = Date.parse("2026-12-09T04:00:00Z");
const min = (m) => NOW - m * 60_000;
const WORK = 5001, WAIT = 5002, IDLE_NEW = 5003, IDLE_OLD = 5004, DONE = 5005, COORD = 5006, ENDED = 5007;
const chat = (pid, status, idle, name, chatId, mb = 300) => ({ pid, chat: chatId, name, status, idleMin: idle, mb, running: [], stopsAt: min(-1), since: min(idle) });
const who = (id) => ({
  "w": { emoji: "🔧", code: "WORK", name: "", colour: "#0f0" },
  "done": { emoji: "🟡", code: "GOLDTEXT", name: "", colour: "#0f0", done: true },
  "c": { emoji: "🧭", code: "C76", name: "", colour: "#0f0", coord: true },
}[id] ?? null);

/* ------------------------------------------------------------------ 1 */
console.log("Part 1: the Builder's order, protection and words");
{
  const chats = [
    chat(IDLE_OLD, "idle", 134, "❓ PANEQ2", "a", 268),
    chat(DONE, "idle", 120, "🟡 GOLDTEXT", "done", 312),
    chat(WORK, "busy", 0, "🔧 WORK", "w", 343),
    chat(COORD, "idle", 29, "🧭 Coordinator 74 (Opus)", "c", 348),
    chat(IDLE_NEW, "idle", 22, "🕸 CHATGRAPH", "b", 316),
    { ...chat(WAIT, "waiting", 0, "⏱ WAITS", "x", 327), since: min(1) },
  ];
  chats.find((c) => c.pid === WORK).since = min(3);
  const now = R.readRunning({ now: NOW, stale: false, live: true, watcher: "on", chats: chats.map((c) => ({ ...c, stopsAt: new Date(c.stopsAt).toISOString(), since: new Date(c.since).toISOString() })), servers: [{ pid: 6001, port: 3700, owner: IDLE_NEW, mb: 2048, parts: 3 }] });
  const g = R.groupRunning(now);
  const order = R.orderChats(g.chats, who, NOW).map((x) => x.chat.pid);
  check("working chats first, most recent first (waiting 1 min ago, then busy 3 min ago)", order[0] === WAIT && order[1] === WORK, order.join(","));
  check("then idle by most recent step (22 min, 29 min, 134 min)", order[2] === IDLE_NEW && order[3] === COORD && order[4] === IDLE_OLD, order.join(","));
  check("a finished chat at the very bottom", order[5] === DONE, order.join(","));
  const byPid = (p) => g.chats.find((x) => x.chat.pid === p).chat;
  check("a busy chat is kept: \"working: stop it from its chat\"", R.keptWords(R.keptWhy(byPid(WORK), who("w"))) === "working: stop it from its chat");
  check("a waiting chat is kept too", R.keptWhy(byPid(WAIT), null) === "working");
  check("a coordinator is kept even while idle (by the board, and by its 🧭 name alone)", R.keptWhy(byPid(COORD), who("c")) === "coordinator" && R.keptWhy(byPid(COORD), null) === "coordinator");
  check("an idle lane chat may be stopped", R.keptWhy(byPid(IDLE_OLD), null) === null);
  check("states said plainly", R.stateNow(byPid(WORK), null) === "working now" && R.stateNow(byPid(WAIT), null) === "waiting for you" && R.stateNow(byPid(IDLE_OLD), null) === "idle 2 h" && R.stateNow(byPid(DONE), who("done")) === "finished · idle 2 h");
  check("a finished chat: \"still using 312 MB\"", R.memNow(312, who("done"), byPid(DONE)) === "still using 312 MB");
  const all = R.idleToStop(g.chats, who);
  check("Stop all idle takes the two idle chats with nothing running, not the one with a test server up (📊 USAGELINES), the working ones or the coordinator", all.pids.sort().join(",") === [IDLE_OLD, DONE].sort().join(","), all.pids.join(","));
  check("and says what it frees", R.stopAllWords(all.pids.length, all.mb) === "Stop all 2 idle · frees 580 MB", R.stopAllWords(all.pids.length, all.mb));
  const old = R.readRunning({ now: NOW, stale: true, updated: new Date(min(90)).toISOString(), watcher: "started", chats: [], servers: [] });
  check("an old Helper's 90-minute-old list says so", R.staleWords(old) === "This list is 1 h old: run Update Polio Helper for a live one. Stop still works.", R.staleWords(old));
  check("a live list says nothing about age", R.staleWords(now) === "");
}

/* ------------------------------------------------------------------ 2 */
console.log("Part 2: the Helper's live list");
{
  const base = { ok: true, now: NOW, updated: new Date(min(90)).toISOString(), stale: false, watcher: "on", idleLimitMin: 5, idleWithWorkLimitMin: 5,
    chats: [
      { pid: WORK, chat: "w", name: "🔧 WORK", status: "idle", idleMin: 50, mb: 343, running: ["bash.exe"], startedAt: null, stopsAt: new Date(min(1)).toISOString() },
      { pid: ENDED, chat: "e", name: "ended", status: "idle", idleMin: 50, mb: 300, running: [], startedAt: null, stopsAt: null },
      { pid: IDLE_OLD, chat: "a", name: "❓ PANEQ2", status: "idle", idleMin: 1, mb: 268, running: [], startedAt: null, stopsAt: null },
    ],
    servers: [{ pid: 6001, port: 3700, ageMin: 3, orphan: false, mb: 2048, parts: 3, owner: IDLE_OLD, session: null, inUse: false, unusedMin: 1, keep: false, stopsAt: null }] };
  const sessions = [
    { pid: WORK, chat: "w", name: "🔧 WORK", status: "busy", since: min(0) },
    { pid: ENDED, chat: "e", name: "ended", status: "idle", since: min(50) },
    { pid: IDLE_OLD, chat: "a", name: "❓ PANEQ2", status: "idle", since: min(134) },
    { pid: COORD, chat: "c", name: "🧭 Coordinator 76", status: "busy", since: min(0) },
  ];
  const live = C.freshen(base, { sessions, alive: new Set([WORK, IDLE_OLD, COORD]), gone: new Set() }, NOW);
  const row = (p) => live.chats.find((c) => c.pid === p);
  check("a chat the file called idle is busy now", row(WORK)?.status === "busy" && row(WORK).idleMin === 0);
  check("idle minutes come from its own status time (134, not the file's 1)", row(IDLE_OLD)?.idleMin === 134, String(row(IDLE_OLD)?.idleMin));
  check("a chat whose program ended is gone", !row(ENDED));
  check("a new chat the file has not seen yet shows, marked coordinator", row(COORD)?.coord === true);
  check("no chat row promises a stop time", live.chats.every((c) => c.stopsAt === null));
  check("memory stays from the last look", row(WORK)?.mb === 343);
  const after = C.freshen(base, { sessions, alive: new Set([WORK, IDLE_OLD, COORD]), gone: new Set([IDLE_OLD]) }, NOW);
  check("a chat J just stopped is gone at once, with its test server", !after.chats.some((c) => c.pid === IDLE_OLD) && !after.servers.length);
}

/* ------------------------------------------------------------------ 3 */
console.log("Part 3: the Helper's Stop");
const CLAUDE = { name: "claude.exe", path: "C:\\Users\\J\\AppData\\Roaming\\Claude\\claude-code\\2.1.0\\claude.exe", cmd: "claude.exe" };
{
  const list = { chats: [
    { pid: IDLE_NEW, chat: "b", name: "🕸 CHATGRAPH", status: "idle", idleMin: 22, mb: 316, running: [], startedAt: null, stopsAt: null },
    { pid: IDLE_OLD, chat: "a", name: "❓ PANEQ2", status: "idle", idleMin: 134, mb: 268, running: [], startedAt: null, stopsAt: null },
    { pid: WORK, chat: "w", name: "🔧 WORK", status: "busy", idleMin: 0, mb: 343, running: [], startedAt: null, stopsAt: null },
    { pid: COORD, chat: "c", name: "🧭 Coordinator 74 (Opus)", status: "idle", idleMin: 29, mb: 348, running: [], startedAt: null, stopsAt: null },
  ], servers: [] };
  const stopped = [], forgot = [];
  let looks = 0;
  const deps = { look: async () => { looks++; return CLAUDE; }, lookMany: async (pids) => { looks++; return new Map(pids.map((p) => [p, CLAUDE])); }, stop: async (pid) => { await new Promise((r) => setTimeout(r, 300)); stopped.push(pid); return true; } };
  const dir = mkdtempSync(join(tmpdir(), "pleo-runstop-"));
  const lanesFile = join(dir, "handovers", "lanes.json");
  const t0 = Date.now();
  const r = await C.stopProgram(lanesFile, { pids: [IDLE_NEW, IDLE_OLD, WORK, COORD] }, deps, list, (p) => forgot.push(p));
  const ms = Date.now() - t0;
  const res = (p) => r.results?.find((x) => x.pid === p);
  check("Stop all idle stops both idle chats", r.ok && r.stopped === 2 && stopped.sort().join(",") === [IDLE_NEW, IDLE_OLD].sort().join(","), JSON.stringify(r));
  check("together, in one look: two stops of 300 ms take well under 2 s", ms < 1000 && looks === 1, `${ms} ms, ${looks} looks`);
  check("a busy chat is refused: \"working: stop it from its chat\"", res(WORK)?.ok === false && res(WORK).status === 409 && res(WORK).error === "working: stop it from its chat");
  check("a coordinator is refused", res(COORD)?.ok === false && /coordinator/.test(res(COORD).error));
  check("the guard is told at once, so the list drops them", forgot.sort().join(",") === [IDLE_NEW, IDLE_OLD].sort().join(","));
  const one = await C.stopProgram(lanesFile, { pid: WORK }, deps, list);
  check("one Stop on a busy chat is refused as well", one.ok === false && one.status === 409);
  rmSync(dir, { recursive: true, force: true });

  if (process.platform === "win32") {
    /* A real tree: a node parent that starts a node child; both sleep. Looked at as a chat program (the stand-in), stopped for real. */
    const parent = spawn(process.execPath, ["-e", "require('child_process').spawn(process.execPath,['-e','setInterval(()=>{},1e3)'],{stdio:'ignore'});setInterval(()=>{},1e3)"], { stdio: "ignore", windowsHide: true });
    await new Promise((r) => setTimeout(r, 1500));
    const kids = await new Promise((done) => { const p = spawn("powershell.exe", ["-NoProfile", "-Command", `(Get-CimInstance Win32_Process -Filter "ParentProcessId=${parent.pid}").ProcessId`], { windowsHide: true }); let o = ""; p.stdout.on("data", (d) => (o += d)); p.on("close", () => done(o.split(/\s+/).map(Number).filter(Boolean))); });
    const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
    const realList = { chats: [{ pid: parent.pid, chat: "t", name: "a test chat", status: "idle", idleMin: 3, mb: 40, running: [], startedAt: null, stopsAt: null }], servers: [] };
    const t1 = Date.now();
    const s = await C.stopProgram(join(tmpdir(), "no-pleo", "handovers", "lanes.json"), { pids: [parent.pid] }, { ...C.REAL_STOP, look: async () => CLAUDE, lookMany: async (pids) => new Map(pids.map((p) => [p, CLAUDE])), working: async () => new Set() }, realList);
    let gone = false;
    while (Date.now() - t1 < 2000) { if (!alive(parent.pid) && kids.every((k) => !alive(k))) { gone = true; break; } await new Promise((r) => setTimeout(r, 50)); }
    const took = Date.now() - t1;
    check("a real process tree (parent and child) is gone in under 2 s", s.ok && s.stopped === 1 && kids.length >= 1 && gone, `${took} ms, child ${kids.join(",")}`);
    if (!gone) { try { process.kill(parent.pid); } catch {} for (const k of kids) { try { process.kill(k); } catch {} } }
  }
}

/* ------------------------------------------------------------------ 4 */
console.log("Part 4: through the Helper's door, with a stand-in guard");
{
  const dir = mkdtempSync(join(tmpdir(), "pleo-runstop-"));
  mkdirSync(join(dir, "handovers"), { recursive: true });
  mkdirSync(join(dir, "agents", "running"), { recursive: true });
  const lanesFile = join(dir, "handovers", "lanes.json");
  writeFileSync(lanesFile, JSON.stringify({ updated: new Date().toISOString(), coordinators: [] }));
  const t = Date.now();
  writeFileSync(join(dir, "agents", "running", "chats-now.json"), JSON.stringify({ updated: new Date(t).toISOString(), chats: [
    { pid: IDLE_OLD, chat: "a", name: "❓ PANEQ2", status: "idle", idleMin: 1, mb: 268, running: [], stopsAt: null },
    { pid: WORK, chat: "w", name: "🔧 WORK", status: "idle", idleMin: 9, mb: 343, running: [], stopsAt: null },
  ], servers: [] }));
  const gone = new Set();
  const guard = {
    check: () => "on", view: () => ({ freeMb: 9000, totalMb: 32000, floorMb: 3072, paused: false, queue: { slots: 3, used: 0, waiting: [] }, stopped: [] }), queue: {},
    liveChats: () => ({ sessions: [{ pid: IDLE_OLD, chat: "a", name: "❓ PANEQ2", status: "idle", since: t - 134 * 60_000 }, { pid: WORK, chat: "w", name: "🔧 WORK", status: "busy", since: t }], alive: new Set([IDLE_OLD, WORK]), gone: new Set(gone) }),
    forget: (pid) => gone.add(pid),
  };
  const stopped = [];
  const Sv = await import("../helper/server/server.ts");
  const Pa = await import("../helper/server/pairing.ts");
  const helper = await Sv.startHelperServer({ runner: { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) }, pairing: new Pa.Pairing({ show: () => {} }), port: 0, builderOrigin: B, lanes: { file: lanesFile, beats: join(dir, "beats") }, guard, chats: { stopper: { look: async () => CLAUDE, lookMany: async (p) => new Map(p.map((x) => [x, CLAUDE])), stop: async (pid) => { stopped.push(pid); return true; } } } });
  const call = (method, path, body) => new Promise((resolve, reject) => {
    const data = body === undefined ? null : JSON.stringify(body);
    const r = request({ host: "127.0.0.1", port: helper.port, path, method, headers: { host: `127.0.0.1:${helper.port}`, origin: B, ...(data ? { "content-type": "application/json", "content-length": Buffer.byteLength(data) } : {}) } }, (res) => {
      const parts = []; res.on("data", (c) => parts.push(c)); res.on("end", () => { let j = null; try { j = JSON.parse(Buffer.concat(parts).toString("utf8")); } catch {} resolve({ status: res.statusCode, body: j }); });
    });
    r.on("error", reject); if (data) r.write(data); r.end();
  });
  try {
    const g1 = await call("GET", "/lanes/chats");
    const w = g1.body?.chats?.find((c) => c.pid === WORK), i = g1.body?.chats?.find((c) => c.pid === IDLE_OLD);
    check("GET is live: the busy chat says busy, the idle one 134 min", g1.body?.live === true && w?.status === "busy" && i?.idleMin === 134, JSON.stringify(g1.body?.chats));
    const s = await call("POST", "/lanes/chats/stop", { pids: [IDLE_OLD, WORK] });
    check("POST {pids} stops the idle one and keeps the busy one", s.status === 200 && s.body?.stopped === 1 && stopped.join(",") === String(IDLE_OLD), JSON.stringify(s.body));
    const g2 = await call("GET", "/lanes/chats");
    check("the very next GET no longer lists it", !g2.body?.chats?.some((c) => c.pid === IDLE_OLD) && g2.body?.chats?.some((c) => c.pid === WORK));
  } finally { await helper.close(); rmSync(dir, { recursive: true, force: true }); }
}

/* ------------------------------------------------------------------ 5: the panel, with a Builder URL (node tests/runstop.mjs http://localhost:3700) */
if (process.argv[2]) {
  console.log("Part 5: the panel in the Builder, with a list like J's");
  const BASE = process.argv[2].replace(/\/$/, ""), origin = new URL(BASE).origin;
  const dir = mkdtempSync(join(tmpdir(), "pleo-runstop-"));
  mkdirSync(join(dir, "handovers"), { recursive: true });
  mkdirSync(join(dir, "agents", "running"), { recursive: true });
  const lanesFile = join(dir, "handovers", "lanes.json");
  /* the board: coordinator 76's column, GOLDTEXT finished on it (so it sits at the very bottom) */
  const lc = (id, state, name, code, emoji) => ({ id, name, code, emoji, state, sentAt: "2026-12-09T01:00:00Z", lastSeen: "2026-12-09T02:00:00Z", note: "", runBy: "c7012" });
  writeFileSync(lanesFile, JSON.stringify({ updated: new Date().toISOString(), decisions: 0, coordinators: [{ id: "c76", name: "Coordinator 76", chats: [
    { ...lc("c7012", "working", "Coordinator 76", "C76", "🧭"), kind: "coordinator", runBy: undefined }, lc("c7007", "done", "GOLDTEXT", "GOLDTEXT", "🟡"), lc("c7001", "working", "ICONROUND", "ICONROUND", "🔣"),
  ] }] }));
  const t = Date.now();
  const rows = [
    [7001, "busy", 0, "🔣 ICONROUND: new kit-icon symbols", 343], [7002, "idle", 134, "❓ PANEQ2: questions open where", 268], [7003, "idle", 23, "🧱 FALPATINA: fal's tiling", 344],
    [7004, "busy", 2, "🎥 THIRDVIEW: over-the-shoulder", 347], [7005, "idle", 90, "📈 TOKENRISE: chats climb", 298], [7006, "idle", 29, "🧭 Coordinator 74 (Opus): your day-to-day coordinator", 348],
    [7007, "idle", 120, "🟡 GOLDTEXT: gold lines", 312], [7008, "busy", 1, "🧊 CUBEQ: C-Panel cube", 356], [7009, "idle", 22, "🕸 CHATGRAPH: who woke which chat", 316],
    [7010, "waiting", 0, "🚦 HELPERLINE: builds take turns", 358], [7011, "idle", 119, "🛡 PCGUARD: Helper keeps your PC usable", 319], [7012, "busy", 0, "🧭 Coordinator 76 (Opus)", 351],
  ];
  writeFileSync(join(dir, "agents", "running", "chats-now.json"), JSON.stringify({ updated: new Date(t).toISOString(), chats: rows.map(([pid, , , name, mb]) => ({ pid, chat: `c${pid}`, name, status: "idle", idleMin: 0, mb, running: [], stopsAt: null })), servers: [{ pid: 7101, port: 3696, ageMin: 40, orphan: false, mb: 3796, parts: 5, owner: 7005, session: "TOKENRISE", inUse: false, unusedMin: 3, keep: false, stopsAt: new Date(t + 2 * 60_000).toISOString() }] }));
  const gone = new Set(), stopped = [];
  const guard = {
    check: () => "on", view: () => ({ freeMb: 6100, totalMb: 32600, floorMb: 3072, paused: false, queue: { slots: 3, used: 1, waiting: [] }, stopped: [] }), queue: {},
    liveChats: () => ({ sessions: rows.map(([pid, status, idle, name]) => ({ pid, chat: `c${pid}`, name, status, since: t - idle * 60_000 - (status === "idle" ? 0 : (pid % 7) * 60_000) })), alive: new Set(rows.map((r) => r[0])), gone: new Set(gone) }),
    forget: (pid) => gone.add(pid),
  };
  const Sv = await import("../helper/server/server.ts");
  const Pa = await import("../helper/server/pairing.ts");
  const helper = await Sv.startHelperServer({ runner: { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) }, pairing: new Pa.Pairing({ show: () => {} }), port: 0, builderOrigin: origin, lanes: { file: lanesFile, beats: join(dir, "beats") }, guard, chats: { stopper: { look: async () => CLAUDE, lookMany: async (p) => new Map(p.map((x) => [x, CLAUDE])), stop: async (pid) => { stopped.push(pid); return true; } } } });
  const { chromium } = await import("playwright-core");
  const { openBoard } = await import("./lib/board.mjs");
  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  const errors = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: "reduce" });
    await ctx.route("http://127.0.0.1:47821/**", async (r) => {
      const u = new URL(r.request().url());
      try { await r.fulfill({ response: await r.fetch({ url: `http://127.0.0.1:${helper.port}${u.pathname}${u.search}`, headers: { ...r.request().headers(), host: `127.0.0.1:${helper.port}`, origin } }) }); }
      catch { await r.abort("connectionrefused"); }
    });
    await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: null }) }));
    await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.private", "off"); } catch {} });
    await ctx.addInitScript(() => {
      const real = navigator.permissions.query.bind(navigator.permissions);
      navigator.permissions.query = (d) => (d?.name === "loopback-network" ? Promise.resolve({ state: "granted", addEventListener() {}, removeEventListener() {} }) : real(d));
    });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(60_000); page.setDefaultNavigationTimeout(300_000); // the first dev compile of the Builder takes minutes on a busy PC
    await openBoard(page, BASE, "solface");
    const box = page.locator("[data-running-on-pc]").first();
    /* a press before the page wakes does nothing: press again until the Agents area shows */
    await page.locator("[data-agents-key]").first().waitFor({ timeout: 180_000 });
    for (let i = 0; i < 3 && !(await box.count()); i++) { await page.locator("[data-agents-key]").first().click(); await box.waitFor({ timeout: 15_000 }).catch(() => {}); }
    if (!(await box.count()) && process.env.SHOT) await page.screenshot({ path: process.env.SHOT.replace(/\.png$/, "-nokey.png") });
    await page.waitForFunction(() => document.querySelector("[data-running-on-pc]")?.getAttribute("data-running-can") === "yes", null, { timeout: 30_000 }).catch(() => {});
    /* docked, the head's controls start folded: open them, or the key is there but hidden */
    if (!(await box.locator("[data-running-key]").isVisible())) await page.locator("[data-head-controls-key]").first().click();
    await box.locator("[data-running-key]").click();
    const list = page.locator("[data-running-list]");
    await list.waitFor({ timeout: 10_000 });
    const order = await list.locator("[data-running-row=chat]").evaluateAll((els) => els.map((e) => [Number(e.getAttribute("data-running-pid")), e.getAttribute("data-running-rank"), e.getAttribute("data-running-kept")]));
    const ranks = order.map((o) => o[1]).join("");
    check("the panel: working first, idle after, finished last, never mixed", /^0+1+2$/.test(ranks), ranks);
    check("idle most recent first: 22 min at the top of idle, 134 min last, finished GOLDTEXT at the very bottom", order.find((o) => o[1] === "1")?.[0] === 7009 && order.at(-2)?.[0] === 7002 && order.at(-1)?.[0] === 7007, order.map((o) => o[0]).join(","));
    check("every working chat and both coordinators wear a greyed Stop", order.filter((o) => (o[1] === "0" && o[0] !== 7005) || o[0] === 7006 || o[0] === 7012).every((o) => o[2]) && (await list.locator("[data-running-stop][data-running-kept='1']:not([disabled])").count()) === 0);
    const all = list.locator("[data-running-stop-all]");
    check("Stop all idle at the top: the 5 with nothing running, what it frees", (await all.getAttribute("data-running-stop-all")) === "5" && /^Stop all 5 idle · frees 1\.\d GB$/.test((await all.textContent()) ?? ""), await all.textContent());
    if (process.env.SHOT) await list.screenshot({ path: process.env.SHOT });
    const t2 = Date.now();
    await all.click();
    await page.waitForFunction(() => document.querySelectorAll("[data-running-row=chat][data-running-rank='1']").length === 1, null, { timeout: 2000 }).catch(() => {});
    const left = await list.locator("[data-running-row=chat][data-running-rank='1']").evaluateAll((els) => els.map((e) => e.getAttribute("data-running-pid")));
    check("pressed: the idle rows go at once, the idle coordinator stays", left.join(",") === "7006", `${Date.now() - t2} ms, left ${left.join(",")}`);
    await new Promise((r) => setTimeout(r, 600));
    check("the Helper was asked for exactly those five", stopped.sort().join(",") === "7002,7003,7007,7009,7011", stopped.join(","));
    check("the chat with a test server up stays, with its server", (await list.locator("[data-running-pid='7101']").count()) === 1 && (await list.locator("[data-running-pid='7005'][data-running-rank='0']").count()) === 1);
    if (process.env.SHOT) await list.screenshot({ path: process.env.SHOT.replace(/\.png$/, "-after.png") });
    check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
  } finally { await browser.close(); await helper.close(); rmSync(dir, { recursive: true, force: true }); }
}

const pass = results.filter(Boolean).length;
console.log(`\n${pass}/${results.length} passed`);
process.exit(pass === results.length ? 0 : 1);
