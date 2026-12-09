#!/usr/bin/env node
/**
 * 🔍 ONE TAKE (J, 1 Dec 2026: "Clicking on the image here should only open the SINGLE one I clicked on instead of every
 * single one in the round"). In the C-Panel's "To look at" page each round is one line of pictures (`QuestionStack`);
 * a press on one take's picture opened the whole round (every take as workspace columns), under a zoom-in magnifier
 * cursor. Red on the base, green on the branch; no server:
 *
 *   1. a take's picture press calls the one-take open with that take's key, not the round's open;
 *   2. no zoom-in magnifier on the pictures;
 *   3. the manager's one-take open shows that key (`showInChat(at, key)`, a model take through `openTake`), never
 *      `showInChat(at, null)` (which opens every take);
 *   4. the line passes it through by round id and key.
 *
 *   node tests/cpanel-one-take.mjs
 *
 * Covers: src/features/agents/panel/QuestionStack.tsx, src/features/agents/AgentsManager.tsx (stack.onOpenOne)
 */
import fs from "node:fs";

const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const stack = read("src/features/agents/panel/QuestionStack.tsx");
const man = read("src/features/agents/AgentsManager.tsx");
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* ❓ QFIX2 (J, 2 Dec 03:14): a press on an option (its picture too) now picks it; the take opens alone from its own 🧊 button. */
const thumb = stack.match(/<button[^>]*data-qbox-one=\{x\.key\}[^]{0,900}?<\/button>/)?.[0] ?? "";
check("the take's picture is there", !!thumb);
check("its press opens that take only (onOpenOne with its key)", /onClick=\{\(e\) => \{[^}]*onOpenOne\(x\.key\)/.test(thumb) && !/\bonOpen\(\)/.test(thumb), thumb.match(/onClick=\{[^]{0,60}/)?.[0] ?? "");
check("no zoom-in magnifier on it", !/zoom-in/.test(thumb));
const one = man.match(/onOpenOne: \(sl: Slide, key: string\) => \{[^]{0,400}?\n {4}\},/)?.[0] ?? "";
check("the manager's one-take open shows the pressed key", /showInChat\(at, key\)/.test(one) && /showWordQuestion\(sl, key\)/.test(one) && !/showInChat\(at, null\)/.test(one), one.slice(0, 80));
/* ❓ PANEQ (7 Dec): the boxes moved into the chat's pane (PaneAsks), which looks the slide up as of(id). */
check("the round's line passes id and key through", /onOpenOne=\{\(id, key\) => \{[^}]*stack\.onOpenOne\(of\(id\), key\)/.test(man));

const failed = results.filter((x) => !x).length;
console.log(failed ? `\n${failed} of ${results.length} failed` : `\nall ${results.length} passed`);
process.exit(failed ? 1 : 0);
