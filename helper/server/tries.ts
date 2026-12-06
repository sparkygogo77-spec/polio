/**
 * 🧪 SANDBOXQ 3 (J, 6 Dec 21:42: "some creations of ours are starting to not pass through the builder for review"):
 * a lane that ends in something the Builder never sees (a mod jar, Blender takes) writes `handovers/open/<lane>-try.json`,
 * a list of `{try, expect}`. Each line becomes a check on that lane's cube, so it is reviewable from the chat's pane.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export interface TryCheck { id: string; lane: string; what: string; checked: false }
export const TRY_ID = "try:";

/** The checks of one file's text; `lane` is the file's prefix. Anything not a `{try, expect}` list gives none. */
export function triesFromText(lane: string, text: string): TryCheck[] {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return []; }
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((t, i): TryCheck[] => {
    const o = t as { try?: unknown; expect?: unknown } | null;
    if (!o || typeof o.try !== "string" || !o.try.trim()) return [];
    const expect = typeof o.expect === "string" && o.expect.trim() ? ` → expect: ${o.expect.trim()}` : "";
    return [{ id: `${TRY_ID}${lane}:${i + 1}`, lane, what: `${o.try.trim()}${expect}`, checked: false }];
  });
}

/** Every `<lane>-try.json` in `handovers/open/`, as checks. */
export function triesOf(openDir: string): TryCheck[] {
  let names: string[] = [];
  try { names = readdirSync(openDir); } catch { return []; }
  return names.flatMap((n) => {
    const m = /^(.+)-try\.json$/.exec(n);
    if (!m) return [];
    try { return triesFromText(m[1]!, readFileSync(join(openDir, n), "utf8")); } catch { return []; }
  });
}
