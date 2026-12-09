#!/usr/bin/env node
/**
 * THE INTERFACE MAP NAMES THE FILE THAT DRAWS EACH PART.
 *
 * An Interface build (pictures of the Builder's own screens, split into
 * sections) needs, for each part, the source file that draws it, so a chat
 * can change it straight away. `scripts/interface-map.mjs` makes that map.
 * Pure, no server, no browser:
 *
 *   1. the source index finds where a data-* hook is written: the top bar,
 *      the side tabs and the Mark up bar land on their own files, MEASURED;
 *   2. a part with no hook is found by its words (GUESSED), else by its
 *      parent's hook (GUESSED), else has no file (still GUESSED, never MEASURED);
 *   3. section proposals keep the named sections first and add the largest
 *      other parts that do not sit inside one already kept;
 *   4. the console mod is mapped from source: an anchor found is MEASURED
 *      with its line, a missing one is GUESSED, and `// ----` banners are listed.
 *
 *   node tests/interface-map.mjs
 *
 * Covers: scripts/interface-map.mjs
 */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail && ok !== true ? ` — ${detail}` : ""}`); };

let mod;
try {
  mod = await import(pathToFileURL(join(root, "scripts", "interface-map.mjs")).href);
} catch (e) {
  check("scripts/interface-map.mjs loads", false, String(e?.message ?? e));
  process.exit(1);
}
const { indexSource, findAttr, locate, proposeSections, mapConsole, bannersOf, CONSOLE_PARTS } = mod;

/* 1. the real source */
const index = indexSource(join(root, "src"), root);
check("the index reads src/", index.files.length > 100, `${index.files.length} files`);
const topbar = locate(index, { attrs: [{ name: "data-app-topbar", value: "" }] });
check("top bar → TopBar.tsx, MEASURED", topbar.sure === "MEASURED" && topbar.files.some((f) => f.file === "src/core/shell/TopBar.tsx" && f.line > 0), JSON.stringify(topbar));
const tab = locate(index, { attrs: [{ name: "data-side-tab", value: "look" }] });
// 🧪 REDCPANEL (9 Dec): SIDEPAGE (84fc88ce) moved the side tabs into the Settings page on purpose; the hooks stayed.
check("side tab → studio/settingspage/SettingsPage.tsx, MEASURED", tab.sure === "MEASURED" && tab.files.some((f) => f.file === "src/features/studio/settingspage/SettingsPage.tsx"), JSON.stringify(tab));
const bar = locate(index, { attrs: [{ name: "data-markup-bar", value: "" }] });
check("Mark up bar → markup/MarkupLayer.tsx, MEASURED", bar.sure === "MEASURED" && bar.files.some((f) => f.file === "src/features/markup/MarkupLayer.tsx"), JSON.stringify(bar));
const root2 = locate(index, { attrs: [{ name: "data-studio-root", value: "true" }] });
check("a bare JSX hook (no =) is found: studio root → StudioPage.tsx", root2.sure === "MEASURED" && root2.files.some((f) => f.file === "src/features/studio/page/StudioPage.tsx"), JSON.stringify(root2));
const cmp = locate(index, { attrs: [{ name: "data-card-compare", value: "" }] });
check("a hook far along a long line is found: card compare → BuildsPage.tsx", cmp.sure === "MEASURED" && cmp.files.some((f) => f.file === "src/features/builds/BuildsPage.tsx"), JSON.stringify(cmp));
check("a comment that names a hook is not where it is drawn", findAttr(index, "data-app-topbar")[0]?.score > 0 && !/^\s*(\/\/|\*)/.test(findAttr(index, "data-app-topbar")[0].text));

/* 2. parts without their own hook */
const fake = { files: [{ file: "src/a/Panel.tsx", lines: ['export const P = () => <div data-panel-x="">', "  <b>Save these colours</b>", "</div>"] }], attrs: new Map([["data-panel-x", [{ file: "src/a/Panel.tsx", line: 1, text: '<div data-panel-x="">' }]]]) };
const byWords = locate(fake, { attrs: [{ name: "data-nowhere", value: "" }], label: "Save these colours" });
check("found by its words → GUESSED with the line", byWords.sure === "GUESSED" && byWords.how === "words" && byWords.files[0]?.line === 2, JSON.stringify(byWords));
const byParent = locate(fake, { attrs: [], text: "x", parentAttr: "data-panel-x" });
check("found by its parent's hook → GUESSED", byParent.sure === "GUESSED" && byParent.how === "parent data-panel-x" && byParent.files[0]?.file === "src/a/Panel.tsx", JSON.stringify(byParent));
const none = locate(fake, { attrs: [], text: "" });
check("found nowhere → GUESSED, no file", none.sure === "GUESSED" && none.files.length === 0);

/* 3. sections */
const vp = { width: 1000, height: 800 };
const named = [{ name: "Top bar", sel: "[data-app-topbar]", box: { x: 0, y: 0, w: 1000, h: 44 } }];
const parts = [
  { id: "p1", name: "side panel", attrs: [{ name: "data-side-panel" }], box: { x: 0, y: 44, w: 300, h: 756 } },
  { id: "p2", name: "inner", attrs: [{ name: "data-inner" }], box: { x: 10, y: 60, w: 280, h: 700 } },
  { id: "p3", name: "board", attrs: [{ name: "data-board" }], box: { x: 300, y: 44, w: 700, h: 756 } },
  { id: "p4", name: "tiny", attrs: [{ name: "data-tiny" }], box: { x: 400, y: 400, w: 10, h: 10 } },
  { id: "p5", name: "off screen", attrs: [{ name: "data-off" }], box: { x: 2000, y: 0, w: 400, h: 800 } },
];
const secs = proposeSections(named, parts, vp);
check("named section first, MEASURED", secs[0]?.name === "Top bar" && secs[0].sure === "MEASURED");
check("largest parts added, GUESSED", secs.some((s) => s.name === "board" && s.sure === "GUESSED") && secs.some((s) => s.name === "side panel"));
check("a part inside a kept one, a tiny one and an off-screen one are left out", !secs.some((s) => ["inner", "tiny", "off screen"].includes(s.name)), secs.map((s) => s.name).join(", "));

/* 4. the console mod, from a small copy of its shape */
const dir = join(tmpdir(), `imap-console-${process.pid}`);
rmSync(dir, { recursive: true, force: true });
mkdirSync(join(dir, "hooks"), { recursive: true });
writeFileSync(join(dir, "hooks", "register.tsx"), ["// top", "    // ---- the tool bar and its drawers", "      toolButton('scan', 'Scan'),", "    <Button key=\"privacy\" label=\"Private\" />"].join("\n"));
writeFileSync(join(dir, "hooks", "running.tsx"), '// "Running now" (J): every server\nexport const x = 1\n');
const c = mapConsole(dir);
const part = (n) => c.parts.find((p) => p.name === n);
check("console: Scan found with its line, MEASURED", part("Bar: Scan")?.sure === "MEASURED" && part("Bar: Scan").files[0].line === 3 && part("Bar: Scan").files[0].file === "mods/polio-console/hooks/register.tsx", JSON.stringify(part("Bar: Scan")));
check("console: Running now in running.tsx, MEASURED", part("Running now strip")?.sure === "MEASURED" && part("Running now strip").files[0].file.endsWith("running.tsx"));
check("console: a missing anchor is GUESSED, never MEASURED", part("Bar: Rounds")?.sure === "GUESSED" && part("Bar: Rounds").files[0].line === null);
check("console: every J-named part is listed", c.parts.length === CONSOLE_PARTS.length);
check("console: banners listed by line", c.banners.some((b) => b.title === "the tool bar and its drawers" && b.line === 2));
check("console: no folder → found false, nothing invented", mapConsole(join(dir, "nope")).found === false && mapConsole(join(dir, "nope")).parts.length === 0);
check("bannersOf ignores plain comments", bannersOf("// hello\n// ---- a part ----\n").length === 1);
rmSync(dir, { recursive: true, force: true });

const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
