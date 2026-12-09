// 🖱 RIGHTMENU: a right-click on a bare spot of the Builder opens the real wheel (RadialMenu), the page's own,
// with the spot's entries at the end of its More tray. Run: BASE=http://localhost:3697 node tests/rightmenu.mjs [shot.png]
import { chromium } from "playwright-core";

const BASE = process.env.BASE ?? "http://localhost:3697";
let fail = 0;
const check = (name, ok, extra = "") => { if (!ok) fail++; console.log(`${ok ? "ok" : "not ok"} - ${name} ${extra}`); };

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, permissions: ["clipboard-read", "clipboard-write"] });
const page = await context.newPage();
const tray = page.locator('[data-tray="page"]');
const open = async () => {
  await page.keyboard.press("Escape");
  await page.mouse.click(640, 330, { button: "right" });
  await tray.waitFor({ state: "attached", timeout: 15000 });
  await page.waitForTimeout(600);
};
await page.goto(BASE + "/builder", { waitUntil: "load", timeout: 180000 });
await page.waitForTimeout(5000);
await open();
check("the wheel opens, not the list", (await page.locator("[data-radial]").count()) > 0 && (await page.locator("[data-rightmenu]").count()) === 0);
await tray.hover();
const ids = await tray.locator("[data-tray-item]").evaluateAll((b) => b.map((x) => x.getAttribute("data-tray-item")));
check("the page wheel's own items come first", ids[0] === "preview", ids.join(" "));
check("the board's items are at the end", ids.indexOf("markup3.markup") > ids.indexOf("remix") && ids.includes("core.settings"), ids.join(" "));
check("the wheel is on top", await tray.evaluate((t) => { const r = t.getBoundingClientRect(); return t.contains(document.elementFromPoint(r.left + r.width / 2, r.top + 8)); }));
if (process.argv[2]) await page.screenshot({ path: process.argv[2] });

const pick = async (id) => { await open(); await tray.hover(); await tray.locator(`[data-tray-item="${id}"]`).click(); await page.waitForTimeout(1200); };
await pick("core.copyUrl");
check("Copy page link copies the address", (await page.evaluate(() => navigator.clipboard.readText())).startsWith(BASE));
await pick("core.settings");
check("Settings opens", (await page.getByRole("dialog").count()) > 0);
await page.keyboard.press("Escape");
await page.waitForTimeout(500);
await pick("markup3.markup");
check("Mark up here starts Mark up", await page.locator("[data-markup-layer]").waitFor({ state: "attached", timeout: 30000 }).then(() => true, () => false));

await browser.close();
process.exit(fail ? 1 : 0);
