#!/usr/bin/env node
/**
 * 💎 LIGHTLAB: the rules behind the light workshop and its blocks, without a browser.
 *   node tests/lightlab.mjs
 * Blocks: every take draws, in 16 or 32 dots, with a height, and no two takes of a block are the same shape; lava's last
 * picture leads into its first. Pack: the maps are where labPBR wants them. Steps: the light goes down a step only when the
 * card is the slow one. Sun: the workshop turns it round the world. Stage: no lava is open underneath.
 */
import { registerHooks } from "node:module";
import { readFileSync } from "node:fs";
import { checker } from "./header-lib.mjs";
registerHooks({ resolve(s, c, next) { if (/^\.\.?\//.test(s) && !/\.\w+$/.test(s)) { try { return next(`${s}.ts`, c); } catch { /* as it was */ } } return next(s, c); } });
const { check, done } = checker();
const { KIT, LAVA_FRAMES, pixelsOf } = await import("../src/features/models/light/kit/kit.ts");
const { maps, pack, cube } = await import("../scripts/lightlab-pack.mjs");
const { Governor } = await import("../src/features/models/light/store.ts");
const { SKYSET, daylight } = await import("../src/features/models/engine/daylight.ts");

const far = (a, b) => { const n = 32, s = (p, i) => p.height[Math.floor(((i / n) | 0) * p.n / n) * p.n + Math.floor((i % n) * p.n / n)]; let d = 0; for (let i = 0; i < n * n; i++) d += Math.abs(s(a, i) - s(b, i)); return d / (n * n); };
check("Every block he named is here, four takes each", ["diamond_block", "iron_block", "gold_block", "nether_bricks", "polished_blackstone", "polished_deepslate", "quartz_block", "smooth_quartz", "quartz_bricks", "chiseled_quartz_block", "quartz_pillar", "lava_still"].every((id) => KIT.find((b) => b.id === id)?.takes.length >= 4));
const bad = [], same = [];
for (const b of KIT) { const p = b.takes.map((t) => pixelsOf(b.id, t.id)); p.forEach((x, i) => { if (![16, 32].includes(x.n) || [...x.colour, ...x.height, ...x.rough].some((v) => !Number.isFinite(v) || v < 0 || v > 1)) bad.push(`${b.id} ${i}`); }); for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) if (far(p[i], p[j]) < 0.02) same.push(`${b.id} ${"ABCD"[i]}${"ABCD"[j]} ${far(p[i], p[j]).toFixed(3)}`); }
check("Every dot is a number from 0 to 1, at 16 or 32 dots", !bad.length, bad.join(", ")); check("No two takes of a block have the same shape", !same.length, same.join(", "));
const L = (t, f) => pixelsOf("lava_still", t, f % LAVA_FRAMES), step = (t, a, b) => { const p = L(t, a), q = L(t, b); let d = 0; for (let i = 0; i < p.glow.length; i++) d += Math.abs(p.glow[i] - q.glow[i]); return d / p.glow.length; };
check("Lava moves, and its loop closes without a jump", ["A", "B", "C", "D"].every((t) => step(t, 0, 6) > 0.02 && step(t, LAVA_FRAMES - 1, 0) < 2 * step(t, 5, 6) + 0.03), ["A", "B", "C", "D"].map((t) => `${step(t, 0, 6).toFixed(3)}/${step(t, LAVA_FRAMES - 1, 0).toFixed(3)}/${step(t, 5, 6).toFixed(3)}`).join(" "));

const g = maps("gold_block", "B"), v = maps("lava_still", "B"), q = maps("quartz_block", "A");
check("Pack: gold says gold, lava glows, quartz does not, heights are in the bumps", [...g.s_].filter((_, i) => i % 4 === 1).includes(231) && [...v.s_].some((x, i) => i % 4 === 3 && x > 150 && x < 255) && [...q.s_].every((x, i) => i % 4 !== 3 || x === 255) && new Set([...g.n_].filter((_, i) => i % 4 === 3)).size > 1);
const z = pack(() => "A", "test"), names = z.toString("latin1");
check("Pack: every block with its two maps, and a 26.3 header", ["diamond_block", "quartz_block_side", "quartz_block_top", "quartz_block_bottom", "lava_flow", "quartz_pillar_top"].every((n) => names.includes(`block/${n}.png`) && names.includes(`block/${n}_n.png`) && names.includes(`block/${n}_s.png`)) && z.readUInt32LE(0) === 0x04034b50);
check("A block as a model file", cube("quartz_pillar", "C").readUInt32LE(0) === 0x46546c67);

const run = (ms, gpu, s) => { const o = new Governor(); for (let t = 0; t < s * 1000; t += ms) o.step(ms, gpu, t); return o.tier; };
check("Steps: 60 frames stays Best; a slow card goes down; a slow page with an idle card does not", run(16.7, 6, 5) === "best" && run(26, 24, 2.5) === "half" && run(40, 35, 8) === "light" && run(30, 5, 8) === "best", [run(16.7, 6, 5), run(26, 24, 2.5), run(40, 35, 8), run(30, 5, 8)].join(" "));
const a = daylight(10.5); SKYSET.turn = 90; SKYSET.sky = 0.5; const b = daylight(10.5); SKYSET.turn = 0; SKYSET.sky = 1;
check("Sun: turned a quarter, as high as before, the sky at half", Math.abs(a.dir[1] - b.dir[1]) < 1e-9 && Math.abs(a.dir[0] * b.dir[0] + a.dir[2] * b.dir[2]) < 1e-9 && Math.abs(b.top[2] - a.top[2] / 2) < 1e-9);
const gal = readFileSync(new URL("../src/features/models/light/gallery.ts", import.meta.url), "utf8"); check("Stage: a footing lies under the lava", /put\(x, -1, z, "polished_blackstone", "A"\)/.test(gal));
process.exit(done());
