/**
 * 📄 DOCOPEN (J, 12 Dec 2026: "make it open form higher so i can see more and make it wider so i can read more too"): one
 * document a chat wrote, whole, for the Builder's preview and its document editor. The live list carries only a change's
 * first 600 letters. Read only: .md and .txt, under `handovers/` or a lane's own `work-*` folder, never a dot folder or
 * node_modules, at most 1 MB, with anything shaped like a key blanked.
 */
import { readFileSync, realpathSync, statSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { KEY_SHAPED } from "./livework.ts";

const MAX = 1_000_000;

export function docFileRead(lanesFile: string, folder: string, file: string): { ok: true; text: string } | { ok: false; error: string } {
  const no = { ok: false as const, error: "no such document" };
  if (!/\.(md|txt)$/i.test(file) || file.length > 300 || /[\0\\:]/.test(file)) return no;
  const parts = file.split("/");
  if (parts.some((s) => !s || s.startsWith(".") || s === "node_modules")) return no;
  if (folder ? !/^work-[A-Za-z0-9._-]{1,60}$/.test(folder) : parts[0] !== "handovers" || parts.length < 2) return no;
  try {
    const root = dirname(dirname(resolve(lanesFile)));
    const base = realpathSync(join(root, folder || "handovers"));
    const real = realpathSync(join(root, folder, file));
    const at = real.startsWith(base + sep) ? statSync(real) : null;
    if (!at?.isFile() || real.slice(base.length).split(sep).some((s) => s.startsWith(".") || s === "node_modules")) return no;
    if (at.size > MAX) return { ok: false, error: "over 1 MB: too long to show" };
    return { ok: true, text: readFileSync(real, "utf8").replace(KEY_SHAPED, "•••") };
  } catch { return no; }
}
