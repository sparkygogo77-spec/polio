/* 🖥 CPANEL6b (J, 7 Dec 00:18 / 00:40): the Chat text bar is gone, Sides is gone, font is per pane, the Said line has no marks. */
import fs from "node:fs";
const rd = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const { cleanPrefs, TELL_PICKS, DEFAULT_PREFS } = await import("../src/features/agents/panel/textPrefs.ts");
let bad = 0;
const check = (n, ok) => { console.log(`${ok ? "ok  " : "FAIL"} ${n}`); if (!ok) bad++; };
const mgr = rd("src/features/agents/AgentsManager.tsx"), txt = rd("src/features/agents/panel/ChatText.tsx"), box = rd("src/features/agents/panel/FeedBox.tsx");
check("no Chat text bar under the coordinator pane", !/<ChatTextBar/.test(mgr) && !/data-chat-text-bar/.test(txt));
check("Sides is not a pick; a kept Sides reads as Colour", !TELL_PICKS.includes("sides") && cleanPrefs({ tell: "sides" }).tell === "tint" && DEFAULT_PREFS.tell === "tint");
check("each pane's Aa key sets that pane's own font and size", /<ChatTextKey compact chatId=\{chat\.id\}/.test(mgr) && /useChatTextPrefs\(chat\.id\)/.test(mgr) && /setOwnText\(chatId/.test(txt));
check("the Said line has no mark and takes the recolour", /l\.kind === "message" \? null : <FeedMark/.test(box) && /oklch\(0\.145 0\.14 309\)/.test(box) && !/<button type="button" data-said-font/.test(box));
process.exit(bad ? 1 : 0);
