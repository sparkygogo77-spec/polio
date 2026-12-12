#!/usr/bin/env node
/**
 * ⚡ BUILDERFAST (J, 12 Dec 2026: "the 5 chats should accomplish as much as you can before we experience performance loss"):
 * the C-Panel's grouping of chats, questions and rounds no longer holds the page still. No server, no browser.
 *
 *   1. with 750 chats and 200 open questions, the panel's whole grouping (columns, cubes, slides, nucleus) takes under
 *      300 ms (base: well over ten seconds);
 *   2. the lookup answers exactly what the old search did, in the same order, for every way a chat is named;
 *   3. a new read of the chats is looked at afresh (nothing kept from the one before).
 *
 *   node tests/builderfast-chats.mjs [a saved /lanes answer.json]     (with one: also times J's real feed)
 * Covers: src/features/agents/lanes.ts, src/features/agents/manager.ts, src/features/agents/plainWord.ts
 */
import fs from "node:fs";
import "./lib/node-ts.mjs";

const L = await import("../src/features/agents/lanes.ts");
const M = await import("../src/features/agents/manager.ts");
let bad = 0;
const check = (name, ok, detail = "") => { if (!ok) bad++; console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const day = 86_400_000, now = Date.now();
const raw = {
  coordinators: [0, 1].map((c) => ({
    id: `local_c${c}`, name: `Coordinator ${84 + c}`,
    chats: Array.from({ length: 375 }, (_, i) => ({ id: `local_${c}_${i}`, name: `Chat ${c}-${i}`, lane: `lane-${i % 360}`, code: `CODE${c}${i}`, state: i % 9 ? "done" : "work", kind: "lane", lastSeen: new Date(now - 2 * day - i * 1000).toISOString() })),
  })),
  decisions: Array.from({ length: 200 }, (_, i) => ({ id: `q${i}`, question: `Which ${i}?`, about: i % 3 ? `Lane ${i}` : `local_1_${i}`, askedBy: `local_0_${i}`, options: [{ key: "A", label: "One" }, { key: "B", label: "Two" }], asked: new Date(now - i * 60_000).toISOString() })),
  iterations: [], checks: [],
};
const all = (feed) => { const cols = M.columnsOf(feed); return [cols, M.cubesOf(feed, cols), M.slidesOf(feed, cols), M.nucleusChats(feed, now), cols.map((c) => M.paneCount(feed, c))]; };
const timed = (feed) => { const t = performance.now(); all(feed); return performance.now() - t; };

const feed = L.readFeed(raw);
check("the stand-in feed reads", !!feed && feed.coordinators.flatMap((c) => c.chats).length === 750, `${feed?.questions.length} questions`);
const ms = timed(feed);
check("1: 750 chats and 200 questions are grouped in under 300 ms", ms < 300, `${ms.toFixed(0)} ms`);

const plain = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const old = (f, about) => { const a = plain(about); return a ? f.coordinators.flatMap((c) => c.chats).filter((x) => x.id === about || plain(x.lane) === a || plain(x.realName ?? x.name) === a) : []; };
const ways = [...feed.questions.map((d) => d.about), "LANE 7", "lane_7", "Chat 1-12", "chat112", "nobody", "", "—", "local_0_3", "LOCAL_0_3"];
const off = ways.filter((w) => JSON.stringify(L.chatsAbout(feed, w).map((x) => x.id)) !== JSON.stringify(old(feed, w).map((x) => x.id)));
check("2: every name finds the same chats as the search did, in the same order", off.length === 0, off.slice(0, 3).join(", ") || `${ways.length} names`);

const next = L.readFeed({ ...raw, coordinators: raw.coordinators.map((c) => ({ ...c, chats: c.chats.filter((x) => x.lane !== "lane-7") })) });
check("3: a chat gone from the next read is not found in it", L.chatsAbout(feed, "lane 7").length > 0 && L.chatsAbout(next, "lane 7").length === 0);

const real = process.argv[2];
if (real) { const f = L.readFeed(JSON.parse(fs.readFileSync(real, "utf8")).feed); const t = performance.now(); all(f); console.log(`  real feed: ${f.coordinators.flatMap((c) => c.chats).length} chats, ${f.questions.length} questions: ${(performance.now() - t).toFixed(0)} ms`); }
console.log(bad ? `${bad} failed` : "all ok");
process.exit(bad ? 1 : 0);
