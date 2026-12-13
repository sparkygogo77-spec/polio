/* 🖥 CPANEL6 (J, 6 Dec): the four notes, checked from source and import-free helpers (no server needed). */
import fs from "node:fs";
const rd = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const { mbOfChat, readRunning } = await import("../src/features/agents/running/running.ts");
const { DEFAULT_PREFS, CHAT_FONTS, cleanPrefs } = await import("../src/features/agents/panel/textPrefs.ts");
let bad = 0;
const check = (name, ok) => { console.log(`${ok ? "ok  " : "FAIL"} ${name}`); if (!ok) bad++; };

// 4. MB on each chat
const now = readRunning({ now: 1, watcher: "on", servers: [], chats: [{ pid: 1, chat: "a", name: "A", status: "idle", idleMin: 1, mb: 277 }, { pid: 2, chat: "a", name: "A", status: "idle", idleMin: 1, mb: 23 }, { pid: 3, chat: "b", name: "B", status: "busy", idleMin: 0, mb: 100 }] });
check("a chat's MB is the sum of its programs", mbOfChat(now, "a") === 300 && mbOfChat(now, "b") === 100);
check("a chat with no program shows no MB", mbOfChat(now, "zz") === null && mbOfChat(null, "a") === null);
const mgr = rd("src/features/agents/AgentsManager.tsx");
// 🧩 CPANELQ (J, 9 Dec: "on hover of that stop button i wanna see MB used or process mini task manager"): the MB is on the stop square's hover, the total and each program.
const bits = rd("src/features/agents/panel/TickerBits.tsx");
check("every pane's stop square says its MB on hover", /useRunParts\(chat\.id\)/.test(mgr) && /<StopSign [^]{0,160}?parts=\{runParts\}/.test(mgr) && /data-pane-stop-total=""/.test(bits) && /data-pane-stop-part=/.test(bits) && !/<MbChip /.test(mgr));

// 1. font + always-on customising
check("default chat font is no longer Mono", DEFAULT_PREFS.font !== "mono" && "round" in CHAT_FONTS && "clear" in CHAT_FONTS);
check("a kept font still reads back", cleanPrefs({ font: "serif" }).font === "serif");
// 🧪 REDCPANEL (9 Dec): 🎨 HUEFONT (7e2a1ff4) took the Aa key off the chat panes on purpose (J, 7 Dec 05:59-06:02); the coordinator's message area keeps it.
check("the always-on bar was taken out again by CPANEL6b (J, 7 Dec); the Aa key is on the coordinator only (HUEFONT)", !/<ChatTextBar /.test(mgr) && !/<ChatTextKey /.test(mgr) && /<ChatTextKey /.test(rd("src/features/agents/panel/MessageVoid.tsx")));

// 2. the ⋯ popup is fixed to the window, never wider than it
const bar = rd("src/core/shell/TopBar.tsx");
check("⋯ popup fixed and clamped to the window", /fixed right-2[^"]*calc\(100vw-16px\)/.test(bar) && !/-translate-x-1\/2 w-\[min\(760px/.test(bar));

// 3. board: plain wheel moves an Interface's board up and down
const cv = rd("src/features/studio/board/DesktopCanvas.tsx");
check("plain wheel lifts the board up/down (shift sideways), ctrl zooms", /liftRef\.current\.on && \(d\.x \|\| d\.y\)[^]{0,200}setPan\(\{ x: s2\.pan\.x - d\.x, y: s2\.pan\.y - d\.y \}\)/.test(cv) && /e\.ctrlKey \|\| e\.metaKey \|\| ifaceZoom/.test(cv));
check("a drag moves an Interface's board both ways", /if \(lifts\) \{ store\.setPan\(\{ x: [^}]*y: \(drag\.startPan\?\.y/.test(cv));
process.exit(bad ? 1 : 0);
