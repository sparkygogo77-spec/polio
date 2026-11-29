/**
 * 🧹 SWEEP3 (J, 27 Nov: "Yes, group them" and "THEY SHOULD AUTO SHUT DOWN WHEN NOT IN USE"): test servers in
 * "Running on this PC" sit under the chat that started them, one row per server, and stop on their own.
 *
 * No browser, no real process. Four parts:
 *   1. Pleo's idle watch (`agents/idle-watch.mjs`, beside this repo; skipped when it is not there) groups a made-up
 *      process table: a hidden cmd.exe + next start + its 4 GB worker is ONE tree with its memory added up, owned by
 *      the chat its label names; a server a chat started through bash is owned by that chat; J's own server from his
 *      own terminal has no owner and is never stopped. Not used for 5 minutes = due to stop; in use = not.
 *   2. The Helper passes the new fields through and lets Stop take the starter at the top of a server tree.
 *   3. The Builder's words: each chat with its servers under it, the chat's memory with theirs, the leftovers last,
 *      "in use", "not used for 2 min · stops in 3 min".
 *   4. The Stop hook starts the watch's --stop-chat for the chat whose turn ended (stand-in switch: no spawn).
 *
 *   node tests/running-group.mjs
 * Covers: agents/idle-watch.mjs, agents/hooks/stop.mjs, helper/server/chatsNow.ts, src/features/agents/running/
 */
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const results = [];
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const PLEO = join(import.meta.dirname, "..", "..");
const WATCH = join(PLEO, "agents", "idle-watch.mjs");
const NOW = Date.parse("2026-11-27T16:00:00Z");
const ago = (min) => new Date(NOW - min * 60000).toISOString();
const GB = 1024 * 1048576, MB = 1048576;

const CHAT_A = 9860, CHAT_B = 18812, CMD = 12572, CLI = 20712, SRV = 20036, WORKER = 4800, BASH = 7001, NPM = 7002, DEV = 7003, DEVSRV = 7004, TERM = 8001, PWSH = 8002, MINE = 8003, MYSRV = 8004;
const p = (ProcessId, ParentProcessId, Name, CommandLine, mb, startMin, extra = {}) => ({ ProcessId, ParentProcessId, Name, CommandLine, WorkingSetSize: mb * MB, KernelModeTime: 0, UserModeTime: 0, Start: ago(startMin), ExecutablePath: null, ...extra });
const CLAUDE = "C:\\Users\\J\\AppData\\Roaming\\Claude\\claude-code\\2.1.0\\claude.exe";
const procs = [
  p(CHAT_A, 1, "claude.exe", "claude.exe", 377, 120, { ExecutablePath: CLAUDE }),
  p(CHAT_B, 1, "claude.exe", "claude.exe", 300, 120, { ExecutablePath: CLAUDE }),
  /* a hidden starter whose parent (PowerShell Start-Process) is gone: rebuild-shoot's way */
  p(CMD, 55555, "cmd.exe", 'cmd.exe /c ""node" "next" start -p 3114 > log 2>&1"', 4, 12),
  p(9999, CMD, "conhost.exe", "conhost.exe", 6, 12),
  p(CLI, CMD, "node.exe", "node node_modules/next/dist/bin/next start -p 3114", 73, 12),
  p(SRV, CLI, "node.exe", "node node_modules/next/dist/server/lib/start-server.js", 3753, 12),
  p(WORKER, SRV, "node.exe", "node node_modules/next/dist/compiled/jest-worker/processChild.js", 67, 12),
  /* a chat that started `npm run dev` through its shell */
  p(BASH, CHAT_A, "bash.exe", "bash -c 'npm run dev -- -p 3113'", 5, 6),
  p(NPM, BASH, "node.exe", "node npm-cli.js run dev -- -p 3113", 40, 6),
  p(DEV, NPM, "node.exe", "node node_modules/next/dist/bin/next dev --webpack -p 3113", 74, 6),
  p(DEVSRV, DEV, "node.exe", "node node_modules/next/dist/server/lib/start-server.js", 4431, 6),
  /* J's own, from his own terminal: no label, no chat above it */
  p(TERM, 1, "WindowsTerminal.exe", "wt.exe", 80, 300),
  p(PWSH, TERM, "pwsh.exe", "pwsh.exe -NoLogo", 60, 300),
  p(MINE, PWSH, "node.exe", "node node_modules/next/dist/bin/next dev -p 3000", 70, 200),
  p(MYSRV, MINE, "node.exe", "node node_modules/next/dist/server/lib/start-server.js", 900, 200),
];
const chats = [{ pid: CHAT_A, sessionId: "sid-a" }, { pid: CHAT_B, sessionId: "sid-b" }];
const labels = [{ file: `${CMD}.json`, pid: CMD, session: "PASTEUP", port: 3114, session_id: "sid-b" }];
const socks = [
  { port: 3114, state: "Listen", pid: SRV }, { port: 3113, state: "Listen", pid: DEVSRV }, { port: 3000, state: "Listen", pid: MYSRV },
  { port: 3113, state: "Established", pid: DEVSRV }, /* a browser on 3113 right now */
];

async function partWatch() {
  console.log("Part 1: the idle watch groups each test server into one tree, with its chat");
  if (!existsSync(WATCH)) { console.log("  (skipped: no agents/idle-watch.mjs beside this repo)"); return; }
  const W = await import(pathToFileURL(WATCH).href);
  check("the watch can be read without running it (groupServers, whenUnused)", typeof W.groupServers === "function" && typeof W.whenUnused === "function");
  if (typeof W.groupServers !== "function") return;
  const g = W.groupServers(procs, { chats, labels, socks, now: NOW });
  const by = (port) => g.find((x) => x.port === port);
  const a = by(3114), b = by(3113), mine = by(3000);
  check("three servers, three rows (not one row per node)", g.length === 3, JSON.stringify(g.map((x) => [x.pid, x.port, x.pids.length])));
  check("the hidden starter, the server and its worker are one tree, Stop on the starter", a?.pid === CMD && [CLI, SRV, WORKER].every((x) => a.pids.includes(x)) && !a.pids.includes(9999), JSON.stringify(a?.pids));
  check("its memory is added up (about 3.8 GB)", a?.mb === 4 + 73 + 3753 + 67, String(a?.mb));
  check("its owner is the chat its label names, though the starter's parent is gone", a?.owner === CHAT_B && a.session === "PASTEUP" && a.orphan === true, JSON.stringify({ owner: a?.owner, orphan: a?.orphan }));
  check("a server a chat started through its shell: owned by that chat, Stop on the shell", b?.pid === BASH && b.owner === CHAT_A && b.pids.includes(DEVSRV), JSON.stringify(b && { pid: b.pid, owner: b.owner }));
  check("a browser on its port = in use", b?.inUse === true && a?.inUse === false);
  check("J's own server: no owner, his terminal is not part of it", mine?.pid === MINE && mine.owner === null && !mine.pids.includes(PWSH) && mine.orphan === false, JSON.stringify(mine && { pid: mine.pid, owner: mine.owner }));

  const seen = {};
  const w = W.whenUnused(g, seen, { now: NOW, chatAlive: (pid) => pid === CHAT_A || pid === CHAT_B });
  const wa = w.find((x) => x.port === 3114), wb = w.find((x) => x.port === 3113), wm = w.find((x) => x.port === 3000);
  check("first seen (the watch just started): a full 5 min, never stopped on sight", wa.stopsAt === NOW + 5 * 60000, `${(wa.stopsAt - NOW) / 60000} min`);
  check("in use: stops 5 min from now", wb.stopsAt === NOW + 5 * 60000, String((wb.stopsAt - NOW) / 60000));
  check("J's own: never stopped by the watch", wm.stopsAt === null);
  const six = W.whenUnused(g, { ...seen }, { now: NOW + 6 * 60000, chatAlive: () => true }).find((x) => x.port === 3114);
  check("6 min with no request: due to stop", six.stopsAt <= NOW + 6 * 60000 && /no request for 6 min/.test(six.why), six.why);
  const later =W.whenUnused(W.groupServers(procs, { chats, labels, socks: socks.filter((s) => s.state === "Listen"), now: NOW + 3 * 60000 }), seen, { now: NOW + 3 * 60000, chatAlive: () => true });
  check("3 min later with no browser: stops 2 min from then", later.find((x) => x.port === 3113).stopsAt === NOW + 5 * 60000);
  const busyCpu = procs.map((x) => (x.ProcessId === DEVSRV ? { ...x, UserModeTime: 5e7 } : x));
  const compiling = W.whenUnused(W.groupServers(busyCpu, { chats, labels, socks: [], now: NOW + 4 * 60000 }), seen, { now: NOW + 4 * 60000, chatAlive: () => true });
  check("busy compiling (5 s of CPU in a minute) also counts as in use", compiling.find((x) => x.port === 3113).stopsAt === NOW + 9 * 60000);
  const gone = W.whenUnused(W.groupServers(procs.filter((x) => x.ProcessId !== CHAT_B), { chats: [chats[0]], labels, socks, now: NOW }), {}, { now: NOW, chatAlive: (pid) => pid === CHAT_A });
  check("a server whose chat is gone: stops at 10 min old, as before", gone.find((x) => x.port === 3114).ownerAlive === false && gone.find((x) => x.port === 3114).stopsAt <= NOW);
  const kept = W.groupServers(procs, { chats, labels: [{ ...labels[0], keep: "next step: shoot round 2" }], socks, now: NOW });
  check("a label with keep says so (the turn-end stop leaves it)", kept.find((x) => x.port === 3114).keep === true && a.keep === false);
}

async function partHelper() {
  console.log("Part 2: the Helper passes them on and its Stop takes the tree's top");
  const C = await import("../helper/server/chatsNow.ts");
  const dir = mkdtempSync(join(tmpdir(), "pleo-sweep3-"));
  mkdirSync(join(dir, "handovers"), { recursive: true });
  mkdirSync(join(dir, "agents", "running"), { recursive: true });
  const lanesFile = join(dir, "handovers", "lanes.json");
  writeFileSync(lanesFile, "{}");
  writeFileSync(join(dir, "agents", "running", "chats-now.json"), JSON.stringify({
    updated: new Date().toISOString(), chats: [{ pid: CHAT_B, name: "🧩 PASTEUP", status: "busy", mb: 300, running: [] }],
    servers: [{ pid: CMD, port: 3114, ageMin: 12, orphan: false, mb: 3897, parts: 4, owner: CHAT_B, session: "PASTEUP", inUse: false, unusedMin: 2, keep: false, stopsAt: new Date(Date.now() + 3 * 60000).toISOString(), cmd: "secret" }],
  }));
  const r = C.readChatsNow(join(dir, "agents", "running", "chats-now.json"), "on");
  const s = r.servers[0];
  check("owner, session, parts, use and stop time come through", s?.owner === CHAT_B && s.session === "PASTEUP" && s.parts === 4 && s.unusedMin === 2 && s.inUse === false && typeof s.stopsAt === "string" && !("cmd" in s), JSON.stringify(s));
  const stopped = [];
  const deps = (proc) => ({ look: async () => proc, stop: async (pid) => { stopped.push(pid); return true; } });
  const ok = await C.stopProgram(lanesFile, { pid: CMD }, deps({ name: "cmd.exe", path: "C:\\Windows\\System32\\cmd.exe", cmd: 'cmd.exe /c ""node" "next" start -p 3114"' }));
  check("Stop on the hidden cmd.exe that started next: stops the tree", ok.ok === true && stopped.at(-1) === CMD, JSON.stringify(ok));
  const no = await C.stopProgram(lanesFile, { pid: CMD }, deps({ name: "cmd.exe", path: "C:\\Windows\\System32\\cmd.exe", cmd: "cmd.exe /k" }));
  check("refused: that pid is a plain cmd.exe now", no.ok === false && stopped.length === 1, JSON.stringify(no));
}

async function partWords() {
  console.log("Part 3: the list's rows and words");
  const R = await import("../src/features/agents/running/running.ts");
  const run = R.readRunning({
    now: NOW, watcher: "on", chats: [{ pid: CHAT_A, name: "🔤 CHATTEXT", status: "busy", mb: 377, running: ["bash.exe"] }, { pid: CHAT_B, name: "🧩 PASTEUP", status: "idle", idleMin: 1, mb: 300, running: [] }],
    servers: [
      { pid: BASH, port: 3113, ageMin: 6, orphan: false, mb: 4550, parts: 4, owner: CHAT_A, inUse: true, unusedMin: 0, stopsAt: ago(-5) },
      { pid: CMD, port: 3114, ageMin: 12, orphan: false, mb: 3897, parts: 4, owner: CHAT_B, inUse: false, unusedMin: 2, stopsAt: ago(-3) },
      { pid: 5555, port: 3120, ageMin: 8, orphan: true, mb: 2000, parts: 3, owner: null, stopsAt: ago(-2) },
    ],
  });
  check("the new fields are read", typeof R.groupRunning === "function" && run.servers[1].owner === CHAT_B && run.servers[1].parts === 4 && run.servers[1].stopsAt === NOW + 3 * 60000);
  if (typeof R.groupRunning !== "function") return;
  const g = R.groupRunning(run);
  check("each chat carries its own server", g.chats[0].servers.map((s) => s.pid).join() === String(BASH) && g.chats[1].servers.map((s) => s.pid).join() === String(CMD));
  check("a chat's memory is its own plus its servers'", g.chats[0].mb === 377 + 4550 && R.mbWords(g.chats[1].mb) === "4.1 GB", R.mbWords(g.chats[1].mb));
  check("a server no chat on the list owns stays at the bottom", g.loose.length === 1 && g.loose[0].pid === 5555);
  check("under its chat: \"test server · port 3114\"", R.childName(run.servers[1]) === "test server · port 3114");
  check("\"in use · stops in 5 min\"", R.serverWords(run.servers[0], 10, NOW) === "in use · stops in 5 min", R.serverWords(run.servers[0], 10, NOW));
  check("\"not used for 2 min · stops in 3 min\"", R.serverWords(run.servers[1], 10, NOW) === "not used for 2 min · stops in 3 min", R.serverWords(run.servers[1], 10, NOW));
  check("a leftover: \"its chat is gone · on 8 min · stops in 2 min\"", R.serverWords(run.servers[2], 10, NOW) === "its chat is gone · on 8 min · stops in 2 min", R.serverWords(run.servers[2], 10, NOW));
  check("an old watch's row (no stop time) keeps the old words", R.serverWords({ ageMin: 12, orphan: true }) === "its chat is gone · on 12 min · stops within a minute");
  check("the count is servers, not node programs: 5 programs", R.totalWords(run).startsWith("5 programs"), R.totalWords(run));
}

async function partHook() {
  console.log("Part 4: the Stop hook asks the watch to stop that chat's servers");
  const hook = join(PLEO, "agents", "hooks", "stop.mjs");
  if (!existsSync(hook)) { console.log("  (skipped: no agents/hooks beside this repo)"); return; }
  process.env.PLEO_HOOKS_NO_SERVER_STOP = "1";
  const H = await import(pathToFileURL(hook).href);
  check("stop.mjs has stopChatServers, and the test switch keeps it from starting anything", typeof H.stopChatServers === "function" && H.stopChatServers("sid-a") === false);
}

await partWatch();
await partHelper();
await partWords();
await partHook();
const pass = results.filter(Boolean).length;
console.log(`\n${pass}/${results.length} passed`);
process.exit(pass === results.length ? 0 : 1);
