// 🖱 RIGHTMENU: the right-click menu wears the part wheel's look, names whole, actions kept.
// Run against a server: BASE=http://localhost:3697 node tests/rightmenu.mjs [shot.png]
import { chromium } from "playwright-core";

const BASE = process.env.BASE ?? "http://localhost:3697";
let fail = 0;
const check = (name, ok, extra = "") => { if (!ok) fail++; console.log(`${ok ? "ok" : "not ok"} - ${name} ${extra}`); };

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, permissions: ["clipboard-read", "clipboard-write"] });
const page = await context.newPage();
const menu = page.locator("[data-rightmenu]");
const open = async (path) => {
  if (path) { await page.goto(BASE + path, { waitUntil: "load", timeout: 180000 }); await page.waitForTimeout(4000); }
  await page.keyboard.press("Escape");
  await page.mouse.click(640, 300, { button: "right" });
  await menu.waitFor({ timeout: 15000 });
  await page.waitForTimeout(400);
};
const look = () => menu.evaluate((m) => ({
  menu: m.className,
  item: m.querySelector("[role=menuitem]").className,
  cut: [...m.querySelectorAll("[data-menu-label],[data-menu-hint]")].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent),
  names: [...m.querySelectorAll("[data-menu-label]")].map((e) => e.textContent),
  height: m.querySelector("[role=menuitem]").getBoundingClientRect().height,
}));

const seen = [];
for (const path of ["/studio", "/builder"]) {
  await open(path);
  const l = await look();
  seen.push(l);
  check(`${path}: no name or hint is cut off`, l.cut.length === 0, l.cut.join(" | "));
  check(`${path}: Mark up here is whole`, l.names.includes("Mark up here"), l.names.join(", "));
  check(`${path}: buttons are big`, l.height >= 35, String(l.height));
  if (process.argv[2] && path === "/builder") await page.screenshot({ path: process.argv[2], clip: { x: 580, y: 0, width: 420, height: 800 } });
}
check("both pages show the same menu", seen[0].menu === seen[1].menu && seen[0].item === seen[1].item);

const pick = async (name) => { await open(); await menu.locator("[data-menu-label]", { hasText: name }).first().click(); await page.waitForTimeout(1200); };
await pick("Copy page link");
check("Copy page link copies the address", (await page.evaluate(() => navigator.clipboard.readText())).startsWith(BASE));
await pick("Settings");
check("Settings opens", (await page.getByRole("dialog").count()) > 0);
await page.keyboard.press("Escape");
await page.waitForTimeout(500);
await pick("Mark up here");
const layer = await page.locator("[data-markup-layer]").waitFor({ state: "attached", timeout: 30000 }).then(() => true, () => false);
if (!layer) console.log(await page.evaluate(() => [...new Set([...document.querySelectorAll("*")].flatMap((e) => e.getAttributeNames().filter((n) => n.startsWith("data-markup"))))].join(" ")), page.url());
check("Mark up here starts Mark up", layer);

await browser.close();
process.exit(fail ? 1 : 0);
