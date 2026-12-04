// Needs a dev server: URL_BASE=http://localhost:3419 node --import ../shared/pw-args.mjs tests/library-view.mjs
import { createRequire } from "node:module";
import { checker } from "./header-lib.mjs";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = process.env.URL_BASE ?? "http://localhost:3419";
const shots = process.env.SHOTS ?? "";
const { check, done } = checker();

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.goto(`${base}/research/sample-library-report?look=4`, { waitUntil: "load", timeout: 180_000 });
await page.waitForSelector("[data-sources] [data-source]", { timeout: 120_000 });

await page.getByRole("button", { name: "Sources map" }).click();
check("seven source rows", (await page.locator("[data-sources] [data-source]").count()) === 7);
check("date is on the row", (await page.locator('[data-source="openai-notes"] [data-date]').innerText()) === "30 Nov 2026");
check("a bare source says not recorded", /stance not recorded/.test(await page.locator('[data-source="bare-source"]').innerText()));
if (shots) await page.screenshot({ path: `${shots}/rows.png` });
await page.selectOption("[data-sort]", "publisher");
check("grouped by publisher", (await page.locator("[data-group]").count()) >= 5);
await page.click('[data-quote="arxiv-study"]');
check("quote pop-up shows both passages", (await page.locator("[data-excerpt] blockquote").count()) === 2);
if (shots) await page.screenshot({ path: `${shots}/quote.png` });
await page.keyboard.press("Escape");
check("Esc closes it", (await page.locator("[data-excerpt]").count()) === 0);
await page.locator('[data-term="harness"]').first().click();
check("a term opens its card", (await page.locator('[data-term-card="harness"]').count()) === 1);
if (shots) await page.screenshot({ path: `${shots}/term.png` });
await page.mouse.click(5, 5);
check("a press outside closes it", (await page.locator("[data-term-card]").count()) === 0);
check("three model points", (await page.locator("[data-models] [data-point]").count()) === 3);
await page.fill('[data-queue] input', "gains from the harness alone");
await page.keyboard.press("Enter");
check("queued", (await page.locator("[data-queued]").count()) === 1);
await page.locator("[data-models]").scrollIntoViewIfNeeded();
if (shots) await page.screenshot({ path: `${shots}/models.png` });
await page.evaluate(() => localStorage.clear());
await page.goto(`${base}/home`, { waitUntil: "load", timeout: 180_000 });
await page.locator("[data-hub-project=\"ui:research\"]").click({ timeout: 120_000 });
await page.waitForSelector("[data-row]", { timeout: 120_000 });
check("Home card opens the Library in the workspace", (await page.locator("[data-row]").count()) >= 1 && (await page.getByText("Library").count()) > 0);
if (shots) await page.screenshot({ path: `${shots}/library.png` });
check("no page errors", errors.length === 0, errors.join(" | ").slice(0, 300));
await browser.close();
done();
