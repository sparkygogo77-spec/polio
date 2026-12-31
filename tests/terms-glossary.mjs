#!/usr/bin/env node
/**
 * 📖 TERMTABS: the word list holds up: 200+ words, no id or spelling twice, every meaning one short sentence, levels 1 to 5,
 * and a level check of 24 words spread over the topics and levels.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/terms-glossary.mjs
 *
 * Covers: src/features/terms/glossary.ts
 */
import { CHECK_IDS, TERMS, TOPICS, termOf } from "../src/features/terms/glossary.ts";
import { checker } from "./lib/bezel-panel.mjs";
const { check, done } = checker();
const twice = (list) => [...new Set(list.filter((x, i) => list.indexOf(x) !== i))];
const count = (s) => s.trim().split(/\s+/).length;

check("at least 200 words", TERMS.length >= 200, String(TERMS.length));
check("no id twice", !twice(TERMS.map((t) => t.id)).length, twice(TERMS.map((t) => t.id)).join(", "));
const ways = TERMS.flatMap((t) => [t.word, ...t.aliases]).map((s) => s.toLowerCase().replace(/-/g, " "));
check("no spelling belongs to two words", !twice(ways).length, twice(ways).join(", "));
check("no empty spelling", ways.every((w) => w.trim() === w && w.length > 1));
const long = TERMS.filter((t) => count(t.plain) >= 25);
check("every meaning is under 25 words", !long.length, long.map((t) => t.id).join(", "));
const odd = TERMS.filter((t) => !/^[A-Z]/.test(t.plain) || !/\.$/.test(t.plain) || /[.!?]\s+[A-Z]/.test(t.plain));
check("every meaning is one sentence", !odd.length, odd.map((t) => t.id).join(", "));
check("levels are 1 to 5", TERMS.every((t) => Number.isInteger(t.level) && t.level >= 1 && t.level <= 5));
check("every topic has words at every level", TOPICS.every((p) => [1, 2, 3, 4, 5].every((l) => TERMS.some((t) => t.topic === p && t.level === l))),
  TOPICS.flatMap((p) => [1, 2, 3, 4, 5].filter((l) => !TERMS.some((t) => t.topic === p && t.level === l)).map((l) => `${p} ${l}`)).join(", "));
const asked = ["script", "hook", "branch", "merge", "commit", "regression", "build", "type check", "test", "lane", "worktree", "repo", "PR", "deploy", "cache", "token", "context", "API", "JSON", "localhost", "port", "jar", "mesh", "rig", "clip", "atlas", "hitbox", "FPS", "server-side", "sync"];
const missing = asked.filter((w) => !TERMS.some((t) => t.word === w));
check("the words coordinators use most are all here", !missing.length, missing.join(", "));
const checks = CHECK_IDS.map(termOf);
check("the level check is 24 real words, none twice", checks.length === 24 && checks.every(Boolean) && !twice([...CHECK_IDS]).length);
check("it asks 4 or more at every level and 3 or more in every topic", [1, 2, 3, 4, 5].every((l) => checks.filter((t) => t.level === l).length >= 4) && TOPICS.every((p) => checks.filter((t) => t.topic === p).length >= 3));
done();
