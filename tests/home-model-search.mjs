#!/usr/bin/env node
/**
 * 🏠 Home's Models search: the name itself first, then its words together in a name, then apart in a name, then only a
 * round or lane; each group keeps its order. The search is read out of the source, as the pane brings the whole site
 * with it. No server, no browser.
 *
 *   node tests/home-model-search.mjs
 *
 * Covers: src/features/home/ModelsPane.tsx
 */
import { readFileSync } from "node:fs";
import ts from "typescript";

const src = readFileSync(new URL("../src/features/home/ModelsPane.tsx", import.meta.url), "utf8");
const from = src.indexOf("/** `term` from the start of a word"), to = src.indexOf("/** His score for a take");
if (from < 0 || to < from) throw new Error("The search is not where it was in ModelsPane.tsx");
const js = ts.transpileModule(src.slice(from, to).replace("export function", "function"), { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
const searchModels = new Function(`${js}\nreturn searchModels;`)();

let bad = 0;
const m = (id, names, ids = []) => ({ id, names, ids });
const check = (name, list, query, want) => {
  const got = searchModels(list, query).map((x) => x.id).join(", "), ok = got === want.join(", ");
  if (!ok) bad++;
  console.log(`${ok ? "  ok  " : " FAIL "} ${name}${ok ? "" : ` - got ${got || "nothing"}; want ${want.join(", ") || "nothing"}`}`);
};

const guns = [m("id-new", ["scope.glb"], ["an-94-r9"]), m("apart", ["94_rail_an.glb"]), m("words1", ["neon_gun_an94_v2.glb"]), m("id-old", ["mag.glb"], ["x", "an-94"]), m("name1", ["AN-94.glb"]), m("miss", ["titan-941.glb"], ["titan-94"]), m("words2", ["an_94 v1"]), m("name2", ["file.glb", "AN 94"])];
check("1. A model named AN-94 is over a newer one with it only in its round", [guns[0], guns[4]], "an-94", ["name1", "id-new"]);
check("2. an 94: four groups, each in its order", guns, "an 94", ["name1", "name2", "words1", "words2", "apart", "id-new", "id-old"]);

const dots = [m("id", ["scope.glb"], ["red dot-r3"]), m("apart1", ["Dot sight, red"]), m("miss", ["Dot, tapered"]), m("half", ["Red scope"]), m("words", ["Big red dot sight"]), m("apart2", ["Dot red"]), m("name", ["Red-Dot.glb"])];
check("3. red dot: found with its words apart, and over a round's only", dots, "red dot", ["name", "words", "apart1", "apart2", "id"]);
check("3b. The words in the other order", dots, "dot red", ["apart2", "apart1", "words", "name"]);
check("3c. The search as typed is still found inside a longer word", [m("miss", ["Dot, tapered"]), m("piece", ["tapered dot"])], "red dot", ["piece"]);
check("4. One word: the name, a word of it, a piece of it, the lane", [m("id", ["x"], ["dragon-1"]), m("piece", ["snapdragon"]), m("word", ["red dragon"]), m("name", ["Dragon.glb"])], "dragon", ["name", "word", "piece", "id"]);
check("5. An empty search keeps all of them in order", guns, "  ", guns.map((x) => x.id));
check("6. Only marks: those with the mark, not everything", [m("a", ["a-b"]), m("b", ["b"])], "-", ["a"]);
console.log(bad ? `\n${bad} failed` : "\nAll passed");
process.exit(bad ? 1 : 0);
