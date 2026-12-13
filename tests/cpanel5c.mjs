/* 🖥 CPANEL5c: J's 6 Dec 21:54 (Said lines) and 21:55 (uptime) notes. Both helpers are import-free: node runs them directly. */
import fs from "node:fs";
const { condenseSaid, oneFeed } = await import("../src/features/agents/panel/oneFeed.ts");
const { lastSaidAt, timersOf } = await import("../src/features/agents/panel/ticker.ts");
let bad = 0;
const check = (name, ok) => { console.log(`${ok ? "ok  " : "FAIL"} ${name}`); if (!ok) bad++; };

const said = condenseSaid("I changed `foo()` in src/a/Thing.tsx (line 40) and ran 12 tests, 11 passed. The last one fails on the new physics hook. Then I went on to write more about everything else I did today in great detail.");
check("Said lines lose code, paths, numbers and brackets", !/Thing\.tsx|foo|\d|\(/.test(said));
check("Said lines keep at most two sentences", (said.match(/[.!?]/g) ?? []).length <= 2 && said.length <= 171);

const t = 1_700_000_000_000;
const feed = oneFeed({ steps: [{ at: t, text: "I fixed it. It was 3 files long.", kind: "", source: "message" }], now: t + 1 }, () => "work");
check("a message line is condensed in the feed", feed[0].kind === "message" && !/\d/.test(feed[0].words));

const hour = (h) => new Date(t - h * 3600_000).toISOString();
check("uptime: a chat that works quietly is not aged from its last words", lastSaidAt({ messages: [{ at: hour(4) }], lastSeen: hour(0.01) }) > t - 60_000);
check("uptime: steps count as life too", lastSaidAt({ messages: [{ at: hour(4) }], history: [{ at: hour(0.02) }] }) > t - 3 * 60_000);
check("uptime: with nothing newer the newest message stands", timersOf({ messages: [{ at: hour(2) }] }, t).since === "2h");

const box = fs.readFileSync(new URL("../src/features/agents/panel/FeedBox.tsx", import.meta.url), "utf8");
/* 🧩 PANELCLICK (J, 11 Dec): a press on a Said line is the pane's own press again, so it no longer swaps the face; the right-click font menu does (--pane-font-own). */
check("Said lines have no 'Said' word and their own font, changed from the pane's font menu", /l\.kind === "message" \? null : <b/.test(box) && /--pane-font-own, \$\{saidFont\(\)\}/.test(box) && !/swapSaidFont/.test(box));
process.exit(bad ? 1 : 0);
