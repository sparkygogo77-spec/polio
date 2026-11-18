#!/usr/bin/env node
/**
 * THE CODE INDEX THE BUILDER PICKS WITH (🧬 DISSECT, J 18 Nov 2026: "i have
 * the code and make it a part dissectable code associated").
 *
 * Every naming `data-*` attribute written in `src/`, with the file and line
 * that writes it (best first, the way `interface-map.mjs` scores a hit), into
 * `public/interface/hooks.json`. The pick mode reads it in the browser: a
 * picked part's own attribute found here is MEASURED; found only on a parent,
 * GUESSED; not found, the part says it has no known file.
 *
 *   node scripts/interface-hooks.mjs            write it
 *   node scripts/interface-hooks.mjs --check    exit 1 when it is out of date
 *
 * Runs before every `npm run build`, so the live index matches the live code.
 * The output has no timestamp: the same source gives the same file.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { NOISE_ATTRS, ROOT, findAttr, indexSource } from "./interface-map.mjs";

export const OUT = join(ROOT, "public", "interface", "hooks.json");

/** The literal value written beside the attribute on that line, when there is one (`data-side-tab="look"`). */
function valueOn(text, attr) {
  const m = text.match(new RegExp(`${attr}=["'\`]([^"'\`{}$]{1,40})["'\`]`)) ?? text.match(new RegExp(`["']${attr}["']\\s*:\\s*["']([^"']{1,40})["']`));
  return m ? m[1] : null;
}

export function buildIndex(srcDir = join(ROOT, "src")) {
  const index = indexSource(srcDir);
  const attrs = {};
  for (const name of [...index.attrs.keys()].sort()) {
    if (NOISE_ATTRS.test(name) || name.length < 7) continue;
    const hits = findAttr(index, name).filter((h) => h.score > 0);
    if (!hits.length) continue;
    const seen = new Set();
    const keep = [];
    /* the best few, and every line that writes a literal value (a tab row's eight tabs, each its own line) */
    for (const h of hits) {
      const v = valueOn(h.text, name);
      const key = `${h.file}:${h.line}`;
      if (seen.has(key)) continue;
      if (keep.length < 3 || (v && keep.length < 24)) {
        seen.add(key);
        keep.push(v ? [h.file, h.line, v] : [h.file, h.line]);
      }
    }
    attrs[name] = keep;
  }
  return {
    about: "Every naming data-* attribute in src/ and the file:line that writes it, best first; [file, line, value?]. Made by scripts/interface-hooks.mjs before each build; read by the Builder's pick mode.",
    noise: NOISE_ATTRS.source,
    attrs,
  };
}

function main() {
  const text = JSON.stringify(buildIndex()) + "\n";
  if (process.argv.includes("--check")) {
    let had = "";
    try { had = readFileSync(OUT, "utf8"); } catch { /* none yet */ }
    if (had !== text) { console.error("public/interface/hooks.json is out of date: run node scripts/interface-hooks.mjs"); process.exit(1); }
    console.log("public/interface/hooks.json is current");
    return;
  }
  writeFileSync(OUT, text);
  console.log(`interface hooks: ${Object.keys(JSON.parse(text).attrs).length} attributes → public/interface/hooks.json (${Math.round(text.length / 1024)} KB)`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
