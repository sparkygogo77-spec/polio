#!/usr/bin/env node
/**
 * 🎯 BOARDIN parts 3, 4 and 5 (J, 27 Nov 2026: "while working on a interface the scroll wheel shouldnt need ctrl pressed
 * to do its work and i should be able to scroll from off the actual board"; "the board is also limited to only being
 * dragged side to side while it shouldnt be limited"; by picture: two identical C32 columns side by side).
 *
 * On an Interface (the Builder screen, its sections over it):
 *   3. the wheel with no key zooms, over the picture and over the grey ground off it; the point under the pointer
 *      stays put; Ctrl+wheel still zooms;
 *   4. a drag on the ground moves the board down and up as well as across;
 *   5. two live rows for one coordinator make one column (the seated one, else the one heard from last).
 *
 *   node --import file:///<Pleo>/shared/pw-args.mjs tests/board-input.mjs http://localhost:3111
 *
 * Covers: src/features/studio/board/DesktopCanvas.tsx, src/features/agents/manager.ts
 */
import { openInterface, view } from "./board-input-lib.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3111").replace(/\/$/, "");
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* 5. Pure: the columns. */
const { columnsOf } = await import("../src/features/agents/manager.ts");
const row = (id, name, extra = {}) => ({ id, name, code: "", kind: "coordinator", state: "work", lastSeen: "2026-11-27T10:00:00Z", ...extra });
const feed = (chats) => ({ coordinators: [{ id: "g", name: "Coordinator 4", chats }], questions: [] });
const two = columnsOf(feed([row("old32", "Coordinator 32", { lastSeen: "2026-11-27T09:00:00Z" }), row("new32", "Coordinator 32", { lastSeen: "2026-11-27T13:00:00Z" })]));
check("5. two live rows for coordinator 32 make one column, the one heard from last", two.length === 1 && two[0].id === "new32", JSON.stringify(two.map((c) => c.id)));
const seated = columnsOf(feed([row("a", "Coordinator 32", { seat: "green", lastSeen: "2026-11-27T09:00:00Z" }), row("b", "Coordinator 32"), row("c", "Coordinator 33")]));
check("…the seated row wins, and another coordinator keeps its own column", seated.map((c) => c.id).join() === "a,c", JSON.stringify(seated.map((c) => c.id)));

/* 3 and 4: the board. */
const { page, errors, close } = await openInterface(BASE);
const v0 = await view(page);
const on = { x: v0.part.x + 200, y: v0.part.y + 150 };
/* The board point under the pointer, read from the picture's own box. */
const pointAt = async (p) => { const v = await view(page); return { x: (p.x - v.part.x) / v.part.w, y: (p.y - v.part.y) / v.part.w }; };
const before = await pointAt(on);
await page.mouse.move(on.x, on.y);
await page.mouse.wheel(0, 240);
await page.waitForTimeout(500);
const v1 = await view(page);
const after = await pointAt(on);
check("3. the wheel with no key zooms on an Interface", v1.zoom < v0.zoom - 0.01, `${v0.zoom} → ${v1.zoom}`);
check("…about the pointer: the point under it stays put", Math.abs(before.y - after.y) < 0.01, JSON.stringify({ before, after }));
const ground = { x: v1.pane.x + v1.pane.w - 25, y: v1.pane.y + v1.pane.h - 25 };
const offBoard = await page.evaluate(({ x, y }) => !document.elementFromPoint(x, y)?.closest("[data-node-id]"), ground);
await page.mouse.move(ground.x, ground.y);
await page.mouse.wheel(0, -240);
await page.waitForTimeout(500);
const v2 = await view(page);
check("…and off the picture, on the grey ground", offBoard && v2.zoom > v1.zoom + 0.01, `${v1.zoom} → ${v2.zoom}`);
await page.keyboard.down("Control");
await page.mouse.wheel(0, 240);
await page.keyboard.up("Control");
await page.waitForTimeout(500);
const v3 = await view(page);
check("…Ctrl+wheel still zooms", v3.zoom < v2.zoom - 0.01, `${v2.zoom} → ${v3.zoom}`);

const drag = async (dx, dy) => {
  const v = await view(page);
  const g = { x: v.pane.x + v.pane.w - 25, y: v.pane.y + v.pane.h - 25 };
  await page.mouse.move(g.x, g.y); await page.mouse.down(); await page.mouse.move(g.x + dx, g.y + dy, { steps: 10 }); await page.mouse.up();
  await page.waitForTimeout(300);
  const w = await view(page);
  return { dx: w.part.x - v.part.x, dy: w.part.y - v.part.y };
};
const up = await drag(-60, -90);
check("4. a drag on the ground moves the board up as well as across", Math.abs(up.dx + 60) <= 2 && Math.abs(up.dy + 90) <= 2, JSON.stringify(up));
const down = await drag(40, 120);
check("…and down", Math.abs(down.dx - 40) <= 2 && Math.abs(down.dy - 120) <= 2, JSON.stringify(down));
check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await close();
const failed = results.filter((r) => !r).length;
console.log(failed ? `\n${failed} of ${results.length} failed` : `\nall ${results.length} passed`);
process.exit(failed ? 1 : 0);
