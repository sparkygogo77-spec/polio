#!/usr/bin/env node
/**
 * 📎 NOTEAT (J, 7 Dec 2026): `@` in any prompt box puts a note or a chat's status line in the words as a chip; the
 * C-Panel's Iterations and Research keys put their chips in the box J is typing in; Send spells the chips out.
 * No server: Node 24 runs the .ts helpers directly. Red on base (the helpers and keys are not there).
 *
 *   node tests/noteat-mention.mjs
 *
 * Covers: src/features/agents/panel/inlineTokens.ts, src/features/agents/panel/mention/options.ts,
 * src/features/agents/panel/IterPick.tsx, src/features/agents/panel/MessageVoid.tsx (source checks)
 */
import { readFileSync } from "node:fs";
import * as tok from "../src/features/agents/panel/inlineTokens.ts";

let fails = 0;
const check = (name, ok, extra = "") => { console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : ` ${extra}`}`); if (!ok) fails++; };
const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

/* 1. The new chips are tokens, in order, beside pictures and Iterations. */
const kinds = (tok.tokensIn?.("see [note 12] and [line NOTEAT] then [pic 1] [research] [iterations 6]") ?? []).map((t) => t.kind).join(",");
check("note, line, pic, research, iterations read as chips", kinds === "note,line,pic,research,iterations", kinds);
check("a note chip's number", tok.tokensIn?.("[note 7]")[0]?.n === 7);
check("a line chip's code word", tok.tokensIn?.("[line HUBLOOPS]")[0]?.code === "HUBLOOPS");

/* 2. `@` before the caret opens the list; the pick takes the `@word`'s place. */
const m = tok.mentionAt?.("make it like @no", 16);
check("@ word found at the caret", m?.query === "no" && m?.from === 13, JSON.stringify(m));
check("an e-mail is not a mention", tok.mentionAt?.("ask a@b", 7) === null);
const put = tok.putMention?.("make it like @no please", 13, 16, "[note 3]");
check("the pick replaces @no with the chip", put?.text === "make it like [note 3] please", put?.text);

/* 3. A Backspace into a chip takes it whole (the rule pictures and Iterations already keep). */
const before = "see [note 3] there";
const healed = tok.healTokens?.(before, "see [note 3 there");
check("Backspace into a note chip takes the chip", healed === "see there" || healed === "see  there", JSON.stringify(healed));

/* 4. Research: on puts one chip at the caret, a second press takes it out. */
const r1 = tok.setResearch?.("look into tide pools", 9, true);
check("research chip goes in at the caret", r1?.text === "look into [research] tide pools", r1?.text);
const r2 = tok.setResearch?.(r1?.text ?? "", 0, true);
check("only one research chip", (r2?.text.match(/\[research\]/g) ?? []).length === 1, r2?.text);
check("off takes it out", !/\[research\]/.test(tok.setResearch?.(r1?.text ?? "", 0, false)?.text ?? "[research]"));

/* 5. Send spells the chips out: a note's words, a line's words, research's ask; an unknown one stays. */
/* 📝 NOTES4 (J, 11 Dec): a note is sent as N3. */
const refs = { "[note 3]": "the sky looks flat", "[line HUB]": "Building the cards" };
const sent = tok.expandRefs?.("like [note 3] and [line HUB] [research] [note 9]", refs) ?? "";
check("a note is sent with its words", sent.includes('[note N3: "the sky looks flat"]'), sent);
check("a line is sent with the chat's words", sent.includes('[status line of HUB: "Building the cards"]'), sent);
check("research is sent as the ask for a research chat", sent.includes("research chat") && sent.includes("Kit: research-chat"), sent);
check("a chip it does not know stays as typed", sent.includes("[note 9]"), sent);
check("parked sends spell them out too (numberPics)", (tok.numberPics?.("a [note 3] [pic 4]", new Map([[4, 1]]), refs) ?? "") === 'a [note N3: "the sky looks flat"] [picture 1]', tok.numberPics?.("a [note 3] [pic 4]", new Map([[4, 1]]), refs));

/* 6. The @ list: notes newest first by number, status lines by code word, narrowed by what is typed. */
let opt = null;
try { opt = await import("../src/features/agents/panel/mention/options.ts"); } catch (e) { check("mention options module", false, e.message); }
if (opt) {
  const said = [{ at: "1", text: "first note" }, { at: "2", text: "second [pic 1] note" }, { at: "3", text: "make the hub glow" }];
  const chats = [{ code: "HUBLOOPS", emoji: "🔁", last: "Cards really loop now" }, { code: "MCNEW", emoji: "🧱", last: "New items in" }, { code: "OLD", last: "gone", archived: true }];
  const all = opt.mentionOptions(said, chats, "");
  check("notes newest first, then lines", all.map((o) => o.token).join(" ") === "[note 3] [note 2] [note 1] [line HUBLOOPS] [line MCNEW]", all.map((o) => o.token).join(" "));
  check("a note's words leave its picture tokens out", all.find((o) => o.n === 2)?.words === "second note");
  check("@2 finds note 2", opt.mentionOptions(said, chats, "2").map((o) => o.token).join() === "[note 2]");
  check("@hub finds the HUBLOOPS line first", opt.mentionOptions(said, chats, "hub")[0]?.token === "[line HUBLOOPS]", JSON.stringify(opt.mentionOptions(said, chats, "hub").map((o) => o.token)));
  check("@hub also finds a note that says hub", opt.mentionOptions(said, chats, "hub").some((o) => o.token === "[note 3]"));
  check("@line lists only lines", opt.mentionOptions(said, chats, "line").every((o) => o.kind === "line"));
}

/* 7. The keys: Iterations acts on the box typed in last; Research sits beside it; the box draws and sends the chips. */
const iter = src("src/features/agents/panel/IterPick.tsx");
check("Iterations goes to the box typed in last", /lastPromptBox\(\)/.test(iter) && /changeBox\(other[^]{0,80}setIterations/.test(iter));
const mv = src("src/features/agents/panel/MessageVoid.tsx");
check("Research key beside Iterations", /<IterPick tone=\{colour\.outer\}[^]{0,200}<ResearchKey /.test(mv));
check("the box draws note, line and research chips", /isRefToken\(p\)[^]{0,80}<TokenChip /.test(mv));
check("Send spells the chips out", /withIterations\(expandRefs\((?:runs \? `\$\{runs\} \$\{typed\}` : )?typed\)/.test(mv));

console.log(fails ? `\n${fails} failed` : "\nall passed");
process.exit(fails ? 1 : 0);
