#!/usr/bin/env node
/**
 * 🎞 ANIMMAP (J, 6 Dec 2026, drawing 11.webp): the animation map on the Lanterns page's Animations tab.
 *
 *   node --import ../shared/pw-args.mjs tests/animmap-page.mjs http://localhost:3641
 *   SHOTS=<folder> saves the map (ring, then webshooters) and the floated map.
 *
 * Red on base: there is no [data-animmap].
 */
import fs from "node:fs";
import { checker } from "./header-lib.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3641").replace(/\/$/, "");
const SHOTS = process.env.SHOTS ?? "";
const { check, done } = checker();
const { chromium } = await import("playwright-core");
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } });
page.setDefaultNavigationTimeout(180_000); page.setDefaultTimeout(60_000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const shot = async (name, sel) => { if (!SHOTS) return; fs.mkdirSync(SHOTS, { recursive: true }); const el = sel ? page.locator(sel).first() : page; await el.screenshot({ path: `${SHOTS}/${name}.png` }); };
try {
  await page.goto(`${BASE}/home`, { waitUntil: "domcontentloaded" });
  await page.evaluate(() => localStorage.clear());
  await page.goto(`${BASE}/home`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("[data-hub-project='mod:lanterns']", { timeout: 120_000 });
  await page.click("[data-hub-project='mod:lanterns']");
  await page.waitForSelector("[data-hub-section='animations']", { timeout: 20_000 });
  await page.click("[data-hub-section='animations']");
  await page.waitForSelector("[data-animmap]", { timeout: 20_000 });

  const orbs = await page.$$eval("[data-animmap-orb]", (els) => els.map((e) => ({ id: e.getAttribute("data-animmap-orb"), u: e.hasAttribute("data-universal") })));
  const firstOwn = orbs.findIndex((o) => !o.u);
  check("1. Top row: one orb per animation, universal ones first", orbs.length === 6 && firstOwn === 4 && orbs.slice(firstOwn).every((o) => !o.u), orbs.map((o) => o.id).join(","));
  check("2. The ring's own (charging) is picked with its explanation", (await page.textContent("[data-animmap-picked]"))?.includes("drinks the lantern's light") ?? false);
  /* 🐂 BULLMAP: the map is one column with every chain in it; the picked one's chain */
  const steps = await page.$$eval("[data-animmap-chain='charge'] [data-animmap-step]", (els) => els.map((e) => e.getAttribute("data-role")));
  const before = await page.getAttribute("[data-animmap-step='charge-loop']", "data-variant");
  await page.click("[data-animmap-cycle='charge-loop:1']");
  const after = await page.getAttribute("[data-animmap-step='charge-loop']", "data-variant");
  check("3. Chain enter → loop → leave; the loop's variations cycle", steps.join(",") === "enter,loop,leave" && before === "0" && after === "1", `${steps} ${before}->${after}`);
  const rel = await page.getAttribute("[data-animmap-branch='charge-out>construct']", "data-relation");
  await page.click("[data-animmap-line='charge-out>construct']");
  const rel2 = await page.getAttribute("[data-animmap-branch='charge-out>construct']", "data-relation");
  const guessed = await page.getAttribute("[data-animmap-branch='charge-out>construct']", "data-guessed");
  check("4. A branch to Construct in its line style; a press corrects it", rel === "can-follow" && rel2 === "variant" && guessed === null && (await page.$$("[data-animmap-key] svg")).length === 4, `${rel}->${rel2}`);
  await page.click("[data-animmap-line='charge-out>construct']"); await page.click("[data-animmap-line='charge-out>construct']"); await page.click("[data-animmap-line='charge-out>construct']");
  await shot("ring", "[data-animmap]");

  await page.click("[data-animmap-queue-anim='charge']");
  await page.click("[data-animmap-branch-box='construct-loop']");
  const queued = await page.getAttribute("[data-animmap-queue]", "data-count");
  const sounds = await page.getAttribute("[data-animmap-sounds]", "data-count");
  await page.click("[data-animmap-play]");
  await page.waitForTimeout(600);
  const playing = await page.getAttribute("[data-animmap-queue]", "data-playing");
  check("5+6. Queue fills from the orb and a branch box; Play runs it; a sound strip under it", queued === "4" && Number(sounds) >= 3 && !!playing, `q=${queued} sounds=${sounds} playing=${playing}`);
  await page.click("[data-animmap-play]");

  await page.click("[data-animmap-chip='kind:webshooters']");
  await page.waitForSelector("[data-animmap-map='webshooters']");
  await page.click("[data-animmap-orb='slingshot']");
  check("7. Rows above: kinds → things; webshooters open their map", (await page.$$("[data-animmap-chain='slingshot'] [data-animmap-step]")).length === 3);
  check("4b. What leads in sits on the left (swing → slingshot), what it leads to on the right", (await page.$("[data-animmap-branches='in:web-pulling'] [data-animmap-branch='web-swinging>slingshot']")) !== null);
  await shot("webshooters", "[data-animmap]");
  await page.click("[data-animmap-chip='kind:rings']");
  check("7b. The lantern is lit beside the ring", (await page.getAttribute("[data-animmap-chip='thing:dark-lantern']", "data-lit")) === "");

  await page.click("[data-animmap-float]");
  const mode = await page.getAttribute("[data-animmap][data-animmap-mode]", "data-animmap-mode");
  const pos = await page.$eval("[data-animmap-mode='float']", (e) => getComputedStyle(e).position);
  await shot("float");
  await page.click("[data-animmap-float]");
  check("8. Float lifts it over the screen as an interface, Dock puts it back", mode === "float" && pos === "fixed" && (await page.$("[data-animmap-mode='docked']")) !== null);
  check("9. No page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
} finally {
  await browser.close();
}
done();
