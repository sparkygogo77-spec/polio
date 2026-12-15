#!/usr/bin/env node
/**
 * 💍 ITEMFIX (J, 15 Dec 2026: "it thinks my gold blcok is nesting, and my rings are for some reason letting villagers be
 * because they ate? they should only be items"): the plain rules, no browser.
 *
 *   node tests/itemfix.mjs
 *
 * 1. Every model of J's library is told right: rings, lanterns and guns are items, the light lab's blocks are blocks, the
 *    creatures are neither (the list below is his library on 15 Dec; LANTERNS=<folder> reads the disk as well).
 * 5. A block model is solid to the play layer, like a placed block.
 * 6. The smith's blow: from the raised hammer it falls faster and faster, lands at the hit (0), bounces a little, is lifted
 *    slowly back up; three a piece, no jump, raised at both ends (so his arm comes in and goes out with it up).
 */
import fs from "node:fs";
import path from "node:path";
import { checker } from "./header-lib.mjs";

globalThis.self = globalThis;
const { check, done } = checker();
const B = await import("../src/features/creatures/behave.ts");
const I = await import("../src/features/models/anvil/items.ts");
const F = await import("../src/features/models/anvil/forgeRules.ts");
const { BlockEdits } = await import("../src/features/play/blocks.ts");
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const url = (p) => H + encodeURIComponent(p);

/* 1 */
const items = ["ringten/ringten_photo", "ringten/ringten_big", "ringten/ringten_core", "ringten/ringten_deep", "ringten/ringten_split", "rings/ring_cage", "rings/ring_fork",
  "gun1911/gun1911_A", "gun1911b/gun1911b_B", "gundepth/gr_deagle_2_A", "arsenal/arsenal_an94_1_1", "blockset/blockset_A_an94", "blockset/blockset_C_glove"];
const blocks = ["chiseled_deepslate", "chiseled_polished_blackstone", "chiseled_quartz_block", "deepslate_bricks", "deepslate_tiles", "diamond_block", "gold_block", "iron_block", "lava_still", "nether_bricks",
  "polished_blackstone", "polished_blackstone_bricks", "polished_deepslate", "quartz_block", "quartz_bricks", "quartz_pillar", "smooth_quartz"].map((b) => `textures/lightlab/models/${b}_A`);
const beasts = ["_duels/duel_croc_wolf", "batman-creature/nightbat_r1_tF", "bigfoot/bigfoot_film_r1", "bluevillager/bluevillager_armorer", "carriage/carriage_horse", "cities/carriage_dray", "croc/croc_a100",
  "cthulhu/cthulhu_r1_A", "godzilla/godzilla_d02_t1", "kraken/kraken_a100", "lizardman/lizardman_r1_tC", "mammoth/mammoth_r1_t1", "orangutan/orangutan_t1_baby", "shark/megalodon_a100",
  "spidercrab/crab2_spidercrab", "theropods/rn_theropod_2_A", "titanoboa/titanoboa_r1_t1", "trex/trex_r1_t1", "wasp/wasp_r1_t1_s4", "wolf/wolf_r1", "zombie/zombie_A", "mobten/mobten_A", "villageten/villageten_smith"];
const lib = process.env.LANTERNS;
if (lib && fs.existsSync(path.join(lib, "creatures"))) {
  for (const d of fs.readdirSync(path.join(lib, "creatures"))) {
    let files = []; try { files = fs.readdirSync(path.join(lib, "creatures", d)).filter((f) => /\.glb$/.test(f) && !/baked/.test(f)); } catch { continue; }
    for (const f of files) { const p = `${d}/${f.replace(/\.glb$/, "")}`; if (!items.includes(p) && !beasts.includes(p)) (/^(rings?|ringten|gun|gundepth|arsenal|blockset|gun1911b?)$/.test(d) ? items : beasts).push(p); }
  }
}
const named = (p) => [p.split("/").pop(), url(`${p.startsWith("textures") ? "" : "creatures/"}${p}.glb`)];
const wrong = [
  ...items.filter((p) => { const [n, u] = named(p); return I.itemKind(n, u) === null || !I.onAnvil(n, u); }).map((p) => `${p} (not an item)`),
  ...blocks.filter((p) => { const [n, u] = named(p); return B.thingOf(n, u) !== "block" || I.onAnvil(n, u) || I.itemKind(n, u) !== null || !B.isItem(n, u); }).map((p) => `${p} (not a block)`),
  ...beasts.filter((p) => { const [n, u] = named(p); return B.thingOf(n, u) !== null || B.isItem(n, u); }).map((p) => `${p} (taken for a thing)`),
];
check("1. Rings and guns are items, every light-lab block is a block, every creature is neither", wrong.length === 0, wrong.length ? wrong.join(", ") : `${items.length} items, ${blocks.length} blocks, ${beasts.length} creatures`);
check("1b. What the sandbox showed J: 'Ringten' and 'gold block A' are things, by their name alone too",
  B.thingOf("Ringten") === "item" && B.thingOf("gold block A") === "block" && B.thingOf("Ringten", url("creatures/ringten/ringten_photo.glb")) === "item" && B.isBlock("gold block A", url("textures/lightlab/models/gold_block_A.glb")));
check("1c. No false things: words that only contain one (string, spring, kitten, blocky) stay creatures",
  ["string_worm", "spring_hare", "kitten", "blocky_bear", "ringtail_lemur", "Gundam"].every((n) => B.thingOf(n) === null), ["string_worm", "spring_hare", "kitten", "blocky_bear", "ringtail_lemur", "Gundam"].filter((n) => B.thingOf(n) !== null).join(", "));

/* 5 */
const e = new BlockEdits();
e.setModels([[3, 64, -2]]);
const base = { solid: () => false };
check("5. A block model fills its cell: solid to stand on and in your way, gone when it goes",
  e.solid(base, 3, 64, -2) && !e.solid(base, 3, 65, -2) && e.blocks(3.5, 64, -1.5) && !e.blocks(6.5, 64, -1.5) && (e.setModels([]), !e.solid(base, 3, 64, -2)));

/* 6 */
const n = 3000, hs = Array.from({ length: n + 1 }, (_, i) => F.hammerAt(i / n));
let jump = 0; for (let i = 1; i <= n; i++) jump = Math.max(jump, Math.abs(hs[i] - hs[i - 1]));
let blows = 0; for (let i = 1; i <= n; i++) blows += F.blows((i - 1) / n, i / n);
const cyc = (p) => F.hammerAt(p / F.STRIKES);
const fastest = (() => { let best = 0, at = 0; for (let i = 1; i < 999; i++) { const p = i / 1000, s = -(cyc(p + 1e-4) - cyc(p - 1e-4)); if (s > best) { best = s; at = p; } } return at; })();
const slope = (a, b) => Array.from({ length: Math.round((b - a) / 0.01) }, (_, i) => (cyc(a + (i + 1) * 0.01) - cyc(a + i * 0.01)) / 0.01);
const upFast = Math.max(...slope(0.46, 0.99)), downFast = -Math.min(...slope(0, F.HIT_AT - 0.01));
check("6. The blow lands: down fast, on the work at the hit, a small bounce, up slow, three a piece, raised at both ends, never a jump",
  blows === 3 && Math.abs(cyc(F.HIT_AT)) < 1e-9 && Math.abs(fastest - F.HIT_AT) < 0.02 && downFast > upFast * 1.6 && Math.max(...Array.from({ length: 14 }, (_, i) => cyc(F.HIT_AT + i * 0.01))) <= 0.13 && jump < 0.02 && hs[0] === 1 && Math.abs(hs[n] - 1) < 1e-6,
  JSON.stringify({ blows, fastest, upFast: +upFast.toFixed(2), downFast: +downFast.toFixed(2), jump: +jump.toFixed(4) }));
check("6b. The old test's count still holds: three blows, at any frame rate", [0.013, 0.05, 0.11].every((dk) => { let b = 0, was = 0; for (let k = 0; k <= 1.0001; k += dk) { b += F.blows(was, k); was = k; } b += F.blows(was, 1); return b === 3; }));

done();
