/**
 * The C-Panel shows the chats that are really running, under the names J sees in the desktop apps, and the Helper never
 * loses the group chat. Made-up files in a temporary folder; no server and no browser.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/osw1-cpanel-helper.mjs
 *
 * Covers: helper/server/groupchat.ts, helper/server/usage.ts, helper/server/lanes.ts, helper/server/agentChats.ts, helper/server/chatsNow.ts, helper/server/bench.ts, helper/pcguard/guard.ts, helper/pcguard/programs.ts, src/features/agents/running/running.ts
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { pathToFileURL } from "node:url";
import { postGroupChat, readGroupChat } from "../helper/server/groupchat.ts";
import { isLiveRow, readUsage } from "../helper/server/usage.ts";
import { forgetKept, readLanes } from "../helper/server/lanes.ts";
import { readAgentChats } from "../helper/server/agentChats.ts";
import { benchReader } from "../helper/server/bench.ts";
import { forDisplay, freshen, stopProgram } from "../helper/server/chatsNow.ts";
import { windowsReader } from "../helper/pcguard/guard.ts";
import { chatSessions, isChatHost, isChatProgram, readSeats } from "../helper/pcguard/programs.ts";
import { OLD_HELPER_WORDS, RETRY_WORDS, canAfter, canWords, jobName, keepsList, readRunning } from "../src/features/agents/running/running.ts";

const root = mkdtempSync(join(tmpdir(), "osw1-cpanel-"));
const now = Date.now(), ago = (min) => new Date(now - min * 60_000).toISOString();
const uuid = (k) => `00000000-0000-4000-8000-${String(k).padStart(12, "0")}`;
let n = 0;
const check = async (name, fn) => { await fn(); console.log(`ok ${++n} ${name}`); };
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const until = async (test, ms = 8000) => { for (const end = Date.now() + ms; !test() && Date.now() < end;) await new Promise((r) => setTimeout(r, 50)); return test(); };
const noTitles = { antigravityAnnotations: join(root, "none"), antigravityDb: join(root, "none.db"), claudeDesktop: [], codexIndex: join(root, "none.jsonl"), codexDb: join(root, "none.sqlite") };

try {
  await check("group chat: a broken file is left alone, byte for byte", () => {
    const file = join(root, "coord-groupchat.json");
    for (const bad of ['{"version":1,"messages":[{"id":"gc-1","te', "", "null", "[]", '{"messages":"lost"}']) {
      writeFileSync(file, bad);
      for (const post of [{ text: "hello" }, { action: "layout", layout: "ticker" }]) {
        const r = postGroupChat(file, post);
        assert.deepEqual([r.ok, r.status], [false, 503]);
        assert.equal(readFileSync(file, "utf8"), bad);
      }
    }
    assert.deepEqual(readGroupChat(file).messages, [], "a look still forgives it");
    rmSync(file);
    assert.equal(postGroupChat(file, { text: "one" }).ok, true, "no file yet: a new chat");
    assert.equal(postGroupChat(file, { text: "two" }).ok, true);
    assert.deepEqual(readGroupChat(file).messages.map((m) => m.text), ["one", "two"]);
    assert.deepEqual(readdirSync(root).filter((f) => /\.(lock|tmp)$/.test(f)), [], "no lock or half file left");
  });

  await check("group chat: a held lock is a 503, and nothing is written", () => {
    const file = join(root, "coord-groupchat.json"), before = readFileSync(file, "utf8");
    /* As agents/lib/atomic-store.mjs writes it, by a program that is alive. */
    writeFileSync(`${file}.lock`, JSON.stringify({ pid: process.pid, at: Date.now() }) + "\n");
    const r = postGroupChat(file, { text: "three" }, 120);
    assert.deepEqual([r.ok, r.status], [false, 503]);
    assert.equal(readFileSync(file, "utf8"), before);
    assert.ok(existsSync(`${file}.lock`), "someone else's lock stays");
    rmSync(`${file}.lock`);
  });

  await check("group chat: programs posting at the same time lose nothing", async () => {
    const file = join(root, "many", "coord-groupchat.json"), each = 12;
    mkdirSync(join(root, "many"));
    const code = `const { postGroupChat } = await import(${JSON.stringify(pathToFileURL(join(import.meta.dirname, "..", "helper", "server", "groupchat.ts")).href)});
      for (let i = 0; i < ${each}; i++) { const r = postGroupChat(process.argv[1], { text: process.argv[2] + i }, 20000); if (!r.ok) { console.error(r.error); process.exit(1); } }`;
    const codes = await Promise.all(["a", "b", "c"].map((who) => new Promise((done) => {
      spawn(process.execPath, ["--no-warnings", "--import", pathToFileURL(join(import.meta.dirname, "lib", "ts-resolve.mjs")).href, "--input-type=module", "-e", code, file, who], { stdio: ["ignore", "inherit", "inherit"] }).on("exit", done);
    })));
    assert.deepEqual(codes, [0, 0, 0]);
    assert.equal(new Set(readGroupChat(file).messages.map((m) => m.text)).size, 3 * each);
  });

  await check("usage: only a chat that moved in the last 30 minutes is working now", () => {
    assert.equal(isLiveRow({ state: "work", lastSeen: ago(1) }, now), true);
    assert.equal(isLiveRow({ state: "working", started: ago(5) }, now), true);
    for (const row of [{ state: "work", lastSeen: ago(1), archived: true }, { state: "work", lastSeen: ago(600) }, { state: "done", lastSeen: ago(1) }, { state: "work" }, { state: "work", lastSeen: "soon" }, {}]) assert.equal(isLiveRow(row, now), false, JSON.stringify(row));
    const dir = join(root, "usage");
    mkdirSync(dir);
    const chats = [
      { id: "neon:OLD", name: "Old", state: "work", archived: true, lastSeen: ago(600), contextTokens: 5 },
      { id: "neon:STALE", name: "Stale", state: "work", lastSeen: ago(600), contextTokens: 5 },
      { id: "neon:FRESH", name: "Fresh", state: "work", lastSeen: ago(1) },
      { id: "neon:BOTH", name: "Both", state: "work", lastSeen: ago(1) },
      { id: "neon:BOTHOLD", name: "Both old", state: "work", lastSeen: ago(600) },
    ];
    writeFileSync(join(dir, "lanes.json"), JSON.stringify({ coordinators: [{ id: "c1", chats }] }));
    writeFileSync(join(dir, "usage.json"), JSON.stringify({ chats: { a: { id: "neon:BOTH", name: "Both" }, b: { id: "neon:BOTHOLD", name: "Both old" } } }));
    const read = readUsage(dir, { desktopDirs: noTitles, codexHome: join(root, "no-codex") });
    assert.deepEqual(Object.fromEntries(read.chats.map((c) => [c.id, c.live])), { "neon:BOTH": true, "neon:BOTHOLD": false, "neon:OLD": false, "neon:STALE": false, "neon:FRESH": true });
  });

  await check("lanes: a dispatched chat has its desktop name, a rename shows, no session id leaves", () => {
    const dir = join(root, "handovers"), desk = join(root, "desk", "org", "project"), app = join(desk, "local_one.json");
    mkdirSync(dir); mkdirSync(desk, { recursive: true });
    const name = (title) => writeFileSync(app, JSON.stringify({ sessionId: "local_one", cliSessionId: uuid(1), title }));
    name("Panel names");
    writeFileSync(join(dir, "lanes.json"), JSON.stringify({ coordinators: [{ id: "c1", name: "C1", sessionId: uuid(9), chats: [
      { id: "neon:X", name: "X", state: "work", sessionId: uuid(1) }, { id: "neon:Y", name: "Y", state: "work", cliSessionId: uuid(1) },
      { id: "neon:Z", name: "Z", state: "work", conversationId: uuid(2) }, { id: "neon:J", name: "J's own", namedAt: ago(1), state: "work", sessionId: uuid(1) },
    ] }] }));
    const at = { file: join(dir, "lanes.json"), beats: join(root, "agents", "lanes") }, opts = { desktopDirs: { ...noTitles, claudeDesktop: [join(root, "desk")] } };
    const titles = () => readLanes(at, now, opts).feed.coordinators[0].chats.map((c) => c.desktopTitle);
    /* Titles are kept for a moment between reads: ask again until the rename is seen. */
    forgetKept();
    assert.deepEqual(titles(), ["Panel names", "Panel names", undefined, undefined]);
    const said = JSON.stringify(readLanes(at, now, opts));
    for (const secret of ["sessionId", "cliSessionId", "conversationId", uuid(1), uuid(2), uuid(9)]) assert.equal(said.includes(secret), false, secret);
    assert.equal(readLanes(at, now, opts).feed.coordinators[0].chats[0].id, "neon:X");
    name("Panel names, second go");
    return until(() => titles()[0] === "Panel names, second go").then((ok) => assert.ok(ok, "the rename shows with lanes.json untouched"));
  });

  await check("Antigravity: a chat that stopped hours ago is not working", () => {
    const db = join(root, "gemini.db"), d = new DatabaseSync(db);
    d.exec("CREATE TABLE conversation_summaries (conversation_id TEXT, title TEXT, preview TEXT, last_modified_time TEXT, workspace_uris TEXT, status TEXT, not_fully_idle INTEGER, killed INTEGER, nesting_depth INTEGER, parent_conversation_id TEXT)");
    const add = d.prepare("INSERT INTO conversation_summaries VALUES (?, 'A chat', '', ?, '[]', ?, ?, ?, 0, '')");
    add.run(uuid(1), ago(720), "", 1, 0); add.run(uuid(2), ago(1), "", 1, 0); add.run(uuid(3), ago(720), "RUNNING", 0, 0); add.run(uuid(4), ago(1), "", 1, 1); add.run(uuid(5), ago(720), "IDLE", 0, 0);
    d.close();
    const dirs = { projects: join(root, "none"), desktop: [], neonLog: join(root, "none.json"), codexHome: join(root, "none"), codexDb: join(root, "none.sqlite"), antigravityDb: db, antigravityAnnotations: join(root, "none") };
    const state = new Map(readAgentChats(dirs, 48, now).chats.map((c) => [c.sessionId, c.state]));
    assert.deepEqual([1, 2, 3, 4, 5].map((k) => state.get(uuid(k))), ["stopped", "working", "stopped", "stopped", "done"]);
  });

  if (process.platform === "win32") {
    await check("the guard's reader: closed and asked again it answers, and one PowerShell is left", async () => {
      const r = windowsReader();
      try {
        assert.ok(await r.load([process.pid]));
        const first = r.pid();
        const cut = r.load([process.pid]);
        r.close();
        assert.equal(await cut, null, "who was waiting is told at once");
        const again = r.load([process.pid]), second = r.pid();
        assert.equal((await again)?.[0]?.pid, process.pid);
        assert.ok(await until(() => !alive(first)), "the first one is gone");
        assert.notEqual(second, first);
        assert.equal(r.pid(), second, "the old one's late exit left the new one in place");
        assert.ok(await r.load([process.pid]));
        assert.equal(r.pid(), second);
        r.close();
        assert.ok(await until(() => !alive(second)), "none left");
      } finally { r.close(); }
    });
    await check("the Bench's reader: the same", async () => {
      const b = benchReader();
      try {
        assert.ok((await b.read()).ok);
        b.close();
        assert.ok((await b.read()).ok);
      } finally { b.close(); }
    });
  }

  await check("running list: desktop names, and no background programs; the guard still has them all", async () => {
    const claude = "C:\\Users\\x\\AppData\\Roaming\\Claude\\claude-code\\2.1\\claude.exe", codex = "C:\\Users\\x\\AppData\\Local\\OpenAI\\Codex\\bin\\codex.exe";
    const p = (pid, name, path, cmd) => ({ pid, name, path, cmd, startMs: now - 3_600_000 });
    const procs = [
      p(1001, "claude.exe", claude, `"${claude}" --output-format stream-json`), p(1002, "claude.exe", claude, `"${claude}" -p "restart codex.exe app-server and remote-control"`),
      p(1003, "claude.exe", claude, `"${claude}" remote-control --name "PC" --capacity 4`), p(1004, "codex.exe", codex, `${codex} -c features.x=true app-server --analytics-default-enabled`),
      p(1005, "codex.exe", codex, `${codex} exec "fix the app-server"`), p(1006, "claude.exe", claude, null),
    ];
    assert.deepEqual(procs.filter(isChatHost).map((x) => x.pid), [1003, 1004]);
    assert.ok(procs.every(isChatProgram), "every one still counts as a chat program for the guard");
    const files = [{ pid: 1001, sessionId: uuid(1), chat: "local_one", name: "new-folder-0a", status: "idle", since: now - 600_000 }, { pid: 1002, sessionId: uuid(2), chat: null, name: "🧭 new-folder-0b", status: "busy", since: now - 1000 }];
    const guards = chatSessions(procs, files, readSeats());
    assert.deepEqual(guards.map((s) => s.pid), procs.map((x) => x.pid), "the guard's list is whole");
    const base = { ok: true, now, updated: null, stale: false, watcher: "on", idleLimitMin: 10, idleWithWorkLimitMin: 60, chats: [], servers: [], jobs: [{ pid: 2000, kind: "bash", port: null, mb: 5, parts: 1, owner: 1004, orphan: false, inUse: true, ageMin: 1, names: [] }] };
    const live = { sessions: guards, alive: new Set(procs.map((x) => x.pid)), gone: new Set() };
    const names = { local_one: "Panel names", [uuid(2)]: "Second chat" };
    const whole = freshen(base, live, now, (chat, session) => names[chat] || names[session] || ""), seen = forDisplay(whole);
    assert.deepEqual(whole.chats.map((c) => c.pid), procs.map((x) => x.pid));
    assert.deepEqual(seen.chats.map((c) => [c.pid, c.name]), [[1001, "Panel names"], [1002, "Second chat"], [1005, "Codex / Astra"], [1006, "Claude Code"]]);
    assert.equal(seen.chats[1].coord, true, "a coordinator stays one under its desktop name");
    assert.deepEqual(freshen(base, live, now).chats.slice(0, 2).map((c) => c.name), ["new-folder-0a", "🧭 new-folder-0b"], "no titles: the names as before");
    /* A coordinator's background program still protects the job it owns. */
    mkdirSync(join(root, "stop", "handovers"), { recursive: true });
    const list = { ...whole, chats: whole.chats.map((c) => (c.pid === 1004 ? { ...c, coord: true } : c)) };
    const r = await stopProgram(join(root, "stop", "handovers", "lanes.json"), { pid: 2000 }, { look: async () => ({ name: "bash.exe", path: null, cmd: null }), stop: async () => assert.fail("must not stop") }, list);
    assert.deepEqual([r.ok, r.status], [false, 409]);
  });

  await check("Builder: a Java job is on the list", () => {
    const r = readRunning({ chats: [], servers: [], jobs: [{ pid: 7, kind: "java", mb: 9000, parts: 1 }, { pid: 8, kind: "mystery", mb: 1 }] });
    assert.deepEqual(r.jobs.map((j) => [j.pid, j.kind, j.mb]), [[7, "java", 9000]]);
    assert.equal(jobName(r.jobs[0], true), "Java program");
  });

  await check("Builder: only a Helper without the list is an old one; any other miss keeps the list", () => {
    assert.deepEqual([403, 404].map((s) => canAfter(s, false)), ["old-helper", "old-helper"]);
    assert.deepEqual([null, 500, 503, 429, 200].map((s) => canAfter(s, false)), Array(5).fill("retry"));
    assert.equal(canAfter(200, true), "yes");
    assert.deepEqual([canWords("old-helper"), canWords("retry"), canWords("yes")], [OLD_HELPER_WORDS, RETRY_WORDS, null]);
    assert.deepEqual(["yes", "retry", "old-helper", "no-helper", "checking"].map(keepsList), [true, true, false, false, false]);
  });
  console.log(`PASS ${n} checks`);
} finally { rmSync(root, { recursive: true, force: true, maxRetries: 5 }); }
