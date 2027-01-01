/**
 * 🚪 C129DOOR (J, 23 Dec 2026: "I need my chats in the cpanel to match the names of the ones in the desktop apps amongst all 3
 * models"): the Helper lists every chat on the PC, Neon's hidden ones too, and hands over one chat's words a page at a time.
 *
 *   node --experimental-strip-types tests/agent-chats-door.mjs        made-up files in a temporary folder; no server needed
 *
 * Covers: helper/server/agentChats.ts, helper/server/lanes.ts, its two routes in helper/server/server.ts, the read list in helper/desktop/host.mjs, the phone door's no
 */
import assert from "node:assert/strict";
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { maskKeys, readAgentChat, readAgentChats, tokensOf } from "../helper/server/agentChats.ts";
import { forgetKept, readLanes } from "../helper/server/lanes.ts";

let n = 0;
const check = (name, fn) => { fn(); n++; console.log(`ok ${n} ${name}`); };
const root = mkdtempSync(join(tmpdir(), "agent-chats-")), now = Date.now(), iso = (ms) => new Date(ms).toISOString();
const dirs = { projects: join(root, "projects"), desktop: [join(root, "desk"), join(root, "not-there")], neonLog: join(root, "neon.json"), codexHome: join(root, "codex"), codexDb: join(root, "codex", "state.sqlite"), antigravityDb: join(root, "gemini.db") };
const proj = join(dirs.projects, "C--work"), id = (k) => `00000000-0000-4000-8000-${String(k).padStart(12, "0")}`;
for (const d of [proj, join(dirs.desktop[0], "a", "b"), dirs.codexHome]) mkdirSync(d, { recursive: true });
const J = (...r) => r.map((x) => JSON.stringify(x)).join("\n") + "\n";
const base = (entrypoint, at) => ({ parentUuid: null, isSidechain: false, timestamp: iso(at), cwd: "C:\\Users\\x\\work-one", entrypoint });
const user = (e, at, content, more = {}) => ({ ...base(e, at), type: "user", message: { role: "user", content }, ...more });
const says = (e, at, content, stop = "tool_use") => ({ ...base(e, at), type: "assistant", effort: "low", message: { model: "claude-opus-5-6", stop_reason: stop, content } });
const text = (t) => [{ type: "text", text: t }];
const put = (k, body, at = now) => { const f = join(proj, `${id(k)}.jsonl`); writeFileSync(f, body); utimesSync(f, at / 1000, at / 1000); return f; };
const list = (hours) => readAgentChats(dirs, hours, now + 1000).chats, chat = (k, app = "claude") => list().find((c) => c.id === `${app}:${id(k)}`);
const read = (k, more = {}, app = "claude") => readAgentChat(dirs, { id: `${app}:${id(k)}`, ...more }, now);
/* Made up, and put together here so that nothing key-shaped is ever kept in a file. */
const mix = "a1B2".repeat(9), KEY = ["sk", "test", mix].join("-");

try {
  /* 1 Neon by session · 2 desktop · 3 Neon by code and start · 4 huge · 5 only words · 6 old · 7 named in the terminal */
  put(1, J(user("sdk-cli", now - 60_000, `Reminder: be kind.\n\nFix the panel. <system-reminder>hush reminder</system-reminder> Key ${KEY}`),
    user("sdk-cli", now - 59_000, text("Base directory for this skill"), { isMeta: true }),
    says("sdk-cli", now - 50_000, [{ type: "thinking", thinking: "private thought" }]), says("sdk-cli", now - 49_000, text("I will look.\n\nSecond line.")),
    says("sdk-cli", now - 48_000, [{ type: "tool_use", id: "t1", name: "Bash", input: { command: "cat x", description: "Read the file" } }]),
    user("sdk-cli", now - 47_000, [{ type: "tool_result", tool_use_id: "t1", is_error: true, content: "tool output here" }]),
    { ...base("sdk-cli", now - 46_000), type: "attachment", attachment: { type: "queued_command", prompt: "Also this" } },
    { ...base("sdk-cli", now - 45_000), type: "attachment", attachment: { type: "queued_command", prompt: "<task-notification>x</task-notification>" } },
    says("sdk-cli", now - 40_000, text("All done."), "end_turn")));
  put(2, J({ type: "custom-title", customTitle: "Old name" }, user("claude-desktop", now - 9000, "hello"), says("claude-desktop", now - 8000, text("hi"))), now - 1000);
  writeFileSync(join(dirs.desktop[0], "a", "b", "local_desk.json"), JSON.stringify({ sessionId: "local_desk", cliSessionId: id(2), title: "🚪 The app's name", effort: "high" }));
  writeFileSync(join(dirs.desktop[0], "a", "b", "local_half.json"), '{"sessionId":"local_h');
  put(3, J(user("sdk-cli", now - 30_000, "Do job NEON_THREE now"), says("sdk-cli", now - 20_000, text("working on it"))), now - 2000);
  put(5, J(user("sdk-cli", now - 30_000, "Reminder: be kind.\n\n> **Just some words**\nmore"), says("sdk-cli", now - 20_000, text("x"))), now - 3 * 3_600_000);
  put(6, J(user("cli", now, "old")), now - 60 * 3_600_000);
  put(7, J(user("cli", now - 5000, "first words"), { type: "custom-title", customTitle: "First" }, { type: "custom-title", customTitle: "Renamed" }, says("cli", now - 4000, text("ok"), "end_turn")), now - 3000);
  mkdirSync(join(proj, id(1), "subagents"), { recursive: true });
  writeFileSync(join(proj, id(1), "subagents", `${id(99)}.jsonl`), J(user("sdk-cli", now, "a helper")));
  writeFileSync(dirs.neonLog, JSON.stringify({ items: [
    { at: iso(now - 61_000), code: "NEON_ONE", role: "Fixes the panel", prompt: "other", state: "done", sessionId: id(1) },
    { at: iso(now - 30_500), code: "NEON_THREE", role: "Astra's job of the same code", prompt: "for another app", state: "done" },
    { at: iso(now - 31_000), code: "NEON_THREE", role: "Third job", prompt: "not the same", state: "running" },
    { at: iso(now - 9 * 3_600_000), code: "Just", role: "Hours before", prompt: "Just some words", state: "done" },
  ] }));

  check("missing databases leave only Claude's chats, newest first", () => assert.deepEqual(list().map((c) => c.sessionId), [7, 2, 3, 1, 5].map(id)));
  check("Neon's chat, named by its session", () => { const c = chat(1); assert.equal(c.title, "NEON_ONE: Fixes the panel"); assert.deepEqual([c.titleFrom, c.startedBy, c.code, c.role, c.state, c.model, c.effort, c.folder, c.readable, c.desktopId], ["neon", "neon", "NEON_ONE", "Fixes the panel", "done", "claude-opus-5-6", "low", "work-one", true, null]); });
  check("the desktop app's own name wins", () => { const c = chat(2); assert.deepEqual([c.title, c.titleFrom, c.desktopId, c.startedBy, c.state], ["🚪 The app's name", "app", "local_desk", "app", "working"]); });
  check("Neon's chat, named by code and start time", () => assert.deepEqual([chat(3).title, chat(3).state], ["NEON_THREE: Third job", "working"]));
  check("the last custom title, for a terminal chat", () => assert.deepEqual([chat(7).title, chat(7).titleFrom, chat(7).startedBy], ["Renamed", "app", "terminal"]));
  check("else the first words; quiet for hours is stopped", () => assert.deepEqual([chat(5).title, chat(5).titleFrom, chat(5).state], ["Just some words more", "words", "stopped"]));
  check("hours widens the list, helpers are never on it", () => { assert.equal(list(72).length, 6); assert.ok(!list(72).some((c) => c.sessionId === id(99))); });

  check("a chat's time is its last words, not the last touch of its file", () => {
    put(20, J(user("claude-desktop", now - 30 * 3_600_000, "long over"), says("claude-desktop", now - 29 * 3_600_000, [{ type: "tool_use", id: "z", name: "Read", input: {} }])) + J({ type: "cost-state", cost: 1 }, { ...base("claude-desktop", now), type: "system", subtype: "x" }));
    const c = chat(20); assert.deepEqual([c.at, c.state], [now - 29 * 3_600_000, "stopped"]);
    put(20, J(user("cli", now - 90 * 3_600_000, "older still"), says("cli", now - 90 * 3_600_000, text("bye"), "end_turn"))); assert.equal(chat(20), undefined);
    put(21, J(user("cli", now - 3_600_000, "long step"), says("cli", now - 3_500_000, text("on it"))) + J({ type: "api-request", timestamp: iso(now - 5000) })); assert.equal(chat(21).state, "working");
  });
  check("the app's own notes after the end leave a chat done", () => {
    const end = [user("cli", now - 9000, "go"), says("cli", now - 8000, text("done"), "end_turn")];
    const state = (...more) => { put(22, J(...end, ...more)); return chat(22).state; };
    const cmd = user("cli", now - 6000, "<command-name>/cost</command-name>"), out = user("cli", now - 5000, "<local-command-stdout>1</local-command-stdout>");
    assert.equal(state(user("cli", now - 7000, "Caveat", { isMeta: true }), cmd, out), "done");
    assert.equal(state(user("cli", now - 5000, "<task-notification>x</task-notification>")), "done");
    assert.equal(state(user("cli", now - 5000, "summary", { isCompactSummary: true })), "done");
    assert.equal(state(cmd), "working"); assert.equal(state(user("cli", now - 5000, "more please")), "working");
    for (const k of [20, 21, 22]) rmSync(join(proj, `${id(k)}.jsonl`));
  });
  check("a page: prompts, words whole, one line a tool, nothing else", () => {
    const p = read(1), said = JSON.stringify(p);
    assert.deepEqual(p.items.map((i) => i.who), ["prompt", "agent", "tool", "prompt", "agent"]);
    assert.equal(p.items[1].text, "I will look.\n\nSecond line.");
    assert.deepEqual([p.items[2].text.split("\n")[0], p.items[2].tool, p.items[2].failed], ["Bash: Read the file", "Bash", true]);
    assert.ok(p.items[2].text.includes("cat x"), p.items[2].text);
    assert.equal(p.items[3].text, "Also this");
    for (const no of ["private thought", "tool output here", "hush reminder", "Base directory", "task-notification", KEY]) assert.ok(!said.includes(no), no);
    assert.equal(p.older, null);
  });
  check("a half-written last line is left for the next read", () => {
    const f = join(proj, `${id(1)}.jsonl`), more = JSON.stringify(says("sdk-cli", now, text("Later é words"), "end_turn"));
    appendFileSync(f, more.slice(0, 60)); assert.equal(read(1).items.length, 5); assert.equal(chat(1).state, "done");
    appendFileSync(f, more.slice(60) + "\n"); assert.equal(read(1).items.at(-1).text, "Later é words");
  });
  check("a huge file: the list and a page stay quick, pages join with none lost or doubled", () => {
    const rows = [J(user("sdk-cli", now - 90_000, "Huge one"))], fat = "x".repeat(200_000);
    for (let k = 0; k < 150; k++) rows.push(J({ type: "api-request-blob", message: fat }, says("sdk-cli", now, [{ type: "tool_use", id: `h${k}`, name: "Read", input: { file_path: `C:\\a\\f${k}.ts` } }]), user("sdk-cli", now, [{ type: "tool_result", tool_use_id: `h${k}`, is_error: k % 10 === 0, content: k === 75 ? "y".repeat(3_000_000) : "out" }])));
    rows.push(J(says("sdk-cli", now, text("Huge end"), "end_turn")));
    put(4, rows.join(""));
    let t = performance.now(); assert.equal(chat(4).title, "Huge one"); const listed = performance.now() - t;
    t = performance.now(); const newest = read(4), paged = performance.now() - t;
    assert.equal(newest.items.length, 40); assert.equal(newest.items.at(-1).text, "Huge end");
    assert.ok(listed < 1000 && paged < 1000, `${listed} ${paged}`);
    const all = []; let before = null, pages = 0;
    do { const p = read(4, { before, limit: 40 }); all.unshift(...p.items); before = p.older; pages++; } while (before && pages < 20);
    assert.equal(all.length, 152); assert.equal(new Set(all.map((i) => i.key)).size, 152); assert.equal(pages, 4);
    assert.deepEqual(all.filter((i) => i.who === "tool").map((i) => i.text.split("\n")[0]), Array.from({ length: 150 }, (_, k) => `Read: f${k}.ts`));
    assert.equal(all.filter((i) => i.failed).length, 15);
  });
  check("a bad id or cursor is refused in plain words", () => {
    for (const bad of ["", "claude:", "claude:../../secret", `claude:..\\${id(1)}`, `claude:${id(1)}/../x`, `other:${id(1)}`, id(1)]) assert.deepEqual(readAgentChat(dirs, { id: bad }), { ok: false, error: "That is not a chat's id." });
    assert.equal(read(1, { before: "../x" }).ok, false); assert.equal(read(98).ok, false); assert.equal(read(1, {}, "codex").ok, false);
  });
  check("keys and passwords are masked, plain words are not", () => {
    const gone = (before, value, after = "") => assert.ok(!maskKeys(before + value + after).includes(value), before);
    gone("key ", KEY); gone("password: ", "hunter22"); gone('"apiKey": "', "abc def", '"'); gone("MY_TOKEN=", "qwerty12"); gone("curl --token ", "hush99");
    gone("postgres://me:", "pw123", "@host/db"); gone("Authorization: Bearer ", "abcdefghijklmnop"); gone("", ["ghp", mix].join("_")); gone("", "AK" + "IA" + "ABCDEFGHIJKLMNOP"); gone("said ", mix);
    const pw = ["hunter", "2secret"].join("");
    for (const [a, z] of [["**Password:** ", ""], ["**Password**: ", ""], ["{\\\"password\\\": \\\"", "\\\"}"], ["| Password | ", " |"], ["| DB password (test) | `", "` |"], ["password:\n```\n", "\n```"], ["Password:\n\n```text\n", "\n```"], ["MY_DB_PASSWORD=", ""], ["--db-password ", ""], ["postgres://bob:", "@host/db"]]) gone(a, pw, z);
    gone("{\\\"password\\\": \\\"my pass ", "phrase", "\\\"}");
    /* A long line of anything must stay quick: every read of the Helper waits behind it. */
    for (const unit of ["_", "-", "a-", "aB3-_", "password", "password:", "--", "|", "| secret ", "a://b:", "eyJabcdefgh-", "<system-reminder>", " ", "\\\""]) {
      const blob = unit.repeat(Math.ceil(100_000 / unit.length)), t0 = performance.now(); maskKeys(blob);
      assert.ok(performance.now() - t0 < 500, `${JSON.stringify(unit)} took ${Math.round(performance.now() - t0)} ms`);
    }
    for (const [a, z] of [["DB_PASS=", ""], ["STRIPE_KEY=", ""], ["GITHUB_TOKEN_VALUE=", ""], ["Cookie: session=", ""], ["https://x.test/a?sig=", "&b=1"], ["tskey-auth-", ""]]) gone(a, pw + "abc", z);
    const B = ["-----BEGIN", "PRIVATE KEY-----"].join(" "), body = "QUJD".repeat(12);
    assert.ok(maskKeys(`It starts with ${B} and then
plain words follow.`).includes("plain words follow."));
    assert.ok(!maskKeys(`${B}
${body}
${body}`).includes(body)); assert.ok(!maskKeys(`${B}
${body}
${B.replace("BEGIN", "END")}`).includes(body));
    { const blob = `${B}
`.repeat(3500), t0 = performance.now(); maskKeys(blob); assert.ok(performance.now() - t0 < 1500, "many BEGIN lines"); }
    for (const same of ["MAX_TOKENS=94425", "cache_key = abc", "Cookie: the banner", "pass: yes"]) assert.equal(maskKeys(same), same);
    for (const same of ["| Token | Count |", "| Password | --- |", "tokens: 94,425"]) assert.equal(maskKeys(same), same);
    for (const same of ["The password is needed.", "token: 4500", "commit 9302ceb19", id(1), "src/features/agents/cpages/Conversation.tsx", "C123_OPUS_WAVE5_NOTES_HUD"]) assert.equal(maskKeys(same), same);
  });

  /* Codex and Antigravity: made-up databases with the columns the real ones have. */
  const roll = join(dirs.codexHome, "roll.jsonl"), outside = join(root, "outside.jsonl"), item = (payload) => ({ timestamp: iso(now), type: "response_item", payload });
  const said = (role, t) => item({ type: "message", role, content: [{ type: role === "assistant" ? "output_text" : "input_text", text: t }] });
  writeFileSync(roll, J({ timestamp: iso(now), type: "session_meta", payload: { type: "x" } }, said("developer", "rules"), said("user", "# AGENTS.md instructions for x"), said("user", "Codex, go"), item({ type: "reasoning", summary: [] }), item({ type: "custom_tool_call", name: "exec", status: "completed", input: "secret stuff" }), item({ type: "custom_tool_call_output", output: "out" }), said("assistant", "Codex did it"), { timestamp: iso(now), type: "event_msg", payload: { type: "task_complete" } }));
  writeFileSync(outside, J(said("user", "never")));
  const cdb = new DatabaseSync(dirs.codexDb);
  cdb.exec("CREATE TABLE threads (id TEXT, rollout_path TEXT, created_at INTEGER, updated_at INTEGER, source TEXT, cwd TEXT, title TEXT, first_user_message TEXT, name TEXT, model TEXT, reasoning_effort TEXT, thread_source TEXT)");
  const th = cdb.prepare("INSERT INTO threads VALUES (?,?,?,?,?,?,?,?,?,?,?,?)"), s = Math.floor(now / 1000);
  th.run(id(11), roll, s, s, "vscode", "C:\\w\\two", "Codex, go", "Codex, go", "Named in Codex", "gpt-6.3-astra", "medium", "user");
  th.run(id(12), outside, s, s, "exec", "C:\\w", "Codex words", "Codex words", null, null, null, "user");
  th.run(id(13), roll, s, s, '{"subagent":{}}', "C:\\w", "Guardian review", "", "Guardian review", null, null, "guardian_review");
  cdb.close();
  const gdb = new DatabaseSync(dirs.antigravityDb);
  gdb.exec("CREATE TABLE conversation_summaries (conversation_id text, title text, preview text, last_modified_time datetime, workspace_uris text, status text, not_fully_idle numeric, killed numeric, nesting_depth integer, parent_conversation_id text)");
  gdb.prepare("INSERT INTO conversation_summaries VALUES (?,?,?,?,?,?,0,0,0,'')").run(id(21), "⚡ Neon Ridge", "p", iso(now).replace("T", " ").replace("Z", "0000+00:00"), '["file:///c%3A/New%20folder"]', "CASCADE_RUN_STATUS_IDLE");
  gdb.close();
  check("Codex's names, its reviewers left out, its own record read", () => {
    const c = chat(11, "codex"); assert.deepEqual([c.title, c.titleFrom, c.startedBy, c.state, c.folder, c.readable], ["Named in Codex", "app", "app", "done", "two", true]);
    assert.equal(chat(13, "codex"), undefined);
    assert.deepEqual(read(11, {}, "codex").items.map((i) => [i.who, i.text]), [["prompt", "Codex, go"], ["tool", "secret stuff"], ["agent", "Codex did it"]]);
  });
  check("a Codex record outside Codex's folder is never opened", () => { assert.equal(chat(12, "codex").readable, false); assert.equal(read(12, {}, "codex").ok, false); });
  check("Antigravity's names, listed but not readable", () => { const c = chat(21, "antigravity"); assert.deepEqual([c.title, c.state, c.folder, c.readable, c.at], ["⚡ Neon Ridge", "done", "New folder", false, now]); assert.equal(read(21, {}, "antigravity").ok, false); });
  check("an Antigravity chat with its record here is read: prompts, words, tools with full commands/paths (secrets masked), never thinking or answers", () => {
    const brain = join(root, "brain"), at = iso(now), step = (n, source, type, more) => ({ step_index: n, source, type, status: "DONE", created_at: at, ...more });
    const put = (k, ...r) => { const d = join(brain, id(k), ".system_generated", "logs"); mkdirSync(d, { recursive: true }); writeFileSync(join(d, "transcript.jsonl"), J(...r)); };
    put(21,
      step(0, "USER_EXPLICIT", "USER_INPUT", { content: "<USER_REQUEST>\nFix the bow\n</USER_REQUEST>\n<ADDITIONAL_METADATA>\nlocal time\n</ADDITIONAL_METADATA>" }),
      step(1, "MODEL", "PLANNER_RESPONSE", { thinking: "private thought", tool_calls: [
        { name: "update_focus", args: { focus: JSON.stringify(`Running bow tests ${KEY}`) } },
        { name: "run_command", args: { toolSummary: JSON.stringify("Run unit tests"), CommandLine: JSON.stringify(`node tests/bow.mjs --token ${KEY}`) } },
        { name: "read_file", args: { Path: JSON.stringify("C:\\repo\\src\\Bow.java"), StartLine: "10", EndLine: "40" } },
        { name: "browser_open", args: {} },
      ] }),
      step(2, "MODEL", "GENERIC", { content: "tool answer" }), step(3, "SYSTEM", "SYSTEM_MESSAGE", { content: "app note" }), step(4, "SYSTEM", "CHECKPOINT", { content: "summary" }),
      step(5, "MODEL", "PLANNER_RESPONSE", { content: "The bow is fixed", thinking: "more" }));
    assert.equal(chat(21, "antigravity").readable, true);
    const p = read(21, {}, "antigravity"); assert.equal(p.title, "⚡ Neon Ridge");
    assert.deepEqual(p.items.map((i) => [i.who, i.tool, i.at]), [["prompt", null, now], ["tool", "run_command", now], ["tool", "read_file", now], ["tool", "browser_open", now], ["agent", null, now]]);
    assert.ok(p.items[1].focus?.startsWith("Running bow tests") && !p.items[1].focus.includes("a1B2"), p.items[1].focus);
    assert.ok(p.items[1].text.includes("Run unit tests") && p.items[1].text.includes("node tests/bow.mjs") && !p.items[1].text.includes("a1B2"), p.items[1].text);
    assert.ok(p.items[2].text.includes("Bow.java (L10-40)") && p.items[2].text.includes("C:\\repo\\src\\Bow.java"), p.items[2].text);
    assert.equal(p.items[3].text, "browser open");
    const end = read(21, { limit: 1 }, "antigravity"); assert.deepEqual(end.items.map((i) => i.text), ["The bow is fixed"]);
    assert.deepEqual(read(21, { limit: 5, before: end.older }, "antigravity").items.map((i) => i.tool ?? i.text), ["Fix the bow", "run_command", "read_file", "browser_open"]);
    assert.equal(read(22, {}, "antigravity").ok, false);
  });
  /* ---- the status line */
  const agy = (k, ...r) => { const d = join(root, "brain", id(k), ".system_generated", "logs"); mkdirSync(d, { recursive: true }); writeFileSync(join(d, "transcript.jsonl"), J(...r)); };
  const q = (s) => JSON.stringify(s), row = (n, source, type, ms, more) => ({ step_index: n, source, type, status: "DONE", created_at: iso(ms), ...more });
  const asks = (ms) => row(0, "USER_EXPLICIT", "USER_INPUT", ms, { content: "<USER_REQUEST>Go</USER_REQUEST>" }), calls = (n, ...tool_calls) => row(n, "MODEL", "PLANNER_RESPONSE", now, { thinking: "private thought", tool_calls });
  const answer = (n, size = 10) => row(n, "MODEL", "GENERIC", now, { content: "z".repeat(size) });
  check("an Antigravity chat asleep on its own timer says when it wakes, a woken one times only this turn, and its seat's name wins", () => {
    const gdb = new DatabaseSync(dirs.antigravityDb), when = iso(now).replace("T", " ").replace("Z", "0000+00:00");
    gdb.prepare("INSERT INTO conversation_summaries VALUES (?,?,?,?,?,?,1,0,0,'')").run(id(41), "⚡ Neon Ridge (C232) — Relay: biomes_moon_ui", "p", when, "[]", "CASCADE_RUN_STATUS_IDLE"); gdb.close();
    writeFileSync(join(root, "seats.json"), JSON.stringify({ seats: [{ name: "Neon Quake", number: 231, conversationId: id(41) }] }));
    const at = (n, ms, more) => row(n, "MODEL", "PLANNER_RESPONSE", ms, more), timer = { name: "schedule", args: { DurationSeconds: q("1200") } };
    const first = [asks(now - 3_300_000), at(1, now - 3_200_000, { tool_calls: [timer] }), at(2, now - 3_190_000, { content: "Waiting." })];
    const woke = row(3, "SYSTEM", "SYSTEM_MESSAGE", now - 30_000, { content: "wake" });
    agy(41, ...first, woke, at(4, now - 20_000, { tool_calls: [{ name: "run_command", args: {} }] }));
    let got = chat(41, "antigravity");
    assert.deepEqual([got.title, got.elapsedSec, got.wakesAt], ["⚡ Neon Quake (C231) — Relay: biomes_moon_ui", 31, undefined]);
    agy(41, ...first, woke, at(4, now - 20_000, { tool_calls: [timer] }), at(5, now - 10_000, { content: "✓ Checked." }));
    got = chat(41, "antigravity");
    assert.deepEqual([got.state, got.elapsedSec, got.wakesAt], ["working", undefined, now - 20_000 + 1_200_000]); assert.match(got.statusLine, /^Asleep, checks again at \d/);
    agy(41, ...first); assert.equal(chat(41, "antigravity").wakesAt, undefined, "a timer that never woke it is not called asleep");
    rmSync(join(root, "seats.json"));
  });
  check("a Claude chat says its newest step or words, and how long the turn has run", () => {
    const c = (...r) => { put(30, J(user("cli", now - 600_000, "first"), says("cli", now - 590_000, text("ok"), "end_turn"), user("cli", now - 120_000, "again"), ...r)); return chat(30); };
    let got = c(says("cli", now - 9000, text("Now the tests.")), says("cli", now - 8000, [{ type: "tool_use", id: "s", name: "Bash", input: { command: "secret stuff", description: "Run the panel tests" } }]), user("cli", now - 7000, [{ type: "tool_result", tool_use_id: "s", content: "tool output here" }]));
    assert.deepEqual([got.state, got.statusLine, got.elapsedSec], ["working", "Bash: Run the panel tests", 121]);
    got = c(says("cli", now - 8000, text(`## **All good** ${KEY} ${"word ".repeat(60)}\n\nmore`), "end_turn"));
    assert.equal(got.state, "done"); assert.ok(got.statusLine.startsWith("All good ") && [...got.statusLine].length <= 120 && !got.statusLine.includes("a1B2"), got.statusLine);
    assert.equal(got.elapsedSec, undefined, "no timer once it is done");
    assert.equal(chat(5).statusLine, undefined, "nothing for a chat quiet for over two hours");
    rmSync(join(proj, `${id(30)}.jsonl`));
  });
  check("the turn's start is kept while the file grows, and moves with the next prompt", () => {
    const f = put(31, J(user("cli", now - 300_000, "go"), says("cli", now - 200_000, text("a")))); assert.equal(chat(31).elapsedSec, 301);
    appendFileSync(f, J(says("cli", now - 100_000, text("b")))); assert.deepEqual([chat(31).elapsedSec, chat(31).statusLine], [301, "b"]);
    appendFileSync(f, J(user("cli", now - 50_000, "next"), says("cli", now - 40_000, text("c")))); assert.deepEqual([chat(31).elapsedSec, chat(31).statusLine], [51, "c"]);
    rmSync(f);
  });
  check("Antigravity: its focus, else its newest tool, else its words; also behind a big answer", () => {
    const said = (...r) => { agy(21, asks(now - 60_000), ...r); return chat(21, "antigravity").statusLine; };
    const run = { name: "run_command", args: { CommandLine: q("secret stuff"), toolSummary: q("Check the relay") } }, edit = { name: "edit_file", args: { Path: q("C:\\Users\\x\\My folder\\note.mjs") } };
    assert.equal(said(calls(1, { name: "update_focus", args: { focus: q("Fixing the bow") } }, run), answer(2), calls(3, edit)), "Fixing the bow");
    assert.equal(said(calls(1, run), answer(2)), "Check the relay"); assert.equal(said(calls(1, run, edit), answer(2)), "Editing note.mjs");
    assert.equal(said(calls(1, { name: "run_command", args: { CommandLine: q("secret stuff") } })), "Running a command");
    assert.equal(said(row(1, "MODEL", "PLANNER_RESPONSE", now, { content: "✓ The bow is fixed\n✓ More" })), "✓ The bow is fixed");
    assert.equal(said(calls(1, run), answer(2, 60_000)), "Check the relay");
    assert.equal(said(answer(1)), undefined);
  });
  check("each app's tokens, by its newest step", () => {
    const d = join(root, "tok"); mkdirSync(d, { recursive: true });
    const put = (n, ...r) => { const f = join(d, n); writeFileSync(f, J(...r)); return f; };
    const c = (usage, more = {}) => ({ type: "assistant", ...more, message: { role: "assistant", usage } });
    assert.equal(tokensOf("claude", put("c.jsonl", c({ input_tokens: 9 }), c({ input_tokens: 2, cache_creation_input_tokens: 100, cache_read_input_tokens: 5000, output_tokens: 40 }), c({ input_tokens: 77 }, { isSidechain: true }), user("cli", now, 'said "usage"'))), 5142);
    assert.equal(tokensOf("codex", put("x.jsonl", { type: "event_msg", payload: { type: "token_count", info: { total_token_usage: { total_tokens: 90000 }, last_token_usage: { input_tokens: 300, cached_input_tokens: 200, output_tokens: 20, total_tokens: 320 } } } }, { type: "event_msg", payload: { type: "token_count", info: null } })), 320);
    assert.equal(tokensOf("antigravity", put("g.jsonl", { source: "MODEL", type: "PLANNER_RESPONSE", input_tokens: 3257, cache_read_tokens: 508374, output_tokens: 1113 }, { source: "SYSTEM", type: "SYSTEM_MESSAGE" })), 512744);
    assert.equal(tokensOf("claude", put("n.jsonl", user("cli", now, "hi"))), 0, "none said, none shown");
  });
  check("Codex says its newest step", () => assert.equal(chat(11, "codex").statusLine, "Codex did it"));
  check("lanes: Antigravity coordinators and rows are live from their own record, dark ones are gone", () => {
    const hand = join(root, "board", "handovers"), h = (x) => iso(now - x * 3_600_000); mkdirSync(hand, { recursive: true });
    agy(41, asks(now - 90_000), calls(1, { name: "update_focus", args: { focus: q("Leading the lanes") } })); agy(42, asks(now - 60_000), calls(1, { name: "update_focus", args: { focus: q("Sculpting the ring") } }));
    agy(43, row(1, "MODEL", "PLANNER_RESPONSE", now - 90 * 3_600_000, { content: "Stopped" }));
    writeFileSync(join(hand, "seats.json"), JSON.stringify({ seats: [{ id: "antigravity-neon-1", conversationId: id(41) }] }));
    writeFileSync(join(hand, "lanes.json"), JSON.stringify({ coordinators: [
      { id: "antigravity-neon-1", name: "By its seat", state: "work", lastSeen: h(30), chats: [{ id: "helium-x", name: "X", state: "work", desktopId: id(42), lastSeen: h(1) }, { id: "local_y", name: "Y", state: "work", desktopId: "local_y", lastSeen: h(1), last: "as written" }] },
      { id: "antigravity-neon-2", name: "Dark", state: "work", conversationId: id(43), lastSeen: h(90), chats: [] },
    ] }));
    forgetKept();
    const none = join(root, "none"), read = readLanes({ file: join(hand, "lanes.json"), beats: join(root, "board", "beats") }, now, { projects: none, brain: join(root, "brain"), desktopDirs: { antigravityAnnotations: none, antigravityDb: none, claudeDesktop: [], codexIndex: none, codexDb: none } });
    const list = read.feed.coordinators, [x, y] = list[0].chats;
    assert.deepEqual(list.map((c) => c.id), ["antigravity-neon-1"]); assert.equal(list[0].statusLine, "Leading the lanes"); assert.ok(now - Date.parse(list[0].lastSeen) <= 60_000);
    assert.deepEqual([x.state, x.statusLine, x.toolStatus, x.elapsedSec, x.lastSeen], ["work", "Sculpting the ring", "Sculpting the ring", 60, iso(now)]);
    assert.deepEqual([y.state, y.last, y.statusLine], ["work", "as written", undefined], "a row with no record stands as written");
    assert.ok(!JSON.stringify(read.feed).includes(id(41)) && !JSON.stringify(read.feed).includes(id(42)), "no conversation id leaves the PC");
  });
  check("a database whose app is shut is read without leaving a file beside it", () => {
    const w = new DatabaseSync(dirs.codexDb); w.exec("PRAGMA journal_mode=WAL");
    w.prepare("UPDATE threads SET name = ? WHERE id = ?").run("Still in the log", id(11)); assert.ok(existsSync(dirs.codexDb + "-wal")); assert.equal(chat(11, "codex").title, "Still in the log");
    w.close(); assert.ok(!existsSync(dirs.codexDb + "-wal")); assert.equal(chat(11, "codex").title, "Still in the log");
    for (const x of ["-wal", "-shm"]) assert.ok(!existsSync(dirs.codexDb + x), x);
    const back = new DatabaseSync(dirs.codexDb); back.exec("PRAGMA journal_mode=DELETE"); back.close();
  });
  check("a locked, broken or changed database only leaves its rows out", () => {
    const lock = new DatabaseSync(dirs.codexDb); lock.exec("BEGIN EXCLUSIVE"); assert.equal(chat(11, "codex"), undefined); assert.ok(chat(21, "antigravity")); lock.exec("ROLLBACK");
    lock.exec("ALTER TABLE threads RENAME COLUMN title TO heading"); lock.close(); assert.equal(chat(11, "codex"), undefined);
    writeFileSync(dirs.antigravityDb, "not a database"); assert.equal(chat(21, "antigravity"), undefined); assert.ok(chat(1));
  });

  /* The real server on a port of its own, its home pointed at the made-up one: the same Origin check as /lanes/peek. */
  Object.assign(process.env, { USERPROFILE: root, HOME: root, APPDATA: join(root, "roaming"), LOCALAPPDATA: join(root, "local"), POLIO_CLAUDE_PROJECTS: dirs.projects });
  const hand = join(root, "pleo", "handovers"); mkdirSync(hand, { recursive: true });
  writeFileSync(join(hand, "lanes.json"), JSON.stringify({ lanes: [], iterations: [] })); writeFileSync(join(hand, "neon-prompts.json"), readFileSync(dirs.neonLog));
  const { startHelperServer } = await import("../helper/server/server.ts"), { Pairing } = await import("../helper/server/pairing.ts"), B = "https://polio-two.vercel.app";
  const helper = await startHelperServer({ runner: { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) }, pairing: new Pairing({ show: () => {} }), port: 0, builderOrigin: B, lanes: { file: join(hand, "lanes.json"), beats: join(root, "beats") }, modelHome: root, blender: null, modelCache: join(root, "cache") });
  try {
    const ask = async (path, origin, method = "GET") => { const a = await fetch(`http://127.0.0.1:${helper.port}${path}`, { method, headers: origin ? { origin } : {} }); return { status: a.status, cors: a.headers.get("access-control-allow-origin"), body: await a.json().catch(() => null) }; };
    const all = await ask("/lanes/agent-chats?hours=48", B), one = await ask(`/lanes/agent-chats/read?id=claude:${id(1)}&limit=2`, B), bad = await ask("/lanes/agent-chats/read?id=claude:..%2Fx", B);
    const no = [], pre = await ask("/lanes/agent-chats/read", B, "OPTIONS");
    for (const p of ["/lanes/peek", "/lanes/agent-chats", `/lanes/agent-chats/read?id=claude:${id(1)}`]) for (const o of ["https://evil.example", undefined]) no.push([p, o, await ask(p, o)]);
    check("the doors answer the Builder", () => { assert.equal(all.status, 200); assert.equal(all.cors, B); assert.ok(all.body.chats.some((c) => c.title === "NEON_ONE: Fixes the panel")); assert.equal(one.body.items.length, 2); assert.ok(one.body.older); assert.equal(pre.status, 204); });
    check("a bad id through the door", () => assert.deepEqual([bad.status, bad.body], [404, { ok: false, error: "That is not a chat's id." }]));
    check("another site, or no Origin, gets nothing, as with /lanes/peek", () => { for (const [p, o, a] of no) { assert.ok(a.status >= 400, `${p} ${o} ${a.status}`); assert.ok(!a.body?.chats && !a.body?.items); } });
    const { helperMay } = await import("../helper/server/phoneDoor.ts");
    check("the phone door never passes them on", () => { for (const p of ["/lanes/agent-chats", "/lanes/agent-chats?hours=48", "/lanes/agent-chats/read?id=x", "/lanes/%61gent-chats"]) assert.equal(helperMay(p, "GET"), null, p); assert.equal(helperMay("/lanes/peek", "GET"), "/lanes/peek"); });
    check("the desktop panel may read both", () => { const host = readFileSync(new URL("../helper/desktop/host.mjs", import.meta.url), "utf8"); assert.ok(host.includes('"/lanes/agent-chats", "/lanes/agent-chats/read"')); });
  } finally { await helper.close(); }
  console.log(`agent-chats-door: ${n} checks passed`);
} finally { rmSync(root, { recursive: true, force: true }); }
