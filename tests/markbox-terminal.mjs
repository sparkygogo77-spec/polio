#!/usr/bin/env node
/**
 * ✏️ MARKBOX part 6: A MODEL'S MARKS ARE LINES IN THE COORDINATOR'S TERMINAL (J, 28 Nov 2026, to the blue coordinator:
 * "This is a line i drew in markup for a model, it should be here in the terminal but it needs the icon where the
 * number is ... a cube with 3 different shades of red"; brief Pleo/handovers/open/markbox-brief.md item 6).
 *
 * With the coordinator's pane open (a made-up feed, the Helper mocked), a model in view and one line drawn on it:
 *   1. the mark is a line in the coordinator's box, the red cube where the number is, in the mark's colour;
 *   2. words typed in that line are the mark's words (spaces kept); the stroke is not kept a second time as a numbered
 *      board mark, and no list of marks floats under the model box while the terminal holds them.
 *
 *   npx next dev --webpack -p 3254
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/markbox-terminal.mjs http://localhost:3254 [shots-dir]
 *
 * Covers: src/features/markup/model/ModelLines.tsx, src/features/markup/model/Mark3dPanel.tsx, src/features/agents/panel/MessageVoid.tsx
 */
import { checker, openPanel } from "./lib/bezel-panel.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3254").replace(/\/$/, "");
const { check, done } = checker();
const { browser, page, errors, shoot } = await openPanel(BASE, process.argv[3] ?? null, { kept: false });
try {
  const L1 = await page.evaluate(async (base) => {
    const bytes = new Uint8Array(await (await fetch(`${base}/models/dark_lantern_L1.glb`)).arrayBuffer());
    return window.__floatModels.add([{ name: "dark_lantern_L1.glb", files: [new File([bytes], "dark_lantern_L1.glb", { type: "model/gltf-binary" })] }])[0];
  }, BASE);
  await page.waitForFunction((id) => window.__floatModels.ready(id), L1, { timeout: 120000 });
  await page.evaluate((id) => window.__floatModels.focus(id), L1);
  await page.waitForTimeout(1200);
  await page.locator("[data-model-board-markup-open]").click();
  await page.locator("[data-markup-layer]").waitFor({ timeout: 10000 });
  await page.waitForTimeout(600);
  const b = await page.locator(`[data-float-model="${L1}"]`).boundingBox();
  const cx = b.x + b.width / 2, cy = b.y + b.height * 0.45, R = Math.min(b.width, b.height) * 0.12;
  await page.mouse.move(cx - R, cy); await page.mouse.down();
  for (let i = 1; i <= 16; i++) await page.mouse.move(cx - R + (2 * R * i) / 16, cy + Math.sin((i / 16) * Math.PI) * 8);
  await page.mouse.up();
  await page.waitForTimeout(900);

  const line = page.locator("[data-void-input] [data-model-line]").first();
  const has = (await line.count()) > 0;
  const cube = has ? await line.locator("[data-model-cube]").count() : 0;
  const ink = has ? await line.getAttribute("data-model-line-ink") : null;
  const colour = has ? await line.locator("[data-model-line-input]").evaluate((e) => getComputedStyle(e).color) : null;
  check("1. the model's mark is a line in the coordinator's box, the red cube where the number is, in the mark's colour", has && cube === 1 && colour === "rgb(255, 59, 107)" && ink === "#ff3b6b", `line ${has}, cube ${cube}, ink ${ink}, text ${colour}`);
  if (has) { await line.locator("[data-model-line-input]").click(); await page.keyboard.type("round this top edge off", { delay: 10 }); }
  await page.waitForTimeout(300);
  const words = (await page.evaluate((id) => window.__floatModels.corrections(id), L1))[0]?.words;
  const under = await page.locator("[data-mark3d-under]").count();
  const numbered = await page.evaluate(() => JSON.parse(localStorage.getItem("polio.markup.kept.v1") ?? "{}").edits?.length ?? 0);
  check("2. typing in that line types the mark's words; it is not also a numbered board mark, and nothing floats under the model box", words === "round this top edge off" && under === 0 && numbered === 0, `"${words}", ${numbered} board mark(s), ${under} list(s) under the box`);
  await shoot("terminal-line");
} catch (e) {
  check("the run finished", false, String(e?.message ?? e).split(String.fromCharCode(10))[0].slice(0, 240));
} finally {
  check("3. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
  await browser.close();
  done();
}
