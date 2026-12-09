#!/usr/bin/env node
/**
 * 🎞 ANIMMAP2: the animation map's jobs left, in the browser (Lanterns → Animations, then the board, then the sandbox).
 *
 *   node --import ../shared/pw-args.mjs tests/animmap2-page.mjs http://localhost:3641
 *   SHOTS=<folder> saves the drawn line, the map on the board and the queue playing on the model.
 *
 * Red on base: no [data-animmap-handle], no Board place, no [data-animmap-lab], game sounds are one beep.
 */
import fs from "node:fs";
import { checker } from "./header-lib.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3641").replace(/\/$/, "");
const SHOTS = process.env.SHOTS ?? "";
const { check, done } = checker();
const { chromium } = await import("playwright-core");
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1100 } });
const page = await ctx.newPage();
page.setDefaultNavigationTimeout(180_000); page.setDefaultTimeout(60_000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const shot = async (name, sel) => { if (!SHOTS) return; fs.mkdirSync(SHOTS, { recursive: true }); const el = sel ? page.locator(sel).first() : page; await el.screenshot({ path: `${SHOTS}/${name}.png` }); };
const centre = async (sel) => { const b = await page.locator(sel).first().boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
try {
  await page.goto(`${BASE}/home`, { waitUntil: "domcontentloaded" });
  await page.evaluate(() => localStorage.clear());
  await page.goto(`${BASE}/home`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("[data-hub-project='mod:lanterns']", { timeout: 120_000 });
  await page.click("[data-hub-project='mod:lanterns']");
  await page.waitForSelector("[data-hub-section='animations']", { timeout: 20_000 });
  await page.click("[data-hub-section='animations']");
  await page.waitForSelector("[data-animmap-chain='charge']", { timeout: 30_000 });

  console.log("step: job 4");
  /* job 4: drag a new line from the "ends" step's dot to the Use orb */
  /* 🐂 BULLMAP: the map is one column now: bring the dot to the bottom of the screen so the Use orb above it is on screen too */
  await page.$eval("[data-animmap-handle='charge-out']", (e) => e.scrollIntoView({ block: "end" }));
  const from = await centre("[data-animmap-handle='charge-out']"), to = await centre("[data-animmap-orb='use']");
  console.log("drag", JSON.stringify({ from, to }));
  await page.mouse.move(from.x, from.y); await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 4 });
  const drawing = (await page.$("[data-animmap-drawing='charge-out']")) !== null;
  await page.mouse.move(to.x, to.y, { steps: 4 }); await page.mouse.up();
  await page.waitForTimeout(200);
  const drawn = await page.getAttribute("[data-animmap-branch='charge-out>use']", "data-relation").catch(() => null);
  const drawnGuess = await page.getAttribute("[data-animmap-branch='charge-out>use']", "data-guessed").catch(() => "x");
  await shot("1-drawn-line", "[data-animmap]");
  check("4. A line dragged from a step's dot to another animation makes a 'follows directly' branch, not guessed", drawing && drawn === "follows" && drawnGuess === null, `drawing=${drawing} rel=${drawn}`);

  console.log("step: job 3");
  /* job 3: the game's sounds are heard, each its own stand-in (and a gap plays its suggestion softly) */
  await page.click("[data-animmap-orb='construct']");
  await page.waitForSelector("[data-animmap-chain='construct']");
  await page.click("[data-animmap-queue-anim='construct']");
  await page.click("[data-animmap-orb='charge']");
  await page.click("[data-animmap-step-queue='charge-in']");
  await page.evaluate(() => { window.__soundmapPlays = []; });
  await page.click("[data-animmap-play]");
  await page.waitForFunction(() => (window.__soundmapPlays ?? []).length >= 2, null, { timeout: 30_000 }).catch(() => undefined);
  const plays = await page.evaluate(() => (window.__soundmapPlays ?? []).map((p) => ({ s: p.sound, f: p.family, g: !!p.suggested })));
  await page.click("[data-animmap-play]");
  const fams = new Set(plays.map((p) => p.f));
  check("3. Sounds are heard: game sounds each with their own stand-in, a gap's suggestion softly", plays.some((p) => p.s?.startsWith("minecraft:") && p.f !== "blip") && fams.size >= 2 && plays.some((p) => p.g), JSON.stringify(plays.slice(0, 5)));

  console.log("step: job 1");
  /* job 1: On the model plays the queue in the sandbox's held-item view (a short queue: the ring jumps off, then the Wall) */
  await page.click("[data-animmap-clear]");
  await page.click("[data-animmap-step-queue='charge-out']");
  await page.click("[data-animmap-orb='construct']");
  await page.click("[data-animmap-step-queue='construct-loop']");
  const href = await page.getAttribute("[data-animmap-on-model]", "href");

  console.log("step: job 2");
  /* job 2: put it on the board, see it on the board's surface in the Builder */
  await page.click("[data-animmap-place='board']");
  const placeholder = (await page.$("[data-animmap-on-board]")) !== null;
  await page.goto(`${BASE}/builder`, { waitUntil: "load" });
  await page.waitForSelector("[data-studio-pane] [data-animmap-mode='board']", { timeout: 120_000 }).catch(() => undefined);
  const onBoard = await page.$eval("[data-studio-pane] [data-animmap-mode='board']", (e) => getComputedStyle(e).position).catch(() => null);
  await shot("2-on-the-board");
  if (onBoard) { await page.click("[data-animmap-mode='board'] [data-animmap-place='board']"); }
  const lifted = await page.$eval("[data-animmap-mode='float']", (e) => getComputedStyle(e).position).catch(() => null);
  check("2. Board puts the map on the board's surface (it scrolls with the board); Off board floats it again", placeholder && onBoard === "absolute" && lifted === "fixed", `placeholder=${placeholder} board=${onBoard} lifted=${lifted}`);
  if (lifted) await page.click("[data-animmap-mode='float'] [data-animmap-place='dock']");

  console.log("step: on the model");
  await page.goto(`${BASE}${href}`, { waitUntil: "load" });
  await page.waitForSelector("[data-animmap-lab]", { timeout: 120_000 });
  await page.waitForFunction(() => (window.__animmapLab ?? []).length >= 2, null, { timeout: 60_000 }).catch(() => undefined);
  const lab = await page.evaluate(() => ({ log: window.__animmapLab ?? [], take: window.__fplab?.take?.() ?? null }));
  await shot("3-on-the-model");
  const clips = lab.log.map((l) => l.clip);
  check("1. On the model plays the queue on the 3D arm: the ring jumps off, then the Wall", href === "/fplab?animq=1" && clips[0] === "lantern-charge/game" && clips.includes("ring-construct/game-wall") && lab.take?.id === "game-wall", `${clips.join(" → ")} take=${lab.take?.id}`);
  check("5. No page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
} finally {
  await browser.close();
}
done();
