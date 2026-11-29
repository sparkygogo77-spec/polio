#!/usr/bin/env node
/**
 * 🎨 ICONS (J's marks, 28 Nov 2026, 01:23 and 01:33 UTC; his words 01:38).
 *
 *   1. Files, Questions and Pictures in the C-number head carry no folder: each is its own coloured icon;
 *   2. the three are each a different colour, none grey;
 *   3. Files tilts open on hover (its front flap turns), and the button does not move or change size;
 *   4. a round's picture, pressed, opens alone on the board (in the board's box), not on a black full-screen stage;
 *   5. the wheel zooms it there.
 *
 *   node --import file:///<Pleo>/shared/pw-args.mjs tests/icons.mjs http://localhost:3125 [shots-dir]
 *
 * Covers: src/features/agents/inbox/HeadButtons.tsx, src/features/agents/icons/index.tsx, src/features/agents/RoundSwap.tsx
 */
import { mkdirSync } from "node:fs";
import { checker, open } from "./header-lib.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3125").replace(/\/$/, "");
const SHOTS = process.argv[3] ?? null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const { check, done } = checker();
const { page, errors, close } = await open(BASE, { round: true });

/* The old folder's outline path started "M2 4.2C2 3 3 2 4.2 2h4.3". */
const keys = ['[data-head-files]', '[data-head-open="questions"]', '[data-head-open="pictures"]'];
const seen = await page.evaluate((ks) => ks.map((k) => {
  const b = document.querySelector(k);
  const paths = [...(b?.querySelectorAll("path") ?? [])].map((p) => p.getAttribute("d") ?? "");
  const icon = b?.querySelector("svg[data-icon]");
  const fills = [...(icon?.querySelectorAll("[fill]") ?? [])].map((e) => e.getAttribute("fill"));
  return { k, there: !!b, folder: paths.some((d) => d.startsWith("M2 4.2C2 3 3 2 4.2 2")), icon: icon?.getAttribute("data-icon") ?? "", fill: fills[0] ?? "" };
}), keys);
check("1. the three buttons are there", seen.every((s) => s.there), JSON.stringify(seen.map((s) => s.there)));
check("…with no folder behind them", seen.every((s) => !s.folder), JSON.stringify(seen.map((s) => [s.k, s.folder])));
check("…each its own icon (files, questions, pictures)", seen.map((s) => s.icon).join() === "files,questions,pictures", seen.map((s) => s.icon).join());
const grey = (c) => { const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(c); if (!m) return true; const v = m.slice(1).map((h) => parseInt(h, 16)); return Math.max(...v) - Math.min(...v) < 40; };
check("2. three different colours, none grey", new Set(seen.map((s) => s.fill)).size === 3 && !seen.some((s) => grey(s.fill) || s.fill === "#e8e2f5"), seen.map((s) => s.fill).join());

const flap = async () => page.locator("[data-head-files] [data-icon-flap]").evaluate((e) => getComputedStyle(e).transform);
const box = async () => page.locator("[data-head-files]").evaluate((b) => { const r = b.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round).join(","); });
const t0 = await flap(), b0 = await box();
await page.locator("[data-head-files]").hover();
await page.waitForTimeout(400);
const t1 = await flap(), b1 = await box();
check("3. Files tilts open on hover", t0 !== t1 && t1 !== "none", `${t0} → ${t1}`);
check("…and the button stays where it was, the same size", b0 === b1, `${b0} → ${b1}`);
if (SHOTS) await page.locator("[data-head-buttons]").screenshot({ path: `${SHOTS}/head-icons.png` }).catch(() => {});
await page.mouse.move(5, 900);

await page.locator('[data-head-open="pictures"]').click();
await page.waitForSelector('[data-pictures-round="r1"]', { timeout: 10_000 }).catch(() => {});
await page.locator('[data-pictures-round="r1"]').click();
await page.waitForSelector('[data-round-open="a"]', { timeout: 15_000 }).catch(() => {});
await page.locator('[data-round-open="a"]').first().click();
await page.waitForSelector("[data-swap]", { timeout: 10_000 }).catch(() => {});
const sw = await page.evaluate(() => {
  const s = document.querySelector("[data-swap]");
  const stage = document.querySelector("[data-board-stage]");
  if (!s) return null;
  const r = s.getBoundingClientRect(), b = stage?.getBoundingClientRect();
  return { inStage: s.getAttribute("data-swap-in-stage"), fixed: getComputedStyle(s).position, bg: getComputedStyle(s).backgroundColor, w: r.width, vw: innerWidth, inBoard: !!b && stage.contains(s), grid: getComputedStyle(document.querySelector("[data-manager-slide-options]") ?? s).visibility };
});
check("4. the picture opens on the board, not over the whole screen", !!sw && sw.inStage === "1" && sw.fixed !== "fixed" && sw.inBoard && sw.w < sw.vw - 50, JSON.stringify(sw));
check("…with no black stage behind it", !!sw && (sw.bg === "rgba(0, 0, 0, 0)" || sw.bg === "transparent"), sw?.bg);
check("…and the grid steps out of sight while it is singled out", sw?.grid === "hidden", sw?.grid);
if (SHOTS) await page.screenshot({ path: `${SHOTS}/round-on-board.png` }).catch(() => {});
const stageBox = await page.locator("[data-swap-stage]").boundingBox();
if (stageBox) {
  await page.mouse.move(stageBox.x + stageBox.width / 2, stageBox.y + stageBox.height / 2);
  await page.mouse.wheel(0, -400);
  await page.waitForTimeout(300);
}
const z = await page.locator("[data-swap-stage]").getAttribute("data-swap-zoom").catch(() => null);
check("5. the wheel zooms it there", Number(z) > 1, z ?? "no stage");
/* J, 01:47: "switching options shouldnt zoom me out too"; 01:45: no black bars. */
await page.keyboard.press("ArrowRight");
await page.waitForTimeout(300);
const z2 = await page.locator("[data-swap-stage]").getAttribute("data-swap-zoom").catch(() => null);
const shownKey = await page.locator("[data-swap]").getAttribute("data-swap-shown").catch(() => null);
check("6. switching to the next option keeps the zoom", shownKey === "b" && z2 === z, `${shownKey} ${z} → ${z2}`);
const bars = await page.locator('[data-swap-picture][data-on="1"]').evaluate((e) => ({ shadow: getComputedStyle(e).boxShadow, bg: getComputedStyle(e).backgroundColor })).catch(() => null);
check("…and the picture has no coloured bars or black behind it", !!bars && !/rgb\((53, 200, 255|255, 77, 77|61, 255, 174)/.test(bars.shadow) && (bars.bg === "rgba(0, 0, 0, 0)" || bars.bg === "transparent"), JSON.stringify(bars));
await page.keyboard.press("Escape");
check("…and Escape puts the grid back", (await page.locator("[data-swap]").count()) === 0 && (await page.locator("[data-round-open]").first().isVisible()));

check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await close();
process.exit(done());
