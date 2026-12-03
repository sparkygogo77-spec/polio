/**
 * 💾 SCENEFILE: the Builder's saved sandboxes (scenes), one file each in `handovers/scenes/<id>.json`, so a sandbox
 * J saved survives a browser reset and a chat can read the one J sent. POST /lanes/scene keeps one; GET /lanes/scenes
 * lists them, newest first. The narrowest door: a scene is checked for an id and a model, never run.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const SCENE_MAX_BODY = 512 * 1024;
const ID = /^[a-z0-9-]{3,40}$/i;
const MAX_SCENES = 300;

export const scenesDirFor = (handovers: string) => join(handovers, "scenes");

export function saveScene(handovers: string, body: unknown): { ok: true; id: string } | { ok: false; status: number; error: string } {
  const b = (body ?? {}) as Record<string, unknown>;
  if (typeof b.id !== "string" || !ID.test(b.id)) return { ok: false, status: 400, error: "a scene has an id (letters, digits, dashes)" };
  if (typeof b.main !== "string" || !b.main || !Array.isArray(b.creatures)) return { ok: false, status: 400, error: "a scene names its model and its creatures" };
  const dir = scenesDirFor(handovers);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  if (!existsSync(join(dir, `${b.id}.json`)) && readdirSync(dir).filter((f) => f.endsWith(".json")).length >= MAX_SCENES) return { ok: false, status: 409, error: `at most ${MAX_SCENES} saved scenes` };
  const file = join(dir, `${b.id}.json`), tmp = `${file}.tmp`;
  writeFileSync(tmp, JSON.stringify(b, null, 1));
  renameSync(tmp, file);
  return { ok: true, id: b.id };
}

export function readScenes(handovers: string): unknown[] {
  const dir = scenesDirFor(handovers);
  if (!existsSync(dir)) return [];
  const out: { at: number; v: unknown }[] = [];
  for (const f of readdirSync(dir)) {
    if (!f.endsWith(".json")) continue;
    try { const v = JSON.parse(readFileSync(join(dir, f), "utf8")) as { at?: unknown }; out.push({ at: typeof v.at === "number" ? v.at : 0, v }); } catch { /* a broken file is left out */ }
  }
  return out.sort((a, b) => b.at - a.at).map((x) => x.v);
}
