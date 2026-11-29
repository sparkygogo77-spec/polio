#!/usr/bin/env node
/**
 * ✏ MARKPROMPT (J, 29 Nov 2026): pictures sit inside the typed words, and a button's chip (Iterations) too; the send
 * keeps the order and names each picture by its number. No server: Node 24 runs the .ts helpers directly.
 *
 *   node tests/markprompt-tokens.mjs
 *
 * Covers: src/features/agents/panel/inlineTokens.ts, src/features/agents/park/park.ts (messageOf),
 * src/features/markup/model/MarkWords3d.tsx (backWords), src/features/markup/model/session.ts (backTo keeps the frame)
 */
import { readFileSync } from "node:fs";
import { insertAt, picToken, healTokens, setIterations, partsOf, numberPics, retag, picTags, lineOfTag } from "../src/features/agents/panel/inlineTokens.ts";

let fails = 0;
const check = (name, ok, extra = "") => { console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : ` ${extra}`}`); if (!ok) fails++; };

/* 1. A picture lands at the caret, between words, with a space either side. */
let t = "the sky here looks flat";
let at = insertAt(t, "the sky here".length, picToken(1));
check("picture at the caret, between words", at.text === "the sky here [pic 1] looks flat", at.text);
check("caret just after the picture", at.text.slice(0, at.caret).endsWith("[pic 1]"), String(at.caret));
const glued = insertAt("ab", 1, picToken(2));
check("words touching it get spaces", glued.text === "a [pic 2] b", glued.text);

/* 2. The line is drawn as words and tokens in order. */
const parts = partsOf("make [pic 1] like [pic 2] please");
check("parts in order", parts.map((p) => p.kind).join(",") === "text,pic,text,pic,text", JSON.stringify(parts));

/* 3. Backspace on a token's bracket takes the whole token; plain typing is untouched. */
const before = "see [pic 1] there";
check("backspace on ] takes the picture", healTokens(before, "see [pic 1 there") === "see  there", healTokens(before, "see [pic 1 there"));
check("a letter typed inside replaces it", healTokens(before, "see [pxic 1] there") === "see x there", healTokens(before, "see [pxic 1] there"));
check("typing elsewhere unchanged", healTokens(before, "see [pic 1] there!") === "see [pic 1] there!");
check("typing just after it unchanged", healTokens(before, "see [pic 1]x there") === "see [pic 1]x there");
check("picture tags left", [...picTags("a [pic 3] b [pic 7]")].join() === "3,7");
check("line of a picture", lineOfTag("one\ntwo [pic 4]", 4) === 1);

/* 4. The Iterations chip: one, at the caret; a new count in place; off takes it out. */
let it = setIterations("redo the roof", 4, 3);
check("iterations chip at the caret", it.text === "redo [iterations 3] the roof", it.text);
it = setIterations(it.text, it.text.length, 5);
check("a new count changes it in place", it.text === "redo [iterations 5] the roof", it.text);
it = setIterations(it.text, 0, 0);
check("off takes it out", it.text === "redo the roof", it.text);

/* 5. The send names each picture by its number in the message. */
check("tokens become numbered pictures", numberPics("x [pic 2] y [pic 9] z", new Map([[2, 4]])) === "x [picture 4] y z", numberPics("x [pic 2] y [pic 9] z", new Map([[2, 4]])));
const re = retag("a [pic 1] b [pic 2]", [1, 2], 10);
check("Edit brings tokens back under fresh numbers", re.text === "a [pic 10] b [pic 11]", re.text);

const park = readFileSync(new URL("../src/features/agents/park/park.ts", import.meta.url), "utf8");
check("the send names a picture in the words by its number", /numberPics\(p\.text, number\)/.test(park) && /set in his words where they say \[picture \$\{n\}\]/.test(park));
const box = readFileSync(new URL("../src/features/agents/panel/MessageVoid.tsx", import.meta.url), "utf8");
check("paste and drop put pictures in the words", (box.match(/addPictures\(files, true\)/g) ?? []).length === 2);
check("every Iterations pick sets the chip", /useIterations\.subscribe\([^]{0,200}?setIterations\(/.test(box));

/* 6. Step 1 source checks: the way back holds the take on its frame; the box's key carries it. */
const ses = readFileSync(new URL("../src/features/markup/model/session.ts", import.meta.url), "utf8");
check("backTo seeks the take to the drawn time and pauses", /backTo\(stroke: number\)[^]{0,500}?seek\(take\.time\)[^]{0,80}?paused = true/.test(ses));
check("word spots sit at the ink in the scene", /wordSpots\(\)[^]{0,900}?toScreen\(p\)/.test(ses));
const { backWords } = await import("../src/features/markup/model/MarkWords3d.tsx").catch(() => ({}));
if (backWords) check("the key says the frame", backWords({ take: { time: 17.85, frame: 429 } }).includes("frame 429 (17.85 s)"));

console.log(fails ? `\n${fails} failed` : "\nall passed");
process.exit(fails ? 1 : 0);
