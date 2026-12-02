// 🧩 STAGESPLIT: tests that read the stage's source read viewer.ts with its parts (src/features/models/stage/*.ts),
// and FloatModels.tsx with its test hook groups (float/hooks/*.ts): the code moved there unchanged.
import { readFileSync, readdirSync } from "node:fs";

const PARTS = {
  "src/features/models/viewer.ts": "src/features/models/stage/",
  "src/features/models/float/FloatModels.tsx": "src/features/models/float/hooks/",
};

/** The file at `p` (under the checkout `root`, a file: URL ending in /), followed by its parts when it has them. */
export function withParts(root, p) {
  const one = (q) => { try { return readFileSync(new URL(q, root), "utf8"); } catch { return ""; } };
  const dir = PARTS[p];
  if (!dir) return one(p);
  let names = [];
  try { names = readdirSync(new URL(dir, root)).filter((f) => /\.tsx?$/.test(f)).sort(); } catch { /* not split yet */ }
  return [one(p), ...names.map((f) => asMethods(one(dir + f)))].join("\n");
}

/** A part's `export function name(this: ModelStage, a)` read as the method it was (`private name(a)`), so checks on
 * a method's head still find it. (Every part function reads as private; a check never needs the word missing.) */
const asMethods = (s) => s.replace(/export (async )?function (\w+)\(this: ModelStage(?:, )?/g, (_, a, n) => `private ${a ?? ""}${n}(`);
