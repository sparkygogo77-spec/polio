#!/usr/bin/env node
/**
 * 📊 PANEL96: the one task line's rules (src/features/agents/taskline/lineRules.ts), no page.
 *   node --import ./tests/lib/ts-resolve.mjs tests/taskline.mjs
 */
import assert from "node:assert/strict";
import { parseWork, lineAgents, phaseOf, steerMarks, rollAt, rollable, lineWords, span, xAt, ticks, lookOf, tally, modelWords, tokWords, QUIET_MS, LOST_MS, groupLanes, jobWords, modelChip, plainLast, verdictOf } from "../src/features/agents/taskline/lineRules.ts";

let n = 0;
const t = (name, fn) => { fn(); n++; console.log("ok", name); };
const now = Date.parse("2026-12-17T21:10:00Z");
const iso = (minAgo) => new Date(now - minAgo * 60_000).toISOString();

const history = [
  { at: iso(40), text: "[Work] 🧭 RELAY96 | Working | wave issued once", public: true },
  { at: iso(30), text: "[Work] 📊 PANEL96 | Working | reading entry 2388" },
  { at: iso(25), text: "not a work line" },
  { at: iso(20), text: "[Work] Handoff | Working | five ids" },
  { at: iso(18), text: "[Work] 🏙 CITY96 | Open | blocked on a seed" },
  { at: iso(10), text: "[Work] 📊 PANEL96 | Test | three looks at 1366" },
  { at: iso(5), text: "[Work] 🔫 ARMORY96 | Ready | three builds" },
  { at: iso(4), text: "[Work] 🔫 ARMORY96 | Working | private", public: false },
  { at: "bad", text: "[Work] X | Working | no time" },
];

t("parseWork keeps Work lines only, public, oldest first, with code and emoji", () => {
  const ev = parseWork(history);
  assert.equal(ev.length, 6);
  assert.deepEqual(ev.map((e) => e.code), ["RELAY96", "PANEL96", "Handoff", "CITY96", "PANEL96", "ARMORY96"]);
  assert.equal(ev[1].emoji, "📊");
  assert.equal(ev[2].emoji, "");
  assert.equal(ev.at(-1).status, "Ready");
});

t("phases: queued, saved, active, test, waiting, returned, open", () => {
  const w = (status, minAgo) => ({ at: now - minAgo * 60_000, status });
  assert.equal(phaseOf({ pending: true }, null, now), "queued");
  assert.equal(phaseOf({}, null, now), "saved");
  assert.equal(phaseOf({ busy: true }, null, now), "active");
  assert.equal(phaseOf({}, w("Working", 2), now), "active");
  assert.equal(phaseOf({}, w("Test", 2), now), "test");
  assert.equal(phaseOf({}, w("Working", QUIET_MS / 60_000 + 1), now), "waiting");
  assert.equal(phaseOf({ busy: true }, w("Working", 60), now), "active");
  assert.equal(phaseOf({}, w("Ready", 1), now), "returned");
  assert.equal(phaseOf({}, w("Open", 1), now), "open");
});

const dirs = [
  { id: "S004", to: ["PANEL96"], text: "role labels", state: { PANEL96: { savedAt: iso(5), seenAt: iso(4), ackAt: iso(3), ackText: "done" } } },
  { id: "S005", to: ["PANEL96", "CITY96"], text: "fields", state: { PANEL96: { savedAt: iso(5), seenAt: iso(4) }, CITY96: { savedAt: iso(5) } } },
  { id: "S006", to: ["PANEL96"], text: "tested one", state: { PANEL96: { savedAt: iso(5), seenAt: iso(4), ackAt: iso(3), testedAt: iso(1), testedText: "ok" } } },
];
t("steering marks read RELAY96's fields as written: saved, read, acknowledged, tested", () => {
  assert.deepEqual(steerMarks(dirs, "PANEL96").map((s) => `${s.id}:${s.mark}`), ["S004:acknowledged", "S005:read", "S006:tested"]);
  assert.deepEqual(steerMarks(dirs, "CITY96").map((s) => s.mark), ["saved"]);
  assert.deepEqual(steerMarks(undefined, "X"), []);
  assert.equal(steerMarks(dirs, "PANEL96")[2].effect, "ok");
});

const agents = [
  { id: "c", code: "RELAY96", label: "RELAY96", emoji: "🧭", colour: "#f0f", kind: "coordinator", busy: true, doing: "Running a command", since: now - 30_000 },
  { id: "p", code: "PANEL96", label: "PANEL96", emoji: "📊", colour: "#0ff", kind: "lane", tokens: 1000, out: 100 },
  { id: "m", code: "MOTION96", label: "MOTION96", emoji: "🕷", colour: "#ff0", kind: "lane" },
  { id: "pending:b", code: "BLAST96", label: "BLAST96", emoji: "💥", colour: "#f80", kind: "lane", pending: true },
  { id: "p2", code: "panel96", label: "dup", emoji: "", colour: "", kind: "lane" },
];
t("every agent once, coordinator first, codes only in Work lines added, running before returned", () => {
  const rows = lineAgents(agents, parseWork(history), dirs, now);
  const codes = rows.map((r) => r.code);
  assert.equal(codes[0], "RELAY96");
  assert.equal(new Set(codes.map((c) => c.toUpperCase())).size, codes.length, "no agent twice");
  for (const c of ["PANEL96", "MOTION96", "BLAST96", "CITY96", "ARMORY96", "Handoff"]) assert.ok(codes.includes(c), c);
  const ph = Object.fromEntries(rows.map((r) => [r.code, r.phase]));
  assert.deepEqual([ph.RELAY96, ph.PANEL96, ph.MOTION96, ph.BLAST96, ph.CITY96, ph.ARMORY96], ["active", "test", "saved", "queued", "open", "returned"]);
  assert.equal(codes.at(-1), "ARMORY96", "returned last");
  assert.equal(rows.find((r) => r.code === "PANEL96").events.length, 2, "its whole lines kept");
  assert.equal(rows.find((r) => r.code === "PANEL96").steer.length, 3);
  assert.deepEqual(tally(rows).map((x) => x.phase), ["active", "test", "waiting", "open", "queued", "saved", "returned"].filter((p) => rows.some((r) => r.phase === p)));
});

t("compact roll: only agents with words roll, one every 4 s, in a loop", () => {
  const rows = lineAgents(agents, parseWork(history), dirs, now), roll = rollable(rows);
  assert.ok(!roll.some((r) => r.code === "MOTION96" || r.code === "BLAST96"));
  assert.equal(rollAt(3, 0), 0); assert.equal(rollAt(3, 4000), 1); assert.equal(rollAt(3, 12000), 0); assert.equal(rollAt(0, 999), 0);
  assert.deepEqual(lineWords(rows[0]), { words: "Running a command", live: true });
  assert.equal(lineWords(rows.find((r) => r.code === "PANEL96")).words, "three looks at 1366");
});

t("timeline span, position and ticks", () => {
  const ev = parseWork(history), s = span(ev, now);
  assert.equal(s.t1, now); assert.ok(s.t0 <= now - 40 * 60_000);
  assert.equal(xAt(s.t0, s, 100), 0); assert.equal(xAt(now, s, 100), 100); assert.equal(xAt(now + 1e6, s, 100), 100);
  const tk = ticks(s); assert.ok(tk.length >= 2 && tk.length <= 9, String(tk.length)); assert.ok(tk.every((x) => x >= s.t0 && x <= s.t1));
  assert.deepEqual(span([], now), { t0: now - 30 * 60_000, t1: now });
});

t("looks, model words, tokens", () => {
  assert.equal(lookOf("timeline"), "timeline"); assert.equal(lookOf("nonsense"), "compact"); assert.equal(lookOf(null), "compact");
  assert.equal(modelWords("claude-opus-5-5", "medium"), "Opus 5.5 · medium"); assert.equal(modelWords("Opus 5.5", undefined), "Opus 5.5"); assert.equal(modelWords(), "");
  assert.equal(tokWords(950), "950"); assert.equal(tokWords(12_400), "12k"); assert.equal(tokWords(3_100_000), "3.1M"); assert.equal(tokWords(undefined), "0");
});

t("a lane's own state decides its phase: finished is never 'not started', silence is stopped", () => {
  const at = (m) => now - m * 60_000;
  assert.equal(phaseOf({ state: "done", last: "Blockers closed" }, null, now), "returned");
  assert.equal(phaseOf({ state: "work", seen: at(3) }, null, now), "active");
  assert.equal(phaseOf({ state: "work", seen: at(LOST_MS / 60_000 + 1) }, null, now), "stopped");
  assert.equal(phaseOf({ state: "work", seen: at(60), busy: true }, null, now), "active", "a live turn wins");
  assert.equal(phaseOf({ state: "need", last: "Exit null" }, null, now), "stopped");
  assert.equal(phaseOf({ state: "need", last: "NEEDS ATTENTION · Reached time cap" }, null, now), "stopped");
  assert.equal(phaseOf({ state: "need", last: "READY FOR NEON REVIEW · Fixed" }, null, now), "check");
  assert.equal(phaseOf({ state: "need", last: "Which one?" }, null, now), "open");
});

t("lanes stand under the coordinator their code names, the busiest first, retries folded, orphans last", () => {
  const lane = (code, state, min, more = {}) => ({ id: "neon:" + code, code, label: code, emoji: "", colour: "#fff", kind: "lane", state, seen: now - min * 60_000, runBy: "antigravity-neon-1", ...more });
  const co = (id, label) => ({ id, code: "NEON", label, emoji: "⚡", colour: "#0f0", kind: "coordinator" });
  /* Coordinators share the code NEON in the panel, so each keeps its row by id. */
  const rows = lineAgents([co("n1", "⚡ Neon Drift (C114)"), co("n2", "⚡ Neon Blaze (C112)"), co("n3", "⚡ Neon Crest (C113)"),
    lane("C113_UI", "work", 2), lane("C114_FIX", "done", 5), lane("C114_OLD", "done", 60 * 13),
    lane("C112_AUDIT", "need", 90, { last: "Exit null", title: "Same job" }), lane("C112_AUDIT2", "done", 30, { title: "Same job" }),
    lane("SCALE", "need", 9, { runBy: "C114", last: "READY FOR NEON REVIEW · ok" }), lane("EXO4", "need", 600, { last: "Exit null" })], [], [], now);
  const g = groupLanes(rows, now);
  assert.deepEqual(g.map((x) => x.no), [113, 114, 112, null]);
  assert.deepEqual(g[0].running.map((x) => x.code), ["C113_UI"]);
  assert.deepEqual([g[1].look.map((x) => x.code), g[1].done.map((x) => x.code)], [["SCALE"], ["C114_FIX"]]);
  assert.equal(g[2].look.length, 0); assert.equal(g[2].again.get("neon:C112_AUDIT"), "C112_AUDIT2");
  assert.deepEqual(g[3].look.map((x) => x.code), ["EXO4"]);
});

t("a lane's words: the job without the model, a short model chip, plain last words, the verdict", () => {
  assert.equal(jobWords({ code: "C114_X", title: "Opus 5.6 Low — Final combat/fabric Sign-Off" }), "Final combat/fabric Sign-Off");
  assert.equal(jobWords({ code: "C114_BUILDER_FLY", title: "" }), "Builder fly");
  assert.equal(modelChip({ model: "Opus 5.6", title: "Opus 5.6 Low — X" }), "O5.6L");
  assert.equal(modelChip({ model: "Codex · GPT-6.3 Astra (High)", effort: "high" }), "A6.3H");
  assert.equal(modelChip({ model: "claude-opus-5-5", effort: "medium" }), "O5.5M");
  assert.equal(plainLast({ last: "READY FOR NEON REVIEW · **Fixed** `x`" }), "Fixed x");
  assert.equal(plainLast({ last: "Exit null" }), "Cut off before it reported back");
  assert.equal(verdictOf({ last: "## Verdict: **PASS** for the zombie changes" }), "PASS"); assert.equal(verdictOf({ last: "tests PASS" }), null);
});

const { publicHistory } = await import("../helper/server/lanes.ts");
t("the Helper passes only public Work lines, so a private one never reaches the line", () => {
  const sent = publicHistory([{ at: iso(3), text: "[Work] 📊 PANEL96 | Working | ok", public: true }, { at: iso(2), text: "[Work] 📊 PANEL96 | Working | SECRET", public: false }, { at: iso(1), text: "[Work] 📊 PANEL96 | Working | no flag" }]);
  assert.deepEqual(parseWork(sent).map((e) => e.detail), ["ok"]);
});

console.log(`${n} passed`);
