/**
 * The C-Panel shows the chats that are really running, under the names J sees in the desktop apps, and the Helper never
 * loses the group chat. Made-up files in a temporary folder; no server and no browser.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/osw1-cpanel-helper.mjs
 *
 * Covers: helper/server/groupchat.ts, helper/server/usage.ts, helper/server/lanes.ts, helper/server/agentChats.ts, helper/server/chatsNow.ts, helper/server/pcLanes.ts, helper/server/desktopTitles.ts, helper/server/bench.ts, helper/pcguard/guard.ts, helper/pcguard/programs.ts, src/features/agents/running/running.ts
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, truncateSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { pathToFileURL } from "node:url";
import { postGroupChat, readGroupChat } from "../helper/server/groupchat.ts";
import { isLiveRow, readUsage } from "../helper/server/usage.ts";
import { DEAD_WORDS, QUIET_RUN_WORDS, forgetKept, readLanes } from "../helper/server/lanes.ts";
import { readAgentChats } from "../helper/server/agentChats.ts";
import { benchReader } from "../helper/server/bench.ts";
import { forDisplay, freshen, readChatsNow, stopProgram } from "../helper/server/chatsNow.ts";
import { pcLaneControl } from "../helper/server/pcLanes.ts";
import { forgetDesktopTitleCaches, headFields, readClaudeDesktopTitles } from "../helper/server/desktopTitles.ts";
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

  /* A made-up `~/.claude`: transcripts in projects/, one <pid>.json per program in sessions/. */
  const claude = (name) => {
    const home = join(root, name), projects = join(home, "projects"), folder = join(projects, "C--work"), sessions = join(home, "sessions"), handovers = join(home, "pleo", "handovers");
    for (const d of [folder, sessions, handovers]) mkdirSync(d, { recursive: true });
    writeFileSync(join(handovers, "usage.json"), "{}");
    const lanes = join(handovers, "lanes.json"), at = { file: lanes, beats: join(home, "pleo", "agents", "lanes") };
    return {
      home, projects, handovers, transcript: (k) => join(folder, `${uuid(k)}.jsonl`),
      program: (pid, k, more = {}) => writeFileSync(join(sessions, `${pid}.json`), JSON.stringify({ pid, sessionId: uuid(k), startedAt: now - 300_000, ...more })),
      rows: (chats) => writeFileSync(lanes, JSON.stringify({ coordinators: [{ id: "c1", name: "C1", chats }] })),
      feed: () => Object.fromEntries(readLanes(at, now, { desktopDirs: noTitles, projects }).feed.coordinators[0].chats.map((c) => [c.id, c])),
      usage: () => Object.fromEntries(readUsage(handovers, { desktopDirs: noTitles, codexHome: join(root, "no-codex"), projects }).chats.map((c) => [c.id, c])),
    };
  };
  const line = (o) => JSON.stringify({ isSidechain: false, entrypoint: "sdk-cli", cwd: "C:\\work", effort: "medium", ...o }) + "\n";
  const asked = (min) => line({ type: "user", timestamp: ago(min), message: { role: "user", content: "Build the panel" } });
  const step = (id, min, content, read, out, stop = "tool_use") => line({ type: "assistant", timestamp: ago(min), message: { id, role: "assistant", model: "claude-opus-5-6", stop_reason: stop, content, usage: { input_tokens: 2, cache_creation_input_tokens: 0, cache_read_input_tokens: read, output_tokens: out } } });
  const tool = (name, input) => [{ type: "tool_use", id: `t-${name}`, name, input }];
  /* A pid that was real and is gone. */
  const deadPid = await new Promise((done) => { const c = spawn(process.execPath, ["-e", ""]); c.on("exit", () => done(c.pid)); });
  const run = (code, k, more = {}) => ({ id: `neon:${code}`, code, name: code, state: "work", sessionId: uuid(k), started: ago(5), lastSeen: ago(5), last: "Running Opus 5.6 (medium) via Antigravity Neon...", ...more });

  await check("a headless run shows its step, tokens, seconds and last activity while it works", () => {
    const c = claude("live"), t = c.transcript(21);
    c.rows([run("LIVE", 21)]); c.program(process.pid, 21);
    assert.equal(c.feed()["neon:LIVE"].state, "work", "no transcript yet: it is starting");
    forgetKept(); // a transcript that is not there is looked for again every 3 s
    writeFileSync(t, asked(5) + step("m1", 4, tool("Read", { file_path: "C:\\secret\\folder\\panel.ts" }), 1000, 50));
    let row = c.feed()["neon:LIVE"];
    assert.deepEqual([row.state, row.last, row.toolStatus, row.steps, row.tokens, row.contextTokens, row.elapsedSec, row.lastSeen, row.effort], ["work", "Read: panel.ts", "Read: panel.ts", 1, 1052, 1002, 300, ago(4), "medium"]);
    /* The file grows: only lanes.json's rows are as before. One request over two lines is counted once. */
    appendFileSync(t, step("m2", 1, [{ type: "text", text: "Now the tests." }], 2000, 10) + step("m2", 1, tool("Bash", { command: "cd /c/secret && node tests/panel.mjs" }), 2000, 90));
    row = c.feed()["neon:LIVE"];
    assert.deepEqual([row.last, row.steps, row.tokens, row.contextTokens, row.lastSeen], ["Bash: panel.mjs", 2, 1052 + 2092, 2002, ago(1)]);
    const u = c.usage()["neon:LIVE"];
    assert.deepEqual([u.live, u.statusLine, u.steps, u.tokens, u.contextEnd, u.lastSeen, u.effort], [true, "Bash: panel.mjs", 2, 3144, 2002, ago(1), "medium"]);
    assert.ok(u.elapsedSec >= 300 && u.elapsedSec < 400, String(u.elapsedSec));
    for (const said of [JSON.stringify(c.feed()), JSON.stringify(u)]) for (const secret of [uuid(21), "secret", "sessionId", String(c.home)]) assert.equal(said.includes(secret), false, secret);
  });

  await check("a run longer than 30 minutes is still working while it writes", () => {
    const c = claude("long");
    c.rows([run("LONG", 22, { started: ago(90), lastSeen: ago(90) })]); c.program(process.pid, 22, { startedAt: now - 90 * 60_000 });
    writeFileSync(c.transcript(22), asked(90) + step("m1", 1, tool("Edit", { file_path: "a.ts" }), 10, 1));
    assert.deepEqual([c.feed()["neon:LONG"].state, c.feed()["neon:LONG"].elapsedSec, c.usage()["neon:LONG"].live], ["work", 5400, true]);
  });

  await check("a last line still being written is waited for, never guessed at or counted twice", () => {
    const c = claude("partial"), t = c.transcript(23);
    c.rows([run("PART", 23)]); c.program(process.pid, 23);
    const next = step("m2", 1, tool("Edit", { file_path: "café-⚡.ts" }), 500, 5), cut = next.indexOf("caf") + 2;
    writeFileSync(t, asked(5) + step("m1", 3, tool("Grep", { pattern: "lanes" }), 100, 5) + "{broken}\n" + next.slice(0, cut));
    for (let k = 0; k < 2; k++) assert.deepEqual([c.feed()["neon:PART"].last, c.feed()["neon:PART"].steps, c.usage()["neon:PART"].tokens], ["Grep: lanes", 1, 107]);
    appendFileSync(t, next.slice(cut));
    assert.deepEqual([c.feed()["neon:PART"].last, c.feed()["neon:PART"].steps, c.usage()["neon:PART"].tokens], ["Edit: café-⚡.ts", 2, 107 + 507]);
    rmSync(t);
    assert.equal(c.feed()["neon:PART"].state, "work", "a transcript that went away breaks nothing");
  });

  await check("a dead program, or a long silence, is never shown as working", () => {
    const c = claude("dead"), open = (k, min) => writeFileSync(c.transcript(k), asked(min + 1) + step("m1", min, tool("Bash", { description: "Run the build" }), 10, 1));
    const ended = (k, min) => writeFileSync(c.transcript(k), asked(min + 1) + step("m1", min, [{ type: "text", text: "All done." }], 10, 1, "end_turn"));
    c.rows([run("CRASH", 31), run("LEFT", 32), run("JUST", 33), run("OVER", 34), run("HUNG", 35, { started: ago(60), lastSeen: ago(60) }), run("PID", 36, { pid: deadPid, sessionId: undefined }), run("OLD", 37, { started: ago(600), lastSeen: ago(600) }), run("SHUT", 38, { state: "done" })]);
    open(31, 0); c.program(deadPid, 31);          // crashed a moment ago: its file is still there, its pid is not
    open(32, 3);                                  // no program has it any more
    open(33, 1);                                  // the same, but only just: it may be starting or ending
    ended(34, 3);                                 // finished, and nobody closed its row
    open(35, 45); c.program(process.pid, 35, { startedAt: now - 60 * 60_000 }); // a pid that lives (hung, or given to another program), silent for 45 minutes
    open(38, 0);
    const f = c.feed(), u = c.usage(), of = (k) => [f[`neon:${k}`].state, f[`neon:${k}`].last, u[`neon:${k}`]?.live];
    assert.deepEqual(of("CRASH"), ["need", DEAD_WORDS, false]);
    assert.deepEqual(of("LEFT"), ["need", DEAD_WORDS, false]);
    assert.deepEqual(of("JUST"), ["work", "Bash: Run the build", true]);
    assert.deepEqual(of("OVER"), ["done", "All done.", false]);
    assert.deepEqual(of("HUNG"), ["park", QUIET_RUN_WORDS, false]);
    assert.deepEqual(of("PID"), ["need", DEAD_WORDS, false]);
    assert.deepEqual(of("OLD"), ["park", QUIET_RUN_WORDS, false]);
    assert.equal(f["neon:SHUT"].state, "done", "a closed row is left as written");
    assert.equal(f["neon:CRASH"].toolStatus, undefined);
    assert.equal(u["neon:HUNG"].elapsedSec, 900, "the clock stops at its last activity");
    /* A running program's file caught half written: nothing is called gone on that. */
    writeFileSync(join(c.home, "sessions", `${process.ppid}.json`), '{"pid":');
    assert.equal(c.feed()["neon:LEFT"].state, "work");
  });

  await check("every chat: names from all three apps, never an id or a placeholder; a dead chat is stopped", () => {
    const c = claude("apps"), desk = join(root, "desk3"), notes = join(root, "notes3"), index = join(root, "index3.jsonl"), codexDb = join(root, "codex3.sqlite");
    mkdirSync(join(desk, "org", "p"), { recursive: true }); mkdirSync(notes);
    const app = (k, title) => writeFileSync(join(desk, "org", "p", `local_${k}.json`), JSON.stringify({ sessionId: `local_${k}`, cliSessionId: uuid(k), title }));
    const chat = (k, name = "") => writeFileSync(c.transcript(k), (name ? JSON.stringify({ type: "custom-title", customTitle: name }) + "\n" : "") + asked(5) + step("m1", 4, tool("Read", { file_path: "a.ts" }), 10, 1));
    chat(41); app(41, "🚪 Panel — door & names"); c.program(process.pid, 41);
    chat(42, "⚡ OPUS_B18 · Opus Med"); app(42, "New Chat"); c.program(deadPid, 42);
    chat(43); app(43, uuid(43));
    writeFileSync(join(notes, `${uuid(44)}.pbtxt`), 'title:"⚡ Neon Bolt (C190)"\n');
    writeFileSync(index, JSON.stringify({ id: uuid(45), thread_name: "Astra: check the café 🔥", updated_at: ago(1) }) + "\n");
    const d = new DatabaseSync(codexDb);
    d.exec("CREATE TABLE threads (id TEXT, rollout_path TEXT, created_at INTEGER, updated_at INTEGER, source TEXT, cwd TEXT, title TEXT, first_user_message TEXT, name TEXT, model TEXT, reasoning_effort TEXT, thread_source TEXT)");
    d.prepare("INSERT INTO threads VALUES (?, '', ?, ?, 'vscode', '', 'x', 'Check it', 'New Chat', '', '', 'user')").run(uuid(45), Math.floor(now / 1000) - 60, Math.floor(now / 1000));
    d.close();
    const dirs = { projects: c.projects, sessions: join(c.home, "sessions"), desktop: [desk], neonLog: join(root, "none.json"), codexHome: join(root, "none"), codexDb, codexIndex: index, antigravityDb: join(root, "none.db"), antigravityAnnotations: notes };
    const got = new Map(readAgentChats(dirs, 48).chats.map((x) => [x.sessionId, x]));
    assert.deepEqual([41, 42, 43, 44, 45].map((k) => got.get(uuid(k))?.title), ["🚪 Panel — door & names", "⚡ OPUS_B18 · Opus Med", "Build the panel", "⚡ Neon Bolt (C190)", "Astra: check the café 🔥"]);
    assert.deepEqual([41, 42, 43].map((k) => got.get(uuid(k)).state), ["working", "stopped", "stopped"]);
    assert.equal(new Map(readAgentChats({ ...dirs, sessions: undefined }, 48).chats.map((x) => [x.sessionId, x.state])).get(uuid(43)), "working", "nothing known of its program: as before");
  });

  await check("running list: an old file lists only programs still there; an id is not a name", () => {
    const file = join(root, "chats-now.json"), write = (min) => writeFileSync(file, JSON.stringify({ updated: ago(min), chats: [{ pid: process.pid, name: "Here", status: "busy" }, { pid: deadPid, name: "Gone", status: "busy" }] }));
    write(10); assert.deepEqual(readChatsNow(file, "rest", now).chats.map((c) => c.name), ["Here"]);
    write(1); assert.equal(readChatsNow(file, "on", now).chats.length, 2, "a fresh file is the watch's own word");
    const base = { ...readChatsNow(file, "on", now), chats: [] }, live = { sessions: [{ pid: 1, chat: "local_a", name: "Its own name", status: "busy", since: now, sessionId: uuid(1) }], alive: new Set([1]), gone: new Set() };
    assert.deepEqual([uuid(1), "New Chat", "🧭 Real name"].map((t) => freshen(base, live, now, () => t).chats[0].name), ["Its own name", "Its own name", "🧭 Real name"]);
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

  await check("one dispatched run is one row in both lists of this PC, with its name, badge, clock and memory", async () => {
    const at = now - 600_000, p = (pid, ppid, name, cmd, mb, startMs = at + pid) => ({ pid, ppid, name, path: null, cmd, mb, cpuMs: 0, startMs });
    const opus = (pid, code, mb) => p(pid, 1, "node.exe", `node agents/neon/dispatch-opus.mjs --code ${code} --prompt "x"`, mb);
    const procs = [
      opus(3001, "ALPHA", 40), p(3002, 3001, "claude.exe", "claude -p x", 200), p(3003, 3002, "bash.exe", "bash -c x", 5),
      opus(3011, "BETA", 41), p(3012, 3011, "claude.exe", "claude -p x", 201),
      p(3021, 1, "node.exe", "node agents/neon/dispatch-codex.mjs --code GAMMA", 42), p(3022, 3021, "codex.exe", "codex exec -", 202),
      opus(3031, "ALONE", 43), p(3041, 1, "claude.exe", "claude", 204),
      /* A number Windows gave again: this dispatcher is newer than the chat, so it did not start it. */
      p(3052, 3051, "claude.exe", "claude", 205), { ...opus(3051, "LATER", 44), startMs: at + 9000 },
      opus(3061, "DELTA", 45), p(3062, 3061, "claude.exe", "claude -p x", 206),
    ];
    const s = (pid, name, status) => ({ pid, name, status, sessionId: `s${pid}`, chat: null, since: now - 300_000 });
    const sessions = [s(3002, "🧠 ALPHA · Reviewer", "busy"), s(3012, "🔧 BETA · Fixer", "idle"), s(3041, "J's own", "idle"), s(3062, "🧭 DELTA lead", "busy")];
    const want = [[3002, "🧠 ALPHA · Reviewer", "busy", 240], [3012, "🔧 BETA · Fixer", "running", 242], [3022, "GAMMA", "running", 244], [3031, "ALONE", "running", 43], [3041, "J's own", "idle", 204], [3051, "LATER", "running", 44], [3052, "Claude Code", "running", 205]];
    const brief = (rows) => rows.map((r) => [r.pid, r.name, r.status, r.mb]).sort((a, b) => a[0] - b[0]);

    mkdirSync(join(root, "once", "handovers"), { recursive: true });
    const applied = [], control = pcLaneControl(join(root, "once", "handovers", "lanes.json"), { scanLanes: async () => ({ procs, socks: [], sessions, now, labels: [] }) }, async (op, t) => (applied.push([op, t.map((x) => x.pid)]), true));
    const { lanes } = await control({ action: "list" }), isRun = (r) => r.pid < 3060 && ["claude", "codex", "dispatch-opus", "dispatch-codex"].includes(r.kind);
    assert.deepEqual(brief(lanes.filter(isRun)), want);
    assert.equal(lanes.find((l) => l.pid === 3002).startMs, at + 3002, "a Stop still names the chat's own program");
    assert.deepEqual(lanes.filter((l) => l.pid > 3060).map((l) => [l.pid, l.coord, l.blocked]).sort((a, b) => a[0] - b[0]), [[3061, false, true], [3062, true, false]], "a coordinator's chat under a plain dispatcher: both stay, both protected");
    await control({ action: "stop-idle" });
    assert.deepEqual(applied, [["stop", [3041]]], "a run between two turns is not idle");
    await control({ action: "stop", pid: 3002 });
    assert.deepEqual(applied[1], ["stop", [3002, 3003]], "its dispatcher is left to write down how the run ended");

    const base = { ok: true, now, updated: null, stale: false, watcher: "on", idleLimitMin: 10, idleWithWorkLimitMin: 60, servers: [], jobs: [],
      chats: procs.map((x) => ({ pid: x.pid, chat: null, name: "", status: "running", idleMin: 0, mb: x.mb, running: [], startedAt: x.pid === 3012 ? null : new Date(x.startMs).toISOString(), stopsAt: null })) };
    const live = { sessions: chatSessions(procs, sessions, readSeats()), alive: new Set(procs.map((x) => x.pid)), gone: new Set() };
    const seen = forDisplay(freshen(base, live, now)).chats, row = (pid) => seen.find((c) => c.pid === pid);
    assert.deepEqual(brief(seen.filter((c) => c.pid < 3060)), want, "the same rows as the other list");
    /* The badge id is what the Builder finds the run's step and tokens by. */
    assert.deepEqual([3002, 3012, 3022, 3031].map((k) => row(k).chat), ["neon:ALPHA", "neon:BETA", "neon:GAMMA", "neon:ALONE"]);
    assert.deepEqual([row(3002).startedAt, row(3012).startedAt], [new Date(at + 3002).toISOString(), new Date(at + 3011).toISOString()], "a chat too new for the last look has its dispatcher's clock");
  });

  await check("desktop titles: a big chat file is read only at its start, an unchanged one not at all, a rename at once", () => {
    const desk = join(root, "desk-big"), dir = join(desk, "org", "p"), file = join(dir, "local_big.json"), big = "x".repeat(900_000);
    mkdirSync(dir, { recursive: true });
    const title = () => readClaudeDesktopTitles([desk]).get(uuid(71))?.title;
    const write = (f, o) => writeFileSync(f, JSON.stringify(o)), chat = (t) => ({ sessionId: "local_big", cliSessionId: uuid(71), nested: { title: "A tool's title", list: ["}", { title: "\"" }] }, lastActivityAt: 5, title: t, servers: [{ title: "Not this", big }] });
    forgetDesktopTitleCaches();
    write(file, chat("🚪 Café \"door\" \\ names"));
    /* The end is cut off, so a read of the whole file would fail: only a read of its start can give the title. */
    truncateSync(file, 500_000);
    assert.equal(title(), "🚪 Café \"door\" \\ names");
    const was = statSync(file);
    writeFileSync(file, "?".repeat(was.size)); utimesSync(file, was.atime, was.mtime);
    assert.equal(title(), "🚪 Café \"door\" \\ names", "same size and time: not opened");
    write(file, chat("Second name"));
    assert.equal(title(), "Second name");
    /* The title after the big part, or no title at all: the whole file decides, as before. */
    write(file, { sessionId: "local_big", cliSessionId: uuid(71), lastActivityAt: 5, servers: [{ title: "Not this", big }], title: "At the end" });
    assert.equal(title(), "At the end");
    write(file, { sessionId: "local_big", cliSessionId: uuid(71), lastActivityAt: 5, servers: [{ title: "Not this", big }] });
    assert.equal(title(), undefined);
    assert.deepEqual(headFields('{"a":"1","b":-2.5,"c":{"a":"3"}}', ["a", "b"]), { a: "1", b: -2.5 });
    for (const cut of ['{"a":"1","b":12', '{"a":"1","b":"x', '{"a":"1"}', '[{"a":1,"b":2}]', '{"a":{"b":1},"b":2}', "", "?"]) assert.equal(headFields(cut, ["a", "b"]), null, cut);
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
