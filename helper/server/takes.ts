/**
 * 🦴 RIGBENCH (J, 3 Dec 2026: "create rigging software … the model viewer sandbox we have now should be our rigging
 * workspace"): a pose clip made in Rig mode is saved as a NEW take beside the model, never over a file that is there.
 *
 *   POST /projects/take?project=<id>&path=<rel>   body: the new .glb's bytes
 *     answers { ok, name, path } ("kraken.glb" gets "kraken.rig-01.glb", then "-02", …)
 */
import { closeSync, existsSync, openSync, writeSync } from "node:fs";
import { basename, dirname, join } from "node:path";

/** The biggest take the Helper will write (a model with its pictures inside). */
export const TAKE_MAX = 300 * 1024 * 1024;

export type TakeSaved = { ok: true; name: string; file: string } | { ok: false; status: number; error: string };

export function saveTake(model: string, bytes: Buffer): TakeSaved {
  if (!existsSync(model)) return { ok: false, status: 404, error: "no such model" };
  if (bytes.length < 20 || bytes.readUInt32LE(0) !== 0x46546c67 || bytes.readUInt32LE(8) !== bytes.length) return { ok: false, status: 400, error: "that is not a whole .glb file" };
  if (bytes.length > TAKE_MAX) return { ok: false, status: 413, error: "that take is too big" };
  const base = basename(model).replace(/\.(glb|blend)$/i, "").replace(/\.rig-\d+$/i, "");
  for (let n = 1; n < 1000; n++) {
    const name = `${base}.rig-${String(n).padStart(2, "0")}.glb`, file = join(dirname(model), name);
    let fd: number;
    /* "wx": the write fails when the name is taken, so two saves at once can never share a file. */
    try { fd = openSync(file, "wx"); } catch (e) { if ((e as NodeJS.ErrnoException).code === "EEXIST") continue; return { ok: false, status: 500, error: String((e as Error).message) }; }
    try { writeSync(fd, bytes); } finally { closeSync(fd); }
    return { ok: true, name, file };
  }
  return { ok: false, status: 409, error: "this model has 999 takes already" };
}
