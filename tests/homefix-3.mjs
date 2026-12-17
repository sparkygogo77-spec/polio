#!/usr/bin/env node
/**
 * 🏠 HOMEFIX 3 (J, 17 Dec 2026): Envspaces gone (an old link lands on Home, a kept tab closes itself), Home opens every
 * model in one press, the C-Panel key opens the panel with nothing dead beside it, no nav link leads to an empty screen,
 * and the sandbox's places have real seeds (the same seed makes the same place, another seed another).
 *
 *   node --import ../shared/pw-args.mjs tests/homefix-3.mjs http://localhost:3761
 *

 * Needs the TS loader: node --import ./tests/lib/ts-resolve.mjs --import ../shared/pw-args.mjs tests/homefix-3.mjs <url>
 * Red on the live base: /builder/environments opens Envspaces (1), its kept tab covers the C-Panel's workspace (3), Home
 * has no Models tab (2), and the places are made from seed 11 only (5).
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { arenaOf, arenaPlace, pondPlace } from "../src/features/sandrounds/scene.ts";

const BASE = (process.argv[2] ?? "http://localhost:3761").replace(/\/$/, "");
const { check, done } = checker();

/* ---- 5. Plots: pure, so first and without a browser ---- */
{
  const a = arenaOf(`http://127.0.0.1:1/f?path=${encodeURIComponent("creatures/_duels/duel_bigfoot_wolf.glb")}`);
  const sum = (f) => { let h = 0; for (let i = 0; i < f.cells.length; i += 7) h = (h * 31 + f.cells[i]) | 0; return `${f.w}x${f.d}x${f.h}:${h}`; };
  const p1 = sum(pondPlace(6, 4242)), p1b = sum(pondPlace(6, 4242)), p2 = sum(pondPlace(6, 777001));
  check("5a the same seed makes the same pond", p1 === p1b, `${p1} / ${p1b}`);
  check("5b another seed makes another pond", p1 !== p2, `${p1} / ${p2}`);
  if (a) {
    const q1 = sum(arenaPlace(a, 6, 4242)), q2 = sum(arenaPlace(a, 6, 990017));
    check("5c another seed makes another fight's land", q1 !== q2, `${a.id}: ${q1} / ${q2}`);
  }
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.setDefaultNavigationTimeout(240_000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const ready = async () => { await page.waitForFunction(() => !!window.__home, null, { timeout: 240_000 }); await page.waitForTimeout(1500); };

try {
  /* 1. Envspaces is gone: an old link lands on Home; a tab kept from before closes itself. */
  await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded" });
  await ready();
  await page.evaluate(() => localStorage.setItem("polio.workspace.pages", JSON.stringify({ tabs: [{ path: "/builder/environments", title: "Environments" }], active: "/builder/environments", shown: true })));
  await page.goto(`${BASE}/builder/environments`, { waitUntil: "domcontentloaded" });
  await page.waitForURL((u) => u.pathname === "/home", { timeout: 240_000 }).catch(() => {});
  await ready();
  await page.waitForTimeout(1500);
  const gone = await page.evaluate(() => ({ path: location.pathname, tab: !!document.querySelector('[data-workspace-tab="/builder/environments"]'), envUi: !!document.querySelector("[data-env-another]"), dead: /Nothing lives at|No route here/.test(document.body.innerText), kept: localStorage.getItem("polio.workspace.pages") ?? "" }));
  check("1a an old Envspaces link lands on Home", gone.path === "/home", gone.path);
  check("1b no Environments tab or page", !gone.tab && !gone.envUi && !gone.kept.includes("environments"), JSON.stringify(gone).slice(0, 200));
  check("1c no empty 'nothing here' screen", !gone.dead);

  /* 2. Home's Models tab: every model take, newest first, one press opens it. */
  await page.evaluate(() => window.__home.open());
  await page.waitForSelector("[data-home-models]", { timeout: 30_000 });
  const firstTab = await page.evaluate(() => document.querySelector("[data-home-tab]")?.getAttribute("data-home-tab"));
  check("2a Home opens on Models", firstTab === "models", String(firstTab));
  await page.evaluate(() => {
    const opt = (key, file, label) => ({ key, label, picture: "", glb: `C:/Users/Josh/Documents/LanternLive/models/${file}.glb`, model: label });
    window.__homeModels.feed({ coordinators: [], decisions: 0, questions: [], rounds: [
      { id: "old-round", lane: "T", title: "Old", options: [opt("a", "old_wolf", "Old wolf")], pick: "", chosen: "", sets: [], at: "2026-12-10T10:00:00Z" },
      { id: "new-round", lane: "T", title: "New", options: [opt("a", "new_trex", "New T-rex"), opt("b", "new_trex_b", "New T-rex B")], pick: "", chosen: "", sets: [], at: "2026-12-16T10:00:00Z" },
    ] });
  });
  await page.waitForFunction(() => document.querySelectorAll("[data-home-model]").length >= 3, null, { timeout: 15_000 });
  const tiles = await page.evaluate(() => [...document.querySelectorAll("[data-home-model]")].map((b) => b.getAttribute("data-home-model")));
  check("2b every model take is a tile, newest first", tiles[0] === "new-round:a" && tiles.at(-1) === "old-round:a" && tiles.length === 3, tiles.join(", "));
  await page.click('[data-home-model="new-round:a"]');
  await page.waitForTimeout(2500);
  const after = await page.evaluate(() => ({ home: !!document.querySelector("[data-home-layer]"), said: document.querySelector("[data-home-models] [role=status]")?.textContent ?? "" }));
  check("2c one press leaves Home for the model", !after.home && !after.said, JSON.stringify(after));

  /* 3. The C-Panel key opens the panel; nothing dead stands beside it. */
  await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded" });
  await ready();
  await page.waitForSelector("[data-agents-key]", { state: "attached", timeout: 120_000 });
  await page.evaluate(() => (document.querySelector("[data-agents-key]")).click());
  await page.waitForSelector("[data-agents-left]", { timeout: 30_000 }).catch(() => {});
  const cp = await page.evaluate(() => ({ panel: !!document.querySelector("[data-agents-left]"), dead: /Nothing lives at|No route here/.test(document.body.innerText), env: !!document.querySelector('[data-workspace-tab="/builder/environments"]') }));
  check("3 the C-Panel key opens the C-Panel, nothing dead beside it", cp.panel && !cp.dead && !cp.env, JSON.stringify(cp));

  /* 4. Every top-level nav link opens something. */
  const hrefs = await page.evaluate(() => [...new Set([...document.querySelectorAll("[data-topbar-page]")].map((b) => b.getAttribute("data-topbar-page")))]);
  check("4a the nav links are found", hrefs.length > 0 && !hrefs.includes("/builder/environments"), hrefs.join(" "));
  const bad = [];
  for (const href of hrefs) {
    await page.goto(`${BASE}${href}`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(6000);
    const r = await page.evaluate(() => {
      const ws = document.querySelector("[data-workspace-pages]");
      const text = (ws ?? document.querySelector("main") ?? document.body).innerText.trim();
      return { dead: /Nothing lives at|No route here|isn't registered/.test(document.body.innerText), n: text.length, ws: !!ws, kids: (ws ?? document.body).querySelectorAll("*").length };
    });
    if (r.dead || (r.n < 20 && r.kids < 20)) bad.push(`${href} ${JSON.stringify(r)}`);
  }
  check("4b no nav link leads to an empty screen", bad.length === 0, bad.join(" | ") || `${hrefs.length} links`);

  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} finally {
  await browser.close();
}
done();
