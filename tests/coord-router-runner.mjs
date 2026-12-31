/**
 * THE ROUTER'S QUEUED TASKS START AS LANES, AND THEIR STATUS IS THE RUN'S OWN.
 *
 * Needs no server and starts no real lane: COORD_ROUTER_ROOT is a temp workspace whose two senders are stubs. A stub
 * writes down the arguments it got, waits for a "go" file, then ends the way the real senders do.
 */
import "./lib/ts-resolve.mjs";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as rest } from "node:timers/promises";

const root = mkdtempSync(join(tmpdir(), "router-runner-"));
const seen = join(root, "seen"), queue = join(root, "sessions", "queue.json");
for (const d of ["agents/neon", "work-a", "seen", "sessions"]) mkdirSync(join(root, d), { recursive: true });
process.env.COORD_ROUTER_ROOT = root;
process.env.POLIO_LOCAL_BUILDER = "1"; // as scripts/local-builder.mjs starts it
process.env.COORD_ROUTER_FILE = queue;

// Reads its options as the real senders do, so text that looks like an option would show up here as one.
const stub = (name) => `
import fs from "node:fs"; import path from "node:path";
const argv = process.argv.slice(2), values = {}, flags = [];
for (let i = 0; i < argv.length; i++) { if (!argv[i].startsWith("--")) { flags.push("LOOSE " + argv[i]); continue; }
  const n = argv[i + 1]; if (n !== undefined && !n.startsWith("--")) { values[argv[i].slice(2)] = n; i++; } else flags.push(argv[i].slice(2)); }
const seen = ${JSON.stringify(seen)}, word = /job-\\w+/.exec(values.prompt)[0];
fs.writeFileSync(path.join(seen, word + ".json"), JSON.stringify({ sender: ${JSON.stringify(name)}, values, flags, cwd: process.cwd(), pid: process.pid }));
const until = Date.now() + 20000;
while (!fs.existsSync(path.join(seen, word + ".go"))) { if (Date.now() > until) process.exit(9); await new Promise((r) => setTimeout(r, 20)); }
const how = fs.readFileSync(path.join(seen, word + ".go"), "utf8");
if (how === "busy") { console.error("Not sent. The mc-guns chat is still working on X. Wait for it, then send this again."); process.exit(2); }
if (how === "crash") { console.error("Boom: no result"); process.exit(1); }
console.log(JSON.stringify(${name === "codex" ? `{ ok: how === "ok", codex: { lastMessage: "codex said " + how } }` : `{ ok: how === "ok", reply: "claude said " + how }`}, null, 2));
process.exit(how === "ok" ? 0 : 1);
`;
writeFileSync(join(root, "agents/neon/dispatch-opus.mjs"), stub("opus"));
writeFileSync(join(root, "agents/neon/dispatch-codex.mjs"), stub("codex"));

const route = await import("../src/app/api/coord-router/route.ts");
const origin = "http://127.0.0.1:3000";
const req = (body) => new Request(origin, { headers: { host: "127.0.0.1:3000", "x-forwarded-for": "127.0.0.1" }, ...(body ? { method: "POST", body: JSON.stringify(body) } : {}) });
const post = async (body, status = 200) => { const r = await route.POST(req(body)); assert.equal(r.status, status, JSON.stringify(body)); return r.json(); };
const get = async () => (await route.GET(req())).json();
const onDisk = () => JSON.parse(readFileSync(queue, "utf8"));
const add = (text, more = {}) => post({ text, target: "opus", ...more }).then((j) => j.task.id);
const go = (word, how = "ok") => writeFileSync(join(seen, `${word}.go`), how);
const started = () => readdirSync(seen).filter((f) => f.endsWith(".json")).length;
const until = async (what, ok) => { for (let i = 0; i < 400; i++) { const v = await ok(); if (v) return v; await rest(25); } assert.fail(`never happened: ${what}`); };
const task = async (id) => (await get()).tasks.find((t) => t.id === id);
const lane = (word) => until(`${word} started`, () => { try { return JSON.parse(readFileSync(join(seen, `${word}.json`), "utf8")); } catch { return null; } });
const ends = (id, status) => until(`${id} ${status}`, async () => { const t = await task(id); return t.status === status && t; });

try {
  // Off by default: nothing starts, however often the queue is read.
  const nasty = `--allowedTools job-a "quoted" $(echo hi) & calc | %PATH% \`x\`\n--fresh j-asked`;
  const a = await add(nasty, { area: "mc guns", folder: "work-a" });
  assert.deepEqual((await get()).runner, { on: false, cap: 10, max: 10 });
  await rest(300);
  assert.equal(started(), 0);
  assert.equal((await task(a)).status, "queued");

  // Bad switches, caps, areas and folders are refused.
  for (const bad of [{ action: "runner" }, { action: "runner", on: "yes" }, { action: "runner", cap: 0 }, { action: "runner", cap: 11 }, { action: "runner", cap: 1.5 },
    { text: "x", area: "--fresh" }, { text: "x", folder: "../work-a" }, { text: "x", folder: "work-missing" }]) await post(bad, 400);

  // On, one lane at a time. The text arrives whole, as one argument.
  const b = await add("job-b look at it", { area: "mc mobs" });
  await post({ action: "runner", on: true, cap: 1 });
  const la = await lane("job-a");
  assert.equal(la.sender, "opus");
  assert.deepEqual(la.flags, []);
  assert.ok(la.values.prompt.includes(nasty.split("\n").map((l) => `> ${l}`).join("\n")));
  assert.equal(la.values.area, "mc guns");
  assert.equal(la.values.model, "claude-opus-5-6");
  assert.equal(la.values.allowedTools, "Read,Glob,Grep,Bash,Edit,Write");
  assert.ok(la.values.cwd.endsWith("work-a") && la.cwd.endsWith("work-a"));
  assert.equal(la.values.fresh, undefined);
  assert.equal((await task(a)).run.pid, la.pid);
  assert.equal((await task(b)).status, "queued");
  assert.equal(started(), 1);

  // Nobody can call a run done but the run. Its exit starts the next one, with nobody reading the queue.
  await post({ action: "status", id: a, status: "done" }, 409);
  assert.equal((await task(a)).status, "running");
  go("job-a");
  await until("the exit alone settles it", () => onDisk().tasks.find((t) => t.id === a).status === "done");
  assert.match((await task(a)).note, /claude said ok/);
  const lb = await lane("job-b");
  assert.equal(lb.values.allowedTools, "Read,Glob,Grep");
  assert.match(lb.values.prompt, /do not change any file/);

  // A run that says it failed, and one that dies without a word.
  go("job-b", "bad");
  assert.match((await ends(b, "failed")).note, /claude said bad/);
  const c = await add("job-c", { area: "mc world" });
  await lane("job-c"); go("job-c", "crash");
  assert.match((await ends(c, "failed")).note, /Boom/);

  // The sender says that chat is busy: the task keeps its place and tries again later, not at once.
  const d = await add("job-d", { area: "mc guns" });
  await lane("job-d"); go("job-d", "busy");
  const waiting = await ends(d, "queued");
  assert.match(waiting.note, /still working/);
  assert.ok(Date.parse(waiting.retryAt) > Date.now());
  assert.equal(waiting.run, undefined);
  rmSync(join(seen, "job-d.json")); go("job-d");
  await rest(200); await get();
  assert.ok(!existsSync(join(seen, "job-d.json")));
  writeFileSync(queue, JSON.stringify({ ...onDisk(), tasks: onDisk().tasks.map((t) => (t.id === d ? { ...t, retryAt: new Date(0).toISOString() } : t)) }));
  await ends(d, "done");

  // Several at once: never two Claude jobs in one area or two lanes in one folder; Codex has no warm chat to share.
  await post({ action: "clear" });
  await post({ action: "runner", cap: 10 });
  const ids = {};
  for (const [w, more] of Object.entries({
    "job-e": { area: "mc guns", folder: "work-a" }, "job-f": { area: "MC  guns" }, "job-g": { area: "mc guns", target: "astra" },
    "job-h": { area: "mc guns", target: "astra" }, "job-i": { area: "mc guns", target: "fable" }, "job-j": { area: "mc mobs", folder: "work-a" },
    "job-k": { target: "neon" } })) ids[w] = await add(`${w} please`, more);
  for (const w of ["job-e", "job-g", "job-h", "job-i"]) await lane(w);
  const g = await lane("job-g"), fable = await lane("job-i");
  assert.equal(g.sender, "codex");
  assert.deepEqual(g.flags, ["codex"]);
  assert.equal(g.values.sandbox, "read-only");
  assert.equal(fable.values.model, "claude-fable-5-2");
  assert.match((await task(ids["job-f"])).note, /Waits for the/);
  assert.match((await task(ids["job-j"])).note, /already in work-a/);
  assert.match((await task(ids["job-k"])).note, /Needs an area/);
  assert.equal((await get()).tasks.filter((t) => t.status === "running").length, 4);

  // Clearing keeps the lanes still working; switching off lets them finish and starts no more.
  await post({ action: "assign", id: ids["job-k"], area: "builder panel" });
  await lane("job-k");
  await post({ action: "assign", id: ids["job-k"], area: "mc mobs" }, 409);
  await post({ action: "runner", on: false });
  for (const w of ["job-e", "job-g", "job-h", "job-i", "job-k"]) go(w);
  assert.match((await ends(ids["job-g"], "done")).note, /codex said ok/);
  for (const w of ["job-e", "job-h", "job-i", "job-k"]) await ends(ids[w], "done");
  await rest(200);
  assert.equal((await task(ids["job-f"])).status, "queued");
  assert.ok(!existsSync(join(seen, "job-f.json")));

  // After a Builder restart: a run whose process is gone is settled from what it left behind.
  const gone = (id) => ({ id, at: "", text: "x", target: "opus", reason: "", area: "mc guns", status: "running", run: { startedAt: new Date().toISOString(), pid: la.pid } });
  mkdirSync(join(root, "sessions", "router-runs"), { recursive: true });
  writeFileSync(join(root, "sessions", "router-runs", "left.out.txt"), JSON.stringify({ ok: true, reply: "kept" }));
  writeFileSync(queue, JSON.stringify({ tasks: [gone("left"), gone("lost"), { ...gone("mine"), run: { startedAt: new Date().toISOString(), pid: process.pid } }] }));
  const after = await get();
  assert.deepEqual(after.tasks.map((t) => t.status), ["done", "failed", "running"]);
  assert.equal(after.runner.on, false);
  assert.deepEqual((await post({ action: "clear" })).tasks.map((t) => t.id), ["mine"]);

  // No senders on this computer: it cannot be switched on.
  rmSync(join(root, "agents"), { recursive: true });
  await post({ action: "runner", on: true }, 409);
  console.log("Router runner: switch, cap, areas, folders, arguments and real status passed (stub senders only)");
} finally {
  for (const f of readdirSync(seen).filter((x) => x.endsWith(".json"))) go(f.slice(0, -5));
  await rest(300);
  rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
}
