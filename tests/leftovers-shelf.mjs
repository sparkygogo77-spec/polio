/**
 * 🧺 LEFTOVERS item 2 (🗂 SHELF's "Not done"):
 *   1. suggested tags read the coordinator's history too: the Helper finds J's repeated phrases in console-presses.json
 *      (`tagWordsOfPresses`) and hands only those phrases to the Builder (`tagWords` on the lanes read), never the notes;
 *   2. a model with no place word still gets a biome, from the animal (spider → cave, croc → swamp, crab → reef …),
 *      and a place word still wins.
 * No server: node tests/leftovers-shelf.mjs (Node 24 runs the .ts rules directly).
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const R = await import("../src/features/verdict/verdictRules.ts");
const { readLanes } = await import("../helper/server/lanes.ts");
let fail = 0;
const check = (name, ok, info = "") => { console.log(`${ok ? "PASS" : "FAIL"} ${name}${ok ? "" : ` ${info}`}`); if (!ok) fail++; };

/* 1. the phrases from presses */
const presses = [
  { kind: "verdict", text: "Bad attempt: A. the legs are too thin, thicker legs please" },
  { kind: "verdict", text: "Try again: B. thicker legs and a darker shell" },
  { kind: "note", target: "x", text: "darker shell on all of them" },
  { kind: "merge", text: "thicker legs darker shell" },
  { kind: "tweak", text: "Tweak C: smoother walk cycle" },
  { kind: "say", text: "[Sandbox] crab4 (creatures/spidercrab/crab4.glb): thicker legs, darker shell" },
  { kind: "note", text: "Pick: L1. pick the fastest one" },
  { kind: "note", text: "Pick: L2. pick the fastest one again" },
  { kind: "note", text: "Pick: L3. the fastest one" },
];
const words = R.tagWordsOfPresses(presses);
check("1a. phrases J repeated across presses are found", words.includes("thicker legs") && words.includes("darker shell"), JSON.stringify(words));
check("1b. a merge press (not J's note) is not read", R.notesOfPresses(presses).length === 8);
check("1h. one word or a system word (pick, one) is never a tag", !words.some((w) => !w.includes(" ") || /bpickb/.test(w)), JSON.stringify(words));
check("1c. the press lead-in (Bad attempt: A.) is not a phrase", !words.some((w) => /attempt|again/.test(w)), JSON.stringify(words));
const ideas = R.suggestTags([], [], 9, words).map((t) => t.name);
check("1d. the Helper's phrases come back as tag ideas with no notes in this browser", ideas.includes("Thicker legs"), JSON.stringify(ideas));

/* 1e. the Helper's lanes read carries them (and no raw notes) */
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "leftovers-shelf-"));
fs.writeFileSync(path.join(dir, "lanes.json"), JSON.stringify({ coordinators: [] }));
fs.writeFileSync(path.join(dir, "console-presses.json"), JSON.stringify(presses));
const read = readLanes({ file: path.join(dir, "lanes.json"), beats: path.join(dir, "beats") });
check("1e. the lanes read hands tagWords to the Builder", Array.isArray(read.tagWords) && read.tagWords.includes("thicker legs"), JSON.stringify(read.tagWords));
check("1f. …and never the notes themselves", !JSON.stringify(read).includes("too thin"));
fs.rmSync(dir, { recursive: true, force: true });

/* 1g. J's real presses file, if this PC has it: it reads without throwing and gives at most 12 phrases. */
const real = path.resolve(import.meta.dirname, "../../handovers/console-presses.json");
if (fs.existsSync(real)) { const w = R.tagWordsOfPresses(JSON.parse(fs.readFileSync(real, "utf8"))); check("1g. J's real presses read (≤ 12 phrases)", w.length <= 12, String(w.length)); console.log("     ", w.join(" · ")); }

/* 2. biome from the animal */
const cases = [["creatures/spider/orb/spider_orb.glb", "cave"], ["Croc (Purussaurus)", "swamp"], ["titanoboa threat_rear", "swamp"], ["Spider crab", "reef"], ["orangutan_walk", "forest"], ["Mammoth", "steppe"], ["Shark", "deep ocean"], ["desert spider", "desert"], ["reef shark", "reef"], ["lantern ring", ""]];
for (const [w, b] of cases) check(`2. ${w} → ${b || "(none)"}`, R.biomeOf(w) === b, R.biomeOf(w));

console.log(fail ? `\n${fail} failed` : "\nall passed");
process.exit(fail ? 1 : 0);
