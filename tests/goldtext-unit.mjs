#!/usr/bin/env node
/**
 * 🟡 GOLDTEXT, the pure parts: a coordinator answer read one line per point (`pointLines.ts`), and which What's new
 * lines a press clears (`addsOf.ts#throughKeys`).
 *
 *   node tests/goldtext-unit.mjs
 *
 * Covers: src/features/agents/panel/pointLines.ts, src/features/whatsnew/addsOf.ts
 */
import { pointLinesOf, chatOfCode } from "../src/features/agents/panel/pointLines.ts";
import { throughKeys } from "../src/features/whatsnew/addsOf.ts";

let bad = 0;
const check = (name, ok, detail = "") => { if (!ok) bad++; console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const reply = "Here is each thing you said:\n1. [GOLDTEXT] Gold Added lines: building now.\n2) [KRAKEN]: the kraken swims.\n- [PANEQ] questions in panes\n\nAsk me anything.";
const L = pointLinesOf(reply);
check("a reply with coded lines is read as lines", Array.isArray(L), JSON.stringify(L));
const pts = (L ?? []).filter((l) => l.kind === "point");
check("three point lines, in order, with their codes", pts.map((p) => p.code).join(",") === "GOLDTEXT,KRAKEN,PANEQ", pts.map((p) => p.code).join(","));
check("numbers kept, separators dropped", pts[0]?.n === "1" && pts[1]?.n === "2" && pts[1]?.words === "the kraken swims." && pts[2]?.n === "", JSON.stringify(pts));
check("plain lines kept around them", L?.[0]?.kind === "text" && L?.[L.length - 1]?.kind === "text", JSON.stringify([L?.[0], L?.at(-1)]));
check("a plain reply stays as before", pointLinesOf("Nothing coded here.\nStill nothing.") === null);
check("the box's own tokens never count", pointLinesOf("[pic 2] look\n[note 3] that\n[line PANEQ] this\n[research] x") === null);

const chats = [{ id: "a", code: "GOLDTEXT", name: "🟡 GOLDTEXT" }, { id: "b", lane: "kraken", name: "KRAKEN" }, { id: "c", name: "Coordinator 75" }];
check("code finds its chat by code, lane or name", chatOfCode(chats, "GOLDTEXT")?.id === "a" && chatOfCode(chats, "KRAKEN")?.id === "b" && chatOfCode(chats, "NOPE") === null);

const list = [{ key: "k0" }, { key: "k1" }, { key: "k2" }];
check("pressing the top line clears it alone", throughKeys(list, 0).join() === "k0");
check("pressing the bottom line clears it and every one above", throughKeys(list, 2).join() === "k0,k1,k2");
check("a middle line clears it and the ones above", throughKeys(list, 1).join() === "k0,k1");

console.log(bad ? `\n${bad} FAILED` : "\nall ok");
process.exit(bad ? 1 : 0);
