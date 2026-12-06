/* 🖥 CPANEL5b: J's 6 Dec 10:34, 10:41 and 11:09 notes on the status feed. oneFeed.ts is import-free: node runs it directly. */
import fs from "node:fs";
const { oneFeed } = await import("../src/features/agents/panel/oneFeed.ts");
const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
let bad = 0;
const check = (name, ok) => { console.log(`${ok ? "ok  " : "FAIL"} ${name}`); if (!ok) bad++; };

const t = 1_700_000_000_000;
const feed = oneFeed({
  steps: [
    { at: t, text: "Read src/a.ts", kind: "read" },
    { at: t + 1000, text: "Read src/b.tsx", kind: "read" },
    { at: t + 2000, text: "Read src/c.json", kind: "read" },
    { at: t + 3000, text: "Wrote src/a.ts", kind: "edit" },
    { at: t + 4000, text: "Read src/d.ts", kind: "read" },
  ],
  now: t + 5000,
}, () => "work");
const reads = feed.filter((l) => l.kind === "read");
check("three back-to-back reads are one line", reads.length === 2 && feed.length === 3);
check("the combined line counts what it read", reads[0].count === 3 && reads[1].count === undefined);
check("its words are the files in order, comma separated", reads[0].words === "src/a.ts, src/b.tsx, src/c.json");
check("a lone read stays as it was", reads[1].words === "Read src/d.ts");

const box = read("src/features/agents/panel/FeedBox.tsx");
check("the newest line types in at a fixed rate (60 letters in .6 s)", /TYPE_CPS = 100/.test(box) && /<Typed text=/.test(box));
check("a rolling clock of the current turn, live and final", /data-turn-clock=\{working \? "live" : "done"\}/.test(box) && /lastYou/.test(box));
check("a done chat's Said line opens in full on its own", /newest && !!done && l\.kind === "message"/.test(box));
check("the counter sits on the icon", /data-one-count-badge/.test(box));
const wheel = read("src/features/studio/radial/WheelPopup.tsx");
check("Hue has an All choice that turns box, text and icon colours together", wheel.includes('id: "*"') && wheel.includes("for (const r of ROLES)"));
process.exit(bad ? 1 : 0);
