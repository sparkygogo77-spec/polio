#!/usr/bin/env node
/**
 * THE BUILDER'S OWN SCREENS AS PICTURES, for an Interface build's "Add a screen".
 *
 * Reads `handovers/interface-map.json` (made by `scripts/interface-map.mjs`),
 * opens each of its Builder screens on a running Builder the same way the map
 * did (same path, same press), and saves:
 *   public/interface/<screen>.jpg   the screen, at the map's viewport
 *   public/interface/screens.json   each screen's name, picture and suggested
 *                                   sections (box, file(s), MEASURED/GUESSED)
 *
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs scripts/interface-shots.mjs [https://polio-two.vercel.app]
 *   node scripts/interface-shots.mjs --json-only    (sections only, pictures kept)
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public", "interface");
const args = process.argv.slice(2);
const jsonOnly = args.includes("--json-only");
const base = (args.find((a) => !a.startsWith("--")) ?? "https://polio-two.vercel.app").replace(/\/$/, "");

const map = JSON.parse(readFileSync(join(ROOT, "handovers", "interface-map.json"), "utf8"));
const screens = (map.builder?.screens ?? []).filter((s) => !s.missing);
mkdirSync(OUT, { recursive: true });

/** A file name for a screen id ("side-tab:look" → "side-tab-look"). */
export const pictureOf = (id) => `${id.replace(/[^a-z0-9-]+/gi, "-")}.jpg`;

/** The step the map took on that screen, as a press: `press [data-x]` or `press data-x="v"`. */
const pressOf = (step) => {
  if (!step) return null;
  const m = /^press (data-[a-z0-9-]+)="([^"]*)"$/.exec(step);
  if (m) return `[${m[1]}="${m[2]}"]`;
  return step.replace(/^press /, "");
};

if (!jsonOnly) {
  const req = createRequire(join(ROOT, "package.json"));
  const { chromium } = req("playwright-core");
  const browser = await chromium.launch({ headless: true });
  try {
    for (const s of screens) {
      const page = await browser.newPage({ viewport: s.viewport ?? { width: 1600, height: 1000 } });
      await page.goto(base + s.path, { waitUntil: "load", timeout: 60_000 }).catch(() => {});
      await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
      await page.waitForTimeout(1500);
      const press = pressOf(s.step);
      if (press) {
        await page.click(press, { timeout: 5000 }).catch(() => console.log(`  (nothing to press at ${press} on ${s.id})`));
        await page.waitForTimeout(1200);
      }
      await page.screenshot({ path: join(OUT, pictureOf(s.id)), type: "jpeg", quality: 72 });
      console.log(`  ${s.id} → public/interface/${pictureOf(s.id)}`);
      await page.close();
    }
  } finally {
    await browser.close();
  }
}

const out = {
  about: "The Builder's own screens for an Interface build's Add a screen: a picture each and the sections handovers/interface-map.json suggests. Made by scripts/interface-shots.mjs.",
  map: { made: map.made, commit: map.builder?.commit ?? null },
  from: base,
  screens: screens.map((s) => ({
    id: s.id,
    name: s.name,
    path: s.path,
    picture: `/interface/${pictureOf(s.id)}`,
    w: s.viewport?.width ?? 1600,
    h: s.viewport?.height ?? 1000,
    parts: s.parts?.length ?? 0,
    sections: (s.sections ?? []).map((x) => ({ name: x.name, box: x.box, files: (x.files ?? []).map(({ file, line }) => ({ file, line: line ?? null })), sure: x.fileSure ?? x.sure ?? "GUESSED" })),
  })),
};
writeFileSync(join(OUT, "screens.json"), JSON.stringify(out, null, 1) + "\n");
const missing = out.screens.filter((s) => !existsSync(join(OUT, pictureOf(s.id))));
console.log(`screens.json: ${out.screens.length} screens, ${out.screens.reduce((n, s) => n + s.sections.length, 0)} sections${missing.length ? `; no picture yet: ${missing.map((s) => s.id).join(", ")}` : ""}`);
