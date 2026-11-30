#!/usr/bin/env node
/**
 * 🏠 HOMEPAGE (J, 29 Nov 2026): a Home to start any kind of thing from scratch, with its first steps; what is open
 * stays mounted and hidden (not drawing) while Home is up; swapping to it is instant.
 *
 *   node --import ../shared/pw-args.mjs tests/homepage.mjs http://localhost:3281
 *   SHOTS=<folder> also saves one picture of each of the four layouts (round homepage-1).
 *
 * Red on the live base: /home is not a page there.
 */
import fs from "node:fs";
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3281").replace(/\/$/, "");
const SHOTS = process.env.SHOTS ?? "";
const GLB = "C:/Users/Josh/Documents/LanternLive/movement/webswing/round-6/webswing_r6f_f2.glb";
const { check, done } = checker();

const browser = await chromium.launch({ args: process.env.NO_GPU ? [] : ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1600, height: 950 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const haveModel = fs.existsSync(GLB);
if (haveModel) await page.route("**/homepage-test/*.glb", (r) => r.fulfill({ status: 200, contentType: "model/gltf-binary", body: fs.readFileSync(GLB) }));

try {
  await openBoard(page, BASE, "solface");
  await page.waitForFunction(() => !!window.__floatModels, null, { timeout: 60_000 });
  let model = null;
  if (haveModel) {
    model = await page.evaluate(() => { const [id] = window.__floatModels.add([{ name: "Web swing", url: "/homepage-test/swing.glb", ext: "glb" }]); return id; });
    await page.waitForFunction((id) => window.__floatModels.ready(id), model, { timeout: 90_000 }).catch(() => {});
  }
  /* A mark on the board's pane: still there after the swaps means nothing was built again. */
  await page.evaluate(() => { const p = document.querySelector("[data-studio-pane]"); if (p) p.__homeMark = 1; });

  /* 1. /home is the Builder with Home up: the five kinds, each with its first steps. */
  await page.evaluate(() => { window.history.pushState({}, "", "/home"); });
  await page.goto(`${BASE}/home`, { waitUntil: "networkidle" });
  await page.waitForSelector("[data-home-layer]", { timeout: 60_000 }).catch(() => {});
  const kinds = await page.evaluate(() => [...document.querySelectorAll("[data-home-kind]")].map((k) => k.getAttribute("data-home-kind")));
  check("1. /home opens Home over the Builder, with Graphics, Sites, Models, Animations and Anything", ["graphics", "sites", "models", "animations", "anything"].every((k) => kinds.includes(k)), kinds.join(", "));

  /* Pictures of the four layouts, one model open, for J's round. */
  if (SHOTS) {
    fs.mkdirSync(SHOTS, { recursive: true });
    if (haveModel) {
      await page.evaluate(() => { const [id] = window.__floatModels.add([{ name: "Web swing", url: "/homepage-test/swing.glb", ext: "glb" }]); return id; });
      await page.waitForTimeout(1500);
    }
    for (const L of ["C1", "C2", "C3", "C4"]) {
      await page.evaluate((l) => window.__home.layout(l), L);
      await page.evaluate(() => window.__home.kind("models"));
      await page.waitForTimeout(400);
      await page.locator("[data-home-layer]").screenshot({ path: `${SHOTS}/${L.toLowerCase()}.png` });
    }
    await page.evaluate(() => window.__home.layout("C1"));
  }

  /* Re-open on the same page for the swaps (the reload above built a fresh one). */
  await page.evaluate(() => window.__home.leave());
  if (haveModel) {
    model = await page.evaluate(() => { const l = window.__floatModels.list(); return l[l.length - 1]?.id ?? null; });
    await page.waitForFunction((id) => window.__floatModels.ready(id), model, { timeout: 90_000 }).catch(() => {});
    await page.evaluate((id) => { window.__home.leave(); window.__floatModels.takes([id]); }, model);
    await page.waitForTimeout(800);
  }
  await page.evaluate(() => { const p = document.querySelector("[data-studio-pane]"); if (p) p.__homeMark = 1; });
  await page.evaluate(() => window.__home.open());
  await page.waitForTimeout(700);

  /* 2. Under Home what is open is veiled, and a model view stops drawing. */
  const under = await page.evaluate((id) => ({ veiled: window.__home.state().veiled, pane: document.querySelector("[data-studio-pane]")?.checkVisibility({ visibilityProperty: true }), drawing: id ? window.__floatModels.engine(id)?.inFrame : null, address: location.pathname }), model);
  check("2. under Home the board and the model are hidden and the model stops drawing", under.veiled && under.pane === false && (model ? under.drawing === false : true) && under.address === "/home", JSON.stringify(under));

  /* 3. A press on an open thing: Home goes, it shows at once, drawing again; nothing was built again. */
  const pressAt = await page.evaluate(() => performance.now());
  await page.click(model ? `[data-home-open="model:${model}"]` : '[data-home-open="board"]');
  await page.waitForFunction(() => window.__home.state().lastSwapMs != null, null, { timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(300);
  const after = await page.evaluate((id) => ({ open: window.__home.state().open, ms: window.__home.state().lastSwapMs, drawing: id ? window.__floatModels.engine(id)?.inFrame : null, focused: id ? window.__floatModels.list().length > 0 : null, kept: document.querySelector("[data-studio-pane]")?.__homeMark === 1, address: location.pathname }), model);
  check("3. a press on an open thing lifts Home and shows it in under 50 ms, drawing again, not built again", !after.open && after.ms != null && after.ms < 50 && (model ? after.drawing === true : true) && after.kept && after.address === "/builder", JSON.stringify({ ...after, pressAt: Math.round(pressAt) }));

  /* 4. Keys: the Home key opens it, 1 swaps to the first open thing, Escape leaves. */
  await page.click("[data-home-key]");
  const keyOpen = await page.evaluate(() => window.__home.state().open);
  await page.keyboard.press("1");
  const oneSwapped = await page.evaluate(() => !window.__home.state().open);
  await page.click("[data-home-key]");
  await page.keyboard.press("Escape");
  const escaped = await page.evaluate(() => !window.__home.state().open && !window.__home.state().veiled);
  check("4. the Home key opens Home, 1 swaps to the first open thing, Escape leaves", keyOpen && oneSwapped && escaped, JSON.stringify({ keyOpen, oneSwapped, escaped }));

  /* 5. A step does the thing: Anything's "Say it" puts the caret in the one terminal line. */
  await page.evaluate(() => window.__home.open());
  await page.click('[data-home-step="anything:ask"]');
  await page.waitForFunction(() => !!document.activeElement?.matches?.("textarea[data-terminal-line], textarea[data-void-text-input]"), null, { timeout: 4000 }).catch(() => {});
  const said = await page.evaluate(() => ({ open: window.__home.state().open, caret: !!document.activeElement?.matches?.("textarea[data-terminal-line], textarea[data-void-text-input]") }));
  check("5. Anything's first step leaves Home with the caret in the terminal line", !said.open && said.caret, JSON.stringify(said));


  /* 7. Before and after: the old way home (the Builds page) to the board is a route change that builds the board
     again; Home to the board only lifts a veil. Both from the press to the first painted frame with the board. */
  const before = await page.evaluate(async () => {
    window.next?.router?.push("/builds");
    for (let i = 0; i < 200 && document.querySelector("[data-studio-pane]"); i++) await new Promise((r) => setTimeout(r, 50));
    await new Promise((r) => setTimeout(r, 1500));
    const t0 = performance.now();
    window.next?.router?.push("/builder");
    for (let i = 0; i < 600 && !document.querySelector("[data-studio-pane] [data-node-id]"); i++) await new Promise((r) => requestAnimationFrame(r));
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    return Math.round(performance.now() - t0);
  });
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.__home.open());
  await page.waitForTimeout(500);
  const afterMs = await page.evaluate(async () => { window.__home.leave(); for (let i = 0; i < 50 && window.__home.state().lastSwapMs == null; i++) await new Promise((r) => requestAnimationFrame(r)); return window.__home.state().lastSwapMs; });
  check("7. swapping to the board: Home is faster than the old route change", afterMs != null && afterMs < before, `before (Builds page to board) ${before} ms, after (Home to board) ${afterMs} ms`);

  /* 8. The four layouts are one press each on Home. */
  await page.evaluate(() => window.__home.open());
  await page.click('[data-home-layout="C3"]');
  const lay = await page.evaluate(() => document.querySelector("[data-home-layer]")?.getAttribute("data-layout"));
  const every = await page.evaluate(() => !!document.querySelector('[data-home-step="sites:capture"]'));
  await page.click('[data-home-layout="C1"]');
  await page.evaluate(() => window.__home.leave());
  check("8. the C1-C4 keys on Home swap its take; C3 shows every way to start (Import by address too)", lay === "C3" && every, String(lay) + " " + every);

  check("6. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} finally {
  await browser.close();
}
done();
