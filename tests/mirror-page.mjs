// 🪞 MIRROR: the Helper tray icon page in the Builder draws J's tray from its code, shows a line's pathway, and a
// remap changes the line. Red on base (the page had 4 cards, no [data-mirror-menu]).
//   node --import ../shared/pw-args.mjs tests/mirror-page.mjs http://localhost:3360 [shot.png]
// The Helper's answers come from this PC's Helper when it runs (same as homefix.mjs), else the page's sample.
import { chromium } from "playwright-core";

const BASE = process.argv[2] || "http://localhost:3360";
const SHOT = process.argv[3];
let fails = 0;
const check = (name, ok, info = "") => { console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : "  " + info}`); if (!ok) fails++; };

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.route("http://127.0.0.1:47821/**", async (route) => {
  const u = new URL(route.request().url());
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type" };
  if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
  try {
    const r = await fetch(u, { headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { ...cors, "content-type": r.headers.get("content-type") ?? "application/json" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});
try {
  await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.__home, null, { timeout: 120_000 });
  await page.evaluate(() => window.__home.open());
  await page.waitForSelector("[data-hub-project='ui:tray']", { timeout: 60_000 });
  await page.click("[data-hub-project='ui:tray']");
  const menu = await page.waitForSelector("[data-mirror-menu]", { timeout: 30_000 }).catch(() => null);
  check("1. the tray page draws the menu", !!menu);
  const texts = await page.$$eval("[data-mirror-row]", (els) => els.map((e) => e.getAttribute("data-mirror-text") || ""));
  const want = ["POLIO  ·  ", "JOBS  (click one for its log", "CHATS", "Waiting on you:", "Heavy job lock:", "HELPER  (runs chats", "Claude app itself:", "Open the running labels folder", "Quit the tray"];
  const at = want.map((w) => texts.findIndex((t) => t.startsWith(w)));
  check("2. J's sections, in his order", at.every((x, i) => x >= 0 && (i === 0 || x > at[i - 1])), JSON.stringify(at));
  check("3. its separators", (await page.$$("[data-mirror-sep]")).length === 5);
  await page.click("[data-mirror-row]:first-child");
  const reads = await page.getAttribute("[data-mirror-reads]", "data-mirror-reads").catch(() => "");
  check("4. the header's pathway: reads cpu, gpu and memory", /cpu/.test(reads) && /gpu/.test(reads) && /memUsed/.test(reads), reads);
  await page.click("[data-mirror-row][data-mirror-text='Quit the tray']");
  check("5. Quit the tray: its action is quitting", /quits the tray/.test(await page.textContent("[data-mirror-action]")));
  await page.fill("[data-mirror-edit-label]", "Close the tray");
  check("6. renamed in place", (await page.$$("[data-mirror-row][data-mirror-text='Close the tray']")).length === 1);
  check("7. Export counts the change", /1 change/.test(await page.textContent("[data-mirror-export]")));
  if (SHOT) {
    await page.click("[data-mirror-reset]");
    await page.waitForSelector("[data-mirror-live='live']", { timeout: 30_000 }).catch(() => {});
    await page.click("[data-mirror-row]:first-child");
    await page.locator("[data-hub-interface='tray']").screenshot({ path: SHOT });
  }
  check("8. no page errors", errors.length === 0, errors.join(" | "));
} finally {
  await browser.close();
}
console.log(fails ? `\n${fails} failed` : "\nall passed");
process.exit(fails ? 1 : 0);
