// 🏮 LANTERNWALL part 4: right-click marks models (several), a small floating coordinator tab comes up with their
// names in its line, expands to the terminal, and a send is the Builder's own press to the current coordinator.
// `node tests/lanternwall-prompt.mjs` (unit); `BASE=http://localhost:3323 node --import ../../Pleo/shared/pw-args.mjs tests/lanternwall-prompt.mjs` (live; the press is caught, never sent).
import assert from "node:assert/strict";

const { promptStart, toggleMark } = await import("../src/features/hub/marks.ts");
const a = { id: "item:dark_lantern", name: "Dark Lantern", path: "kl_assets/dark_lantern.glb" }, b = { id: "creature:spider", name: "Spider" };
assert.equal(promptStart("Lanterns", []), "");
assert.equal(promptStart("Lanterns", [a]), "Lanterns model Dark Lantern (kl_assets/dark_lantern.glb): ");
assert.equal(promptStart("Lanterns", [a, b]), "Lanterns models Dark Lantern (kl_assets/dark_lantern.glb), Spider: ");
assert.deepEqual(toggleMark(toggleMark([], a), b), [a, b]);
assert.deepEqual(toggleMark([a, b], a), [b], "a second right-click unmarks");
console.log("lanternwall-prompt unit: ok");

if (process.env.BASE) {
  const { chromium } = await import("playwright-core");
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  const errors = [], presses = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.route("**/lanes/press", async (r) => { presses.push(JSON.parse(r.request().postData() ?? "{}")); await r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ ok: true, at: "t" }) }); });
  await page.goto(`${process.env.BASE}/home`, { waitUntil: "domcontentloaded", timeout: 150000 });
  await page.waitForFunction(() => window.__hubMod, null, { timeout: 150000 });
  await page.evaluate(() => window.__hubMod.open("lanterns"));
  await page.locator("[data-hub-model]").nth(1).waitFor({ timeout: 60000 });
  await page.waitForTimeout(3000);
  const cards = page.locator("[data-hub-model]");
  const [n0, n1] = [await cards.nth(0).locator("span >> nth=0").count(), 0];
  void n0; void n1;
  const id0 = await cards.nth(0).getAttribute("data-hub-model"), id1 = await cards.nth(1).getAttribute("data-hub-model");
  assert.equal(await page.locator("[data-prompt-tab]").count(), 0, "no tab before a mark");
  await cards.nth(0).click({ button: "right" });
  await page.locator("[data-prompt-tab]").waitFor({ timeout: 5000 });
  await cards.nth(1).click({ button: "right" });
  await page.waitForTimeout(400);
  let st = await page.evaluate(() => window.__promptTab.state());
  assert.deepEqual(st.list.map((x) => x.id), [id0, id1], "two models marked");
  assert.equal(await page.locator(`[data-hub-model="${id0}"][data-marked]`).count(), 1, "the card shows it is marked");
  const names = st.list.map((x) => x.name);
  assert.ok(st.line.startsWith(`Lanterns models ${names[0]}`) && st.line.includes(names[1]), `the line names both (${st.line})`);
  assert.equal(await page.evaluate(() => document.activeElement?.closest("[data-prompt-tab]") != null), true, "the caret is in the tab's line");
  await page.keyboard.type("make them glow");
  await cards.nth(1).click({ button: "right" });
  await page.waitForTimeout(400);
  st = await page.evaluate(() => window.__promptTab.state());
  assert.ok(st.line.startsWith(`Lanterns model ${names[0]}`) && st.line.endsWith("make them glow") && !st.line.includes(`, ${names[1]}`), `unmarking keeps what was typed (${st.line})`);
  await page.click("[data-prompt-expand]");
  assert.equal(await page.locator("[data-prompt-tab][data-big]").count(), 1, "the tab expands");
  const to = await page.getAttribute("[data-prompt-tab]", "data-to");
  await page.focus("[data-prompt-tab] textarea");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(1200);
  assert.equal(presses.length, 1, "one press sent");
  assert.equal(presses[0].kind, "say");
  assert.equal(presses[0].target, to, "to the current coordinator");
  assert.ok(presses[0].text.startsWith(`Lanterns model ${names[0]}`) && presses[0].text.includes("make them glow"), presses[0].text);
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
  await page.click("[data-prompt-close]");
  assert.equal(await page.locator("[data-prompt-tab]").count(), 0, "× puts it away");
  assert.deepEqual(errors, [], "no page errors");
  await browser.close();
  console.log(`lanternwall-prompt live: ok (to ${to})`);
}
