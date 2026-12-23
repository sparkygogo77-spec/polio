// node tests/c117-wave2-pc-lanes.mjs
// Covers: helper/server/pcLanes.ts, helper/server/server.ts, helper/pcguard/control.ts, helper/pcguard/programs.ts
// Real loopback HTTP, pairing, guard, CLI and a fake Windows tree. No live lanes are touched.
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PcGuard, LOOK_NAMES } from "../helper/pcguard/guard.ts";
import { readChatsNow, freshen, stopProgram, isChatProgram } from "../helper/server/chatsNow.ts";
import { BUILDER_ORIGIN, startHelperServer } from "../helper/server/server.ts";
import { Pairing } from "../helper/server/pairing.ts";
import { run } from "../helper/cli/pc-lanes.mjs";

const root = mkdtempSync(join(tmpdir(), "c117-pc-"));
const handovers = join(root, "handovers"), file = join(handovers, "lanes.json");
const nowFile = join(root, "agents", "running", "chats-now.json");
const seatsFile = join(handovers, "seats.json");
const now = Date.now(), start = now - 30 * 60_000;
const proc = (pid, name, cmd = name, ppid = 1, path = null) =>
  ({ pid, ppid, name, path, cmd, mb: 10, cpuMs: 0, startMs: start + pid });
const procs = [
  proc(101, "claude.exe"), proc(102, "codex.exe", "codex exec --secret NEVER"),
  proc(103, "node.exe", '"C:\\Node JS\\node.exe" "D:\\other place\\dispatch-opus.mjs" --code AUDIT --prompt NEVER'),
  proc(104, "node.exe", "node ./dispatch-codex.mjs --code BUILD"),
  proc(105, "java.exe", "java org.gradle.launcher.daemon.bootstrap.GradleDaemon"),
  proc(106, "javaw.exe", "javaw -jar Test.jar", 102),
  proc(107, "node.exe", 'node "D:\\space here\\next\\dist\\bin\\next" dev -p 3999'),
  proc(108, "chrome.exe", "chrome --headless=new"), proc(109, "chrome.exe", "chrome --type=renderer --headless", 108),
  proc(110, "chrome.exe"), proc(111, "javaw.exe", "javaw -jar personal.jar"),
  proc(112, "node.exe", "node tests/foo.mjs dispatch-opus.mjs next dev"),
  proc(113, "claude.exe", "claude", 1, "C:\\Program Files\\Claude\\claude.exe"),
  proc(114, "claude.exe"), proc(115, "codex.exe"), proc(116, "claude.exe"),
  proc(117, "claude.exe"), proc(118, "claude.exe"), proc(119, "claude.exe"),
  proc(120, "codex.exe", "codex resume seat-uuid", 104),
  proc(121, "claude.exe"), proc(122, "powershell.exe", "powershell", 121),
  proc(123, "cli.exe"), proc(124, "node.exe", "node dispatch-opus.mjs"),
  proc(process.pid, "node.exe", "node helper/server/main.ts", 124),
];
const session = (pid, extra = {}) => ({ pid, name: "Lane " + pid, sessionId: "s" + pid, chat: null, status: "idle", since: now - 300_000, ...extra });
const sessions = [session(101), session(114, { name: "🧭 Main" }), session(115, { chat: "seated" }),
  session(116, { status: "busy" }), session(117, { since: now - 10_000 }), session(118), session(119, { since: start - 1 }), session(121)];
const calls = [];
let scanFails = false;
const guard = new PcGuard({
  read: async () => scanFails ? null : { procs, socks: [] }, sessions: () => sessions, seatsFile,
  labels: () => [], memory: () => ({ freeMb: 8000, totalMb: 16000 }), alive: () => true,
  helpers: (id) => Number(id === "s118"), stop: async () => assert.fail("no automatic stop"),
  log() {}, nowFile, dropLabel() {}, limits: () => ({ slots: 2, floorMb: 3072 }),
  clock: () => now, later: () => ({ cancel() {} }),
});
let code;
const pairing = new Pairing({ show: (v) => { code = v; } });
pairing.start();
const dockToken = pairing.finish(code).token;
const token = "coordinator-test-token", preview = "http://127.0.0.1:39881";
let helper;
try {
  mkdirSync(handovers);
  writeFileSync(file, "{}");
  writeFileSync(seatsFile, JSON.stringify({ seats: [{ id: "seated" }, { conversationId: "seat-uuid" }] }));
  assert(LOOK_NAMES.includes("codex"));
  assert.deepEqual(procs.filter(isChatProgram).slice(0, 4).map((p) => p.pid), [101, 102, 103, 104]);
  await guard.look();
  const base = readChatsNow(nowFile, "on", now);
  const live = freshen(base, guard.liveChats(), now);
  for (const list of [base, live]) {
    assert.equal(list.chats.find((c) => c.pid === 102).kind, "codex");
    assert.equal(list.chats.find((c) => c.pid === 103).kind, "dispatch-opus");
    assert(list.chats.find((c) => c.pid === 115).coord);
    assert(list.jobs.some((j) => j.kind === "java" && j.owner === 102));
    assert(!JSON.stringify(list).includes("NEVER"));
  }
  const legacy = { look: async (pid) => procs.find((p) => p.pid === pid), stop: async () => true };
  assert.equal((await stopProgram(file, { pid: 115, force: true }, legacy, live)).status, 409);
  assert.equal((await stopProgram(file, { pid: 108 }, { ...legacy, look: async () => proc(108, "chrome.exe") }, live)).status, 409);
  assert((await stopProgram(file, { pid: 105 }, legacy, live)).stopped);
  writeFileSync(join(root, "agents", "usage-limits.json"), JSON.stringify({ handoverTokens: 350000, warnTokens: 320000, private: "NEVER" }));
  helper = await startHelperServer({
    port: 0, pairing, guard, lanes: { file, beats: join(root, "beats") }, extraBuilderOrigins: [preview],
    runner: { subscribe: () => () => {}, snapshot: () => [], submit: () => ({}), control: async () => ({ ok: false }) },
    coordinatorToken: token, applyProcesses: async (action, targets) => {
      assert(targets.every((t) => t.startMs === start + t.pid));
      calls.push([action, targets.map((t) => t.pid)]);
      return true;
    },
  });
  const baseURL = "http://127.0.0.1:" + helper.port;
  const cli = (args) => run(args, { port: helper.port, token });
  const request = (body, auth = token, origin, extra = {}) => fetch(baseURL + "/lanes/all-pc" + (body ? "/control" : ""), {
    method: body ? "POST" : "GET", body: JSON.stringify(body),
    headers: { ...(auth && { authorization: "Bearer " + auth }), ...(origin && { origin }), ...extra },
  });
  for (const origin of [BUILDER_ORIGIN, preview]) {
    for (const method of ["OPTIONS", "GET"]) {
      const res = await fetch(baseURL + "/limits/usage", { method, headers: { origin } });
      assert.equal(res.headers.get("access-control-allow-origin"), origin);
      assert.equal(res.headers.get("vary"), "Origin");
      if (method === "GET") assert.deepEqual(await res.json(), { ok: true, handoverTokens: 350000, warnTokens: 320000 });
      else assert.equal(res.status, 204);
    }
  }
  const foreign = await fetch(baseURL + "/limits/usage", { headers: { origin: "https://evil.example" } });
  assert.equal(foreign.status, 403);
  assert(!foreign.headers.has("access-control-allow-origin"));
  for (const body of [undefined, { action: "stop", pid: 101 }]) {
    for (const auth of ["", "wrong"]) assert.equal((await request(body, auth)).status, 401);
    for (const origin of [preview, BUILDER_ORIGIN, "https://evil.example", "null"]) {
      const res = await request(body, token, origin);
      assert.equal(res.status, 403);
      assert(!res.headers.has("access-control-allow-origin"));
    }
    assert.equal((await request(body, token, undefined, { "sec-fetch-site": "cross-site" })).status, 403);
  }
  assert.equal((await request({ action: "list" }, dockToken, baseURL)).status, 200);
  pairing.unpair(dockToken);
  assert.equal((await request(undefined, dockToken, baseURL)).status, 401);
  const list = await cli(["--list"]);
  assert(!/NEVER|seat-uuid|Program Files|\.jar|--prompt/.test(JSON.stringify(list)));
  const row = (pid) => list.lanes.find((l) => l.pid === pid);
  for (const [i, kind] of ["claude", "codex", "dispatch-opus", "dispatch-codex", "gradle", "java", "server", "browser"].entries())
    assert.equal(row(101 + i).kind, kind);
  assert.equal(row(107).port, 3999);
  for (const pid of [109, 110, 111, 112, 113, 123]) assert(!row(pid));
  assert.deepEqual(list.lanes.filter((l) => l.idle).map((l) => l.pid), [101]);
  assert.equal((await cli(["--summary"])).coordinators, 3);
  for (const body of [{ action: "stop-idle", force: true }, { action: "stop", pid: "101" },
    { action: "pause" }, { action: "stop", pid: 101, force: "true" }, { action: "reboot" }])
    assert.equal((await request(body)).status, 400);
  for (const pid of [114, 115, 120]) {
    assert(row(pid).coord);
    for (const action of ["pause", "wake", "stop"]) assert.equal((await request({ action, pid })).status, 409);
  }
  for (const pid of [104, 124]) assert.equal((await request({ action: "stop", pid, force: true })).status, 409);
  assert.equal((await request({ action: "stop", pid: 110, force: true })).status, 404);
  assert.equal((await request({ action: "stop", pid: 105, startMs: start })).status, 409);
  await assert.rejects(cli(["--stop-idle", "--force"]));
  await assert.rejects(cli(["--stop", "1e2"]));
  assert.deepEqual(calls, []);
  await cli(["--pause", "108"]);
  assert.equal((await cli(["--summary"])).paused, 1);
  await cli(["--wake", "108"]);
  assert.equal((await cli(["--stop-idle"])).stopped, 1);
  await cli(["--stop", "102"]);
  await cli(["--stop", "115", "--force"]);
  assert.deepEqual(calls, [["pause", [108, 109]], ["wake", [108, 109]], ["stop", [101]], ["stop", [102, 106]], ["stop", [115]]]);
  writeFileSync(seatsFile, "{");
  assert.equal((await request({ action: "stop", pid: 101 })).status, 503);
  scanFails = true;
  assert.equal((await request()).status, 503);
  console.log("C117 PC lanes passed — classification, seats, idle safety, CORS, auth, control and CLI");
} finally {
  await helper?.close();
  guard.close();
  rmSync(root, { recursive: true, force: true });
}
