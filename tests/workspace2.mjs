#!/usr/bin/env node
/**
 * 🧭 WORKSPACE2: ONE THING IN THE WORKSPACE AT A TIME (J, 29 Nov 2026: "shouldnt be able to open library over a question
 * it should switch to associated info in the cpanel for everytime theres something in the workspace"), and a tighter
 * Library grid with bigger tiles.
 *
 *   1. a picture round open, then the Library pressed: the round shuts and the Library shows alone
 *   2. Graphs pressed over the Library: the Library shuts
 *   3. the skill tree pressed over Graphs: Graphs shuts; the Library pressed again: the skill tree shuts
 *   4. a round opened again shuts the Library, and the C-Panel shows the asking chat's page
 *   5. Library tiles at least 180px wide, 6px apart
 *
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/workspace2.mjs http://localhost:3261
 *
 * Covers: src/features/agents/workspace.ts, src/features/agents/AgentsManager.tsx, src/features/modlib/LibraryView.tsx
 */
import { checker, open } from "./header-lib.mjs";

const BASE = process.argv[2] ?? "http://localhost:3261";
const { check, done } = checker();
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
const now = Date.now();
const m = (path, ext) => ({ name: path.split("/").pop().replace(/\.\w+$/, ""), path, ext, size: 10, at: now - 86_400_000 });
const LIST = { ok: true, blender: true, projects: [{ id: "lanterns", name: "Lanterns", count: 3, groups: [
  { name: "lanterns", models: [m("lanterns/relic.glb", "glb"), m("lanterns/lamp.glb", "glb"), m("lanterns/orb.glb", "glb")] },
] }] };

const { page, errors, close } = await open(BASE, { round: true });
await page.route("http://127.0.0.1:47821/**", async (route) => {
  const r = route.request(), u = new URL(r.url()), origin = r.headers()["origin"] ?? "*";
  if (u.pathname.startsWith("/lanes") || u.pathname === "/health") return route.fallback();
  const cors = { "access-control-allow-origin": origin, vary: "Origin" };
  if (r.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" } });
  if (u.pathname === "/projects/models") return route.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(LIST) });
  if (u.pathname === "/projects/preview") return route.fulfill({ status: 200, contentType: "image/png", headers: cors, body: PNG });
  if (u.pathname === "/repos") return route.fulfill({ status: 200, contentType: "application/json", headers: cors, body: '{"ok":true,"links":[],"home":""}' });
  return route.fulfill({ status: 404, headers: cors, body: "{}" });
});
const n = (sel) => page.locator(sel).count();
const state = () => page.evaluate(async () => ({
  round: document.querySelectorAll("[data-board-stage]").length,
  library: document.querySelectorAll("[data-lib]").length,
  graphs: document.querySelectorAll("[data-graphs-close]").length,
  tree: !!window.__skillTree?.state().owner,
  who: window.__workspace?.who() ?? "(no workspace store)",
}));
const openRound = async () => {
  await page.locator('[data-head-open="pictures"]').click({ timeout: 30_000 });
  await page.waitForSelector('[data-pictures-round="r1"]', { timeout: 10_000 });
  await page.locator('[data-pictures-round="r1"]').click();
  await page.waitForSelector("[data-board-stage]", { timeout: 10_000 });
};
try {
  await openRound();
  await page.locator('[data-head-open="library"]').click();
  await page.waitForSelector("[data-lib-tile]", { timeout: 20_000 }).catch(() => {});
  let s = await state();
  check("1. the Library over a round: the round shuts, the Library alone", s.round === 0 && s.library === 1 && s.who === "inbox", JSON.stringify(s));

  await page.locator('[data-panel-icon="graphs"]').first().click();
  await page.waitForTimeout(600);
  s = await state();
  check("2. Graphs over the Library: the Library shuts", s.graphs === 1 && s.library === 0 && s.who === "graphs", JSON.stringify(s));

  await page.locator("[data-head-skilltree]").first().click();
  await page.waitForTimeout(600);
  s = await state();
  check("3. the skill tree over Graphs: Graphs shuts", s.tree && s.graphs === 0 && s.who === "skilltree", JSON.stringify(s));
  await page.locator('[data-head-open="library"]').click();
  await page.waitForSelector("[data-lib-tile]", { timeout: 20_000 }).catch(() => {});
  s = await state();
  check("…the Library over the skill tree: the tree shuts", !s.tree && s.library === 1 && s.who === "inbox", JSON.stringify(s));

  const grid = await page.evaluate(() => {
    const g = document.querySelector("[data-lib-grid]"), t = document.querySelector("[data-lib-tile]");
    return { w: t ? Math.round(t.getBoundingClientRect().width) : 0, gap: g ? getComputedStyle(g).columnGap : "" };
  });
  check("5. Library tiles bigger (≥180px) and closer (6px)", grid.w >= 180 && grid.gap === "6px", JSON.stringify(grid));

  await openRound();
  s = await state();
  const cube = await n("[data-manager-cube-page]");
  check("4. a round again shuts the Library; the C-Panel shows the asking chat's page", s.round === 1 && s.library === 0 && s.who === "round" && cube > 0, JSON.stringify({ ...s, cube }));
  check("no page errors", errors.length === 0, errors.join(" | ").slice(0, 300));
} finally { await close(); }
process.exit(done());
