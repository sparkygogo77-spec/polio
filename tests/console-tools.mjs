#!/usr/bin/env node
/**
 * 🕹 CONSOLE part 3: one set of mark and move tools. A move on a board is a real move (the board's tool); the same
 * press on a live site is a note (Mark up's tool); Box and Aa only ever mark.
 *
 *   node tests/console-tools.mjs
 */
import { existsSync } from "node:fs";
const at = new URL("../src/features/console/tools.ts", import.meta.url);
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
check("the console's tool table exists", existsSync(at));
if (existsSync(at)) {
  const { routeTool, consoleToolOf, CONSOLE_TOOLS, consoleHeight } = await import(at.href);
  const r = (t, w) => { const x = routeTool(t, w); return `${x.system}:${x.tool}`; };
  check("Move on a board is the board's Select & move", r("move", "board") === "board:select", r("move", "board"));
  check("Move on a live site is a Mark up move (a note)", r("move", "live") === "markup:move", r("move", "live"));
  check("CONSOLE3 One Draw: Draw on a board is Mark up's pen too (one tool, one set of strokes)", r("draw", "board") === "markup:auto");
  check("Draw on a live site is Mark up's pen", r("draw", "live") === "markup:auto");
  check("Box only ever marks", r("box", "board") === "markup:area" && r("box", "live") === "markup:area");
  check("Aa only ever marks", r("words", "board") === "markup:rename" && r("words", "live") === "markup:rename");
  check("Draw a space stays the board's", r("space", "live") === "board:space");
  check("every board tool lights its console key", ["select", "pen", "erase", "arrow", "space"].every((t) => consoleToolOf(t)));
  check("one row of seven tools, no doubles", CONSOLE_TOOLS.length === 7 && new Set(CONSOLE_TOOLS.map((t) => t.id)).size === 7);
  check("about a sixth of the window as drawn, never more than half", consoleHeight(1000, null) === 160 && consoleHeight(1000, 900) === 500 && consoleHeight(1000, 10) >= 96);
}
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
