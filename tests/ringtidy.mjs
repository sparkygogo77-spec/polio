// 🧹 RINGTIDY: only working and waiting chats ride the coordinator's ring (J, 29 Nov 05:25). Run: node tests/ringtidy.mjs
import { readFileSync } from "node:fs";
import { onRing } from "../src/features/agents/ringtidy.ts";
let bad = 0; const check = (n, ok) => { if (!ok) bad++; console.log(`${ok ? "  ok  " : " FAIL "} ${n}`); };
check("working chat stays", onRing({ state: "work" }));
check("waiting chat stays", onRing({ state: "need" }));
for (const s of ["done", "rest", "park"]) check(`${s} chat leaves`, !onRing({ state: s }));
check("archived working chat leaves", !onRing({ state: "work", archived: true }));
const src = readFileSync(new URL("../src/features/agents/AgentsManager.tsx", import.meta.url), "utf8");
check("the ring's chats pass through onRing", /chats: \[\.\.\.c\.panes, \.\.\.c\.foot\]\.filter\(\(x\) => !away\.has\(x\.id\) && ridesRing\(x\)\)/.test(src));
console.log(bad ? `\n${bad} failed` : "\nall passed"); process.exit(bad ? 1 : 0);
