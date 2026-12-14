#!/usr/bin/env node
/**
 * 🌋 GODWALK, part two (J, 13 Dec 2026: "through every type of biome", "flatten things smaller than godzillas fit", "send
 * blocksflying depending on the momentum they hit things"). No page: the land, the crush list and the flying blocks.
 *
 *   node tests/godwalk2.mjs
 *
 * Covers: src/features/creatures/godwalk/land.ts, src/features/creatures/godwalk/crush.ts, src/features/creatures/godwalk/debris.ts
 */
import "./lib/node-ts.mjs";
import { checker } from "./header-lib.mjs";
const { check, done } = checker();
const at = (p) => import(new URL(`../src/features/${p}`, import.meta.url).href);
const L = await at("creatures/godwalk/land.ts"), C = await at("creatures/godwalk/crush.ts"), D = await at("creatures/godwalk/debris.ts"), P = await at("creatures/place.ts");
const t0 = performance.now(), f = L.walkPlace(), p = new P.Place(f, f.cells), ms = performance.now() - t0;
const has = (n, re) => { const [x, z] = L.middle(n); let c = 0; for (let a = -20; a <= 20; a++) for (let b = -20; b <= 20; b++) for (let j = 0; j < p.h; j++) if (re.test(p.name(Math.floor(x) + a + p.ox, j, Math.floor(z) + b + p.oz))) c++; return c; };
const want = { forest: /oak_log/, "birch forest": /birch_log/, jungle: /jungle_log/, "bamboo jungle": /bamboo/, savanna: /acacia_log/, desert: /sand$/, taiga: /spruce_log/, "snowy land": /snow_block/, village: /oak_door/, river: /water/, "warm sea": /coral/, swamp: /mud/, mountains: /stone/ };
const missing = Object.entries(want).filter(([n, re]) => !has(L.SQUARES.findIndex((s) => s.name === n), re)).map(([n]) => n);
check("1. the land has all sixteen squares, each with its own blocks", !missing.length && L.SQUARES.length === 16, `${missing.join() || "all there"} · made in ${ms.toFixed(0)} ms`);
let jump = 0; for (let n = 1; n < 16; n++) { const [a, b] = L.middle(n - 1), [c, d] = L.middle(n); for (let k = 0, was = null; k <= 48; k++) { const g = p.groundAt(a + ((c - a) * k) / 48, b + ((d - b) * k) / 48); if (was !== null && n < 15) jump = Math.max(jump, Math.abs(g - was)); was = g; } }
check("2. no cliff on his way from square to square", jump <= 4, `highest step ${jump}`);
const m = (id, h, l, w) => ({ id, name: id, dims: { h, l, w } }), list = C.crushList([m("cow", 1.4, 1.6, 0.9), m("villager", 1.95, 0.6, 0.6), m("trex", 6, 12, 3), m("spider", 0.9, 1.4, 1.4), m("wolf", 0.85, 1.2, 0.6), m("godzilla", 50, 90, 20)], { h: 50, l: 90, w: 20 });
check("3. under his foot fit the cow, the villager, the spider and the wolf, not the T-rex; each has its way", list.map((x) => x.id).sort().join() === "cow,spider,villager,wolf" && new Set(list.map((x) => x.way)).size === 4, list.map((x) => `${x.name}: ${x.says}`).join(" · "));
const bad = Object.keys(C.WAYS).filter((w) => { const a = C.crushPose(w, 0), z = C.crushPose(w, 9); return Math.abs(a.h - 1) > 0.01 || Math.abs(a.w - 1) > 0.01 || z.h > 0.2 || z.w < 1.3 || !z.done; });
check("4. every way starts as the mob stands and ends flat and spread", !bad.length, bad.join());
const fly = (v) => { const d = new D.Debris(); const k = D.launch(v, 500); d.add(0, 3, 0, k, k * 0.5, 0, 0); for (let i = 0; i < 300; i++) d.step(1 / 60, () => 0); return d.x[0]; };
check("5. the harder the hit the further a block flies, and it comes to rest on the ground", fly(12) > fly(5) * 1.8 && fly(5) > 2, `${fly(5).toFixed(1)} and ${fly(12).toFixed(1)} blocks`);
const d = new D.Debris(); for (let i = 0; i < 3000; i++) d.add(i % 50, 4, 0, 5, 5, 0, 0); const a = performance.now(); for (let i = 0; i < 600; i++) d.step(1 / 60, () => 0); const each = (performance.now() - a) / 600;
check("6. 3000 blocks broken at once: no more than the cap fly, at little cost a frame", d.n === D.MOST && each < 1, `${d.n} blocks, ${each.toFixed(3)} ms a frame`);
done();
