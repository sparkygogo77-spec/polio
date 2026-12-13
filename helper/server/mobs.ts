/**
 * 📏 SIZECHART: the size chart and the apex chart J makes in the Builder, as files on his PC, so a chat, Blender and the
 * game mod can read them: `handovers/mobs/mobs.json` (the whole chart) and `handovers/mobs/polio_mobs.json` (only the
 * mod's shape). POST /lanes/mobs keeps them, GET /lanes/mobs hands the chart back to a browser that lost its own.
 * The narrowest door: two fixed file names, a chart is checked for its parts, nothing is run. The last chart is kept
 * beside it as mobs.before.json.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const mobsDirFor = (handovers: string) => join(handovers, "mobs");
const isMap = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const write = (file: string, v: unknown) => { const tmp = `${file}.tmp`; writeFileSync(tmp, JSON.stringify(v, null, 1) + "\n"); renameSync(tmp, file); };

export function saveMobs(handovers: string, body: unknown): { ok: true; file: string } | { ok: false; status: number; error: string } {
  const b = body as Record<string, unknown> | null;
  if (!isMap(b) || b.v !== 1 || !isMap(b.mobs) || !isMap(b.picks) || !isMap(b.mod)) return { ok: false, status: 400, error: "a size chart has its mobs, its picks and the mod's shape" };
  if (!Object.keys(b.mobs).length) return { ok: false, status: 400, error: "an empty size chart is not kept" };
  for (const m of Object.values(b.mobs)) { const c = isMap(m) && isMap(m.came) ? m.came : null; if (!c || ![c.h, c.l, c.w].every((x) => typeof x === "number" && x >= 0)) return { ok: false, status: 400, error: "every mob has its own size in blocks" }; }
  const dir = mobsDirFor(handovers), file = join(dir, "mobs.json");
  mkdirSync(dir, { recursive: true });
  if (existsSync(file)) copyFileSync(file, join(dir, "mobs.before.json"));
  write(file, b);
  write(join(dir, "polio_mobs.json"), b.mod);
  return { ok: true, file: "handovers/mobs/mobs.json" };
}

export function readMobs(handovers: string): unknown {
  try { return JSON.parse(readFileSync(join(mobsDirFor(handovers), "mobs.json"), "utf8")); } catch { return null; }
}
