#!/usr/bin/env node
/**
 * 💥 BLAST96 (no server): the held view's practice board as it is (PracticeBoard.ts with three, no page): an eye 5 m out
 * fires each gun's family at it, the same spot again through the hole, then the Blast; pieces fly and are bounded.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/blast96-board.mjs
 */
import { registerHooks } from "node:module";
import { checker } from "./header-lib.mjs";
/* the app's own imports leave off ".ts": add it for a relative import that has none */
registerHooks({ resolve(spec, ctx, next) { try { return next(spec, ctx); } catch (e) { if (/^\.\.?\//.test(spec) && !/\.\w+$/.test(spec)) return next(spec + ".ts", ctx); throw e; } } });
const T = await import("three");
const { PracticeBoard } = await import("../src/features/models/held/PracticeBoard.ts");

const { check, done } = checker();
const eye = new T.PerspectiveCamera(70, 1, 0.05, 200);
eye.position.set(0, 0, 5); eye.lookAt(0, 0, 0); eye.updateMatrixWorld(true);
const fresh = () => { const b = new PracticeBoard(); b.reset(); b.root.updateMatrixWorld(true); return b; };
const GUN = { olympia: "astra96_gun_olympia_laurel", "1911": "astra96_gun_1911_onyx", mp5: "astra96_gun_mp5", ak: "astra96_gun_ak74u", awm: "awm", deagle: "deagle" };
const one = {};
for (const [k, n] of Object.entries(GUN)) { const b = fresh(); b.strike(eye, n, 0, 0); one[k] = { broke: b.last, hits: b.stats.hits, through: b.stats.through, chipped: b.stats.chipped, pieces: b.debris.count }; }
console.log("  one shot at the bullseye:", JSON.stringify(one));
check("1. One shot at the bullseye: the Olympia's 9 pellets each land on their own (or fly through a hole another just made) and shred 12+ tiles; a 1911 round breaks a tile or two", one.olympia.hits + one.olympia.through === 9 && one.olympia.hits >= 7 && one.olympia.broke >= 12 && one["1911"].broke >= 1 && one["1911"].broke <= 10, JSON.stringify({ olympia: one.olympia, p1911: one["1911"] }));
check("2. Every gun's round does something different: the AWM and the Deagle break more than the MP5", one.awm.broke >= one.mp5.broke && one.deagle.broke >= one.mp5.broke && one.mp5.broke >= 1, JSON.stringify({ awm: one.awm.broke, deagle: one.deagle.broke, mp5: one.mp5.broke }));
check("3. Pieces of what broke fly (in its material's colour, a few each)", one.olympia.pieces >= one.olympia.broke * 2, `${one.olympia.pieces} pieces for ${one.olympia.broke} tiles`);
{
  const b = fresh(); const start = b.remaining;
  for (let i = 0; i < 6; i++) b.strike(eye, GUN["1911"], i, 1);
  check("4. Repeat hits: the 1911 aimed at one spot goes on through the hole it made (rounds pass through gaps)", b.stats.through >= 2 && b.remaining < start, JSON.stringify({ ...b.stats, energy: undefined, remaining: b.remaining }));
}
{
  /* the steel ring holds a pellet that plaster would not */
  const b = fresh(), steel = b.materialAt(9, 0), plaster = b.materialAt(3, 0), wood = b.materialAt(11, 0);
  check("5. The rings are materials: plaster gives at a pellet, steel takes several", steel?.name === "steel" && plaster?.name === "plaster" && wood?.name === "wood" && plaster.hp < 0.55 && steel.hp > 0.55 * 1.5, `plaster ${plaster?.hp.toFixed(2)} · wood ${wood?.hp.toFixed(2)} · steel ${steel?.hp.toFixed(2)}`);
}
{
  const far = new T.PerspectiveCamera(70, 1, 0.05, 200); far.position.set(0, 0, 26); far.lookAt(0, 0, 0); far.updateMatrixWorld(true);
  const a = fresh(); a.strike(eye, GUN.olympia, 0, 1); const b = fresh(); b.strike(far, GUN.olympia, 0, 1);
  const ea = a.stats.energy.reduce((x, y) => x + y, 0) / Math.max(1, a.stats.energy.length), eb = b.stats.energy.reduce((x, y) => x + y, 0) / Math.max(1, b.stats.energy.length);
  check("6. Falloff: from 26 m the Olympia's pellets carry far less and break less than from 5 m", eb < ea * 0.4 && b.last < a.last, `5 m: ${ea.toFixed(2)} a pellet, ${a.last} broke · 26 m: ${eb.toFixed(2)}, ${b.last} broke`);
}
{
  const b = fresh(), start = b.remaining;
  b.strike(eye, GUN["1911"], 0, 0, true);
  const first = start - b.remaining;
  const near = b.materialAt(0, 0), edge = b.materialAt(12, 10);
  check("7. The Blast breaks a wide hole round the middle and falls off: the corner stays", first >= 60 && !near && !!edge, `${first} tiles of ${start}`);
  for (let i = 0; i < 12; i++) b.strike(eye, GUN["1911"], 0, 0, true);
  check("8. Pieces are bounded (the pool is 700) however many blasts", b.debris.count <= 700, `${b.debris.count} pieces, ${b.debris.thrown} thrown`);
  for (let t = 0; t < 4; t += 1 / 60) b.step(1 / 60);
  check("9. Pieces fall to the floor and go within a few seconds", b.debris.count === 0, `${b.debris.count} left`);
  b.reset();
  check("10. Reset: every tile back, no damage, no pieces", b.remaining === start && b.debris.count === 0 && b.stats.broke === 0);
  b.dispose();
}
process.exit(done());
