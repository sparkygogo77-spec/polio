#!/usr/bin/env node
/**
 * 🗂 MODLIB: the Library in the Builder, with J's real model list and pictures (read from his Helper, read only) and
 * the mod repo's real state (read only), for pictures and a browser check.
 *
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/modlib-shots.mjs http://localhost:3137 <shots-dir>
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { checker, open } from "./header-lib.mjs";

const BASE = process.argv[2] ?? "http://localhost:3137";
const SHOTS = process.argv[3] ?? null;
const REAL = "https://polio-two.vercel.app";
const MOD = process.argv[4] ?? "C:/Users/Josh/Documents/LanternLive/site-10";
const { check, done } = checker();
const R = await import("../helper/server/repos.ts");
const link = await R.stateOf({ project: "lanterns", name: "Lanterns", dir: MOD, url: "https://github.com/sparkygogo77-spec/site-10", at: Date.now() });
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const { page, errors, close } = await open(BASE);
await page.route("http://127.0.0.1:47821/projects/**", async (route) => {
  const u = new URL(route.request().url());
  const r = await fetch(`http://127.0.0.1:47821${u.pathname}${u.search}`, { headers: { origin: REAL } }).catch(() => null);
  if (!r) return route.fulfill({ status: 503, body: "" });
  return route.fulfill({ status: r.status, headers: { "access-control-allow-origin": "*", "content-type": r.headers.get("content-type") ?? "application/octet-stream" }, body: Buffer.from(await r.arrayBuffer()) });
});
await page.route("http://127.0.0.1:47821/repos**", (route) => route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ ok: true, links: [link], home: "" }) }));
try {
  await page.locator('[data-head-open="library"]').click({ timeout: 30_000 });
  await page.waitForSelector("[data-lib-tile]", { timeout: 30_000 });
  await page.waitForTimeout(6000);
  const n = await page.evaluate(() => document.querySelectorAll("[data-lib-tile]").length);
  check("the Library opens with models", n > 20, String(n));
  check("the repo strip shows the mod repo", (await page.locator('[data-lib-repo="linked"]').count()) === 1);
  if (SHOTS) await page.screenshot({ path: join(SHOTS, "1-library.png") });
  await page.locator('[data-lib-folder="Animations"]').click();
  await page.locator('[data-lib-folder="movement"]').click();
  await page.locator('[data-lib-folder="super jump"]').click();
  await page.waitForTimeout(5000);
  const sj = await page.evaluate(() => [...document.querySelectorAll("[data-lib-tile]")].map((t) => t.getAttribute("data-lib-tile")));
  check("super jump holds only super jump takes", sj.length > 0 && sj.every((x) => /super_jump/.test(x)), sj.join(","));
  if (SHOTS) await page.screenshot({ path: join(SHOTS, "2-super-jump.png") });
  await page.locator('[data-lib-show="old"]').click();
  await page.locator('[data-lib-folder="Lanterns"]').click();
  await page.waitForTimeout(4000);
  check("Old shows only old takes", await page.evaluate(() => [...document.querySelectorAll("[data-lib-tile]")].every((t) => t.hasAttribute("data-old"))));
  if (SHOTS) await page.screenshot({ path: join(SHOTS, "3-old.png") });
  await page.locator('[data-lib-show="all"]').click();
  await page.locator("[data-lib-search]").fill("reliquary");
  await page.waitForTimeout(3000);
  const rq = await page.evaluate(() => [...document.querySelectorAll("[data-lib-tile]")].map((t) => t.getAttribute("data-lib-tile")));
  check("search finds by name", rq.length > 0 && rq.every((x) => /reliquary/.test(x)), rq.join(","));
  if (SHOTS) await page.screenshot({ path: join(SHOTS, "4-search.png") });
  await page.keyboard.press("Escape");
  await page.locator("body").click({ position: { x: 5, y: 5 } }).catch(() => {});
  await page.keyboard.press("Escape");
  await page.waitForTimeout(500);
  check("Escape closes it", (await page.locator("[data-lib]").count()) === 0);
  check("no page errors", errors.length === 0, errors.join(" | ").slice(0, 300));
} finally { await close(); }
process.exit(done());
