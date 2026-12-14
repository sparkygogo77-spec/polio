#!/usr/bin/env node
/**
 * ⚡ GROUNDWORK (13 Dec 2026): what moves on purpose keeps moving while nobody is there, and the audit route carries only itself.
 *
 *   1. left alone, a model view holds (no loop turns); one told `moveOnPurpose(true)` starts again by itself and stays going;
 *      told `false`, it holds again; the first move of the mouse wakes it;
 *   2. the audit route's function holds nothing of the repository (no .git, docs, tests, captures) (needs a build in .next);
 *   3. no page errors.
 *
 *   node --import ../shared/pw-args.mjs tests/groundwork.mjs http://localhost:3811
 * Covers: src/features/models/viewer.ts, src/core/lib/atRest.ts, src/app/api/studio/audit/route.ts
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { openBoard } from "./lib/board.mjs";
import { engineGlb } from "./engine-rig.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3811").replace(/\/$/, "");
const { check, done } = checker();

const nft = resolve(".next/server/app/api/studio/audit/route.js.nft.json");
if (existsSync(nft)) {
  const files = JSON.parse(readFileSync(nft, "utf8")).files.map((f) => resolve(dirname(nft), f));
  const rel = files.map((f) => relative(process.cwd(), f).replaceAll("\\", "/"));
  const stray = rel.filter((f) => /^(\.git|docs|tests|capture|public|scripts|helper|kit)\//.test(f));
  const mb = files.reduce((n, f) => n + (existsSync(f) && statSync(f).isFile() ? statSync(f).size : 0), 0) / 1e6;
  check("2. the audit route carries nothing of the repository", stray.length === 0 && mb < 20, `${mb.toFixed(1)} MB, ${files.length} files, ${stray.length} stray ${stray.slice(0, 3).join(" ")}`);
} else console.log("  --   2. no build here: the audit route's size is not checked");

const browser = await chromium.launch({});
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } }), errors = [];
page.setDefaultTimeout(180_000);
page.on("pageerror", (e) => errors.push(e.message));
await page.route("http://127.0.0.1:47821/**", (r) => r.abort());
await page.route("**/engine-test/*.glb", (r) => r.fulfill({ status: 200, contentType: "model/gltf-binary", body: engineGlb({ moving: true }) }));
const fm = (fn, ...args) => page.evaluate(([f, a]) => window.__floatModels[f]?.(...a), [fn, args]);
try {
  await openBoard(page, BASE, "solface");
  await page.waitForFunction(() => { window.__home?.leave?.(); return !!window.__floatModels?.add; }, null, { polling: 1000 });
  const [id] = await fm("add", [{ name: "gw-moving", url: "/engine-test/moving.glb", ext: "glb" }]);
  await fm("focus", id);
  await page.waitForFunction((i) => !!document.querySelector(`[data-float-model="${i}"][data-float-ready]`), id);
  const turns = async (ms = 2500) => { const a = (await fm("engine", id)).ticks; await page.waitForTimeout(ms); return (await fm("engine", id)).ticks - a; };
  check("1. touched, the view runs", (await turns()) > 2);
  await page.evaluate(() => { window.__restMs = { calm: 1000, still: 1000 }; });
  await page.waitForTimeout(8000);
  const rested = await turns();
  check("1b. left alone, it holds", rested === 0, `${rested} turns`);
  await fm("moveOnPurpose", id, true);
  const purpose = await turns(8000);
  check("1c. moving on purpose, it goes on with nobody there", purpose > 4, `${purpose} turns in 8 s`);
  await fm("moveOnPurpose", id, false);
  await page.waitForTimeout(500);
  const again = await turns();
  check("1d. the show over, it holds again", again === 0, `${again} turns`);
  await page.evaluate(() => { window.__restMs = { calm: 60000, still: 60000 }; });
  await page.mouse.move(500, 300); await page.mouse.move(520, 320);
  const woke = await turns();
  check("1e. the first move wakes it", woke > 2, `${woke} turns`);
  check("3. no page errors", !errors.length, errors.slice(0, 2).join(" | "));
} catch (e) { check("ran to its end", false, e.message.split("\n")[0]); }
await browser.close();
done();
