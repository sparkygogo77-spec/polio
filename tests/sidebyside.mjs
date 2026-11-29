#!/usr/bin/env node
/**
 * 🔭 SIDEBYSIDE (J, 28 Nov 2026: "for some reason opening side by side interfaces ( 2 shouldnt be the limit) the whole
 * everything is selected and i cant back out of it, cluttered as hell"; brief Pleo/handovers/open/sidebyside-brief.md).
 *
 * Red on the base (every section outlined and named on open, no Escape, four at most), green with this lane:
 *   1. pieces open side by side as they are: no section outlined or named until the pointer is on one or it is pressed;
 *   2. a press picks one; Escape or a press on nothing lets go; Escape with nothing picked puts the board back;
 *   3. more than four side by side, all on screen; each zooms with the wheel and pans with a drag;
 *   4. no page errors.
 *
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/sidebyside.mjs http://localhost:3132 [shots-dir]
 *
 * Covers: src/features/models/split/PieceStill.tsx, src/features/models/split/SplitStage.tsx, src/features/models/split/picked.ts, src/features/models/float/store.ts
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { checker, open } from "./header-lib.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3132").replace(/\/$/, "");
const SHOTS = process.argv[3] ?? null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const { check, done } = checker();

const { page, errors, close } = await open(BASE);
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${n}.png`) }); };
const state = () => page.evaluate(() => {
  const parts = [...document.querySelectorAll("[data-piece-still-part]")];
  const drawn = parts.filter((p) => { const c = getComputedStyle(p).borderTopColor; return !/rgba\(0, 0, 0, 0\)|transparent/.test(c); }).length;
  return { cols: document.querySelectorAll("[data-split-col]").length, parts: parts.length, drawn, labels: document.querySelectorAll("[data-piece-still-label]").length, picked: document.querySelectorAll("[data-piece-still-part][data-picked]").length, stage: !!document.querySelector("[data-model-focus-stage]") };
});
try {
  await page.waitForFunction(() => !!window.__floatModels, null, { timeout: 30_000 }).catch(() => {});
  const build = await page.evaluate(() => { try { return JSON.parse(localStorage.getItem("builder.builds") ?? "{}").state?.activeId ?? null; } catch { return null; } });
  /* Pieces with sections inside them, as an Interface's screens have. */
  const pieces = await page.evaluate(() => {
    const ns = window.__studioHistory?.doc?.()?.nodes ?? [];
    const inside = (a, b) => b.id !== a.id && b.pageId === a.pageId && b.x >= a.x && b.y >= a.y && b.x + b.w <= a.x + a.w && b.y + b.h <= a.y + a.h;
    return ns.filter((a) => a.w > 200 && a.h > 80 && ns.filter((b) => inside(a, b)).length >= 2).slice(0, 6).map((a) => ({ id: a.id, name: a.label || "Piece" }));
  });
  for (const p of pieces.slice(0, 2)) await page.evaluate(({ b, p }) => window.__floatModels.beside({ kind: "piece", build: b, piece: p.id, name: p.name }), { b: build, p });
  await page.waitForTimeout(900);

  /* 1 */
  const s1 = await state();
  check("1. two pieces open side by side", s1.cols === 2 && s1.parts > 2, JSON.stringify({ pieces: pieces.length, ...s1 }));
  check("…as they are: no section outlined or named", s1.drawn === 0 && s1.labels === 0, JSON.stringify(s1));
  await shot("1-open-clean");
  const first = await page.evaluate(() => { const ps = [...document.querySelectorAll('[data-split-col] [data-piece-still-part]')].map((e) => ({ id: e.getAttribute("data-piece-still-part"), r: e.getBoundingClientRect() })).filter((p) => p.r.width > 70 && p.r.height > 20); const p = ps[ps.length - 1]; return p ? { id: p.id, x: p.r.x + p.r.width / 2, y: p.r.y + p.r.height / 2 } : null; });
  if (first) { await page.mouse.move(first.x, first.y); await page.waitForTimeout(200); }
  const hov = await state();
  check("…the one under the pointer shows its outline and name", !!first && hov.drawn === 1 && hov.labels === 1, JSON.stringify(hov));

  /* 2 */
  if (first) { await page.mouse.click(first.x, first.y); await page.waitForTimeout(200); }
  check("2. a press picks it", (await state()).picked === 1);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);
  const e1 = await state();
  check("…Escape lets go, and the columns stay", e1.picked === 0 && e1.cols === 2, JSON.stringify(e1));
  if (first) { await page.mouse.click(first.x, first.y); await page.waitForTimeout(150); }
  const col = await page.evaluate(() => { const r = document.querySelector("[data-split-col] [data-piece-still]").getBoundingClientRect(); return { x: r.x + 6, y: r.y + r.height - 6 }; });
  await page.mouse.click(col.x, col.y);
  await page.waitForTimeout(200);
  check("…a press on nothing lets go too", (await state()).picked === 0);
  await page.mouse.move(5, 300);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  const e2 = await state();
  check("…Escape with nothing picked puts the board back", !e2.stage && e2.cols === 0, JSON.stringify(e2));

  /* 3 */
  for (const p of pieces.slice(0, 6)) await page.evaluate(({ b, p }) => window.__floatModels.beside({ kind: "piece", build: b, piece: p.id, name: p.name }), { b: build, p });
  await page.waitForTimeout(900);
  const many = await page.evaluate(() => [...document.querySelectorAll("[data-split-col]")].map((e) => { const r = e.getBoundingClientRect(); return { x: r.x, r: r.right, w: r.width }; }));
  const pane = await page.evaluate(() => { const r = document.querySelector("[data-model-focus-stage]").getBoundingClientRect(); return { x: r.x, r: r.right }; });
  check("3. more than four side by side, all on screen", many.length === Math.min(6, pieces.length) && many.length > 4 && many.every((c) => c.x >= pane.x - 1 && c.r <= pane.r + 1 && c.w > 60), JSON.stringify({ n: many.length, w: many.map((c) => Math.round(c.w)) }));
  await shot("2-six");
  const still = await page.evaluate(() => { const r = document.querySelector("[data-split-col] [data-piece-still]").getBoundingClientRect(); const f = document.querySelector("[data-split-col] [data-piece-still-frame]").getBoundingClientRect(); return { cx: r.x + r.width / 2, cy: r.y + r.height / 2, fw: f.width, fx: f.x, fy: f.y }; });
  await page.mouse.move(still.cx, still.cy);
  for (let i = 0; i < 3; i++) { await page.mouse.wheel(0, -120); await page.waitForTimeout(80); }
  await page.waitForTimeout(200);
  const zoomed = await page.evaluate(() => { const f = document.querySelector("[data-split-col] [data-piece-still-frame]").getBoundingClientRect(); return { fw: f.width, fx: f.x, fy: f.y, z: document.querySelector("[data-split-col] [data-piece-still]").getAttribute("data-zoom") }; });
  check("…each zooms with the wheel", zoomed.fw > still.fw * 1.3, JSON.stringify({ before: Math.round(still.fw), after: Math.round(zoomed.fw), z: zoomed.z }));
  await page.mouse.move(still.cx, still.cy); await page.mouse.down();
  for (let i = 1; i <= 6; i++) await page.mouse.move(still.cx + i * 10, still.cy + i * 8);
  await page.mouse.up();
  await page.waitForTimeout(200);
  const panned = await page.evaluate(() => { const f = document.querySelector("[data-split-col] [data-piece-still-frame]").getBoundingClientRect(); return { fx: f.x, fy: f.y }; });
  check("…and pans with a drag", Math.abs(panned.fx - zoomed.fx - 60) < 3 && Math.abs(panned.fy - zoomed.fy - 48) < 3, JSON.stringify({ zoomed, panned }));
  check("…a drag picks nothing", (await state()).picked === 0);
  await page.keyboard.press("Escape");
  check("4. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} finally {
  await close();
}
process.exit(done());
