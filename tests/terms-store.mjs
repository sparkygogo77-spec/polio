#!/usr/bin/env node
/**
 * 📖 TERMTABS: every rule for J's ratings, his level, the comebacks, the level check and the recall round, and the row a
 * rating leaves for the coordinators.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/terms-store.mjs
 *
 * Covers: src/features/terms/rules.ts, helper/server/lanes.ts (term-rate)
 */
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CHECK_IDS, TOPICS, termOf } from "../src/features/terms/glossary.ts";
import { DAY, FRESH, applyCheck, choicesFor, cleanTerms, closed, comingBack, indexOf, isDue, opened, rate, recall, recallPicks, standing } from "../src/features/terms/rules.ts";
import { checker } from "./lib/bezel-panel.mjs";
const { check, done } = checker();
const T0 = 1_800_000_000_000, hook = termOf("hook"), mesh = termOf("mesh");

for (const n of [1, 2]) { const s = rate(FRESH, "hook", n, T0); check(`rated ${n}: known, and never marked again`, s.rows.hook.known === true && !isDue(s, hook, T0 + 999 * DAY)); }
let s = rate(rate(FRESH, "hook", 1, T0), "regex", 2, T0);
check("two obvious in a row in a topic: its level goes up by 1", s.levels.scripting === 2 && s.levels.git === 1);
s = rate(rate(FRESH, "hook", 1, T0), "mesh", 1, T0);
check("one each in two topics: no level moves", s.levels.scripting === 1 && s.levels["3d"] === 1);
s = rate(rate(rate(FRESH, "hook", 1, T0), "regex", 4, T0), "async", 1, T0);
check("a helpful one between them breaks the run", s.levels.scripting === 1);
s = rate(rate(FRESH, "hook", 1, T0), "hook", 2, T0);
check("changing 1 to 2 on one word is not two in a row", s.levels.scripting === 1);
s = { ...FRESH, levels: { ...FRESH.levels, scripting: 5 } };
check("the level stops at 5", rate(rate(s, "hook", 1, T0), "regex", 1, T0).levels.scripting === 5);
s = rate(FRESH, "hook", 3, T0);
check("rated 3: nothing changes, it stays marked", isDue(s, hook, T0) && s.levels.scripting === 1 && !s.rows.hook.known);
check("a change of mind, 1 then 3: marked again", isDue(rate(rate(FRESH, "hook", 1, T0), "hook", 3, T0), hook, T0));

for (const n of [4, 5]) { const x = rate(FRESH, "hook", n, T0); check(`rated ${n}: gone for 3 days, then back`, !isDue(x, hook, T0 + 3 * DAY - 1) && isDue(x, hook, T0 + 3 * DAY)); }
s = rate(FRESH, "hook", 4, T0);
s = rate(s, "hook", 5, T0 + 1000);
check("4 changed to 5 at once does not use up a comeback", s.rows.hook.step === 1 && s.rows.hook.r === 5 && s.rows.hook.next === T0 + 3 * DAY);
s = rate(s, "hook", 4, T0 + 3 * DAY);
check("helpful again on its return: 10 days", !isDue(s, hook, T0 + 13 * DAY - 1) && isDue(s, hook, T0 + 13 * DAY));
s = rate(s, "hook", 4, T0 + 13 * DAY);
check("and after that it is known", s.rows.hook.known === true && !isDue(s, hook, T0 + 999 * DAY));

s = FRESH;
for (let i = 0; i < 2; i++) s = closed(s, "hook", false, T0);
check("closed twice unrated: still marked", isDue(s, hook, T0));
s = closed(s, "hook", false, T0);
check("a third time: quiet for 14 days, then back", !isDue(s, hook, T0 + 14 * DAY - 1) && isDue(s, hook, T0 + 14 * DAY));
check("closing after rating does not count", closed(rate(FRESH, "hook", 3, T0), "hook", true, T0).rows.hook.shut === 0);
check("a rating clears the count", rate(closed(closed(FRESH, "hook", false, T0), "hook", false, T0), "hook", 3, T0).rows.hook.shut === 0);
check("opening counts as seen", opened(opened(FRESH, "hook"), "hook").rows.hook.seen === 2);
check("the start state is never written on", JSON.stringify(FRESH.rows) === "{}" && TOPICS.every((t) => FRESH.levels[t] === 1));

const say = (a) => Object.fromEntries(CHECK_IDS.map((id) => [id, a]));
check("check, all new: level 1 everywhere", TOPICS.every((t) => applyCheck(FRESH, say("new"), T0).levels[t] === 1));
s = applyCheck(FRESH, say("explain"), T0);
check("check, all explained: each topic at its hardest word, and those words known", TOPICS.every((t) => s.levels[t] === Math.max(...CHECK_IDS.map(termOf).filter((x) => x.topic === t).map((x) => x.level))) && CHECK_IDS.every((id) => s.rows[id].known) && s.checked === T0);
s = applyCheck(FRESH, { ...say("new"), bug: "explain", hook: "heard", "race-condition": "explain" }, T0);
check("heard of it: just under that word, and a lucky hard one after a gap does not count", s.levels.scripting === 2);
check("taking it again can lower a level", applyCheck({ ...FRESH, levels: { ...FRESH.levels, git: 5 } }, say("new"), T0).levels.git === 1);
check("taking it again keeps his ratings", applyCheck(rate(FRESH, "mesh", 4, T0), say("new"), T0).rows.mesh.r === 4);

s = rate(FRESH, "hook", 5, T0);
const r1 = recall(s, "hook", true, T0 + 1000);
check("recall right: on to the 10-day wait", r1.rows.hook.step === 2 && r1.rows.hook.next === T0 + 1000 + 10 * DAY);
check("right again the same day moves nothing", recall(r1, "hook", true, T0 + 2000) === r1);
check("right the next day: known", recall(r1, "hook", true, T0 + 1.5 * DAY).rows.hook.known === true);
const w = recall(r1, "hook", false, T0 + 2000);
check("recall wrong: marked again now, from the start", isDue(w, hook, T0 + 2000) && !w.rows.hook.step && recallPicks(w)[0].id === "hook");
let many = FRESH;
for (const id of ["hook", "mesh", "api", "jar", "atlas", "mcp", "shell"]) many = rate(many, id, 4, T0);
check("a round is at most 5, only helpful words not yet known", recallPicks(many).length === 5 && recallPicks(rate(FRESH, "hook", 3, T0)).length === 0);
for (const id of ["hook", "mesh", "heap"]) { const c = choicesFor(termOf(id)); check(`3 different choices with the right one, for ${id}`, c.length === 3 && new Set(c.map((x) => x.id)).size === 3 && c.some((x) => x.id === id)); }

check("standing: new, learning, known", standing(FRESH, hook) === "new" && standing(opened(FRESH, "hook"), hook) === "learning" && standing(rate(FRESH, "mesh", 1, T0), mesh) === "known");
const idx = indexOf(many);
check("the index adds up", idx.overall === 1 && idx.count.learning === 7 && comingBack(many, T0, 10).length === 7 && comingBack(many, T0 + 4 * DAY).length === 0);
check("junk in storage falls back", JSON.stringify(cleanTerms("x")) === JSON.stringify(FRESH) && cleanTerms({ mode: "??", levels: { git: 99, web: "a" }, rows: { hook: { r: 9, seen: -1 }, nope: {} } }).levels.git === 5);
check("what is kept comes back the same", JSON.stringify(cleanTerms(JSON.parse(JSON.stringify(many)))) === JSON.stringify(cleanTerms(many)) && cleanTerms(many).rows.hook.next === T0 + 3 * DAY);

const { pressLanes } = await import("../helper/server/lanes.ts");
const dir = mkdtempSync(join(tmpdir(), "terms-")), file = join(dir, "console-presses.json");
try {
  const ok = pressLanes(file, { kind: "term-rate", target: "hook", score: 4, topic: "scripting", level: 2 });
  const row = ok.ok ? JSON.parse(readFileSync(file, "utf8"))[0] : {};
  check("the Helper keeps a rating with the word, score, topic and level", ok.ok && row.kind === "term-rate" && row.target === "hook" && row.score === 4 && row.topic === "scripting" && row.level === 2, JSON.stringify(ok));
  check("and refuses one out of range", !pressLanes(file, { kind: "term-rate", target: "hook", score: 6, topic: "scripting", level: 2 }).ok);
} finally { rmSync(dir, { recursive: true, force: true }); }
done();
