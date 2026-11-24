#!/usr/bin/env node
/**
 * 💍 RINGS (J, 23 Nov 2026: "size is determined by age correct? this means the oldest are on the outside? should
 * they perhaps go inward after ignored for a while"). In the Orbit a ring's place is the order its chat began (the
 * first is innermost); nothing shrank with time. Now:
 *
 *   1. the rule: quiet for more than Tune's "Quiet after" (6 h) a ring starts in towards its sun, and by twice that
 *      it is 60 units in and dimmed; a chat at work is never quiet;
 *   2. on the board (rings begin oldest innermost, newest outermost), a chat left alone for 20 h has a smaller, dimmer ring than its place alone would give it;
 *   3. a fresh chat keeps its place and its brightness;
 *   4. an old chat with a NEW question for J keeps its place and its brightness (newest-with-a-question stays out).
 * Red on base: 2 (every ring sat at its place, whatever its age).
 *
 *   node --import file:///C:/Users/that_/Downloads/Pleo-laptop/Pleo/shared/pw-args.mjs tests/rings-age.mjs http://localhost:3158
 * Covers: src/features/agents/lanes.ts, src/features/agents/LanesBoard.tsx, src/features/agents/boardTune.ts
 */
import { ago, checker, feedOf, openOrbit, ringsOf, row } from "./rings-lib.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3158").replace(/\/$/, "");
const { check, done } = checker();
const H = 60;
const FRESH = row(31, "Fresh", "park", { code: "FRESH", begun: 1, lastSeen: ago(5) });
const FIRST = row(30, "Oldest of all", "park", { code: "FIRST", lastSeen: ago(30 * H) });
const OLD = row(32, "Old and quiet", "park", { code: "OLDQUIET", begun: 2, lastSeen: ago(20 * H) });
const ASKS = row(33, "Old but asking", "need", { code: "ASKING", begun: 3, lastSeen: ago(20 * H) });
const WORKS = row(34, "Old but working", "work", { code: "WORKING", begun: 4, lastSeen: ago(20 * H) });
const DECISIONS = [{ id: "q-new", order: 1, about: ASKS.lane, question: "Which one?", options: [{ key: "a", label: "A" }, { key: "b", label: "B" }], answer: "", answeredAt: "", asked: ago(10) }];

try {
  const L = await import("../src/features/agents/lanes.ts");
  const now = Date.now(), near = (a, b) => Math.abs(a - b) < 0.02;
  check("1: under 6 h nothing moves; at 9 h half way; from 12 h all the way", L.ignoredShare(5) === 0 && L.ignoredShare(6) === 0 && near(L.ignoredShare(9), 0.5) && L.ignoredShare(12) === 1 && L.ignoredShare(100) === 1);
  check("1: Tune's hours move the rule", L.ignoredShare(9, 12) === 0 && near(L.ignoredShare(18, 12), 0.5));
  check("1: all the way in is 60 units, never inside the sun", L.ignoredRadius(200, 1) === 140 && L.ignoredRadius(200, 0.5) === 170 && L.ignoredRadius(90, 1, 1, 50) === 50 && L.ignoredRadius(40, 1, 1, 50) === 40);
  check("1: quiet is counted from the last sign of life", near(L.quietHours({ state: "park", sentAt: null, lastSeen: new Date(now - 20 * 3600_000).toISOString() }, [], now), 20));
  check("1: a newer question resets it", near(L.quietHours({ state: "need", sentAt: null, lastSeen: new Date(now - 20 * 3600_000).toISOString() }, [{ asked: new Date(now - 3600_000).toISOString() }], now), 1));
  check("1: a chat at work is never quiet", L.quietHours({ state: "work", sentAt: null, lastSeen: new Date(now - 20 * 3600_000).toISOString() }, [], now) === 0);
} catch (e) { check("pure: lanes.ts loads", false, String(e?.message ?? e).split("\n")[0]); }

const { browser, page, errors, shown } = await openOrbit(BASE, feedOf([FIRST, FRESH, OLD, ASKS, WORKS], DECISIONS));
try {
  check("the Orbit shows", shown);
  const rings = await ringsOf(page), of = (x) => rings.find((r) => r.id === x.id);
  const first = of(FIRST), old = of(OLD), fresh = of(FRESH), asks = of(ASKS), works = of(WORKS);
  check("2: the chat left alone for 20 h is nearer its sun (60 units in)", !!old && Math.abs(old.r0 - old.r - 60) < 0.2, JSON.stringify(old));
  check("2: and dimmer", !!old && old.fade < 0.6 && old.fade > 0.4, String(old?.fade));
  check("3: the fresh chat keeps its place and brightness", !!fresh && fresh.r === fresh.r0 && fresh.fade === 1, JSON.stringify(fresh));
  check("4: old, with a new question: keeps its place, bright", !!asks && asks.r === asks.r0 && asks.fade === 1, JSON.stringify(asks));
  check("4: old, but working: keeps its place, bright", !!works && works.r === works.r0 && works.fade === 1, JSON.stringify(works));
  check("2: the innermost ring comes in too, but stops clear of its sun", !!first && first.r < first.r0 && first.r >= 60, JSON.stringify(first));
  check("the place a ring starts from is still the order it began (oldest innermost, newest outermost)", !!first && !!old && !!fresh && first.r0 < old.r0 && old.r0 < fresh.r0, rings.map((r) => r.r0).join());
  check("no page errors", errors.length === 0, errors.join(" | "));
} catch (e) { check("the run finished", false, String(e?.message ?? e).split("\n")[0]); } finally { await browser.close(); }
process.exit(done());
