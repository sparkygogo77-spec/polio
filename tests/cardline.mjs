/**
 * 💬 CARDLINE (J, 29 Nov 2026): items 1-3a.
 *  1. a picture in a chat's prompt line has no corner ×; a press deletes it; hover shows it big over the workspace;
 *  2. a chat card's folder opens, in the panel, the project the chat makes things for (`projectFor`);
 *  3a. no "Looks right" confirmation checks reach a cube.
 * No server: source and pure functions (testLevel ball).
 *   node tests/cardline.mjs
 */
import { readFileSync } from "node:fs";

const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

/* 1 */
const mv = src("src/features/agents/panel/MessageVoid.tsx");
check("1. no corner × on line pictures", !mv.includes("data-void-picture-remove"));
check("1. line pictures are LinePicture (press deletes)", /<LinePicture[^>]*onDelete=/.test(mv));
let lp = "";
try { lp = src("src/features/agents/panel/LinePicture.tsx"); } catch { /* red before */ }
check("1. hover shows it big over the workspace, gone on leave", /onMouseEnter=\{\(\) => setBig\(workspaceBox\(\)\)\}/.test(lp) && /onMouseLeave=\{\(\) => setBig\(null\)\}/.test(lp) && lp.includes("data-void-picture-big") && lp.includes("[data-studio-scroll]"));

/* 2 */
let projectFor = null;
try { ({ projectFor } = await import("../src/features/agents/panel/projectFor.ts")); } catch { /* red before */ }
const folders = [
  { id: "models:lanterns", name: "Lanterns", kind: "models" },
  { id: "g1", name: "Shop front", kind: "builds" },
  { id: "kind:site", name: "Sites", kind: "builds" },
];
check("2. a modelling chat → the model project", projectFor?.({ kit: "modelling-lane", area: "Blender modelling" }, folders) === "models:lanterns");
check("2. LanternLive area → Lanterns by name", projectFor?.({ kit: "builder-lane", area: "LanternLive movement/webswing" }, folders) === "models:lanterns");
check("2. a chat whose words name a Builder project → that project", projectFor?.({ kit: "builder-lane", area: "Shop checkout page" }, folders) === "g1");
check("2. a Builder chat with no project → none (every project shows)", projectFor?.({ kit: "builder-lane", area: "Builder" }, folders) === null);
const sb = src("src/features/agents/panel/StatusBits.tsx");
check("2. the folder press opens the panel's Files, not the PC folder", /onClick=\{\(e\) => \{ e\.stopPropagation\(\); void openChatProject\(/.test(sb) && /useFiles\.setState\(\{ open: true/.test(sb));

/* 3a */
/* BUILDERFAST picks the open checks out once per read; what reaches a cube is asked of the function itself. */
const { cubeOf } = await import("../src/features/agents/manager.ts");
const looks = { id: "looks-right-1", lane: "SHOP" }, tried = { id: "try:shop:1", lane: "SHOP" };
const cube = cubeOf({ checks: [looks, tried, { ...tried, id: "try:shop:2", checked: true }, { ...tried, id: "try:else:1", lane: "OTHER" }], rounds: [], coordinators: [] }, { id: "x", lane: "SHOP", name: "Shop" });
check("3. no confirmation checks gathered for a cube", cube.checks.map((c) => c.id).join() === "try:shop:1" && cube.count === 1, JSON.stringify(cube));
check("3. no Looks right button", !src("src/features/agents/AgentsManager.tsx").includes(">Looks right<"));

const f = results.filter((r) => !r).length;
console.log(`\n${results.length - f}/${results.length} passed`);
process.exit(f ? 1 : 0);
