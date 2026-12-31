#!/usr/bin/env node
/**
 * 📖 TERMTABS: which words of a message get marked: whole words in any case, other spellings, the longest first, once a
 * message; never in code, a link or a file path.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/terms-match.mjs
 *
 * Covers: src/features/terms/match.ts
 */
import { findTerms } from "../src/features/terms/match.ts";
import { FRESH, isDue, rate } from "../src/features/terms/rules.ts";
import { checker } from "./lib/bezel-panel.mjs";
const { check, done } = checker();
const all = () => true;
const got = (text, due = all, seen) => findTerms(text, due, seen).map((s) => `${text.slice(s.start, s.end)}>${s.term.id}`).join(" ");
const is = (name, text, want, due, seen) => { const g = got(text, due, seen); check(name, g === want, g === want ? "" : `"${text}" gave "${g}", wanted "${want}"`); };

is("a word and where it sits", "The hook ran.", "hook>hook");
is("any case", "HOOK and Mesh", "HOOK>hook Mesh>mesh");
is("another spelling", "It was merged and rebuilt", "merged>merge rebuilt>build");
is("not inside a longer word", "hooky scripture tokenize meshwork", "");
is("the longest spelling wins", "a merge conflict here", "merge conflict>merge-conflict");
is("a longer match that is not due does not mark its part", "a merge conflict here", "", (t) => t.id !== "merge-conflict");
is("a hyphen or a space", "type-check, then type check, server side", "type-check>type-check server side>server-side");
is("once a message", "a hook, another hook, more hooks", "hook>hook");
const seen = new Set();
is("once over a message's pieces: the first", "a hook", "hook>hook", all, seen);
is("once over a message's pieces: the next", "a hook and a mesh", "mesh>mesh", all, seen);
is("end of a sentence, brackets, possessive", "The cache. (JSON) the API's", "cache>cache JSON>json API>api");
is("ordinary words that look like short ones", "ahead of time, a pr stunt, head up, ads on a page", "");
is("those short ones in capitals", "HEAD moved, the PR and ADS view", "HEAD>head PR>pr ADS>ads");
is("not in code in a line", "run `git commit` now", "");
is("not in a code block", "before\n```\nhook = mesh\n```\nafter the cache", "cache>cache");
is("not in a code block still being typed", "look:\n```js\nhook()", "");
is("not in a path", "see src/hook/build.ts and ./script and agents\\hook\\x", "");
is("not in a Windows path", "C:\\Users\\Josh\\repo\\mesh is it", "");
is("words after a Windows path still count", "Open C:\\repo\\mesh then clear the cache", "cache>cache");
is("not in a file name", "open script.mjs or build.gradle or hook.test.ts", "");
is("not in a web address", "https://example.com/deploy/cache?token=1 is up", "");
is("a link's words count, its target does not", "[the build](docs/cache.md) passed", "build>build");
is("names with a dot in them", "Next.js, three.js and Node.js", "Next.js>next-js three.js>three-js Node.js>node");
is("CI/CD", "the CI/CD run", "CI/CD>ci");
is("nothing in nothing", "", "");

const due = (s) => (t) => isDue(s, t, 1000);
is("at his level or under: not marked", "a bug in the hook", "hook>hook", due(FRESH));
is("a higher level in that topic hides it", "the hook and the mesh", "mesh>mesh", due({ ...FRESH, levels: { ...FRESH.levels, scripting: 3 } }));
is("a word he knows: not marked", "the hook and the mesh", "mesh>mesh", due(rate(FRESH, "hook", 1, 1000)));

const long = "The coordinator merged the branch after the type check, then the deploy cleared the cache. ".repeat(400);
const t0 = performance.now(); findTerms(long, all); const ms = performance.now() - t0;
check("a very long report reads in under 100 ms", ms < 100, `${long.length} letters, ${ms.toFixed(1)} ms`);
done();
