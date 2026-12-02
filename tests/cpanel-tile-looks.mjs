#!/usr/bin/env node
/**
 * 🧱 TILE LOOKS (J, 1 Dec 2026, via coordinator 56: "Give me new iterations of the containers of the models that are
 * gridded in my C-Panel"): a round's model takes in five containers (cards today, gallery, stage, orbs, rows).
 * Red on the base (no `?qtile=`, every tile is a card), green on the branch:
 *
 *   1. each look draws its own container (data-tile-look on every take, rows a column, stage one big plus a strip);
 *   2. a press on a stage strip take brings it up big and opens nothing;
 *   3. no page errors.
 *   With a shots folder, one picture per look of the first round box that has 3+ takes (the round's pictures).
 *
 * The models and previews come from J's Helper on this PC (read only: GETs proxied with the live Builder's Origin;
 * every POST is answered here and never reaches it). SKIP when the Helper is not answering.
 *
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/cpanel-tile-looks.mjs http://localhost:3304 [shots folder] [stem]
 *
 * Covers: src/features/agents/coordpanel/cycler/{QuestionCards.tsx,tileLook.ts}, src/features/agents/coordpanel/files/FilesPanel.tsx (ModelTile)
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";

const BASE = (process.argv[2] ?? "http://localhost:3304").replace(/\/$/, "");
const SHOTS = process.argv[3] ?? "";
const STEM = process.argv[4] ?? "crab3_";
const HELPER = "http://127.0.0.1:47821";
const LIVE = "https://polio-two.vercel.app";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const up = await fetch(`${HELPER}/health`, { headers: { Origin: LIVE } }).then((r) => r.ok, () => false);
if (!up) { console.log("SKIP: J's Helper is not answering on this PC"); process.exit(0); }
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const browser = await chromium.launch({ headless: true });
const errors = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 1100 } });
  const origin = new URL(BASE).origin;
  await ctx.route(`${HELPER}/**`, async (r) => {
    const req = r.request();
    const cors = { "access-control-allow-origin": origin, vary: "Origin", "access-control-allow-private-network": "true" };
    if (req.method() === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type, x-polio-preview" }, body: "" });
    if (req.method() !== "GET") return r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify({ ok: true }) });
    try {
      const res = await r.fetch({ headers: { ...req.headers(), origin: LIVE } });
      return r.fulfill({ response: res, headers: { ...res.headers(), ...cors } });
    } catch { return r.fulfill({ status: 502, headers: cors, body: "" }); }
  });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(String(e.message ?? e)));

  const open = async (look) => {
    await page.goto(`${BASE}/builder?qcards=rows&qtile=${look}`, { waitUntil: "domcontentloaded", timeout: 300_000 });
    await page.locator("[data-agents-key]").first().waitFor({ timeout: 180_000 });
    await page.waitForTimeout(1500);
    if (!(await page.locator("[data-agents-left]").count())) await page.locator("[data-agents-key]").first().click();
    await page.locator("[data-head-files]").first().click({ timeout: 60_000 });
    await page.locator('[data-cpanel-files-folder="models:lanterns"]').click({ timeout: 30_000 });
    await page.waitForSelector("[data-qcards-box]", { timeout: 30_000 });
    await page.waitForTimeout(3500);
    return page.evaluate((stem) => {
      const boxes = [...document.querySelectorAll("[data-qcards-box]")];
      const b = boxes.find((x) => [...x.querySelectorAll("[data-cpanel-files-model]")].some((m) => (m.getAttribute("data-cpanel-files-model") ?? "").includes(stem))) ?? boxes.find((x) => x.querySelectorAll("[data-cpanel-files-model]").length >= 3);
      if (!b) return null;
      b.scrollIntoView({ block: "start" });
      const takes = [...b.querySelectorAll("[data-cpanel-files-model]")];
      return { id: b.getAttribute("data-qcards-box"), looks: [...new Set(takes.map((t) => t.getAttribute("data-tile-look")))], sizes: takes.map((t) => t.getAttribute("data-tile-size")), n: takes.length, strip: b.querySelectorAll("[data-tile-strip-take]").length, column: getComputedStyle(b.querySelector("[data-qcards-answers]")).flexDirection };
    }, STEM);
  };
  for (const look of ["now", "gallery", "stage", "orbs", "rows"]) {
    const d = await open(look);
    const ok = !!d && d.looks.length === 1 && d.looks[0] === look
      && (look !== "stage" || (d.sizes.filter((s) => s === "big").length === 1 && d.strip === d.n - 1))
      && (look !== "rows" || d.column === "column");
    check(`1: ${look} draws its own container`, ok, JSON.stringify(d));
    if (look === "stage" && d) {
      const second = page.locator(`[data-qcards-box="${d.id}"] [data-tile-strip-take]`).nth(1);
      const path = await second.getAttribute("data-tile-strip-take");
      await second.click();
      await page.waitForTimeout(400);
      const bigNow = await page.locator(`[data-qcards-box="${d.id}"] [data-tile-size="big"]`).getAttribute("data-cpanel-files-model");
      check("2: a press on the strip brings that take up", bigNow === path, `${bigNow} vs ${path}`);
      await page.locator(`[data-qcards-box="${d.id}"] [data-tile-strip-take]`).first().click();
      await page.waitForTimeout(300);
    }
    if (SHOTS && d) {
      await page.mouse.move(5, 5);
      await page.waitForTimeout(600);
      await page.locator(`[data-qcards-box="${d.id}"]`).screenshot({ path: join(SHOTS, `${look}.png`) });
    }
  }
  check("3: no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
} finally {
  await browser.close();
}
const failed = results.filter((x) => !x).length;
console.log(failed ? `\n${failed} of ${results.length} failed` : `\nall ${results.length} passed`);
process.exit(failed ? 1 : 0);
