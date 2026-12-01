// 🏮 LANTERNWALL part 3: four card styles (none pink), roundness and card size in 1 px steps, kept after a reload.
// `node tests/lanternwall-cards.mjs` (unit); `BASE=http://localhost:3323 node --import ../../Pleo/shared/pw-args.mjs tests/lanternwall-cards.mjs` (live).
import assert from "node:assert/strict";

const { CARD_STYLES, LOOK_DEFAULT, readLook, ROUND, SIZE } = await import("../src/features/hub/cardLook.ts");
assert.equal(CARD_STYLES.length, 4, "four styles to pick from");
assert.equal(LOOK_DEFAULT.style, "glass", "the default is Glass, not the pink stripe");
assert.equal(ROUND.step, 1); assert.equal(SIZE.step, 1);
assert.deepEqual(readLook(null), LOOK_DEFAULT);
assert.deepEqual(readLook("{bad"), LOOK_DEFAULT);
assert.deepEqual(readLook(JSON.stringify({ style: "pink", round: 99, size: 3 })), { style: "glass", round: ROUND.max, size: SIZE.min }, "out of range is held in range");
assert.deepEqual(readLook(JSON.stringify({ style: "poster", round: 7.4, size: 301 })), { style: "poster", round: 7, size: 301 });
console.log("lanternwall-cards unit: ok");

if (process.env.BASE) {
  const { chromium } = await import("playwright-core");
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  const openLanterns = async () => {
    await page.goto(`${process.env.BASE}/home`, { waitUntil: "domcontentloaded", timeout: 150000 });
    await page.waitForFunction(() => window.__hubMod, null, { timeout: 150000 });
    await page.evaluate(() => window.__hubMod.open("lanterns"));
    await page.locator("[data-hub-model]").first().waitFor({ timeout: 60000 });
    await page.waitForTimeout(3000);
  };
  const press = (sel) => page.evaluate((s) => document.querySelector(s).click(), sel);
  await openLanterns();
  const card = page.locator("[data-hub-model]").first();
  assert.equal(await card.getAttribute("data-card-style"), "glass");
  const shadow = await card.evaluate((e) => getComputedStyle(e).boxShadow);
  assert.ok(!/inset/.test(shadow), `no coloured top stripe (${shadow})`);
  await press('[data-look-style="poster"]');
  const round = page.locator('[data-look-slider="round"] input');
  await round.focus();
  await page.evaluate(() => window.__hubMod.look({ round: 20 }));
  await page.keyboard.press("ArrowRight");
  const size = page.locator('[data-look-slider="size"] input');
  await page.evaluate(() => window.__hubMod.look({ size: 300 }));
  await size.focus();
  await page.keyboard.press("ArrowLeft");
  const read = () => card.evaluate((e) => ({ style: e.getAttribute("data-card-style"), r: getComputedStyle(e).borderTopLeftRadius, w: Math.round(e.getBoundingClientRect().width), name: !!e.querySelector("[data-card-poster-name]") }));
  const before = await read();
  assert.deepEqual(before, { style: "poster", r: "21px", w: 299, name: true }, "one arrow press is one pixel, in both sliders");
  await openLanterns();
  assert.deepEqual(await read(), before, "kept after a reload");
  for (const s of ["glass", "poster", "lamp", "bare"]) {
    await press(`[data-look-style="${s}"]`); await page.waitForTimeout(300);
    if (process.env.SHOTS) await page.locator("[data-hub-models]").screenshot({ path: `${process.env.SHOTS}/cards-${s}.png`, clip: undefined });
  }
  await press('[data-look-style="glass"]');
  await page.evaluate(() => window.__hubMod.look({ round: 14, size: 260 }));
  assert.deepEqual(errors, [], "no page errors");
  await browser.close();
  console.log("lanternwall-cards live: ok");
}
