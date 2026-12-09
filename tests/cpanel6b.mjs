/* 🖥 CPANEL6b (J, 7 Dec 00:18 / 00:40): the Chat text bar is gone, Sides is gone, font is per pane, the Said line has no marks. */
import fs from "node:fs";
const rd = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const { cleanPrefs, TELL_PICKS, DEFAULT_PREFS } = await import("../src/features/agents/panel/textPrefs.ts");
let bad = 0;
const check = (n, ok) => { console.log(`${ok ? "ok  " : "FAIL"} ${n}`); if (!ok) bad++; };
const mgr = rd("src/features/agents/AgentsManager.tsx"), txt = rd("src/features/agents/panel/ChatText.tsx"), box = rd("src/features/agents/panel/FeedBox.tsx");
check("no Chat text bar under the coordinator pane", !/<ChatTextBar/.test(mgr) && !/data-chat-text-bar/.test(txt));
check("Sides is not a pick; a kept Sides reads as Colour", !TELL_PICKS.includes("sides") && cleanPrefs({ tell: "sides" }).tell === "tint" && DEFAULT_PREFS.tell === "tint");
// 🧪 REDCPANEL (9 Dec): 🎨 HUEFONT (7e2a1ff4) took the Aa key off the panes and gave the Said words their own ink (J_SAID_INK) on purpose.
check("each pane keeps its own font and size (no Aa key on the pane since HUEFONT)", !/<ChatTextKey /.test(mgr) && /useChatTextPrefs\(chat\.id\)/.test(mgr) && /setOwnText\(chatId/.test(txt));
check("the Said line has no mark and takes the recolour", /l\.kind === "message" \? null : <FeedMark/.test(box) && /J_SAID_INK = "oklch\(/.test(box) && /l\.kind === "message" \? J_SAID_INK/.test(box) &&!/<button type="button" data-said-font/.test(box));
process.exit(bad ? 1 : 0);
