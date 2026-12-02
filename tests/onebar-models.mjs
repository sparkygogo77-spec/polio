#!/usr/bin/env node
/**
 * 🧭 ONEBAR step 0 (J, 2 Dec 2026, on the old STUDIO › Models page: "why do we still have this alternative models
 * page, did i not mention this?"; and "studio research and live renders are hidden here when they should be workspaces").
 *
 *   1. an old address /models?model=…&name=… lands on the Builder, and the model opens inside the workspace
 *   2. no part of the old Models page is ever drawn on the way
 *   3. /studio/models lands on the Builder too
 *   4. the STUDIO left nav is gone (no Research / Live renders in a side bar); Research still opens in the workspace
 *   5. the old page's own tools live on in the workspace model's bar: Blender's views, Turntable, Reset view,
 *      Material / Solid, Open a file
 *
 *   npx next dev --webpack -p 3341
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/onebar-models.mjs http://localhost:3341
 *
 * Red on base (1, 2, 3, 4, 5), green on the branch.
 * Covers: src/features/models/index.ts, src/features/models/ModelsRedirect.tsx, src/features/models/float/open.ts,
 * src/features/models/float/BlenderTools.tsx, src/features/models/float/FloatModels.tsx,
 * src/features/research/index.ts, src/features/agents/renders/index.ts
 */
import { chromium } from "playwright-core";
import { readBoard, seedBoard } from "./lib/board.mjs";
import { checker } from "./header-lib.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3341").replace(/\/$/, "");
const { check, done } = checker();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const URL = "/models/dark_lantern.glb?onebar=1";

try {
  await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 180_000 });
  await seedBoard(page, readBoard("solface"));
  /* Watch for the old page from the first paint. */
  await page.addInitScript(() => {
    window.__oldModelsPage = false;
    new MutationObserver(() => { if (document.querySelector("[data-models-page]")) window.__oldModelsPage = true; }).observe(document, { childList: true, subtree: true });
  });

  /* 1 + 2. An old address. */
  await page.goto(`${BASE}/models?model=${encodeURIComponent(URL)}&name=Old%20link%20lantern`, { waitUntil: "load", timeout: 180_000 });
  let landed = null;
  try { await page.waitForURL((u) => u.pathname === "/builder", { timeout: 60_000 }); landed = new globalThis.URL(page.url()).pathname; } catch { landed = new globalThis.URL(page.url()).pathname; }
  let inWorkspace = false;
  if (landed === "/builder") {
    try {
      await page.waitForFunction((u) => !!window.__floatModels && window.__floatModels.list().some((m) => m.url === u), URL, { timeout: 90_000 });
      inWorkspace = true;
    } catch { /* stays false */ }
  }
  check("1. an old /models link lands on the Builder with the model in the workspace", landed === "/builder" && inWorkspace, JSON.stringify({ landed, inWorkspace }));
  const oldSeen = await page.evaluate(() => window.__oldModelsPage || !!document.querySelector("[data-models-page]")).catch(() => true);
  check("2. no part of the old Models page is drawn", !oldSeen && landed === "/builder", JSON.stringify({ oldSeen }));

  /* 5. The old page's tools in the workspace model's bar (the model just opened is the one in front). */
  let tools = null;
  if (inWorkspace) {
    try {
      await page.waitForSelector("[data-float-ready]", { timeout: 90_000 });
      await page.waitForSelector("[data-model-tools-toggle]", { timeout: 30_000 });
      await page.locator("[data-model-tools-toggle]:visible").first().click();
      await page.waitForSelector("[data-model-tools-menu]", { timeout: 5_000 });
      tools = await page.evaluate(() => {
        const m = document.querySelector("[data-model-tools-menu]");
        return { views: [...m.querySelectorAll("[data-model-view]")].map((b) => b.getAttribute("data-model-view")), turntable: !!m.querySelector("[data-model-turntable]"), reset: !!m.querySelector("[data-model-reset]"), look: m.querySelector("[data-model-look]")?.getAttribute("data-model-look") ?? null, open: !!m.querySelector("[data-model-open]") };
      });
      await page.locator("[data-model-tools-menu] [data-model-turntable]").click();
      tools.turning = await page.locator("[data-model-tools-menu] [data-model-turntable]").getAttribute("aria-pressed");
      await page.locator("[data-model-tools-menu] [data-model-look]").click();
      tools.lookAfter = await page.locator("[data-model-tools-menu] [data-model-look]").getAttribute("data-model-look");
    } catch (e) { tools = { error: String(e.message).slice(0, 160) }; }
  }
  check("5. Blender's views, Turntable, Reset, Material/Solid and Open a file in the workspace model's bar",
    !!tools && ["front", "right", "top", "back"].every((v) => tools.views?.includes(v)) && tools.turntable && tools.reset && tools.open && tools.turning === "true" && tools.look === "material" && tools.lookAfter === "solid",
    JSON.stringify(tools));

  /* 3. /studio/models. */
  await page.goto(`${BASE}/studio/models`, { waitUntil: "load", timeout: 120_000 });
  let studioLanded;
  try { await page.waitForURL((u) => u.pathname === "/builder", { timeout: 30_000 }); } catch { /* read below */ }
  studioLanded = new globalThis.URL(page.url()).pathname;
  check("3. /studio/models lands on the Builder", studioLanded === "/builder", studioLanded);

  /* 4. No STUDIO side nav on an ordinary page; Research opens in the workspace. */
  await page.goto(`${BASE}/builds`, { waitUntil: "load", timeout: 120_000 });
  await page.waitForTimeout(1500);
  const side = await page.evaluate(() => ({
    sidebar: !!document.querySelector("[data-app-sidebar]"),
    research: !!document.querySelector('[data-app-sidebar] a[href="/research"]'),
    renders: !!document.querySelector('[data-app-sidebar] a[href="/renders"]'),
  }));
  await page.goto(`${BASE}/research`, { waitUntil: "load", timeout: 120_000 });
  let research;
  try { await page.waitForURL((u) => u.pathname === "/builder", { timeout: 30_000 }); } catch { /* read below */ }
  research = new globalThis.URL(page.url()).pathname;
  const tab = await page.evaluate(() => { try { return JSON.parse(localStorage.getItem("polio.workspace.pages") ?? "{}").active ?? null; } catch { return null; } });
  check("4. no STUDIO left nav; Research opens as a workspace tab", !side.research && !side.renders && research === "/builder" && tab === "/research", JSON.stringify({ side, research, tab }));
} catch (e) {
  check("ran without throwing", false, String(e.message).slice(0, 300));
} finally {
  if (errors.length) console.log("page errors:", errors.slice(0, 3).join(" | ").slice(0, 400));
  await browser.close();
}
done();
