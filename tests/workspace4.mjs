#!/usr/bin/env node
/**
 * 🪟 WORKSPACE4 (J, 1 Dec 2026: "every single workspace we are working on to open beside the coordinator in a
 * workspace that is closable"): research pages open as tabs in the Builder's workspace.
 *
 *   1. /research/<id> lands on the Builder with the report as a tab in the workspace and the coordinator column open
 *   2. the tab names the chat that writes it, and the page carries it for Mark up (`data-workspace-owner`)
 *   3. a link to a timeline pressed inside the Builder opens a second tab without leaving the page
 *   4. Esc never closes a page (J, 1 Dec ~19:30: it backs out of Mark up / rounds only); × closes the tab in front
 *      (the report comes back), and × on the last one shows the board again
 *   5. ?full=1 keeps a page on its own
 *
 *   POLIO_TURBO_ROOT="C:/Users/Josh/Downloads/New folder" npx next dev --turbopack -p 3296
 *   node --import "file:///C:/Users/Josh/Downloads/New folder/shared/pw-args.mjs" tests/workspace4.mjs http://localhost:3296
 *
 * Red on base (1 to 4), green on the branch. Covers src/core/shell/workspacePages.ts, src/core/shell/RouteView.tsx,
 * src/features/agents/pages/PagesHost.tsx, src/features/research/*.
 */
import { existsSync } from "node:fs";

const BASE = (process.argv[2] ?? "http://localhost:3296").replace(/\/$/, "");
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const { chromium } = await import("playwright-core");
const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  /* No Helper in the test: every call to it fails at once. */
  await ctx.route("http://127.0.0.1:47821/**", (r) => r.abort());
  const page = await ctx.newPage();
  page.setDefaultTimeout(60_000);

  await page.goto(`${BASE}/research/sample-bicycle-report`, { waitUntil: "domcontentloaded" });
  await page.waitForURL(/\/builder$/, { timeout: 90_000 }).catch(() => {});
  const tab = page.locator('[data-workspace-tab="/research/sample-bicycle-report"]');
  await tab.waitFor({ timeout: 90_000 }).catch(() => {});
  check("1 the report opens as a tab in the Builder", new URL(page.url()).pathname === "/builder" && (await tab.count()) === 1, page.url());
  const report = page.locator('[data-workspace-page] [data-report="sample-bicycle-report"]');
  await report.waitFor({ timeout: 60_000 }).catch(() => {});
  check("1 the report is drawn in the workspace", (await report.count()) === 1);
  const left = await page.locator("[data-agents-left]").first().boundingBox().catch(() => null);
  const pages = await page.locator("[data-workspace-pages]").boundingBox().catch(() => null);
  check("1 the coordinator column stands beside it", !!left && !!pages && left.x + left.width <= pages.x + 2, JSON.stringify({ left, pages }));

  await page.locator("[data-workspace-page][data-workspace-owner]").first().waitFor({ timeout: 20_000 }).catch(() => {});
  const owner = await page.locator("[data-workspace-page]").getAttribute("data-workspace-owner").catch(() => null);
  check("2 the page carries the chat that writes it", owner === "📚 RESEARCH", String(owner));
  check("2 the tab names it", ((await tab.textContent()) ?? "").includes("RESEARCH"), (await tab.textContent()) ?? "");

  await page.evaluate(() => { window.__stay = 1; const a = document.createElement("a"); a.href = "/timeline/sample-bicycle-timeline"; a.textContent = "timeline"; a.setAttribute("data-test-link", ""); Object.assign(a.style, { position: "fixed", left: "600px", top: "300px", zIndex: "99999" }); document.body.append(a); });
  await page.locator("[data-test-link]").click();
  const tl = page.locator('[data-workspace-tab="/timeline/sample-bicycle-timeline"]');
  await tl.waitFor({ timeout: 30_000 }).catch(() => {});
  check("3 a timeline link opens a second tab in place", (await tl.count()) === 1 && (await page.locator("[data-workspace-tab]").count()) === 2 && (await page.evaluate(() => window.__stay)) === 1);
  check("3 the timeline is in front", (await page.locator("[data-workspace-page]").getAttribute("data-workspace-page")) === "/timeline/sample-bicycle-timeline");

  await page.locator("body").click({ position: { x: 5, y: 5 } }).catch(() => {});
  await page.keyboard.press("Escape");
  await page.waitForTimeout(400);
  check("4 Esc leaves the page open", (await tl.count()) === 1 && (await page.locator("[data-workspace-page]").getAttribute("data-workspace-page")) === "/timeline/sample-bicycle-timeline");
  await page.locator('[data-workspace-close="/timeline/sample-bicycle-timeline"]').click();
  await page.waitForTimeout(300);
  check("4 × closes the tab in front, the report comes back", (await tl.count()) === 0 && (await page.locator("[data-workspace-page]").getAttribute("data-workspace-page")) === "/research/sample-bicycle-report");
  await page.locator('[data-workspace-close="/research/sample-bicycle-report"]').click();
  await page.waitForTimeout(300);
  check("4 × closes the last one: the board shows", (await page.locator("[data-workspace-pages]").count()) === 0 && (await page.locator("[data-studio-scroll]").isVisible()));

  /* 6: the other pages that used to leave the Builder open here too, and draw. */
  const errs = [];
  page.on("pageerror", (e) => errs.push(String(e).slice(0, 160)));
  for (const p of ["/research", "/showcase", "/showcase/agents-panel", "/choices-lab", "/account", "/builder/audit"]) {
    await page.evaluate((href) => { const a = document.createElement("a"); a.href = href; a.setAttribute("data-test-link", href); Object.assign(a.style, { position: "fixed", left: "600px", top: "300px", zIndex: "99999" }); a.textContent = "go"; document.body.append(a); }, p);
    await page.locator(`[data-test-link="${p}"]`).click();
    await page.evaluate((href) => document.querySelector(`[data-test-link="${href}"]`)?.remove(), p);
    const body = page.locator(`[data-workspace-page="${p}"]`);
    await body.waitFor({ timeout: 60_000 }).catch(() => {});
    await page.waitForFunction((href) => ((document.querySelector(`[data-workspace-page="${href}"]`)?.textContent ?? "").trim().length > 20), p, { timeout: 60_000 }).catch(() => {});
    const text = ((await body.textContent().catch(() => "")) ?? "").trim();
    check(`6 ${p} opens in the workspace and draws`, (await body.count()) === 1 && text.length > 20 && !text.includes("Nothing lives"), text.slice(0, 60));
    await page.locator(`[data-workspace-close="${p}"]`).click().catch(() => {});
  }
  check("6 no page errors", errs.length === 0, errs.join(" | "));

  await page.goto(`${BASE}/research/sample-bicycle-report?full=1`, { waitUntil: "domcontentloaded" });
  await page.locator('[data-report="sample-bicycle-report"]').waitFor({ timeout: 60_000 }).catch(() => {});
  check("5 ?full=1 keeps the page on its own", new URL(page.url()).pathname === "/research/sample-bicycle-report" && (await page.locator('[data-report="sample-bicycle-report"]').count()) === 1);
} finally {
  await browser.close();
}
const failed = results.filter((x) => !x).length;
console.log(failed ? `${failed} of ${results.length} failed` : `all ${results.length} ok`);
process.exit(failed ? 1 : 0);
