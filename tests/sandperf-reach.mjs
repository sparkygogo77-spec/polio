#!/usr/bin/env node
/**
 * ⚡ SANDPERF: which files under src/ are reached from the app's entry points (pages, routes, layouts, the feature
 * list) once the old sandbox (Play's block world and the Creatures room) is cut off. Prints the files nothing reaches
 * any more, per folder. Read-only.
 *
 *   node tests/sandperf-reach.mjs [cut-file ...]
 */
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, dirname, resolve, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SRC = join(ROOT, "src");
const cut = new Set(process.argv.slice(2).map((p) => resolve(ROOT, p)));
const files = [];
const walk = (d) => { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) walk(p); else if (/\.(tsx?|mjs|js)$/.test(n)) files.push(p); } };
walk(SRC);
const EXT = ["", ".ts", ".tsx", ".js", ".mjs", "/index.ts", "/index.tsx"];
const find = (base) => { for (const e of EXT) { const p = resolve(base + e); if (existsSync(p) && statSync(p).isFile()) return p; } return null; };
const deps = (f) => {
  const s = readFileSync(f, "utf8"), out = [];
  for (const m of s.matchAll(/(?:from\s+|import\s*\(\s*|import\s+|require\(\s*)["']([^"']+)["']/g)) {
    const spec = m[1];
    const base = spec.startsWith("@/") ? join(SRC, spec.slice(2)) : spec.startsWith(".") ? resolve(dirname(f), spec) : null;
    if (!base) continue;
    const hit = find(base.replace(/\.(json)$/, ".$1")) ?? (existsSync(base) && statSync(base).isFile() ? base : null);
    if (hit) out.push(hit);
  }
  return out;
};
const entries = files.filter((f) => { const u = f.replace(/\\/g, "/"); return /\/app\//.test(u) || /\/features\/index\.ts$/.test(u) || /middleware\.ts$/.test(u) || /instrumentation/.test(u); });
const seen = new Set(), stack = [...entries];
while (stack.length) { const f = stack.pop(); if (seen.has(f) || cut.has(f)) continue; seen.add(f); for (const d of deps(f)) stack.push(d); }
const dead = files.filter((f) => !seen.has(f)).map((f) => relative(ROOT, f).replace(/\\/g, "/"));
const by = {};
for (const f of dead) { const k = f.split("/").slice(0, 3).join("/"); (by[k] ??= []).push(f); }
console.log(JSON.stringify({ entries: entries.length, reached: seen.size, unreached: dead.length, by }, null, 1));
