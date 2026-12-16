/**
 * 🛡 PCGUARD (J, 8 Dec 2026: "i need an automated system that stops these processes at appropraite times and routes my
 * processes because my pc is completely unusable here"): the Helper's PC guard on a fake PC. No browser, no server.
 *   1. the stopper restarts after being killed, and "started" shows for one check only;
 *   2. an orphan test server stops within a minute, an idle one after 5, a finished chat's idle shell stops; a busy
 *      server, a busy shell and J's own server stay;
 *   3. under the memory floor the largest idle server stops first and new heavy jobs wait until memory is back;
 *   4. over the heavy-job limit, jobs queue and run in order;
 *   plus the panel's words (running.ts).
 *   node tests/pcguard.mjs
 */
import { decide, freshMemo, DEFAULTS } from "../helper/pcguard/decide.ts";
import { HeavyQueue } from "../helper/pcguard/queue.ts";
import { PcGuard, DEAD_MS, readLabels } from "../helper/pcguard/guard.ts";
import { findJobs } from "../helper/pcguard/decide.ts";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readRunning, guardWords, waitingWords, lastStopWords, watcherWords, worthALook } from "../src/features/agents/running/running.ts";

let failed = 0, passed = 0;
const check = (name, ok, extra = "") => { console.log(`${ok ? "  ok  " : " FAIL "} ${name}${ok || !extra ? "" : `  (${extra})`}`); if (ok) passed++; else failed++; };

const T0 = Date.parse("2026-12-09T10:00:00Z");
const CHAT = "C:\\Users\\Josh\\AppData\\Roaming\\Claude\\claude-code\\2.1.0\\claude.exe";
const SNAP = "\"C:\\Program Files\\Git\\bin\\bash.exe\" -c \"source /c/Users/Josh/.claude/shell-snapshots/snapshot-bash-1.sh && ";
const proc = (pid, ppid, name, cmd, extra = {}) => ({ pid, ppid, name, path: name === "claude.exe" ? CHAT : null, cmd, mb: 50, cpuMs: 1000, startMs: T0 - 600_000 + pid, ...extra });

/* ------------------------------------------------------------ the fake PC */
function pc() {
  return [
    proc(100, 1, "claude.exe", "claude --output-format stream-json"),
    // chat 100's server, in use (a connection on its port)
    proc(110, 100, "bash.exe", `${SNAP} npx next dev --webpack -p 3100"`),
    proc(111, 110, "node.exe", "node next dev --webpack -p 3100", { mb: 900 }),
    // chat 100's other server, nobody uses it
    proc(310, 100, "bash.exe", `${SNAP} npx next dev --webpack -p 3300"`),
    proc(311, 310, "node.exe", "node next dev --webpack -p 3300", { mb: 700 }),
    // a server whose chat is gone (port 3652, as J saw): its starter's pid is dead
    proc(200, 999, "node.exe", "node C:\\x\\next dev -p 3652", { mb: 3300 }),
    // a finished chat's shell, doing nothing
    proc(400, 998, "bash.exe", `${SNAP} sleep 99999"`),
    // a finished chat's shell still working (its CPU climbs each look)
    proc(600, 997, "bash.exe", `${SNAP} node long-test.mjs"`),
    // J's own server, from his own terminal (powershell alive, no label, no chat above)
    proc(501, 4, "powershell.exe", "powershell.exe -NoExit"),
    proc(500, 501, "node.exe", "node next dev -p 3000", { mb: 1200 }),
  ];
}
const DEAD = new Set([999, 998, 997]);

/* ------------------------------------------------------------ 2. orphans and idle servers */
{
  let memo = freshMemo();
  const stoppedAt = {};
  const look = (dt) => {
    const now = T0 + dt;
    const procs = pc().map((p) => (p.pid === 600 ? { ...p, cpuMs: 1000 + dt } : p)).filter((p) => !Object.values(stoppedAt).flat().includes(p.pid));
    const d = decide({ now, procs, socks: [{ port: 3100, state: "Listen", pid: 111 }, { port: 3100, state: "Established", pid: 111 }, { port: 3300, state: "Listen", pid: 311 }], sessions: [{ pid: 100, sessionId: "s1", chat: "local_a", name: "🛡 PCGUARD", status: "busy", since: now }], labels: [], freeMb: 20000, totalMb: 32000, alive: (pid) => !DEAD.has(pid) }, memo, { ...DEFAULTS, selfPid: 7 });
    memo = d.memo;
    for (const s of d.stops) if (!stoppedAt[s.pid]) stoppedAt[s.pid] = { dt, pids: d.jobs.find((j) => j.key === s.key).pids, why: s.why };
    return d;
  };
  const first = look(0);
  check("each job is one tree: a server with its starter shell is one row", first.jobs.filter((j) => j.kind === "server").length === 4 && first.jobs.find((j) => j.port === 3100)?.pid === 110, JSON.stringify(first.jobs.map((j) => [j.kind, j.pid, j.port])));
  check("nothing stops on first sight", first.stops.length === 0);
  for (let dt = 30_000; dt <= 6 * 60_000; dt += 30_000) look(dt);
  const at = (pid) => stoppedAt[pid]?.dt;
  check("the server whose chat is gone stops within a minute", at(200) !== undefined && at(200) <= 60_000, `at ${at(200)}`);
  check("its reason says its chat is gone", /chat is gone/.test(stoppedAt[200]?.why ?? ""));
  check("the unused server of a live chat stops after 5 minutes, not before", at(310) !== undefined && at(310) >= 5 * 60_000 && at(310) <= 5.5 * 60_000, `at ${at(310)}`);
  check("the finished chat's idle shell stops after two still looks", at(400) === 60_000, `at ${at(400)}`);
  check("the server in use is kept", at(110) === undefined);
  check("the finished chat's busy shell is kept", at(600) === undefined);
  check("J's own server (his terminal, no label) is never stopped", at(500) === undefined && at(501) === undefined);
  check("the chat program itself is never stopped", at(100) === undefined);
}
{
  // a server the Helper itself started (pid 7 is the Helper) is never a job, even with its starter gone
  const procs = [proc(7, 1, "node.exe", "node helper/server/main.ts"), proc(70, 7, "node.exe", "node next dev -p 3999"), proc(80, 996, "node.exe", "node next dev -p 3998")];
  const d = decide({ now: T0, procs, socks: [], sessions: [], labels: [], freeMb: 20000, totalMb: 32000, alive: () => false }, freshMemo(), { ...DEFAULTS, selfPid: 7 });
  check("the Helper's own server is never a job; a stranger's is", !d.jobs.some((j) => j.pids.includes(70)) && d.jobs.some((j) => j.pid === 80), JSON.stringify(d.jobs.map((j) => j.pid)));
}

/* ------------------------------------------------------------ 3. memory guard */
{
  let memo = freshMemo();
  const procs = [
    proc(100, 1, "claude.exe", "claude"),
    proc(310, 100, "node.exe", "node next dev -p 3300", { mb: 800 }),
    proc(320, 100, "node.exe", "node next dev -p 3320", { mb: 3300 }),
    proc(330, 100, "node.exe", "node next dev -p 3330", { mb: 5000 }),
  ];
  const socks = [{ port: 3330, state: "Established", pid: 330 }];
  const run = (dt, freeMb, list = procs) => { const d = decide({ now: T0 + dt, procs: list, socks, sessions: [], labels: [], freeMb, totalMb: 32000 }, memo, DEFAULTS); memo = d.memo; return d; };
  run(0, 20000);
  const low = run(30_000, 2000);
  check("under the floor the largest idle server stops first", low.stops.length === 1 && low.stops[0].pid === 320, JSON.stringify(low.stops));
  check("a bigger server in use is not the one stopped", !low.stops.some((s) => s.pid === 330));
  check("new heavy jobs wait while memory is low", low.paused === true);
  let clock = T0;
  const q = new HeavyQueue({ slots: () => 2, paused: () => memo.paused, outside: () => 0, alive: () => true, clock: () => clock });
  const a = q.ask({ kind: "build", what: "next build" });
  check("a heavy job asking while memory is low waits, and says why", a.ok && !a.go && a.why === "memory", JSON.stringify(a));
  const stillLow = run(60_000, 3500, procs.filter((p) => p.pid !== 320));
  check("just over the floor heavy starts still wait (it must be 1 GB above)", stillLow.paused === true && stillLow.stops.length === 0);
  run(90_000, 4500, procs.filter((p) => p.pid !== 320));
  check("memory back: heavy starts again", memo.paused === false);
  const a2 = q.ask({ id: a.id });
  check("the waiting job gets its turn once memory is back", a2.ok && a2.go, JSON.stringify(a2));
}

/* ------------------------------------------------------------ 4. heavy-job line */
{
  let clock = T0, outside = 0;
  const q = new HeavyQueue({ slots: () => 2, paused: () => false, outside: () => outside, alive: () => true, clock: () => clock });
  const A = q.ask({ kind: "build", what: "A" }), B = q.ask({ kind: "server", what: "B" });
  const C = q.ask({ kind: "build", what: "C" }), D = q.ask({ kind: "browser", what: "D" });
  check("two jobs under the limit start at once", A.go && B.go);
  check("two over the limit wait, in order", !C.go && C.place === 1 && !D.go && D.place === 2 && C.why === "full", JSON.stringify([C, D]));
  check("the panel sees who waits", q.view().waiting.map((w) => w.what).join() === "C,D" && q.view().used === 2);
  clock += 10_000;
  q.done({ id: A.id });
  const C2 = q.ask({ id: C.id }), D2 = q.ask({ id: D.id });
  check("when one ends, the first in line goes next and the second still waits", C2.go && !D2.go && D2.place === 1);
  q.done({ id: B.id });
  check("then the second goes", q.ask({ id: D.id }).go);
  q.done({ id: C.id }); q.done({ id: D.id });
  outside = 2;
  const E = q.ask({ kind: "gradle", what: "E" });
  check("heavy jobs running without a ticket take slots too", !E.go && E.running === 2);
  outside = 0; clock += 3 * 60_000;
  check("a waiting job that stopped asking leaves the line", q.view().waiting.length === 1 && (q.tick(), q.view().waiting.length === 0 && q.view().running.length === 0));
  check("a bad kind is refused", q.ask({ kind: "game" }).ok === false);
}

/* ------------------------------------------------------------ 🚦 HOLDFIX: an idle chat never holds the line */
{
  let clock = T0;
  const live = new Set([500, 600, 700, 900]);
  const q = new HeavyQueue({ slots: () => 2, paused: () => false, outside: () => 0, alive: (p) => live.has(p), clock: () => clock });
  const A = q.ask({ kind: "gradle", what: "WILDGAME: gradle warm compile", pid: 500 });
  const B = q.ask({ kind: "build", what: "next build", lane: "chipfall", pid: 600 });
  const C = q.ask({ kind: "build", what: "J: jar on demand", pid: 700 });
  check("holdfix: the chat's code word comes from what or from lane", q.view().running.map((r) => r.lane).join() === "WILDGAME,CHIPFALL" && q.view().waiting[0].lane === "J");
  check("holdfix: the view gives each turn's id and pid", q.view().running[0].id === A.id && q.view().running[0].pid === 500 && q.view().waiting[0].id === C.id);
  // the chats keep building for 25 min: looks see CPU under them
  for (let m = 1; m <= 25; m++) { clock = T0 + m * 60_000; q.ask({ id: C.id }); q.observe(new Map([[500, true], [600, true]])); }
  check("holdfix: a busy holder keeps its turn past its kind's limit", q.view().running.length === 2 && !q.ask({ id: C.id }).go);
  // then they sit idle (the chat program lives on, nothing runs under it)
  for (let m = 26; m <= 34; m++) { clock = T0 + m * 60_000; q.ask({ id: C.id }); q.observe(new Map([[500, m <= 28], [600, false]])); }
  const v = q.view().running;
  check("holdfix: the view says how long a holder has run nothing", v[1].idleMin === 9 && v[1].stale === false && v[0].idleMin === 6, JSON.stringify(v));
  clock = T0 + 36 * 60_000; q.ask({ id: C.id }); q.observe(new Map([[500, false], [600, false]]));
  check("holdfix: an idle build past its limit is given back, the next in line goes", q.view().running.map((r) => r.lane).join() === "WILDGAME,J" && q.ask({ id: C.id }).go, JSON.stringify(q.view().running));
  check("holdfix: a gradle idle for 8 min keeps its turn", q.view().running.some((r) => r.lane === "WILDGAME"));
  clock = T0 + 39 * 60_000; q.observe(new Map([[500, false]]));
  check("holdfix: idle 10 min past its limit, the gradle turn is given back too", !q.view().running.some((r) => r.lane === "WILDGAME"));
  // with no looks (the guard cannot read the PC) nothing is taken away on time alone
  const D = q.ask({ kind: "build", what: "SLOW: build", pid: 900 });
  clock += 120 * 60_000; q.tick();
  check("holdfix: never by time alone while the guard has not looked", q.view().running.some((r) => r.id === D.id) && q.view().running.find((r) => r.id === D.id).idleMin === null);
  // a job that gives its own process ends with it, though its chat lives on
  q.done({ id: C.id });
  const E = q.ask({ kind: "build", what: "KID: build", pid: 900, child: 901 });
  live.add(901); q.ask({ id: E.id });
  check("holdfix: the turn follows the job's own process", q.view().running.find((r) => r.id === E.id)?.child === 901);
  live.delete(901); q.tick();
  check("holdfix: the job's process ended: its turn is given back at once", !q.view().running.some((r) => r.id === E.id));
  const F = q.ask({ kind: "build", what: "x", pid: 900, lane: "stuck" }), G = q.ask({ kind: "build", what: "y", pid: 900, lane: "stuck" });
  const freed = q.done({ lane: "STUCK" });
  check("holdfix: done by lane frees every turn of that chat", freed.freed.length === 2 && freed.freed.includes(F.id) && freed.freed.includes(G.id));
  check("holdfix: done by id still works and says when nothing was there", q.done({ id: D.id }).gone === false && q.done({ id: "nope" }).gone === true);
}

/* ------------------------------------------------------------ 🚦 HOLDFIX: the guard sees CPU under a holder */
{
  let clock = T0;
  const procs = [
    proc(100, 1, "claude.exe", "claude", { cpuMs: 50_000 }),
    proc(110, 100, "bash.exe", "bash", { cpuMs: 100 }),
    proc(120, 110, "node.exe", "node next build", { cpuMs: 1000 }),
    proc(200, 1, "claude.exe", "claude", { cpuMs: 9_000 }),
    proc(300, 1, "claude.exe", "claude", { cpuMs: 1_000 }),
    proc(310, 300, "cmd.exe", "gradlew.bat build", { cpuMs: 10 }),
    proc(320, 310, "java.exe", "gradle client", { cpuMs: 20 }),
  ];
  const g = new PcGuard({ read: async () => ({ procs, socks: [] }), sessions: () => [{ pid: 100, sessionId: "s1", chat: "local_1", name: "🚦 HOLDFIX", status: "busy", since: T0 }], labels: () => [], memory: () => ({ freeMb: 20000, totalMb: 32000 }),
    stop: async () => true, alive: () => true, log: () => {}, nowFile: null, dropLabel: () => {}, limits: () => ({ slots: 3, floorMb: 3072 }), clock: () => clock, later: () => ({ cancel() {} }) });
  g.queue.ask({ kind: "build", what: "A: build", pid: 100 }); g.queue.ask({ kind: "build", what: "B: build", pid: 200 }); g.queue.ask({ kind: "gradle", what: "C: gradle", pid: 300 });
  g.holdersBusy(procs);
  procs[2].cpuMs += 15_000; procs[3].cpuMs += 60_000;
  const b = g.holdersBusy(procs);
  check("holdfix: a build under the chat is busy", b.get(100) === true);
  check("holdfix: a chat thinking with nothing under it is idle (never by the chat's own pid)", b.get(200) === false);
  check("holdfix: a Gradle client waiting on its daemon counts as building", b.get(300) === true);
  const v = g.view().queue;
  check("holdfix: GET /guard names the chat that holds each turn", v.running.find((r) => r.pid === 100)?.chat === "🚦 HOLDFIX" && v.running.find((r) => r.pid === 200)?.chat === null);
}

/* ------------------------------------------------------------ 1. the stopper keeps running */
{
  let clock = T0;
  const timers = [];
  const logs = [];
  let reads = 0;
  const g = new PcGuard({
    read: async () => { reads++; return { procs: [proc(100, 1, "claude.exe", "claude")], socks: [] }; },
    sessions: () => [], labels: () => [], memory: () => ({ freeMb: 20000, totalMb: 32000 }),
    stop: async () => true, alive: () => true, log: (l) => logs.push(l), nowFile: null, dropLabel() {},
    limits: () => ({ slots: 2, floorMb: 3072 }), clock: () => clock,
    later: (fn, ms) => { const t = { at: clock + ms, fn, dead: false, cancel() { t.dead = true; } }; timers.push(t); return t; },
  });
  const runDue = async () => { for (;;) { const t = timers.filter((x) => !x.dead && x.at <= clock).sort((a, b) => a.at - b.at)[0]; if (!t) return; t.dead = true; await t.fn(); await new Promise((r) => setImmediate(r)); } };
  g.start(); await runDue();
  check("the guard looks as soon as it starts", reads === 1 && g.check() === "on");
  clock += 90_000; await runDue();
  check("and keeps looking on its own", reads === 2);
  g.halt(); // killed: no more looks
  clock += DEAD_MS + 1000;
  const s1 = g.check();
  check("a killed guard is seen at the next check and started again", s1 === "started" && logs.some((l) => /^RESTART/.test(l)), s1);
  const s2 = g.check();
  check("\"started\" shows for one check only, even before its first look", s2 === "on", s2);
  await runDue();
  check("the restarted guard looks again", reads === 3 && g.check() === "on");
  clock += 90_000; await runDue();
  check("and keeps looking", reads === 4);
  const v = g.view();
  check("its view gives memory, the floor and the line", v.on && v.freeMb === 20000 && v.floorMb === 3072 && v.queue.slots === 2);
  const g2 = new PcGuard({ ...g.deps, read: async () => ({ procs: [], socks: [], freeCommitMb: 2500 }) });
  await g2.look();
  check("free memory is the lower of free RAM and free commit (RAM + page file)", g2.view().freeMb === 2500 && g2.view().paused === true, JSON.stringify(g2.view()));
}

/* ------------------------------------------------------------ the panel's words */
{
  const raw = { ok: true, now: T0, stale: false, watcher: "on", idleLimitMin: 5, idleWithWorkLimitMin: 5, chats: [], servers: [],
    guard: { freeMb: 2100, totalMb: 32000, floorMb: 3072, paused: true, queue: { slots: 2, used: 2, waiting: [{ kind: "build", what: "next build", waitedMin: 2 }] }, stopped: [{ at: new Date(T0 - 180_000).toISOString(), why: "test server on port 3652: its chat is gone" }] } };
  const r = readRunning(raw);
  check("the panel reads the guard", !!r?.guard && r.guard.used === 2 && r.guard.waiting.length === 1);
  check("low memory says so", /^Memory low: 2\.1 GB free \(under 3\.0 GB\) · new heavy jobs wait$/.test(guardWords(r.guard)), guardWords(r.guard));
  check("who waits is shown", waitingWords(r.guard) === "Waiting for a turn: next build 2 min", waitingWords(r.guard));
  check("the last stop is shown", lastStopWords(r.guard, T0) === "Last stopped 3 min ago: test server on port 3652: its chat is gone", lastStopWords(r.guard, T0));
  check("the key turns amber for low memory or a wait", worthALook(r));
  check("the foot names the guard, not the old idle watch", /The Helper stops a test server nobody used for 5 min/.test(watcherWords(r)));
  check("a restart is said as such", /started again/.test(watcherWords({ ...r, watcher: "started" })));
  const ok = readRunning({ ...raw, guard: { ...raw.guard, freeMb: 20600, paused: false, queue: { slots: 2, used: 1, waiting: [] } } });
  check("normal memory: free, the floor and the heavy count", guardWords(ok.guard) === "Memory 20.1 GB free (the Helper steps in under 3.0 GB) · heavy jobs 1 of 2", guardWords(ok.guard));
  check("an older Helper (no guard) keeps the old words", readRunning({ ...raw, guard: undefined }).guard === null);
}

/* ------------------------------------------- labels written by PowerShell (C84, 11 Dec) */
{
  // A lane labelled its hidden dev server from PowerShell: the file starts with a BOM and names the chat by its app id.
  const dir = mkdtempSync(join(tmpdir(), "pcguard-"));
  writeFileSync(join(dir, "9440.json"), "\uFEFF" + JSON.stringify({ pid: 9440, port: 3316, chat: "local_2aa67544", keep: "tests queued" }));
  const labels = readLabels(dir);
  check("a label with a BOM is read", labels.length === 1 && labels[0].port === 3316, JSON.stringify(labels));
  const procs = [proc(100, 1, "claude.exe", "claude"), proc(700, 996, "node.exe", "node next dev -p 3316", { mb: 3600 })];
  const sessions = [{ pid: 100, sessionId: "a2ab3af5", chat: "local_2aa67544", name: "🧭 SANDUI: sandbox", status: "busy", since: T0 }];
  const jobs = findJobs({ now: T0, procs, socks: [{ pid: 700, port: 3316, state: "Listen" }], sessions, labels, freeMb: 9000, totalMb: 32000, alive: (p) => p === 100 });
  const j = jobs.find((x) => x.port === 3316);
  check("its server, started hidden, belongs to the live chat named only by chat id", j?.owner === 100 && j?.orphan === false, JSON.stringify(j));
}

console.log(failed ? `${failed} failed, ${passed} passed` : `${passed}/${passed} passed`);
process.exit(failed ? 1 : 0);
