#!/usr/bin/env node
/**
 * 📝 NOTES4 (J, 11 Dec 2026, his Builder sends 07:38-08:50): notes, pictures and chips in the C-Panel's prompt line.
 *
 * Part A, no browser (node --experimental-strip-types tests/notes4.mjs):
 *   A1 notes are N1 N2 N3; `@n3` finds N3, `@p2` the prompt's picture 2 (J 07:43).
 *   A2 a Builder part's chip `[ui N name]`: read back, spelled out on Send with its code file (J 07:57, 08:39).
 *   A3 a note typing itself in never shows half a chip ("[pic 12]"), and a note's kinds are read for its symbols (J 07:46, 07:58).
 *   A4 a picture clicked out of a note leaves the words; the big store's copy brings back notes the small store lost (J 08:01).
 *   A5 the notes' ground is a dark colour by default (J 07:44).
 *
 * Part B, with the dev server (… tests/notes4.mjs http://localhost:3313 [shots]): see the B checks below.
 *
 * Covers: src/features/markup/noteLetters.ts, src/features/agents/panel/mention/options.ts, src/features/agents/panel/inlineTokens.ts,
 * src/features/agents/coordpanel/noteChips.ts, src/features/agents/coordpanel/sentNotes.ts, src/features/agents/coordpanel/noteBox.ts,
 * src/features/agents/coordpanel/NoteStack.tsx, src/features/agents/panel/MessageVoid.tsx, src/features/studio/interface/pick/toPrompt.ts
 */
import { registerHooks } from "node:module";

registerHooks({ resolve(spec, ctx, next) { try { return next(spec, ctx); } catch (e) { if (spec.startsWith(".") && !/\.[a-z]+$/i.test(spec)) return next(spec + ".ts", ctx); throw e; } } });

const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const done = () => { const bad = results.filter((x) => !x).length; console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0); };

const { letterOf, placeOfLetter } = await import("../src/features/markup/noteLetters.ts");
const { noteMenu } = await import("../src/features/agents/panel/mention/options.ts");
const { tokensIn, uiToken, expandRefs, letterFor } = await import("../src/features/agents/panel/inlineTokens.ts");
const { cutAtChips, kindsOf } = await import("../src/features/agents/coordpanel/noteChips.ts");
const { withoutPic, mergeBackup } = await import("../src/features/agents/coordpanel/sentNotes.ts");
const { BOX_DEFAULT, groundOf } = await import("../src/features/agents/coordpanel/noteBox.ts");

/* A1 */
check("A1. notes are N1, N2, N3", [0, 1, 2].map(letterOf).join() === "N1,N2,N3" && letterFor(12) === "N12" && placeOfLetter("n12") === 11);
const stack = [{ i: 0, words: "shark" }, { i: 1, words: "teeth" }, { i: 2, words: "sky" }];
const pics = [{ tag: 1 }, { tag: 2 }, { tag: 2 }];
check("A1. @n3 is N3; @n lists the notes", noteMenu(stack, [], "n3", 12, pics).map((o) => o.label).join() === "N3" && noteMenu(stack, [], "n", 12, pics).map((o) => o.label).join() === "N1,N2,N3");
const p2 = noteMenu(stack, [], "p2", 12, pics);
check("A1. @p2 is the prompt's picture 2 (once), its chip [pic 2]", p2.length === 1 && p2[0].label === "P2" && p2[0].token === "[pic 2]" && p2[0].kind === "picture", JSON.stringify(p2));
check("A1. @ alone offers the pictures after the notes", noteMenu(stack, [], "", 12, pics).map((o) => o.label).join() === "N1,N2,N3,P1,P2");

/* A2 */
const ui = uiToken(3, "Frame [slider]\nlive");
check("A2. a part's chip keeps its name, no brackets", ui === "[ui 3 Frame slider live]", ui);
const t = tokensIn(`look ${ui} here`)[0];
check("A2. read back as a ui chip", t?.kind === "ui" && t.n === 3 && t.name === "Frame slider live" && t.at === 5, JSON.stringify(t));
const sent = expandRefs(`👎 ${ui} too tall`, { [ui]: "drawn in src/features/models/PlayBar.tsx:109; J does not like this design" });
check("A2. Send spells it out with its code file", sent === `👎 [the Builder's part "Frame slider live": drawn in src/features/models/PlayBar.tsx:109; J does not like this design] too tall`, sent);
check("A2. the other chips still read as before", tokensIn("[pic 2] [note 3] [gemini audit] [model Opus high]").map((x) => x.kind).join() === "pic,note,gemini,model");

/* A3 */
const words = "fix [pic 12] the line";
check("A3. a cut inside a picture chip takes the whole chip", cutAtChips(words, 6) === 12 && cutAtChips(words, 3) === 3 && cutAtChips(words, 12) === 12);
check("A3. a note's kinds, each once (@ for any mention)", kindsOf("[model Opus high] [note 2] [line HUB] [research] [files 1] [gemini create] [iterations 3] [pic 1] [pic 2] [ui 1 Frame]").join() === "model:Opus:high,at,research,files,gemini:create,iterations,pic,ui");

/* A4 */
check("A4. a picture clicked out of a note leaves its words", withoutPic("look [pic 3] here [pic 4]", 3) === "look here [pic 4]" && withoutPic("[pic 1] fix it", 1) === "fix it");
const a = { id: "a", at: "2026-12-11T07:00:00Z", text: "one" }, b = { id: "b", at: "2026-12-11T07:01:00Z", text: "two" }, c = { id: "c", at: "2026-12-11T07:02:00Z", text: "three" };
const merged = mergeBackup([c], [a, b, c, { junk: 1 }]);
check("A4. the big store's copy brings back lost notes, in order, no junk", merged.map((n) => n.id).join() === "a,b,c", merged.map((n) => n.id).join());

/* A5 */
check("A5. the notes' ground is dark and nearly solid by default", BOX_DEFAULT.solid >= 0.8 && /^#0[0-9a-f]1[0-9a-f]2[0-9a-f]$/i.test(BOX_DEFAULT.ground) && groundOf(BOX_DEFAULT) !== "transparent", JSON.stringify(BOX_DEFAULT));

const BASE = process.argv[2];
if (!BASE) done();
else {
  const { partB } = await import("./notes4-part-b.mjs");
  await partB(BASE.replace(/\/$/, ""), process.argv[3] ?? null, check);
  done();
}
