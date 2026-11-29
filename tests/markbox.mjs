#!/usr/bin/env node
/**
 * ✏️ MARKBOX: a slim model Mark up bar J can type in, strokes that join up, stretch and colour, and the marks as lines
 * in the coordinator's terminal (J, 28 Nov 2026: "THIS PROMPT BEFORE THIS SHOULD BE DELETABLE I CANT TYPE IN HERE OR USE
 * SPACES"; "formatted in the box along the bottom try to remain as slim as possible"; "these three drawings are all
 * supposed to be combined"; "elongating things in each direction and some color settings"; "put these prompt lines as
 * colored matched IN the coordinator terminal"; brief Pleo/handovers/open/markbox-brief.md).
 *
 * Red on the base, green with src/features/markup/model/* and agents/panel/MessageVoid.tsx:
 *
 *   1. Typing: Dark Lantern L1 in view, Mark up open, one line drawn. The mark's box holds no made-up sentence; "turn
 *      arm 90 degrees" typed into it reads back exactly (spaces kept), the camera does not move while typing, and
 *      select-all + Delete empties it for good.
 *   2. Slim: the Mark up panel is one bar (at most 44 px tall) along the bottom of the model box, as wide as its play
 *      bar, and the play bar is no longer cut short by a side panel.
 *   3. Joined: a second line drawn from where the first ended joins it (one mark, two lines); a third that comes back
 *      to the start closes it into a shape (with faces inside); one undo splits the last line off as its own mark.
 *   4. Stretch and colour: dragging the X handle and picking a colour put both in the send as proposals.
 *   5. Lines: each mark shows as a line with the red cube where the number is, in its mark's colour, under the model
 *      box (no coordinator box on screen here); typing in the line types in the same mark.
 *   6. No page errors.
 *
 *   npx next dev --webpack -p 3254
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/markbox.mjs http://localhost:3254 [--shots dir]
 *
 * Covers: src/features/markup/model/*, src/features/agents/panel/MessageVoid.tsx
 */
import { chromium } from "playwright-core";

const BASE = (process.argv[2] ?? "http://localhost:3254").replace(/\/$/, "");
const SHOTS = process.argv.includes("--shots") ? process.argv[process.argv.indexOf("--shots") + 1] : null;
const W = 1600, H = 1000;
let pass = 0, fail = 0;
const ok = (name, cond, detail = "") => { cond ? pass++ : fail++; console.log(`${cond ? "PASS" : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`); };

const browser = await chromium.launch({ headless: true, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  page.setDefaultNavigationTimeout(240000);
  page.on("pageerror", (e) => errors.push(String(e.stack ?? e.message ?? e).slice(0, 400)));
  await page.goto(`${BASE}/builder`, { waitUntil: "networkidle" });
  await page.evaluate(() => { for (const k of ["polio.float-models.v1", "polio.model-view.v1", "polio.model-marks.v1"]) localStorage.removeItem(k); sessionStorage.removeItem("polio.board-view.v1"); });
  await page.goto(`${BASE}/builder`, { waitUntil: "networkidle" });
  await page.locator("[data-board-tool]").waitFor({ timeout: 180000 });
  await page.waitForTimeout(2500);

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
  const box = await page.locator(`[data-float-model="${L1}"]`).boundingBox();
  const cx = box.x + box.width / 2, cy = box.y + box.height * 0.45, R = Math.min(box.width, box.height) * 0.12;
  const line = async (from, to, steps = 16) => {
    await page.mouse.move(from[0], from[1]); await page.mouse.down();
    for (let i = 1; i <= steps; i++) await page.mouse.move(from[0] + ((to[0] - from[0]) * i) / steps, from[1] + ((to[1] - from[1]) * i) / steps + Math.sin((i / steps) * Math.PI) * 6);
    await page.mouse.up();
    await page.waitForTimeout(700);
  };
  const marks = () => page.evaluate((id) => window.__floatModels.corrections(id), L1);

  /* ------------------------------------------------------------------ 1. typing */
  const A = [cx - R, cy - R * 0.6], Bp = [cx + R, cy - R * 0.6], C = [cx, cy + R];
  await line(A, Bp);
  const field = page.locator("[data-mark3d-box], [data-mark3d-sentence]").first();
  const hasField = (await field.count()) > 0;
  const before = hasField ? await field.inputValue() : "(no box)";
  const cam0 = await page.evaluate((id) => window.__floatModels.camera(id), L1);
  let typed = "", cleared = "(none)";
  if (hasField) {
    await field.click();
    await page.keyboard.press("End");
    await page.keyboard.type("turn arm 90 degrees", { delay: 15 });
    await page.waitForTimeout(300);
    typed = await field.inputValue();
  }
  const cam1 = await page.evaluate((id) => window.__floatModels.camera(id), L1);
  const moved = Math.abs((cam1?.azimuth ?? 0) - (cam0?.azimuth ?? 0)) + Math.abs((cam1?.polar ?? 0) - (cam0?.polar ?? 0));
  console.log(`  box before: "${before}"; after typing: "${typed}"; camera moved ${moved.toFixed(2)}`);
  ok("1a. the mark's box holds no made-up sentence", hasField && before === "", `"${before}"`);
  ok("1b. typed words read back exactly, spaces kept, and the model does not turn", typed === "turn arm 90 degrees" && moved < 0.01, `"${typed}"`);
  if (hasField) {
    await page.keyboard.press("Control+A"); await page.keyboard.press("Delete");
    await page.waitForTimeout(400);
    cleared = await field.inputValue();
  }
  ok("1c. select-all + Delete empties the box and it stays empty", cleared === "", `"${cleared}"`);
  if (hasField) { await field.click(); await page.keyboard.type("make it wider", { delay: 10 }); await page.keyboard.press("Escape").catch(() => {}); }

  /* ------------------------------------------------------------------ 2. slim */
  const panel = await page.locator("[data-model-board-markup]").boundingBox();
  const foot = await page.locator("[data-model-board-foot]").boundingBox();
  console.log(`  panel ${panel ? `${Math.round(panel.width)}×${Math.round(panel.height)} at ${Math.round(panel.y - box.y)} px down the box (box ${Math.round(box.height)})` : "none"}; play bar ${foot ? Math.round(foot.width) : "-"} wide`);
  ok("2. the Mark up panel is one slim bar along the bottom of the model box, as wide as the play bar", !!panel && !!foot && panel.height <= 44 && panel.y + panel.height <= foot.y + 2 && foot.y - (panel.y + panel.height) <= 16 && Math.abs(panel.width - foot.width) <= 4,
    panel && foot ? `${Math.round(panel.height)} px tall, ${Math.round(foot.y - panel.y - panel.height)} px over the play bar, widths ${Math.round(panel.width)}/${Math.round(foot.width)}` : "");
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/slim-bar.png`, clip: { x: box.x, y: box.y, width: box.width, height: Math.min(H - box.y, box.height + 140) } });

  /* ------------------------------------------------------------------ 3. joined */
  await line(Bp, C);
  const two = await marks();
  ok("3a. a line drawn on from where the last ended joins it (one mark, two lines)", two.length === 1 && two[0]?.strokes?.length === 2 && !two[0]?.joined?.closed, `${two.length} mark(s), ${two[0]?.strokes?.length} line(s)`);
  await line(C, A);
  const three = await marks();
  ok("3b. a third line back to the start closes it into one shape, with the faces inside", three.length === 1 && three[0]?.strokes?.length === 3 && three[0]?.joined?.closed === true && (three[0]?.joined?.faces?.length ?? 0) > 0,
    `${three.length} mark(s), closed ${three[0]?.joined?.closed}, ${three[0]?.joined?.faces?.length ?? 0} faces`);
  const undo = page.locator("[data-mark3d-undo]");
  if (await undo.count()) await undo.click();
  await page.waitForTimeout(400);
  const split = await marks();
  ok("3c. one undo splits the last line off as its own mark", split.length === 2 && split[0]?.strokes?.length === 2 && split[1]?.strokes?.length === 1 && !split[0]?.joined?.closed, `${split.length} mark(s): ${split.map((c) => c.strokes.length).join("+")} lines`);

  /* ------------------------------------------------------------------ 4. stretch and colour */
  await page.locator(`[data-model-line-cube="${split[0]?.n ?? 1}"]`).first().click().catch(() => {});
  await page.waitForTimeout(200);
  const hx = page.locator('[data-mark3d-stretch="x"]').first();
  if (await hx.count()) {
    const hb = await hx.boundingBox();
    await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2); await page.mouse.down();
    for (let i = 1; i <= 8; i++) await page.mouse.move(hb.x + hb.width / 2 + i * 8, hb.y + hb.height / 2);
    await page.mouse.up();
  }
  const ci = page.locator("[data-mark3d-colour-input]").first();
  if (await ci.count()) await ci.evaluate((el) => { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set; set.call(el, "#33aaff"); el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); });
  await page.waitForTimeout(400);
  const rec = await page.evaluate((id) => window.__floatModels.payload?.(id) ?? null, L1);
  const first = rec?.corrections?.[0];
  console.log(`  send: stretch ${JSON.stringify(first?.stretch)}, colour ${first?.colour}, words "${first?.words}", where "${first?.where}", angle ${first?.angle}`);
  ok("4. a stretch along X and a colour go in the send as proposals, with the part and angle as data", first?.stretch?.x > 1 && first?.stretch?.y === 1 && first?.colour === "#33aaff" && !!first?.where && !!first?.angle, "");

  /* ------------------------------------------------------------------ 5. the lines */
  const lines = page.locator("[data-model-line]");
  const nLines = await lines.count();
  const cubes = await page.locator("[data-model-line] [data-model-cube]").count();
  const inks = await lines.evaluateAll((els) => els.map((e) => e.getAttribute("data-model-line-ink")));
  const lb = nLines ? await page.locator("[data-mark3d-under]").boundingBox() : null;
  const li = page.locator("[data-model-line-input]").nth(1);
  if (await li.count()) { await li.click(); await page.keyboard.type("cut this bit off", { delay: 10 }); }
  await page.waitForTimeout(300);
  const after = await marks();
  console.log(`  ${nLines} line(s), ${cubes} cube(s), inks ${inks.join(" ")}; under the box: ${lb ? `${Math.round(lb.y - (box.y + box.height))} px below it` : "no"}; mark 2 words "${after[1]?.words}"`);
  ok("5. each mark is a line with the red cube in its own colour, under the model box, and typing there types in that mark", nLines === 2 && cubes === 2 && inks[0] !== inks[1] && !!lb && lb.y >= box.y + box.height - 1 && after[1]?.words === "cut this bit off", "");
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/lines-under-box.png`, clip: { x: box.x, y: box.y + box.height - 120, width: box.width, height: Math.min(260, H - (box.y + box.height - 120)) } });
} catch (e) {
  ok("the run finished", false, String(e?.message ?? e).split(String.fromCharCode(10))[0].slice(0, 240));
} finally {
  ok("6. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
  await browser.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
}
