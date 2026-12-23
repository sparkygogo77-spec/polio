#!/usr/bin/env node
/**
 * C122 · "Build both" audit (Fable 5.2 Low): what the Opus pass left in Polio Studio, the desktop panel, the chats' tool
 * server and the coordinators' scripts. Pure node, no server, no browser; every file it writes is in a temp folder.
 *   node tests/c122-fable-studio-audit.mjs
 * Covers: helper/feeds/ideasAnswer.ts, helper/feeds/ideasLedger.ts, helper/mcp/studio.ts, helper/desktop/versions.mjs, helper/desktop/host.mjs, helper/studio/data.ts, helper/studio/stage.ts, helper/studio/studio.tsx
 */
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { PassThrough } from "node:stream";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const tmp = mkdtempSync(join(tmpdir(), "c122-fable-studio-"));
let bad = 0, n = 0;
const ok = async (name, fn) => { n++; try { await fn(); console.log(`  ok  ${name}`); } catch (e) { bad++; console.log(`  FAIL ${name}\n       ${String(e.stack || e).split("\n").slice(0, 4).join("\n       ")}`); } };
const T = (i) => `2026-12-23T10:0${i}:00.000Z`;
const src = (f) => readFileSync(join(ROOT, f), "utf8");

/* ------------------------------------------------------------------ 1. an answer only lands on a note */
const hand = join(tmp, "handovers");
mkdirSync(hand, { recursive: true });
writeFileSync(join(hand, "console-presses.json"), JSON.stringify([
  { at: T(1), kind: "say", text: "make the gun bigger" },
  { at: T(2), kind: "say", text: "Rated 7/10" },
  { at: T(3), kind: "option", text: "a button press" },
  { at: T(4), kind: "say", text: "⏹ Stop" },
]));
const A = await import("../helper/feeds/ideasAnswer.ts"), L = await import("../helper/feeds/ideasLedger.ts");
await ok("1a. a star, a button and a Stop key cannot be answered: the ledger would never show it", () => {
  for (const i of [2, 3, 4]) assert.equal(A.answerIdea(hand, { at: T(i), answer: "x" }).status, 404, T(i));
  assert.equal(existsSync(join(hand, "note-answers.json")), false, "nothing was written");
});
await ok("1b. a real note still can, and the ledger then shows that answer", () => {
  const r = A.answerIdea(hand, { at: T(1), answer: "on it" });
  assert.equal(r.ok, true);
  const got = L.readIdeas(hand, {});
  assert.deepEqual([got.counts.all, got.counts.open, got.ideas[0].answer], [1, 1, "on it"]);
  assert.equal(L.isIdeaRow({ at: T(1), kind: "say", text: "x" }), true);
  for (const row of [null, {}, { at: T(1), kind: "say", text: "Rated 3/10" }, { kind: "say", text: "x" }, { at: T(1), kind: "press", text: "x" }]) assert.equal(L.isIdeaRow(row), false, JSON.stringify(row));
});

/* ------------------------------------------------------------------ 2. the chats' tool server */
const S = await import("../helper/mcp/studio.ts");
const opts = { handovers: hand, helper: "http://127.0.0.1:9", site: false, send: async () => ({ ok: false, says: "no" }), fetch: async () => { throw new Error("off"); } };
await ok("2a. a line that never ends is dropped, and the next message is still answered", async () => {
  const input = new PassThrough(), output = new PassThrough(); let out = "";
  output.on("data", (c) => { out += c; });
  S.serveStudio(opts, input, output);
  const piece = "x".repeat(1024 * 1024);
  for (let i = 0; i < 9; i++) input.write(piece);
  input.write(`\n${JSON.stringify({ jsonrpc: "2.0", id: 7, method: "ping" })}\n`);
  await new Promise((r) => setTimeout(r, 150));
  const lines = out.trim().split("\n").map((l) => JSON.parse(l));
  assert.equal(lines[0].error.code, -32700);
  assert.match(lines[0].error.message, /too long/);
  assert.deepEqual(lines.at(-1), { jsonrpc: "2.0", id: 7, result: {} });
});
await ok("2b. ideas.answer through the tool refuses a press that is no note, and odd arguments", async () => {
  const call = (args) => S.handleStudio({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "ideas.answer", arguments: args } }, opts);
  for (const args of [{ at: T(2), answer: "x" }, { at: "yesterday", answer: "x" }, { at: T(1), answer: "x", done: "yes" }, { at: T(1), answer: "x", state: "done" }]) assert.equal((await call(args)).result.isError, true, JSON.stringify(args));
  assert.equal((await S.handleStudio({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "ideas.answer", arguments: [] } }, opts)).error.code, -32602);
  assert.equal(await S.handleStudio({ jsonrpc: "2.0", method: "notifications/initialized" }, opts), null);
  assert.equal((await S.handleStudio([], opts)).error.code, -32600);
});

/* ------------------------------------------------------------------ 3. the build that is current */
const V = await import("../helper/desktop/versions.mjs");
await ok("3a. a build that began earlier but ended later never takes the newer one's place", async () => {
  const out = join(tmp, "build"), older = V.stampOf(new Date("2026-12-23T10:00:00.000Z"), 11), newer = V.stampOf(new Date("2026-12-23T10:00:05.000Z"), 12);
  for (const v of [older, newer]) { mkdirSync(join(out, v), { recursive: true }); writeFileSync(join(out, v, "x.js"), ""); }
  const rec = (version) => ({ version, builtAt: new Date().toISOString(), files: ["x.js"], sources: ["package.json"] });
  assert.equal(await V.publish(out, rec(newer)), true);
  assert.equal(await V.publish(out, rec(older)), false);
  assert.equal(V.readCurrent(out).version, newer);
  assert.equal(await V.publish(out, rec(newer)), true, "the same build again is fine");
});

/* ------------------------------------------------------------------ 4. the desktop panel's door to Helper */
await ok("4a. a body that is not JSON is refused, not thrown; a reply that is not JSON comes through as it is", async () => {
  const host = src("helper/desktop/host.mjs");
  assert.ok(!/const \{ chatSlots \} = JSON\.parse\(body\)/.test(host), "the bare parse is gone");
  assert.equal((host.match(/catch \{ \/\* an answer that is not JSON goes to the page as it came \*\/ \}/g) ?? []).length, 2);
  /* The real function, when this checkout has the browser driver (it is only imported, no window opens). */
  let H = null;
  try { H = await import("../helper/desktop/host.mjs"); } catch { /* no playwright-core here: the source check above stands */ }
  if (!H) return;
  for (const body of ["nope", "null", undefined, '{"chatSlots":"3"}']) assert.equal((await H.panelRequest("/limits", "POST", body)).status, 400, String(body));
  for (const [p, m] of [["/lanes/../site", "GET"], ["//evil.example/health", "GET"], ["/health#x", "GET"], ["/lanes/answer?x=1", "POST"], [null, "GET"], ["/health", "PUT"]]) assert.equal((await H.panelRequest(p, m, "{}")).status, 403, String(p));
});

/* ------------------------------------------------------------------ 5. the Studio window */
const D = await import("../helper/studio/data.ts");
await ok("5a. a saved camera view that is not two different points is not used", () => {
  assert.equal(D.isView({ at: [1, 2, 3], to: [0, 0, 0] }), true);
  for (const v of [null, undefined, "x", {}, { at: [1, 2, 3] }, { at: [1, 2], to: [0, 0, 0] }, { at: [1, 2, null], to: [0, 0, 0] }, { at: [1, 2, NaN], to: [0, 0, 0] }, { at: "123", to: [0, 0, 0] }, { at: [1, 1, 1], to: [1, 1, 1] }]) assert.equal(D.isView(v), false, JSON.stringify(v));
  assert.match(src("helper/studio/stage.ts"), /if \(isView\(view\)\) \{ this\.camera\.position\.set\(/);
});
await ok("5b. the list's width follows the window, and every listener it adds is taken off again", () => {
  const s = src("helper/studio/studio.tsx");
  assert.match(s, /window\.addEventListener\("resize", fit\);\s*return \(\) => window\.removeEventListener\("resize", fit\);/);
  for (const f of ["helper/studio/studio.tsx", "helper/studio/IdeasTab.tsx", "helper/studio/stage.ts"]) {
    const t = src(f), on = (t.match(/\.addEventListener\("(focus|resize|visibilitychange)"/g) ?? []).length, off = (t.match(/\.removeEventListener\("(focus|resize|visibilitychange)"/g) ?? []).length;
    assert.equal(on, off, `${f}: ${on} added, ${off} taken off`);
  }
});

/* ------------------------------------------------------------------ 6. the coordinators' scripts (agents/neon, beside this checkout) */
const NEON = join(ROOT, "..", "agents", "neon");
if (!existsSync(join(NEON, "groupchat.mjs"))) console.log("  --  6. agents/neon is not beside this checkout: skipped");
else {
  const pleo = join(tmp, "pleo"), file = (f) => join(pleo, "handovers", f);
  mkdirSync(join(pleo, "handovers"), { recursive: true }); mkdirSync(join(pleo, "agents", "neon"), { recursive: true });
  for (const k of ["LANES_FILE", "USAGE_FILE", "GROUPCHAT_FILE", "ANTIGRAVITY_CONVERSATION_ID"]) delete process.env[k];
  process.env.NEON_PLEO = pleo;
  const at = (f) => pathToFileURL(join(NEON, f)).href;
  const G = await import(at("groupchat.mjs")), O = await import(at("dispatch-opus.mjs")), C = await import(at("dispatch-codex.mjs")), store = await import(pathToFileURL(join(NEON, "..", "lib", "atomic-store.mjs")).href);
  assert.ok(G.GROUPCHAT_FILE.startsWith(pleo), "the test must not reach the real Group Chat");

  await ok("6a. a link is never cleaned: not its path, its query, nor a hash-like word in it", () => {
    const links = ["https://polio-two.vercel.app/builder?x=abc1234", "https://github.com/sparky/polio/commit/9cea0d2d5f1", "http://127.0.0.1:47821/lanes/groupchat", "https://example.com/a#section-2"];
    for (const u of links) {
      assert.equal(G.condenseForGroupChat(`See ${u} now`), `See ${u} now`);
      assert.equal(G.plainLine(`See ${u} now`), `See ${u} now`);
      assert.equal(G.plainLine(`Done (${u}).`), `Done (${u}).`, "the bracket and the full stop are not the link's");
    }
    assert.equal(G.summaryLine("SUMMARY: Fixed it, live at https://polio-two.vercel.app/builder. Tell @J"), "Fixed it, live at https://polio-two.vercel.app/builder. Tell @J");
    assert.equal(G.plainLine("PR https://github.com/a/b/pull/12 in 9cea0d2d5 at C:\\Users\\Josh\\x\\menu.ts"), "PR https://github.com/a/b/pull/12 at menu.ts", "noise beside a link still goes");
  });
  await ok("6b. @J and the other tags stay, also through a cut; an email address is not a tag", () => {
    const plain = "mail j@J.com, then @J @coords @C122 @fable and @Josh";
    assert.equal(G.condenseForGroupChat(plain), plain);
    const cut = G.condenseForGroupChat(`Read https://polio-two.vercel.app/builder?tab=models today. ${"More words here. ".repeat(20)}over to @J`, { max: 120 });
    assert.ok(cut.length <= 120 && cut.startsWith("@J ") && cut.includes("https://polio-two.vercel.app/builder?tab=models"), cut);
  });
  await ok("6c. model names: a dot or a space is a version too, a date is not, Haiku is not Opus", () => {
    for (const [m, want] of [["claude-fable-5-2", "Fable 5.2"], ["claude-fable-5-2[1m]", "Fable 5.2"], ["fable-5.2", "Fable 5.2"], ["Fable 5.2", "Fable 5.2"], ["claude-opus-4-20250514", "Opus 4"], ["claude-sonnet-5-6-20261001", "Sonnet 5.6"],
      ["us.anthropic.claude-opus-5-6-v1:0", "Opus 5.6"], ["claude-haiku-4-5-20251001", "Haiku 4.5"], ["haiku", "Haiku"], ["fable", "Fable"], ["claude-3-5-sonnet-20241022", "Sonnet"], [undefined, "Opus 5.5"]]) assert.equal(O.modelDisplayName(m), want, String(m));
  });
  await ok("6d. a shared file that is there but not whole is never written over", () => {
    writeFileSync(file("coord-groupchat.json"), '{ "coordinators": [ { "id": "a" }');
    assert.throws(() => G.postGroupMessage({ fromId: "neon", text: "hello" }), /not whole JSON/);
    assert.equal(readFileSync(file("coord-groupchat.json"), "utf8"), '{ "coordinators": [ { "id": "a" }');
    assert.equal(existsSync(`${file("coord-groupchat.json")}.lock`), false, "the lock is given back");
    writeFileSync(file("empty.json"), "");
    assert.deepEqual(store.mutateJsonLocked(file("empty.json"), (c) => ({ ...c, a: 1 }), { fallback: { b: 2 } }), { b: 2, a: 1 }, "an empty or missing file still starts from the fallback");
    assert.deepEqual(store.mutateJsonLocked(file("new.json"), (c) => ({ ...c, a: 1 }), { fallback: {} }), { a: 1 });
  });
  await ok("6e. takeover with an unreadable seats.json changes nothing; --id needs a value", () => {
    const half = '{ "highest": 128, "seats": [ { "id": "antigravity-neon-1", "number": 126 },';
    writeFileSync(file("coord-groupchat.json"), JSON.stringify({ coordinators: [], messages: [] }));
    writeFileSync(file("seats.json"), half);
    const run = (...args) => spawnSync(process.execPath, [join(NEON, "takeover.mjs"), ...args], { encoding: "utf8", env: process.env, cwd: pleo });
    const r = run("--seat", "antigravity-neon-2", "--id", "conv-new");
    assert.equal(r.status, 2, r.stderr);
    assert.match(r.stderr, /seats\.json cannot be read/);
    assert.equal(readFileSync(file("seats.json"), "utf8"), half);
    assert.equal(existsSync(join(pleo, "agents", "neon", "antigravity-neon-2.json")), false, "not even this seat's own file");
    writeFileSync(file("seats.json"), JSON.stringify({ highest: 128, seats: [{ seat: "green", id: "antigravity-neon-1", number: 126, conversationId: "conv-1" }] }));
    assert.equal(run("--id", "--seat", "antigravity-neon-2").status, 2);
    assert.equal(JSON.parse(readFileSync(file("seats.json"), "utf8")).seats.length, 1);
  });
  await ok("6f. the note cursor: a note with a time that is no date, and a lane with no effort, do not stop the hand-on", () => {
    writeFileSync(file("coord-groupchat.json"), JSON.stringify({ coordinators: [], messages: [] }));
    writeFileSync(file("console-presses.json"), JSON.stringify([{ at: "sometime", kind: "say", text: "an odd one" }, { at: T(5), kind: "say", text: "a real one" }]));
    writeFileSync(file("note-answers.json"), JSON.stringify({ notes: [] }));
    writeFileSync(file("note-triage-cursor.json"), JSON.stringify({ lastCheckedAt: "z", batches: [] }));
    assert.equal(C.claimEndOfLaneNoteBatch("LANE", "🟢", undefined, "Finished: x"), 2);
    const cur = JSON.parse(readFileSync(file("note-triage-cursor.json"), "utf8"));
    assert.deepEqual([cur.pendingCount, cur.batches.length], [2, 1]);
    assert.ok(!(cur.lastCheckedAt >= T(5)), "the mark is not past the unanswered note");
    assert.equal(JSON.parse(readFileSync(file("coord-groupchat.json"), "utf8")).messages.length, 1, "and the lane still says it finished");
  });
}

rmSync(tmp, { recursive: true, force: true });
console.log(`\n${n - bad} of ${n} passed`);
process.exit(bad ? 1 : 0);
