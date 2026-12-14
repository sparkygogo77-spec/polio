/**
 * 🔄 TOPUPDATE (13 Dec 2026): which files are the Helper's own: everything under helper/, its packages, and every file of
 * the Builder's that one of them loads, followed to the end. The live site changes many times a day; the Helper needs an
 * update only when one of these did. Read once, when it starts.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

const IMPORT = /(?:from|import)\s*\(?\s*["'](\.{1,2}\/[^"']+)["']/g;
const isFile = (p: string) => { try { return statSync(p).isFile(); } catch { return false; } };

export function ownFiles(repo: string): Set<string> {
  const out = new Set<string>();
  const todo: string[] = [];
  const walk = (d: string) => { for (const e of readdirSync(d, { withFileTypes: true })) { if (e.name === "node_modules") continue; const p = join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.(ts|mjs|js)$/.test(e.name)) todo.push(p); } };
  if (existsSync(join(repo, "helper"))) walk(join(repo, "helper"));
  for (let p = todo.pop(); p; p = todo.pop()) {
    const name = relative(repo, p).replace(/\\/g, "/");
    if (out.has(name)) continue;
    out.add(name);
    let text = "";
    try { text = readFileSync(p, "utf8"); } catch { continue; }
    for (const m of text.matchAll(IMPORT)) {
      const at = resolve(dirname(p), m[1]!);
      const hit = [at, `${at}.ts`, `${at}.tsx`, join(at, "index.ts")].find(isFile);
      if (hit) todo.push(hit);
    }
  }
  return out;
}
/** Of the files that changed, how many are the Helper's. */
export const countOwn = (own: Set<string>, changed: string[]) => changed.filter((f) => f.startsWith("helper/") || f === "package-lock.json" || own.has(f)).length;
