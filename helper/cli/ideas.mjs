#!/usr/bin/env node
// 🧾 IDEAS: J's notes and what became of each, from the files themselves (Helper may be off). Read only.
//   node helper/cli/ideas.mjs                      the ones nobody answered, since 19 Dec 2026
//   node helper/cli/ideas.mjs open --since 2026-12-22 --limit 30
//   node helper/cli/ideas.mjs all --json
// --handovers <folder>, or POLIO_HANDOVERS; else the handovers folder beside this checkout.
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { readIdeas } from "../feeds/ideasLedger.ts";

const usage = "Usage: ideas.mjs [lost|open|done|all] [--since YYYY-MM-DD] [--limit N] [--handovers folder] [--json]";
export function run(args, env = process.env) {
  const ask = { state: "lost", since: "2026-12-19", limit: 100 };
  let handovers = env.POLIO_HANDOVERS || join(resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", ".."), "handovers"), json = false;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (["lost", "open", "done"].includes(a)) ask.state = a;
    else if (a === "all") delete ask.state;
    else if (a === "--json") json = true;
    else if (a === "--since" && /^\d{4}-\d\d-\d\d(T[\d:.]*Z?)?$/.test(args[i + 1] ?? "")) ask.since = args[++i];
    else if (a === "--limit" && Number(args[i + 1]) > 0) ask.limit = Number(args[++i]);
    else if (a === "--handovers" && args[i + 1]) handovers = args[++i];
    else throw new Error(usage);
  }
  const got = readIdeas(handovers, ask);
  if (json) return JSON.stringify(got, null, 1);
  const c = got.counts;
  return [`${c.all} notes since ${ask.since}: ${c.done} done, ${c.open} answered but open, ${c.lost} never answered${c.before ? `, ${c.before} from before answers were kept` : ""}`,
    ...got.ideas.map((i) => `- ${i.at} ${i.state}${i.why ? ` (${i.why})` : ""}${i.n ? ` #${i.n}` : ""}: ${i.words}${i.answer ? `\n    ↳ ${i.answer}` : ""}${i.picture ? `\n    picture: ${i.picture}` : ""}`)].join("\n");
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { console.log(run(process.argv.slice(2))); } catch (e) { console.error(e.message); process.exitCode = 1; }
}
