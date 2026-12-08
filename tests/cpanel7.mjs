/* 🖥 CPANEL7 (J, 7 Dec): the hue / font menu recolours the WORDS of a live C-Panel part, and one line of chat text is ONE thing to grab. */
import fs from "node:fs";
const rd = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const { wordsLook } = await import("../src/features/agents/panel/wordsLook.ts");
let bad = 0;
const check = (n, ok) => { console.log(`${ok ? "ok  " : "FAIL"} ${n}`); if (!ok) bad++; };
check("the words' colour is the words' colour", wordsLook({ colour: { text: "#ff0000", bg: "#00ff00" } }).color === "#ff0000");
check("only a fill given: the hue goes on the words, not a box", wordsLook({ colour: { bg: "oklch(0.145 0.14 309)" } }).color === "oklch(0.145 0.14 309)");
check("font family goes to the words", wordsLook({ font: { stack: "Verdana, sans-serif" } }).font === "Verdana, sans-serif");
check("nothing given, nothing set", Object.keys(wordsLook({ colour: null, font: null })).length === 0 && !wordsLook({ colour: { text: "not a colour" } }).color);
const real = rd("src/features/studio/interface/pick/realParts.ts"), box = rd("src/features/agents/panel/FeedBox.tsx"), dis = rd("src/features/studio/interface/pick/dissect.ts"), flow = rd("src/features/studio/interface/pick/reflow.ts");
/* 🎨 HUEFONT (J, 7 Dec 06:00): the live part takes a board look only on Confirm; it is staged by name, live (not only after the debounce). */
check("a live part's hue is staged for it by name, live (not only after the debounce)", /stagePartLook\(name, l as PartLook\)/.test(real) && /applyPartLooks\(all\.filter/.test(real));
check("a live part's copy gets no fill behind the words", /if \(live\) css = Object\.fromEntries/.test(real));
check("the board part knows the live part's name", /look\(n\) \{[^]{0,200}data-part-look/.test(flow));
check("a feed line carries its name and is one part", /data-part-atomic="" data-part-look=\{`line:\$\{l\.kind\}`\}/.test(box));
check("inner marks and words of an atomic line are not parts; the pointer lands on the whole line", /parentElement\?\.closest\("\[data-part-atomic\]"\)\) continue/.test(dis) && /return atomOf\(e\)/.test(dis));
process.exit(bad ? 1 : 0);
