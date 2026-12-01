#!/usr/bin/env node
/**
 * 🪟 WORKSPACE4: who a Mark up Send is for (`src/features/markup/markTarget.ts`), with plain Node (no server).
 *   node tests/workspace4-target.mjs
 * Red on base (no file), green on the branch.
 */
import { markTarget } from "../src/features/markup/markTarget.ts";

let bad = 0;
const check = (name, got, want) => { const ok = got === want; if (!ok) bad++; console.log(`${ok ? "  ok  " : " FAIL "} ${name}${ok ? "" : ` — got ${got}, want ${want}`}`); };
const el = (owner) => ({ tag: "p", box: { x: 0, y: 0, w: 1, h: 1 }, ...(owner ? { owner } : {}) });
const page = (id) => ({ attr: "data-workspace-owner", id });

check("no marks: the coordinator", markTarget([]).target, "coordinator");
check("a stroke on the board: the coordinator", markTarget([{ kind: "stroke", elements: [el()], near: [] }]).target, "coordinator");
check("a stroke on a research page: its chat", markTarget([{ kind: "stroke", elements: [el(page("📚 RESEARCH")), el()], near: [] }]).target, "📚 RESEARCH");
check("an area and a stroke on the same page: its chat", markTarget([{ kind: "area", elements: [el(page("📚 RESEARCH"))] }, { kind: "stroke", elements: [el(page("📚 RESEARCH"))], near: [] }]).target, "📚 RESEARCH");
check("marks on two chats' pages: the coordinator", markTarget([{ kind: "stroke", elements: [el(page("📚 RESEARCH")), el(page("🕰️ TIMELINE"))], near: [] }]).target, "coordinator");
check("a chat pane's own owner is not a page: the coordinator", markTarget([{ kind: "stroke", elements: [el({ attr: "data-manager-column", id: "local_12345678" })], near: [] }]).target, "coordinator");
check("a rename on a page's part: its chat", markTarget([{ kind: "rename", target: el(page("🕰️ TIMELINE")) }]).target, "🕰️ TIMELINE");
console.log(bad ? `${bad} failed` : "all ok");
process.exit(bad ? 1 : 0);
