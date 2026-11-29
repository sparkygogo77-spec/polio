/**
 * 📰 WHATSNEW (29 Nov 2026): the one loader every test uses for "what's new".
 * It reads the numbered entries in `src/data/whats-new.json` and the one-file
 * entries in `src/data/whats-new/`, and numbers them with the same `gather`
 * the Builder uses (`src/features/whatsnew/gather.ts`, run by Node 24 directly).
 */
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gather } from "../../src/features/whatsnew/gather.ts";

const DATA = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "src", "data");

/** Every entry, oldest first; a file entry has `id` (its file name) and a shown `merge` number. */
export function loadMerges() {
  const legacy = JSON.parse(readFileSync(join(DATA, "whats-new.json"), "utf8")).merges;
  const dir = join(DATA, "whats-new");
  const files = existsSync(dir)
    ? readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => ({ id: f.replace(/\.json$/i, ""), entry: JSON.parse(readFileSync(join(dir, f), "utf8")) }))
    : [];
  return gather(legacy, files);
}
