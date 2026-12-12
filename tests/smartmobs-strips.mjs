// 🧠 SMARTMOBS: six scenes as picture strips, seen from above, from the real brain in the small test world (no browser). It is for looking.
//   node tests/smartmobs-strips.mjs <folder>
import "./lib/node-ts.mjs";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { Sim } from "./lib/smart-sim.mjs";
const F = await import(new URL("../src/features/creatures/smart/field.ts", import.meta.url).href);
const sharp = createRequire(import.meta.url)("sharp"), OUT = process.argv[2] ?? "smartmobs-strips"; mkdirSync(OUT, { recursive: true });
const CALM = { hunger: 0.05, thirst: 0, tired: 0 }, HUNGRY = { hunger: 0.65, thirst: 0, tired: 0 }, STARVED = { hunger: 0.95, thirst: 0, tired: 0 };
const LAKE = { ground: (x) => (x > 20 ? -Math.min(5, (x - 20) * 0.5) - 0.5 : 0), water: (x) => (x > 20 ? -0.1 : null), nearestWater: (x, z, d = 1) => [Math.max(x, 20.5 + d * 2), z] };
const tree = (tx, tz) => (x, z) => (Math.hypot(x - tx, z - tz) < 1 ? "tree" : null);
const scenes = {
  "1-fed-and-hungry": ["A fed T-rex lets the cow be; once hungry it runs it toward the water", LAKE, [8, 4, 20], [1, 2.5, 3.5, 5, 8], (s) => { const r = s.add("trex", -2, 16, { heading: 2.6, needs: CALM }); s.add("cow", 6, 5); return [r, (t) => { if (t > 1.2 && !r.fed) { r.fed = 1; s.mob(r).needs.hunger = 0.95; } }]; }],
  "2-herd-rings-its-young": ["The mammoths ring their calf against a T-rex", {}, [0, 5, 24], [1, 3, 5, 8, 12], (s) => { s.harmless = true; let a; for (let i = 0; i < 5; i++) a = s.add("mammoth", i * 5 - 10, (i % 2) * 5, { needs: CALM }); s.add("mammoth_calf", 0, 9, { young: true, r: 1.2, needs: CALM }); const r = s.add("trex", 0, 60, { heading: Math.PI, needs: CALM }); return [a, (t) => { if (t > 2 && !r.in) { r.in = 1; r.z = 28; s.mob(r).needs.hunger = 0.6; } }]; }],
  "3-croc-at-the-water": ["The croc lies still in the water until a cow comes to drink", LAKE, [16, 0, 14], [2, 9, 10.5, 11.5, 13], (s) => { const c = s.add("croc", 24, 0, { heading: -1.57, needs: HUNGRY }); s.add("cow", 4, 1, { needs: { hunger: 0, thirst: 0.95, tired: 0 } }); return [c]; }],
  "4-pack-takes-turns": ["The wolves ring a cow and go in one at a time", {}, [3, 8, 12], [1, 4, 7, 10, 16], (s) => { let w; for (let i = 0; i < 4; i++) w = s.add("wolf", i * 2, -2, { needs: STARVED }); s.add("cow", 3, 10, { still: true, r: 1.4 }); return [w]; }],
  "5-waits-for-scraps": ["A theropod follows the T-rex's hunt and waits for what it leaves", {}, [-2, 8, 22], [2, 5, 10, 18, 30], (s) => { s.add("trex", 0, 0, { needs: STARVED }); s.add("cow", 0, 19, { still: true }); return [s.add("theropod", -14, -10, { heading: 0.6, needs: { hunger: 0.4, thirst: 0, tired: 0 } })]; }],
  "6-hides-behind-a-tree": ["The villager keeps the tree between it and the T-rex", { cover: tree(-8, 0) }, [0, 0, 17], [0.3, 1, 2, 4, 7], (s) => { const v = s.add("villager", 0, 0); s.add("trex", 14, 0, { heading: -1.57, still: true, busy: "x" }); return [v]; }],
};
const COL = { trex: "#c8553d", theropod: "#e08e45", mammoth: "#8d6e63", wolf: "#9aa0a6", croc: "#5a8f4a", villager: "#b98cff", cow: "#4a3b2f" }, P = 300, esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const wrap = (t, n) => { const out = [""]; for (const w of t.split(" ")) { if ((out.at(-1) + " " + w).length > n) out.push(w); else out[out.length - 1] = `${out.at(-1)} ${w}`.trim(); } return out.slice(0, 3); };
for (const [name, [title, land, [cx, cz, half], at, make]] of Object.entries(scenes)) {
  const s = new Sim(F, land), [star, each] = make(s), k = P / (half * 2), px = (x) => ((x - cx + half) * k).toFixed(1), pz = (z) => ((half - (z - cz)) * k).toFixed(1); let svg = "", n = 0;
  for (const t of at) {
    while (s.t < t) { each?.(s.t); s.step(0.1); }
    let g = `<rect width="${P}" height="${P}" fill="#6fa055"/>`;
    for (let x = -half; x < half; x += half / 20) for (let z = -half; z < half; z += half / 20) { const X = cx + x + half / 40, Z = cz + z + half / 40, w = s.land.water(X, Z), c = land.cover?.(X, Z), q = (half / 20) * k + 0.6; if (w !== null || c) g += `<rect x="${((x + half) * k).toFixed(1)}" y="${((half - z) * k - q + 0.6).toFixed(1)}" width="${q.toFixed(1)}" height="${q.toFixed(1)}" fill="${c ? "#2f5d2c" : "#3f76b8"}"/>`; }
    const m = s.mob(star);
    if (m) { const far = s.f.sightOf(m), a = Math.min(s.f.fovOf(m), 3.1), pt = (q) => `${px(star.x + Math.sin(star.heading + q) * far)} ${pz(star.z + Math.cos(star.heading + q) * far)}`; g += `<path d="M${px(star.x)} ${pz(star.z)} L${pt(-a)} A${far * k} ${far * k} 0 ${a > 1.57 ? 1 : 0} 1 ${pt(a)} Z" fill="#ffd479" opacity=".22"/>`; }
    for (const b of s.list) { const r = Math.max(5, b.r * k), kind = /calf/.test(b.name) ? "mammoth" : b.kind; g += `<g transform="translate(${px(b.x)} ${pz(b.z)}) rotate(${((b.heading * 180) / Math.PI).toFixed(0)})" opacity="${b.dead ? 0.45 : 1}"><rect x="${-r * 0.6}" y="${-r}" width="${r * 1.2}" height="${r * 2}" fill="${COL[kind] ?? "#999"}" stroke="${b === star ? "#fff" : "#1b1b1b"}" stroke-width="2"/><rect x="${-r * 0.35}" y="${-r * 1.35}" width="${r * 0.7}" height="${r * 0.6}" fill="${COL[kind] ?? "#999"}" stroke="#1b1b1b"/></g>`; }
    svg += `<g transform="translate(${n * (P + 8)} 40)"><svg width="${P}" height="${P}">${g}</svg><text x="4" y="${P + 18}" font-size="13" font-weight="700" fill="#ffd479">${t} s · ${star.kind === "trex" ? "T-rex" : star.kind}</text>${wrap(esc(star.said || "goes about its day"), 42).map((l, i) => `<text x="4" y="${P + 36 + i * 16}" font-size="13" fill="#f3f0fa">${l}</text>`).join("")}</g>`; n++;
  }
  const W = n * (P + 8) - 8, H = P + 116;
  await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" font-family="Segoe UI,Arial"><rect width="${W}" height="${H}" fill="#16121f"/><text x="4" y="26" font-size="19" font-weight="800" fill="#fff">${esc(title)}</text>${svg}</svg>`)).webp({ quality: 88 }).toFile(join(OUT, `${name}.webp`));
  console.log(name);
}
