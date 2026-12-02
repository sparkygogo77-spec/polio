#!/usr/bin/env node
/**
 * 🗃 ANIMGROUP (J, 2 Dec 2026: "every animation WITHIN a model so theres no multiple takes of the same animal here, i
 * should be able to hide previous ones … i would expect my first person stuff in the feed").
 *
 *   node --import ../shared/pw-args.mjs tests/animgroup.mjs http://localhost:3353
 *   SHOTS=<folder> saves the Animations tab (one card open) and the Feed.
 *
 * 1-3 run the grouping in Node on J's real set names (no server); 4-7 open the Lanterns page and the lab. The Helper is
 * read with the live Builder's origin; with no Helper the page checks still run on the First person card.
 * Red on base: src/features/hub/animGroups.ts does not exist and there is no [data-fp-card].
 */
import fs from "node:fs";
import { checker } from "./header-lib.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3353").replace(/\/$/, "");
const SHOTS = process.env.SHOTS ?? "";
const { check, done } = checker();

const set = (id, name, at) => ({ id, name, count: 3, at, open: null, files: [] });
const crab = { id: "creature:spidercrab", name: "Spider crab", kind: "Creature", count: 0, at: 0, cover: null,
  anims: [set("spidercrab/takes", "Takes", 1), set("spidercrab/takes_r2", "Takes R2", 2), set("spidercrab/takes_r3", "Takes R3", 3), set("spidercrab/takes_r4", "Takes R4", 4), set("spidercrab/takes_r5", "Takes R5", 5)] };
const spider = { id: "creature:spider", name: "Spider", kind: "Creature", count: 0, at: 0, cover: null,
  anims: [set("spider/hill", "Hill", 9), set("spider/round_1", "Round 1", 6), set("spider/round_2", "Round 2", 7), set("spider/looks", "Looks", 8)] };
const moves = [set("movement/webswing", "Webswing", 10), set("combat/combat", "Combat (Loose)", 11)];
const animations = [...moves, ...[crab, spider].flatMap((m) => m.anims.map((a) => ({ ...a, name: `${m.name} · ${a.name}` })))];

let mod = null;
try { mod = await import("../src/features/hub/animGroups.ts"); } catch (e) { check("0. The grouping exists", false, String(e.message).slice(0, 120)); }
if (mod) {
  const groups = mod.groupAnimations([crab, spider], animations);
  const ids = groups.flatMap((g) => g.sets.map((s) => s.id));
  check("1. One card per animal, every set inside exactly one card", groups.map((g) => g.name).join(",") === "Spider,Spider crab,Other" && ids.length === new Set(ids).size && ids.length === animations.length, groups.map((g) => `${g.name}(${g.sets.length})`).join(" "));
  const crabG = groups.find((g) => g.id === "creature:spidercrab");
  const shown = mod.shownSets(crabG, [], false);
  check("2. Older rounds hidden by default: the crab shows Takes R5, four older behind Show older", shown.shown.map((s) => s.short).join(",") === "Takes R5" && shown.tucked === 4 && mod.shownSets(crabG, [], true).shown.length === 5, `${shown.shown.map((s) => s.short)} +${shown.tucked}`);
  const sp = mod.shownSets(groups.find((g) => g.id === "creature:spider"), ["spider/looks"], false);
  check("3. Spider: Round 1 tucked under Round 2, a hand-hidden set tucked too, Hill stays", sp.shown.map((s) => s.short).join(",") === "Hill,Round 2" && sp.tucked === 2, `${sp.shown.map((s) => s.short)} +${sp.tucked}`);
}

const { chromium } = await import("playwright-core");
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 950 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.route("http://127.0.0.1:47821/**", async (route) => {
  try {
    const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});
try {
  await page.goto(`${BASE}/home`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("[data-hub-project='mod:lanterns']", { timeout: 120_000 });
  await page.click("[data-hub-project='mod:lanterns']");
  await page.waitForSelector("[data-hub-mod]", { timeout: 10_000 }).catch(() => {});
  await page.waitForTimeout(2500);

  await page.click("[data-hub-section='animations']");
  await page.waitForTimeout(800);
  const anim = await page.evaluate(() => {
    const cards = [...document.querySelectorAll("[data-hub-animations] [data-hub-anim-group]")].map((e) => e.textContent ?? "");
    return { fp: !!document.querySelector("[data-fp-card='animations'] [data-fp-clip]"), cards: cards.length, names: [...document.querySelectorAll("[data-hub-anim-group-open]")].map((e) => e.querySelector("span span")?.textContent ?? "") };
  });
  const dup = anim.names.filter((n, i) => anim.names.indexOf(n) !== i);
  check("4. Animations: a First person card, and no animal on two cards", anim.fp && dup.length === 0, `${anim.cards} cards: ${anim.names.join(", ")}`);
  const crabCard = await page.$("[data-hub-anim-group-open='creature:spidercrab']");
  if (crabCard) {
    await crabCard.click();
    await page.waitForTimeout(400);
    const inside = await page.evaluate(() => ({ sets: document.querySelectorAll("[data-hub-anim-group][data-open] [data-hub-set]").length, older: document.querySelectorAll("[data-hub-anim-group][data-open] [data-hub-set][data-older]").length, toggle: !!document.querySelector("[data-hub-show-older]") }));
    check("5. With the Helper: the spider crab card opens on its newest rounds, older ones hidden behind Show older", inside.sets >= 1 && inside.older === 0 && inside.toggle, JSON.stringify(inside));
    if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.waitForTimeout(2500); await page.locator("[data-hub-mod]").screenshot({ path: `${SHOTS}/animations.png` }); }
  }

  await page.click("[data-hub-section='feed']");
  await page.waitForSelector("[data-fp-card='feed']", { timeout: 20_000 }).catch(() => {});
  const href = await page.evaluate(() => [...document.querySelectorAll("[data-fp-card='feed'] [data-fp-clip]")].map((a) => a.getAttribute("href")));
  check("6. Feed: a First person card listing the lab's clips", href.length >= 2 && href.every((h) => h?.startsWith("/fplab?clip=")), href.join(" "));
  if (SHOTS) { await page.waitForTimeout(2000); await page.locator("[data-hub-mod]").screenshot({ path: `${SHOTS}/feed.png` }); }
  await page.click("[data-fp-card='feed'] [data-fp-clip='ring-construct']");
  await page.waitForURL(/\/fplab/, { timeout: 60_000 });
  await page.waitForFunction(() => window.__fplab?.take, null, { timeout: 60_000 }).catch(() => {});
  await page.waitForTimeout(500);
  const take = await page.evaluate(() => window.__fplab?.take?.().id ?? null);
  check("7. Pressing Ring construct opens the lab on that clip", ["game-wall", "shield", "fist-hammer"].includes(take ?? ""), String(take));
} catch (e) {
  check("page run", false, String(e.message).slice(0, 200));
} finally {
  await browser.close();
}
check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
process.exit(done());
