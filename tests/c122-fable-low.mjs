#!/usr/bin/env node
/**
 * C122 · Stage 2 (Fable 5.2 Low): what the Opus High pass missed. Pure node, no server.
 *   node tests/c122-fable-low.mjs
 * Covers: src/features/studio/scaffolding/frameMesh.ts, helper/feeds/notesRead.ts, helper/feeds/ideasLedger.ts
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let bad = 0, n = 0;
const check = (name, ok, more = "") => { n++; if (!ok) bad++; console.log(`  ${ok ? "ok " : "FAIL"} ${name}${ok || !more ? "" : `\n       ${more}`}`); };

/* 1. The code written into a made site stands alone: it may not call a Builder helper it does not import. */
{
  let mod = null, why = "";
  try { mod = await import("../src/features/studio/scaffolding/frameMesh.ts"); } catch (e) { why = e.message; }
  check("1a. frameMesh.ts loads under plain node (the build tests import it so)", !!mod, why);
  const made = mod ? [mod.FRAME_TSX, mod.meshTsx({ id: "m", label: "Cube", featureId: "f1", mesh: { glb: "data:model/gltf-binary;base64,AA==", still: null } }, "Cube")] : [];
  check("1b. a made mesh page calls no letGo (it is not in that file)", made.length === 2 && made.every((s) => typeof s === "string" && !/\bletGo\b/.test(s)));
  const mesh = made[1] ?? "";
  check("1c. it still gives its 3D picture back, on each way out", (mesh.match(/renderer\.forceContextLoss\(\)/g) ?? []).length >= 3 && (mesh.match(/renderer\.dispose\(\)/g) ?? []).length >= 3);
  /* Every `@/` or relative name a made page imports must be a package, never Builder code. */
  const imports = [...mesh.matchAll(/(?:from|import\()\s*["']([^"']+)["']/g)].map((m) => m[1]);
  check("1d. a made mesh page imports only packages", imports.length > 0 && imports.every((s) => !/^[.@/]/.test(s) || s.startsWith("@types/")), imports.join(", "));
}

/* 2. Any source file that calls letGo( in real code imports it. */
{
  const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : /\.tsx?$/.test(f) ? [p] : []; });
  const loose = walk(join(ROOT, "src")).filter((p) => { const s = readFileSync(p, "utf8"); return /(?<![.\w])letGo\(\s*\w*[rR]enderer\b/.test(s) && !/import\s*\{[^}]*\bletGo\b[^}]*\}\s*from/.test(s) && !/function letGo\b/.test(s); });
  check("2. every file that lets a renderer go imports letGo", loose.length === 0, loose.map((p) => p.slice(ROOT.length)).join(", "));
}

/* 3. Answers written as bare words under the note's time, and ones under `reply`, are answers. */
{
  const { answersOf, bestAnswers } = await import("../helper/feeds/notesRead.ts");
  const { ideasOf } = await import("../helper/feeds/ideasLedger.ts");
  const A = "2026-12-23T18:23:53.899Z", B = "2026-12-22T05:02:46.349Z", C = "2026-12-23T19:12:56.478Z", D = "2026-12-23T19:00:00.000Z";
  const body = {
    notes: [{ n: 7, at: "2026-12-20T00:00:00.000Z", kind: "note", answer: "first", chats: [], done: true }],
    [A]: "Fixed in lanes.json: relabeled the drafts.",
    [B]: { at: "2026-12-22T05:16:15.647Z", by: "Neon C106", reply: "Logged bug: sandbox slam action not triggering." },
    [D]: "   ",
    about: "not an answer", updated: "2026-12-23T19:00:00.000Z",
  };
  const got = answersOf(body), at = (t) => got.find((a) => a.at === t);
  check("3a. bare words under a note's time are its answer", at(A)?.words.startsWith("Fixed in lanes.json") === true && at(A)?.done === false);
  check("3b. an answer under `reply` is read, filed under the note's time", at(B)?.words.startsWith("Logged bug") === true);
  check("3c. empty words and the file's own fields are not answers", got.length === 3 && !at(D), JSON.stringify(got.map((a) => a.at)));
  check("3d. loose answers get the next free numbers, in the order given", at(B)?.n === 8 && at(A)?.n === 9, `${at(B)?.n} ${at(A)?.n}`);
  const presses = [A, B, C].map((t) => ({ at: t, kind: "note", text: `note ${t}` }));
  const led = ideasOf(presses, bestAnswers(got), null);
  check("3e. the ledger counts them answered, and only the one nobody answered as lost", led.counts.lost === 1 && led.counts.open === 2 && led.ideas.find((i) => i.state === "lost")?.at === C, JSON.stringify(led.counts));
}

console.log(bad ? `\n${bad} of ${n} checks FAILED` : `\n${n} checks passed`);
process.exit(bad ? 1 : 0);
