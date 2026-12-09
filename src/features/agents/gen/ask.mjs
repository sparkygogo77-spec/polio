#!/usr/bin/env node
/**
 * 🎞 GENFEED: how a chat asks J's Builder to generate something. It writes only a request (what, how many, which
 * models) to `handovers/open/research/genq-<lane>.json`; it never sees or needs a key. J's Builder shows the ask in
 * the chat's pane, he presses Iterations and Run there, and the results feed into that pane.
 *
 *   node src/features/agents/gen/ask.mjs <LANE> <picture|animation|model|material> "<prompt>" [--n 4] [--model <slug>]... [--clear]
 *
 * Models (first is the default): see GEN_MODELS in genCore.ts. Pass --model more than once for a set from several
 * models (their samples are spread across them). --clear empties the chat's asks.
 *
 * 🧱 FALPATINA: `material` asks fal's PATINA for a seamless tiling material (colour, bumps, roughness, shine, height:
 * five maps, about 8¢ a set), e.g. `ask.mjs MYLANE material "mossy cobblestone" --n 2`. It runs on J's fal key.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const args = process.argv.slice(2);
const flag = (name) => args.flatMap((a, i) => (a === `--${name}` ? [args[i + 1]] : [])).filter(Boolean);
const plain = args.filter((a, i) => !a.startsWith("--") && !(i > 0 && args[i - 1].startsWith("--") && args[i - 1] !== "--clear"));
const [lane, kind, prompt] = plain;

function root() {
  for (let d = resolve(process.cwd()); ; d = dirname(d)) {
    if (existsSync(join(d, "handovers", "lanes.json"))) return d;
    if (dirname(d) === d) return null;
  }
}

if (!lane || !/^[A-Za-z0-9_-]{1,40}$/.test(lane)) { console.error("Usage: ask.mjs <LANE> <picture|animation|model|material> \"<prompt>\" [--n 4] [--model slug] [--clear]"); process.exit(2); }
const top = root();
if (!top) { console.error("No handovers/lanes.json above this folder: run it from your work-* checkout."); process.exit(2); }
const file = join(top, "handovers", "open", "research", `genq-${lane.toLowerCase()}.json`);
mkdirSync(dirname(file), { recursive: true });
let body = { version: 1, lane: lane.toUpperCase(), asks: [] };
try { body = { ...body, ...JSON.parse(readFileSync(file, "utf8")) }; } catch { /* first ask */ }
if (args.includes("--clear")) body.asks = [];
else {
  if (!["picture", "animation", "model", "material"].includes(kind) || !prompt) { console.error("Say what kind (picture, animation, model, material) and the prompt."); process.exit(2); }
  if (/r8_[A-Za-z0-9]{10,}/.test(prompt) || /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:[0-9a-f]{16,}/i.test(prompt)) { console.error("That looks like a key: a request never carries one."); process.exit(2); }
  const n = Number(flag("n")[0] ?? 4);
  const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  body.asks = [...(body.asks ?? []), { id, kind, prompt: prompt.slice(0, 1500), models: flag("model"), n: Number.isFinite(n) ? n : 4, at: Date.now() }].slice(-20);
  console.log(`Asked (${id}): ${kind} · ${prompt.slice(0, 80)}. It shows in your pane in J's Builder; he queues and runs it there.`);
}
body.updatedAt = Date.now();
writeFileSync(`${file}.tmp`, JSON.stringify(body, null, 1));
renameSync(`${file}.tmp`, file);
