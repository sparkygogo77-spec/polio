// 🏮 LANTERNWALL part 2: Dark Lantern Glow folds into Dark Lantern (one card), and the Lanterns face is the real
// lantern with its glow loop on hover. `node tests/lanternwall-face.mjs` (unit, no server);
// `BASE=http://localhost:3323 node tests/lanternwall-face.mjs` also checks the face in a real Builder.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const { modLibrary, glowOwner } = await import("../src/features/hub/hubData.ts");
assert.equal(glowOwner("dark_lantern_glow"), "dark_lantern");
assert.equal(glowOwner("Dark Lantern Glow"), "dark lantern");
assert.equal(glowOwner("dark_lantern"), null);
const f = (name, at) => ({ name, path: `kl_assets/${name}.glb`, ext: "glb", at });
const lib = modLibrary([{ name: "kl_assets", models: [f("dark_lantern", 2), f("dark_lantern", 1), f("dark_lantern_glow", 3), f("lone_glow", 4)] }]);
const items = lib.models.filter((m) => m.kind === "Item");
const lantern = items.find((m) => m.id === "item:dark_lantern");
assert.ok(lantern, "the lantern has a card");
assert.ok(!items.some((m) => m.id === "item:dark_lantern_glow"), "its glow has no card of its own");
assert.equal(lantern.count, 3, "the card counts the glow's file too");
assert.equal(lantern.cover?.name, "dark_lantern", "the picture is the lantern's, never the glow's");
assert.ok(items.some((m) => m.id === "item:lone_glow"), "a glow with no model of its own keeps its card");

const proj = readFileSync(new URL("../src/features/hub/Projects.tsx", import.meta.url), "utf8");
assert.equal((proj.match(/p\.icon === "lantern" \? <LanternFace/g) ?? []).length, 4, "every Home arrangement shows the lantern face");
assert.match(readFileSync(new URL("../src/features/hub/ModPage.tsx", import.meta.url), "utf8"), /<LanternFace size=\{96\} \/>/, "the Lanterns page centre is the lantern");
console.log("lanternwall-face unit: ok");

if (process.env.BASE) {
  const { chromium } = await import("playwright-core");
  const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(`${process.env.BASE}/home`, { waitUntil: "domcontentloaded", timeout: 150000 });
  await page.waitForFunction(() => window.__hubMod, null, { timeout: 150000 });
  await page.evaluate(() => window.__hubMod.open("lanterns"));
  const face = page.locator('[data-hub-mod] [data-lantern-face]').first();
  await face.waitFor({ timeout: 60000 });
  await page.waitForFunction(() => document.querySelector("[data-hub-mod] [data-lantern-face]")?.getAttribute("data-lantern-face") === "ready", null, { timeout: 90000 });
  const t0 = await page.evaluate(() => window.__lanternFace.charge()[0]?.time);
  await face.hover();
  await page.waitForFunction(() => document.querySelector("[data-hub-mod] [data-lantern-face]")?.getAttribute("data-lantern-face") === "playing", null, { timeout: 5000 });
  await page.waitForTimeout(2500);
  const t1 = await page.evaluate(() => window.__lanternFace.charge()[0]?.time);
  assert.notEqual(t1, t0, `the glow loop plays on hover (${t0} → ${t1})`);
  await page.mouse.move(5, 790);
  await page.waitForFunction(() => document.querySelector("[data-hub-mod] [data-lantern-face]")?.getAttribute("data-lantern-face") === "ready", null, { timeout: 5000 });
  if (process.env.SHOT) await face.screenshot({ path: process.env.SHOT });
  assert.deepEqual(errors, [], "no page errors");
  await browser.close();
  console.log(`lanternwall-face live: ok (charge ${t0} → ${t1})`);
}
