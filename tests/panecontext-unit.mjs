#!/usr/bin/env node
/**
 * 📋 PANECONTEXT unit: a chat's small context pane (`src/features/agents/panel/context/model.ts`) and the first
 * "picture to interface" pass (`src/features/pasteup/vector/dissect.ts`). No server.
 *   node tests/panecontext-unit.mjs
 */
import { readFileSync } from "node:fs";
import { fromTranscript, fromRow, merge, barOf, tokenWords, connectorsOf, outputsOf, modelWords } from "../src/features/agents/panel/context/model.ts";
import { dissect, editRows } from "../src/features/pasteup/vector/dissect.ts";

let bad = 0;
const check = (name, ok, detail = "") => { if (!ok) bad++; console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* ---- a small transcript, the shape Claude Code writes */
const use = (n) => ({ input_tokens: 2, cache_read_input_tokens: n - 2, cache_creation_input_tokens: 0 });
const T = [
  { type: "attachment", attachment: { type: "skill_listing", text: "x".repeat(8000) } },
  { type: "attachment", attachment: { type: "nested_memory", text: "m".repeat(2000) } },
  { type: "assistant", cwd: "C:\\Users\\Josh\\Downloads\\New folder\\work-x", gitBranch: "claude/x", entrypoint: "claude-desktop", effort: "medium",
    message: { model: "claude-opus-5-5", usage: use(40000), content: [{ type: "tool_use", name: "Write", input: { file_path: "C:\\a\\notes.md" } }, { type: "tool_use", name: "mcp__Claude_Browser__navigate", input: {} }] } },
  { type: "assistant", isSidechain: true, message: { model: "claude-haiku-5-5", usage: use(999999), content: [] } },
  { type: "assistant", message: { model: "claude-opus-5-5", usage: use(90000), content: [{ type: "tool_use", name: "Write", input: { file_path: "C:\\a\\stills.py" } }, { type: "tool_use", name: "Edit", input: { file_path: "C:\\a\\notes.md" } }, { type: "tool_use", name: "mcp__Claude_Browser__find", input: {} }, { type: "tool_use", name: "mcp__terminal__read_terminal", input: {} }] } },
];
const c = fromTranscript(T);
check("1. Used is the last main answer's input (side chats skipped)", c.used === 90000, String(c.used));
check("2. The window is 200K for a model without [1m]", c.window === 200000);
const sum = c.parts.filter((p) => p.key !== "free").reduce((s, p) => s + p.tokens, 0);
check("3. The parts add up to what is used", Math.abs(sum - 90000) <= 3, String(sum));
check("4. Messages are what came after the start-up load", c.parts.find((p) => p.key === "messages")?.tokens === 50000);
check("5. Skills and memory files are their own parts", !!c.parts.find((p) => p.key === "skills") && !!c.parts.find((p) => p.key === "memory"));
check("6. Free space is last and fills the window", c.parts[c.parts.length - 1].key === "free" && c.parts[c.parts.length - 1].tokens === 110000);
check("7. Folder, branch and model in Environment", c.env.some((e) => e.key === "folder" && e.label === "work-x") && c.env.some((e) => e.key === "branch" && e.label === "claude/x") && c.env.some((e) => e.key === "model" && e.label === "Opus 5.5" && e.value === "medium"), JSON.stringify(c.env));
check("8. One connector per server, most used first", c.connectors.map((x) => `${x.name}:${x.tools}:${x.icon}`).join() === "Browser:2:browser,Terminal:1:terminal", JSON.stringify(c.connectors));
check("9. Every file written, once each, md and py both", c.outputs.map((o) => `${o.name}:${o.type}`).join() === "notes.md:md,stills.py:py", JSON.stringify(c.outputs));
check("10. Tokens read as the picture writes them", tokenWords(754) === "754" && tokenWords(7700) === "7.7K" && tokenWords(241000) === "241K" && tokenWords(1e6) === "1M");
check("11. A [1m] model fills 1M", fromTranscript([{ type: "assistant", message: { model: "claude-opus-5-5[1m]", usage: use(10) } }]).window === 1_000_000 && modelWords("claude-opus-5-5[1m]") === "Opus 5.5 · 1M");

/* ---- the row alone, then merged */
const r = fromRow({ contextTokens: 177105, contextPct: 44.3, model: "Opus 5.5", effort: "medium", kit: "builder-lane", files: [{ path: "handovers/open/x/brief.md" }] });
check("12. The row gives the total and the window it fills", r.used === 177105 && r.window === 400000 && r.source === "row", `${r.window}`);
check("13. The row's bar is one block of the used share", barOf(r).length === 1 && Math.abs(barOf(r)[0].pct - 44.3) < 0.1);
const m = merge(r, c);
check("14. Merged: the transcript's parts, the row's kit and finished file kept", m.source === "transcript" && m.env.some((e) => e.key === "kit") && m.outputs.some((o) => o.name === "brief.md" && o.from === "finished") && m.outputs.length === 3);
check("15. No door: the row stands", merge(r, null) === r);
check("16. Long connector ids are shortened", connectorsOf(["mcp__1a59c906-04da-521d-bda7-7f71b9f9e01c__batch"])[0].name === "Connector 1a59");
check("17. Same file in two slashes counts once", outputsOf(["C:\\a\\b.md", "C:/a/b.md"]).length === 1);

/* ---- picture to interface: a dark panel drawn like picture 5 */
const W = 300, H = 200, px = new Uint8ClampedArray(W * H * 4);
const fill = (x0, y0, w, h, rgb) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { const i = (y * W + x) * 4; px[i] = rgb[0]; px[i + 1] = rgb[1]; px[i + 2] = rgb[2]; px[i + 3] = 255; } };
fill(0, 0, W, H, [30, 30, 30]);
fill(20, 10, 80, 10, [230, 230, 230]);                                 // "Environment" heading
fill(20, 30, 12, 12, [200, 200, 200]); fill(44, 31, 90, 10, [220, 220, 220]); fill(240, 31, 30, 10, [220, 220, 220]); // icon, "This computer", "Save"
fill(20, 52, 12, 12, [200, 200, 200]); fill(44, 53, 120, 10, [220, 220, 220]);   // icon, "New folder"
fill(10, 80, 280, 1, [90, 90, 90]);                                     // rule
fill(20, 95, 80, 10, [230, 230, 230]);                                  // "Outputs"
fill(20, 115, 12, 12, [200, 200, 200]); fill(44, 116, 100, 10, [220, 220, 220]); // a file
fill(20, 150, 200, 4, [59, 130, 246]);                                  // a bar
const d = dissect(px, W, H);
check("18. The rule splits it into two sections", d.sections.length === 2, String(d.sections.length));
const [s1, s2] = d.sections;
check("19. Each section's first line is its heading", s1.rows[0].kind === "heading" && s2.rows[0].kind === "heading", s1.rows.map((x) => x.kind).join());
check("20. Options with their icon found at the left", s1.rows.slice(1).every((x) => x.kind === "option" && x.icon && x.icon.x === 20 && x.icon.w === 12));
check("21. A value set apart at the right (Save)", s1.rows[1].right && s1.rows[1].right.x === 240 && !s1.rows[2].right);
check("22. A thin coloured line is a bar", s2.rows.some((x) => x.kind === "bar"), s2.rows.map((x) => x.kind).join());
check("23. The editable list has a line per row, words empty for J", editRows(d).length === s1.rows.length + s2.rows.length && editRows(d).every((e) => e.words === ""));

/* ---- 🧩 CPANELQ (J, 9 Dec) took the context bar off the pane's head: the head stays clear, the pane itself is kept. */
const mgr = readFileSync(new URL("../src/features/agents/AgentsManager.tsx", import.meta.url), "utf8");
check("24. The pane's head has no context bar; the key and its pane are still there to place", !/<PaneContextKey/.test(mgr) && /export function PaneContextKey\(/.test(readFileSync(new URL("../src/features/agents/panel/context/PaneContext.tsx", import.meta.url), "utf8")));
const pane = readFileSync(new URL("../src/features/agents/panel/context/PaneContext.tsx", import.meta.url), "utf8");
check("25. The pane has the four lists and the picture tool", ["data-pane-context-part", "data-pane-context-env", "data-pane-context-connector", "data-pane-context-output", "PictureToInterface"].every((k) => pane.includes(k)));

console.log(bad ? `\n${bad} failed` : "\nall passed");
process.exit(bad ? 1 : 0);
