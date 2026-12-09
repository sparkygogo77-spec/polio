/* 🖥 CPANEL5: J's 6 Dec C-Panel notes, one check per item (present / absent / moved). Reads the source: no server needed. */
import fs from "node:fs";
const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
let bad = 0;
const check = (name, ok) => { console.log(`${ok ? "ok  " : "FAIL"} ${name}`); if (!ok) bad++; };

const mgr = read("src/features/agents/AgentsManager.tsx");
const key = read("src/features/console/settingsKey.tsx");
check("cog wheel key mounted in the C-Panel head", /<SettingsHeadKey\b/.test(mgr) && /<Cog\b/.test(key));
const left = read("src/features/agents/AgentsLeft.tsx");
check("bottom Settings button is only a fallback while no head key draws", /settings && !lineKey \? \(\s*<button[^>]*data-cpanel-settings-open/.test(left));
const drive = read("src/features/agents/drive/Drive.tsx");
check("stop-all is a red hexagon, no words", /<Hexagon\b/.test(drive) && !/<OctagonX\b/.test(drive) && /#ff5a5a/.test(drive));
const tick = read("src/features/agents/panel/TickerBits.tsx");
check("age indicator ('It has run') removed from the line", !/data-info="ran"/.test(tick));
check("newest-message time has no text icon", !/<MessageSquare aria-hidden/.test(tick));
check("'Started by coordinator' mark never drawn", /SHOW_STARTED_BY: boolean = false/.test(read("src/features/agents/panel/InfoLine.tsx")));
const head = read("src/features/studio/page/head.tsx");
check("queue bar removed from the top bar", !/<QueueBars \/>/.test(head));
check("site button is just its icon", /<span className="sr-only">\{want === "interface"/.test(head));
const top = read("src/core/shell/TopBar.tsx");
// 🧪 REDCPANEL (9 Dec): CPANEL6 (6a73abde) moved the open popup to the window's right edge on purpose (it overflowed); the ⋯ key itself stays centred.
check("'Every other tool' moved to the top centre", /data-topbar-more-wrap="" className="relative mx-auto/.test(top) &&!/ml-auto flex shrink-0 items-center">\s*<Tooltip content=\{open/.test(top));
check("board wheel zooms only with Ctrl", /const ifaceZoom = false;/.test(read("src/features/studio/board/DesktopCanvas.tsx")));
const pol = read("src/features/agents/panel/PanePolish.tsx");
check("a chat pane is a fifth of the panel", /min-height:calc\(20cqh/.test(pol) && /data-fifth=/.test(mgr));
process.exit(bad ? 1 : 0);
