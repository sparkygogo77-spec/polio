#!/usr/bin/env node
/**
 * 🔌 HELPERPROJ: a visitor's Home (a fresh browser that never met a Helper) shows no Lanterns, never asks 127.0.0.1 for its projects,
 * and shows the Connect card in its own pixels in all four takes.
 *
 *   node --import file:///C:/Users/Josh/Downloads/New%20folder/shared/pw-args.mjs tests/helperproj-home.mjs [--url http://localhost:3282]
 */
import { chromium } from "playwright-core";
import { overlaps, panelBoxes, describe } from "./lib/no-overlap.mjs";

const at = process.argv.indexOf("--url");
const URL_BASE = at > 0 ? process.argv[at + 1] : "http://localhost:3282";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const local = [];
  page.on("request", (r) => { if (/^https?:\/\/(127\.0\.0\.1|localhost):47821/.test(r.url())) local.push(r.url()); });
  await page.goto(`${URL_BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 180_000 });
  await page.waitForFunction(() => !!(window).__home, null, { timeout: 180_000 });
  await page.evaluate(() => (window).__home.open());
  await page.waitForSelector("[data-hub-projects]", { timeout: 60_000 });
  await page.waitForTimeout(2500);
  const st = await page.evaluate(() => ({
    projects: [...document.querySelectorAll("[data-hub-project]")].map((e) => e.getAttribute("data-hub-project")),
    connect: !!document.querySelector("[data-hub-connect]"),
    words: document.querySelector("[data-hub-connect-words]")?.textContent ?? "",
  }));
  check("1. A visitor's My projects has no Lanterns", !st.projects.some((id) => /^mod:/.test(id ?? "")), st.projects.join(", "));
  check("2. The Connect card shows in its place", st.connect && /Connect your Helper/.test(st.words), st.words);
  const proj = local.filter((u) => u.includes("/projects/"));
  check("3. My projects did not ask the PC (127.0.0.1) for its projects on load", proj.length === 0, proj.slice(0, 3).join(" "));
  const PANELS = [["connect", "[data-hub-connect]"], ["project", "[data-hub-project]"], ["new", "[data-hub-new]"], ["takes", "[data-hub-takes]"]];
  for (const take of ["P1", "P2", "P3", "P4"]) {
    await page.evaluate((t) => (window).__hub.take(t), take);
    await page.waitForTimeout(300);
    for (const w of [1280, 760]) {
      await page.setViewportSize({ width: w, height: 900 });
      await page.waitForTimeout(200);
      const boxes = (await panelBoxes(page, PANELS)).filter((b) => b.name.startsWith("connect"));
      const all = await panelBoxes(page, PANELS);
      const bad = overlaps(all).filter((p) => p.a.startsWith("connect") || p.b.startsWith("connect"));
      check(`4. ${take} at ${w}px: the Connect card has its own pixels`, boxes.length === 1 && bad.length === 0, describe(bad));
    }
  }
} finally {
  await browser.close();
}
const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
