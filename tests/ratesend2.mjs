#!/usr/bin/env node
/**
 * 🎚 RATESEND2: `@` in a prompt line offers the open rounds (R1 newest), and Send records the line as that round's answer.
 * No server: Node 24 runs the .ts helpers directly.
 *
 *   node tests/ratesend2.mjs
 *
 * Covers: src/features/agents/panel/mention/options.ts, mention/roundAnswer.ts, panel/inlineTokens.ts,
 * mention/roundPrompt.ts and MessageVoid.tsx (source checks)
 */
import { readFileSync } from "node:fs";
import { noteMenu, roundOptions } from "../src/features/agents/panel/mention/options.ts";
import { roundAnswers } from "../src/features/agents/panel/mention/roundAnswer.ts";
import { tokensIn, expandRefs, roundToken } from "../src/features/agents/panel/inlineTokens.ts";

let bad = 0, n = 0;
const ok = (c, what) => { n++; if (c) console.log(`ok   ${what}`); else { bad++; console.log(`FAIL ${what}`); } };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const rounds = [
  { id: "old-look", title: "Old look", at: "2026-12-10T00:00:00Z", options: [{ picture: "open/x/a.png" }] },
  { id: "new-look", title: "New look", at: "2026-12-14T00:00:00Z", options: [{ picture: "open/y/a.png" }] },
  { id: "done-look", title: "Done", at: "2026-12-15T00:00:00Z", chosen: "a", options: [] },
];
const ro = roundOptions(rounds);
ok(ro.length === 2 && ro[0].token === "[round new-look]" && ro[0].label === "R1" && ro[1].label === "R2", "open rounds newest first as R1 R2, answered ones left out");
ok(ro[0].picture === "open/y/a.png" && ro[0].words === "New look", "a round row carries its name and its picture");
ok(eq(noteMenu([], [], "r", 12, [], rounds).map((o) => o.label), ["R1", "R2"]), "@r lists the rounds");
ok(eq(noteMenu([], [], "r2", 12, [], rounds).map((o) => o.token), ["[round old-look]"]), "@r2 is R2");
ok(noteMenu([], [], "", 12, [], rounds).some((o) => o.kind === "round"), "a bare @ shows rounds too");
ok(noteMenu([], [], "new", 12, [], rounds)[0]?.token === "[round new-look]", "words find a round by its name");

ok(roundToken("a b/c") === "[round abc]", "the token keeps only id letters");
const t = tokensIn("[round new-look] B 8");
ok(t.length === 1 && t[0].kind === "round" && t[0].id === "new-look", "the line reads the round chip");
ok(expandRefs("[round new-look] ok", { "[round new-look]": "New look" }).startsWith('[picture round "New look" (new-look)]'), "Send spells the round out for a chat");

const keys = { r: ["a", "b", "c"], one: ["x1"] };
const k = (id) => keys[id] ?? [];
ok(eq(roundAnswers("[round r] B 8 and C 10", k)[0].scores, { b: 8, c: 10 }), "B 8 and C 10 score B and C");
ok(eq(roundAnswers("[round r] pick B, it is cleaner", k)[0], { id: "r", scores: { b: 10 }, note: "it is cleaner" }), "pick B is B's 10, the rest is his note");
ok(eq(roundAnswers("[round r] B", k)[0].scores, { b: 10 }), "a bare B is the pick");
ok(eq(roundAnswers("[round r] a bit darker please", k)[0].scores, {}), "a small a is a word, not option A");
ok(eq(roundAnswers("[round one] 7", k)[0].scores, { x1: 7 }), "a lone score on a one-option round scores it");
ok(roundAnswers("no round here", k).length === 0, "a line with no round is not a round's answer");

const mv = readFileSync(new URL("../src/features/agents/panel/MessageVoid.tsx", import.meta.url), "utf8");
const rp = readFileSync(new URL("../src/features/agents/panel/mention/roundPrompt.ts", import.meta.url), "utf8");
ok(/sendRoundsInPrompt\(typed\)/.test(mv) && /sendRoundsInPrompt\(text\.trim\(\)\)/.test(mv), "both Sends of the prompt box record a round's answer first");
ok(/setDraft\(a\.id, option/.test(rp) && /sendRound\(\{ id: a\.id/.test(rp), "the answer goes as drafts and the round's own Send");

console.log(`\n${n - bad} of ${n} passed`);
process.exit(bad ? 1 : 0);
