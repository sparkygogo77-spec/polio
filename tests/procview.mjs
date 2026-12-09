/**
 * 🖥 PROCVIEW (J, 9 Dec: "a proper way to implement all of these processes in the builder so i can see them visually in
 * an efficient way and simplifying the code but still obviously assorting terminals to the chat thats running them so i
 * can stop ones that grow too big"). A fake PC: one chat with a test server, a shell running a node test, and a test
 * browser under it, plus a test server whose chat is gone (the black next-server window J saw on port 3712).
 *   1. The guard's look writes every job, of every kind, with its chat and its memory (chats-now.json `jobs`).
 *   2. The Helper reads them, and Stop on a job works even while its chat is working; a chat program is never a job.
 *   3. The Builder's words: each chat's jobs heaviest first, one past 1.5 GB is "big", the gone chat's server is
 *      "Left behind"; an older file's test servers become the same kind of row.
 *   4. (with a Builder URL) the list draws them: rows under the chat, a memory bar, Stop on a job under a working chat.
 *
 *   node tests/procview.mjs [http://localhost:3720]
 * Covers: helper/pcguard/guard.ts (jobRows, write), helper/server/chatsNow.ts (jobs, stopProgram),
 * src/features/agents/running/running.ts, RunningOnPc.tsx, useRunMb.ts
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PcGuard } from "../helper/pcguard/guard.ts";

const results = [];
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${!ok && detail ? ` — ${detail}` : ""}`); };
const R = await import("../src/features/agents/running/running.ts");
const C = await import("../helper/server/chatsNow.ts");

const T0 = Date.parse("2026-12-09T10:00:00Z");
const CHAT = "C:\\Users\\Josh\\AppData\\Roaming\\Claude\\claude-code\\2.1.0\\claude.exe";
const SNAP = "\"C:\\Program Files\\Git\\bin\\bash.exe\" -c \"source /c/Users/Josh/.claude/shell-snapshots/snapshot-bash-1.sh && ";
const proc = (pid, ppid, name, cmd, extra = {}) => ({ pid, ppid, name, path: name === "claude.exe" ? CHAT : null, cmd, mb: 50, cpuMs: 1000, startMs: T0 - 600_000 + pid, ...extra });
const PROCS = [
  proc(100, 1, "claude.exe", "claude --output-format stream-json", { mb: 330 }),
  proc(110, 100, "bash.exe", `${SNAP} npx next dev --webpack -p 3720"`),
  proc(111, 110, "node.exe", "node next dev --webpack -p 3720", { mb: 1900 }),
  proc(120, 100, "bash.exe", `${SNAP} node tests/x.mjs"`),
  proc(121, 120, "node.exe", "node tests/x.mjs", { mb: 120 }),
  proc(130, 100, "chrome-headless-shell.exe", "chrome-headless-shell --headless", { mb: 260 }),
  proc(131, 130, "chrome-headless-shell.exe", "chrome-headless-shell --type=renderer --headless", { mb: 180 }),
  // the black window: a test Builder started in its own console, its chat long gone
  proc(200, 999, "node.exe", "node C:\\x\\next dev -p 3712", { mb: 700 }),
];

/* ------------------------------------------------------------------ 1 */
console.log("Part 1: the guard writes every job with its chat");
const dir = mkdtempSync(join(tmpdir(), "pleo-procview-"));
mkdirSync(join(dir, "handovers"), { recursive: true });
mkdirSync(join(dir, "agents", "running"), { recursive: true });
const lanesFile = join(dir, "handovers", "lanes.json");
writeFileSync(lanesFile, "{}");
const nowFile = join(dir, "agents", "running", "chats-now.json");
const g = new PcGuard({
  read: async () => ({ procs: PROCS, socks: [{ port: 3720, state: "Listen", pid: 111 }, { port: 3712, state: "Listen", pid: 200 }] }),
  sessions: () => [{ pid: 100, sessionId: "s1", chat: "local_abc", name: "🖥 PROCVIEW", status: "busy", since: T0 }],
  labels: () => [], memory: () => ({ freeMb: 20000, totalMb: 32000 }), stop: async () => true, alive: (p) => p !== 999,
  log() {}, nowFile, dropLabel() {}, limits: () => ({ slots: 2, floorMb: 3072 }), clock: () => T0, later: () => ({ cancel() {} }),
}, { selfPid: 1 });
await g.look();
const file = JSON.parse(readFileSync(nowFile, "utf8"));
const jobs = file.jobs ?? [];
const kinds = jobs.filter((j) => j.owner === 100).map((j) => j.kind).sort().join(",");
check("the chat's test server, shell and test browser are each a job under it", kinds === "bash,browser,server", JSON.stringify(jobs));
const srv = jobs.find((j) => j.kind === "server" && j.owner === 100);
check("a job is its whole tree: the server and its starter, memory added up", srv?.parts === 2 && srv?.mb === 1950 && srv?.port === 3720, JSON.stringify(srv));
check("image names only, never a path or a command", JSON.stringify(jobs).includes("node.exe") && !/next dev|shell-snapshots|\\\\/.test(JSON.stringify(jobs)));
const lost = jobs.find((j) => j.port === 3712);
check("the test server whose chat is gone has no chat", lost?.owner === null && lost?.orphan === true, JSON.stringify(lost));
check("the test servers block is still written for an older Builder", Array.isArray(file.servers) && file.servers.length === 2);

/* ------------------------------------------------------------------ 2 */
console.log("Part 2: the Helper reads them and stops a job under a working chat");
{
  const now = C.readChatsNow(nowFile, "on", T0);
  check("GET carries the jobs", now.jobs?.length === jobs.length);
  const fresh = C.freshen(now, { sessions: [{ pid: 100, chat: "local_abc", name: "🖥 PROCVIEW", status: "busy", since: T0 }], alive: new Set([100]), gone: new Set([120]) }, T0);
  check("a job J just stopped is gone from the very next list", !fresh.jobs.some((j) => j.pid === 120) && fresh.jobs.length === jobs.length - 1);
  const shell = jobs.find((j) => j.kind === "bash");
  const stopped = [];
  const deps = { look: async (pid) => (pid === 100 ? { name: "claude.exe", path: CHAT, cmd: "" } : { name: "bash.exe", path: null, cmd: "" }), stop: async (pid) => { stopped.push(pid); return true; } };
  const r = await C.stopProgram(lanesFile, { pid: shell.pid }, deps, now);
  check("Stop on a job under a working chat stops it (the chat keeps going)", r.ok && r.kind === "job" && stopped.join(",") === String(shell.pid), JSON.stringify(r));
  const c = await C.stopProgram(lanesFile, { pid: 100 }, deps, now);
  check("the working chat itself is still refused", !c.ok && /working/.test(c.error), JSON.stringify(c));
  const swap = await C.stopProgram(lanesFile, { pid: shell.pid }, { ...deps, look: async () => ({ name: "claude.exe", path: CHAT, cmd: "" }) }, now);
  check("a job pid that now belongs to a chat program is refused", !swap.ok && /another program/.test(swap.error), JSON.stringify(swap));
}

/* ------------------------------------------------------------------ 3 */
console.log("Part 3: the Builder's words");
const raw = { ...C.readChatsNow(nowFile, "on", T0), guard: undefined };
{
  const run = R.readRunning(raw);
  const grp = R.groupRunning(run);
  const mine = grp.chats.find((x) => x.chat.pid === 100);
  check("each chat's jobs under it, heaviest first", mine?.jobs.map((j) => j.kind).join(",") === "server,browser,bash", mine?.jobs.map((j) => `${j.kind}:${j.mb}`).join(","));
  check("the chat's memory is the chat plus everything it started", mine?.mb === 330 + jobs.filter((j) => j.owner === 100).reduce((a, j) => a + j.mb, 0), String(mine?.mb));
  check("a job past 1.5 GB is big, and the key asks for a look", R.isBig(mine.jobs[0]) && !R.isBig(mine.jobs[1]) && R.worthALook(run));
  check("the gone chat's server is Left behind, named with its port", grp.loose.length === 1 && R.jobName(grp.loose[0], true) === "Test server · port 3712" && R.LOOSE_WORDS === "Left behind");
  check("words: test browser, shell, node.exe ×2", R.jobName({ kind: "browser", port: null }) === "test browser" && R.jobName({ kind: "bash", port: null }) === "shell" && R.namesWords(["node.exe", "node.exe", "bash.exe"]) === "node.exe ×2, bash.exe");
  check("the total counts the chat and every job", R.totalWords(run) === `${1 + jobs.length} programs · ${R.mbWords(330 + jobs.reduce((a, j) => a + j.mb, 0))}`, R.totalWords(run));
  const old = R.readRunning({ ...raw, jobs: undefined });
  check("an older file's test servers become the same rows", old.jobs.length === 2 && old.jobs.every((j) => j.kind === "server") && R.groupRunning(old).loose.length === 1);
  check("the memory bar: the heaviest row full, a small one a sliver", R.barShare(2000, 2000) === 1 && R.barShare(10, 2000) === 0.02);
}

/* ------------------------------------------------------------------ 4: the list in the Builder (node tests/procview.mjs http://localhost:3720) */
if (process.argv[2]) {
  console.log("Part 4: the list in the Builder");
  const BASE = process.argv[2].replace(/\/$/, ""), origin = new URL(BASE).origin;
  /* a board with a column, or the Agents area has nothing to open (as 🛑 RUNSTOP's part 5) */
  const lc = (id, state, name, code, emoji) => ({ id, name, code, emoji, state, sentAt: "2026-12-09T01:00:00Z", lastSeen: "2026-12-09T02:00:00Z", note: "", runBy: "c7012" });
  writeFileSync(lanesFile, JSON.stringify({ updated: new Date().toISOString(), decisions: 0, coordinators: [{ id: "c78", name: "Coordinator 78", chats: [
    { ...lc("c7012", "working", "Coordinator 78", "C78", "🧭"), kind: "coordinator", runBy: undefined }, lc("local_abc", "working", "PROCVIEW", "PROCVIEW", "🖥"),
  ] }] }));
  const t = Date.now();
  const f2 = JSON.parse(readFileSync(nowFile, "utf8"));
  f2.updated = new Date(t).toISOString();
  writeFileSync(nowFile, JSON.stringify(f2));
  const gone = new Set(), stopped = [];
  const guard = {
    check: () => "on", view: () => ({ freeMb: 9000, totalMb: 32000, floorMb: 3072, paused: false, queue: { slots: 3, used: 0, waiting: [] }, stopped: [] }), queue: {},
    liveChats: () => ({ sessions: [{ pid: 100, chat: "local_abc", name: "🖥 PROCVIEW", status: "busy", since: t }], alive: new Set([100]), gone: new Set(gone) }),
    forget: (pid) => gone.add(pid),
  };
  const Sv = await import("../helper/server/server.ts");
  const Pa = await import("../helper/server/pairing.ts");
  const look = async (pid) => (pid === 100 ? { name: "claude.exe", path: CHAT, cmd: "" } : { name: "node.exe", path: null, cmd: "node next dev" });
  const helper = await Sv.startHelperServer({ runner: { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) }, pairing: new Pa.Pairing({ show: () => {} }), port: 0, builderOrigin: origin, lanes: { file: lanesFile, beats: join(dir, "beats") }, guard, chats: { stopper: { look, lookMany: async (p) => new Map(await Promise.all(p.map(async (x) => [x, await look(x)]))), stop: async (pid) => { stopped.push(pid); return true; } } } });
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
    page.setDefaultTimeout(60_000);
    await openBoard(page, BASE, "solface");
    const box = page.locator("[data-running-on-pc]").first();
    await page.locator("[data-agents-key]").first().waitFor({ timeout: 30_000 });
    for (let i = 0; i < 3 && !(await box.count()); i++) { await page.locator("[data-agents-key]").first().click(); await box.waitFor({ timeout: 15_000 }).catch(() => {}); }
    await page.waitForFunction(() => document.querySelector("[data-running-on-pc]")?.getAttribute("data-running-can") === "yes", null, { timeout: 30_000 }).catch(() => {});
    if (!(await box.count()) && process.env.SHOT) await page.screenshot({ path: process.env.SHOT.replace(/\.png$/, "-nokey.png") });
    await box.locator("[data-running-key]").click({ timeout: 20_000 });
    const list = page.locator("[data-running-list]");
    await list.waitFor({ timeout: 10_000 });
    const under = await list.locator("[data-running-row=chat][data-running-pid='100'] [data-running-row=job]").evaluateAll((els) => els.map((e) => [e.getAttribute("data-running-kind"), e.getAttribute("data-running-big")]));
    check("the chat's three jobs are drawn under it, heaviest first, the big one marked", under.map((x) => x[0]).join(",") === "server,browser,bash" && under[0][1] === "1" && under[1][1] === "0", JSON.stringify(under));
    check("Left behind holds the gone chat's server", (await list.locator("[data-running-section=loose]").count()) === 1 && (await list.locator("li[data-running-row=job][data-running-orphan='1']").count()) === 1);
    check("every row has a memory bar", (await list.locator("[data-running-bar]").count()) === 5);
    if (process.env.SHOT) await list.screenshot({ path: process.env.SHOT });
    const shell = jobs.find((j) => j.kind === "bash").pid;
    await list.locator(`[data-running-row=job][data-running-pid='${shell}'] [data-running-stop]`).click();
    await page.waitForFunction((p) => !document.querySelector(`[data-running-row=job][data-running-pid='${p}']`), shell, { timeout: 2000 }).catch(() => {});
    check("Stop on the shell under the working chat: its row goes at once", (await list.locator(`[data-running-pid='${shell}']`).count()) === 0);
    await new Promise((r) => setTimeout(r, 500));
    check("and the Helper stopped exactly it", stopped.join(",") === String(shell), stopped.join(","));
    check("the working chat's own Stop stays greyed", (await list.locator("[data-running-row=chat][data-running-pid='100'] > span [data-running-stop][disabled]").count()) === 1);
    check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
  } finally { await browser.close(); await helper.close(); }
}

rmSync(dir, { recursive: true, force: true });
const pass = results.filter(Boolean).length;
console.log(`\n${pass}/${results.length} passed`);
process.exit(pass === results.length ? 0 : 1);
