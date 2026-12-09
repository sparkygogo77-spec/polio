#!/usr/bin/env node
/**
 * 🗂 PANE3 unit: the pane's layout and remembered tab (`src/features/hub/pane/layout.ts`), and the section list (one
 * file per section, one line each in `sections.tsx`, with a slot for SIGHT and one for MINIMAP). No server.
 *   node tests/pane3-unit.mjs
 */
import { readFileSync, readdirSync } from "node:fs";
import { layoutOf, tabsOf, tabFor, tabOf, keepTab, sandboxKey, LAYOUT_KEY } from "../src/features/hub/pane/layout.ts";

let bad = 0;
const check = (name, ok, detail = "") => { if (!ok) bad++; console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const mem = (init = {}) => { const m = new Map(Object.entries(init)); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };

check("1. A person with nothing chosen gets the panel icons (🧰 SANDPANELS)", layoutOf(mem(), false) === "icons");
check("2. A test driver with nothing chosen gets every section open", layoutOf(mem(), true) === "all");
check("3. A chosen layout wins for both", layoutOf(mem({ [LAYOUT_KEY]: "rail" }), true) === "rail" && layoutOf(mem({ [LAYOUT_KEY]: "folds" }), false) === "folds");
check("4. Junk falls back", layoutOf(mem({ [LAYOUT_KEY]: "nope" }), false) === "icons" && layoutOf(null, false) === "icons");
check("5. Three tabs World · Creature · Fight; two tabs fold Fight into Creature", tabsOf("tabs3").join() === "world,creature,fight" && tabsOf("tabs2").join() === "world,creature" && tabFor("tabs2", "fight") === "creature" && tabFor("tabs3", "fight") === "fight");
const s = mem();
const a = sandboxKey("http://127.0.0.1:47821/projects/model?project=lanterns&path=creatures%2Fmammoth%2Fm.glb");
const b = sandboxKey("http://127.0.0.1:47821/projects/model?project=lanterns&path=creatures%2Fspider%2Fs.glb");
check("6. Opens on Creature the first time", tabOf(s, a, tabsOf("tabs3")) === "creature");
keepTab(s, a, "fight");
check("7. The open tab is remembered per sandbox", tabOf(s, a, tabsOf("tabs3")) === "fight" && tabOf(s, b, tabsOf("tabs3")) === "creature", `${a} / ${b}`);
check("8. A remembered tab the layout lacks falls back to Creature", tabOf(s, a, tabsOf("tabs2")) === "creature");

const dir = new URL("../src/features/hub/pane/", import.meta.url);
const list = readFileSync(new URL("sections.tsx", dir), "utf8");
const files = readdirSync(dir).filter((f) => /\.tsx$/.test(f) && !/^(sections|PaneLayout|Advanced|WideTool)\.tsx$/.test(f));
check("9. Every section file is registered in the one list", files.every((f) => list.includes(`./${f.replace(/\.tsx$/, "")}"`)), files.join(","));
check("10. SIGHT and MINIMAP each have a named slot of their own", /sightSection/.test(list) && /minimapSection/.test(list) && /SIGHT owns this file/.test(readFileSync(new URL("sight.tsx", dir), "utf8")) && /MINIMAP owns this file/.test(readFileSync(new URL("minimap.tsx", dir), "utf8")));
console.log(bad ? `${bad} failed` : "all passed");
process.exit(bad ? 1 : 0);
