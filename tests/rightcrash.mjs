// 🖱 RIGHTCRASH: a throw while the page draws (a right-click menu, a part, the C-Panel) redraws the page instead of Next's black "This page couldn't load", and what J typed is still in the line.
// Node part: `node tests/rightcrash.mjs`. Browser part (dev server): `node --import "file:///C:/Users/Josh/Downloads/New folder/shared/pw-args.mjs" tests/rightcrash.mjs http://localhost:3301`
import { readFileSync } from "node:fs";

let fails = 0, n = 0;
const check = (what, ok, extra = "") => { n++; if (!ok) fails++; console.log(`${ok ? "ok  " : "FAIL"} ${what}${extra ? `  (${extra})` : ""}`); };
const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

/* 1. The page under the top bar draws inside the page guard; the look menu inside the menus' guard. */
const shell = src("src/core/shell/AppShell.tsx");
check("the shell draws the page inside PageGuard", /<PageGuard id="page">\{children\}<\/PageGuard>/.test(shell));
check("the C-Panel's look menu draws inside MenuGuard", /<MenuGuard id="look"[^>]*><LookMenu /.test(src("src/features/agents/panel/PartLookPanel.tsx")));
const guard = src("src/core/shell/PageGuard.tsx");
check("the guard redraws with a new key (the page comes back, not a blank)", /<React\.Fragment key=\{n\}>/.test(guard) && /n: s\.n \+ 1, failed: null/.test(guard));
check("it stops only after 3 throws in 10 s, with Try again", /RETRIES = 3/.test(guard) && /RETRY_WINDOW_MS = 10_000/.test(guard) && /data-page-guard-again/.test(guard));

/* 1b. Every guard keeps what it caught (so the next crash J hits names its cause). */
for (const [f, where] of [["src/core/shell/PageGuard.tsx", "page:"], ["src/core/context-menu/MenuGuard.tsx", "menu:"], ["src/core/context-menu/ContextMenuProvider.tsx", "menu-items:"], ["src/features/studio/board/PartGuard.tsx", "part:"], ["src/core/shell/Guarded.tsx", "bar:"]])
  check(`${f.split("/").pop()} keeps its crashes`, src(f).includes(`keepCrash(\`${where}`));
check("the crash log keeps 20, with what was right-clicked", /const MAX = 20/.test(src("src/core/shell/crashLog.ts")) && /rightClicked: lastRight/.test(src("src/core/shell/crashLog.ts")));

/* 1c. The cause found: a kept draft of the wrong kind (measured on the live Builder: the line's draft or its pictures
   kept as 42 took the whole page down on every load). A draft comes back only as its box's own kind. */
const { draftOf } = await import("../src/features/agents/park/draftShape.ts");
check("a words draft kept as a number reads as empty", draftOf(42, "") === "");
check("a words draft kept as a record or a list reads as empty", draftOf({ a: 1 }, "") === "" && draftOf(["x"], "") === "");
check("a words draft kept as words comes back", draftOf("hello", "") === "hello");
check("a pictures draft kept as a number reads as no pictures", Array.isArray(draftOf(42, [])) && draftOf(42, []).length === 0);
check("a pictures draft keeps its pictures and drops empty ones", JSON.stringify(draftOf([{ tag: 1 }, null, { tag: 2 }], [])) === '[{"tag":1},{"tag":2}]');
check("a box with no kind (null) gets back what was kept", draftOf("low", null) === "low" && draftOf(undefined, null) === null);
check("useDraft reads and writes through it", (src("src/features/agents/park/promptPictures.tsx").match(/draftOf\(/g) ?? []).length === 2);

/* 2. The rule that stops the redraws (copied, the file is a React component). */
const tooMany = (times, now) => times.filter((t) => now - t < 10_000).length >= 3;
check("one throw redraws", !tooMany([1000], 1000));
check("three throws in 10 s stop", tooMany([1000, 2000, 3000], 3000));
check("three throws spread over a minute keep redrawing", !tooMany([0, 30_000, 60_000], 60_000));

const URL_BASE = process.argv[2];
if (URL_BASE) {
  const { browserPart } = await import("./rightcrash-browser.mjs");
  await browserPart(URL_BASE.replace(/\/$/, ""), check);
}
console.log(`\n${n - fails}/${n} passed`);
process.exit(fails ? 1 : 0);
