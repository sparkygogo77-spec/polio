#!/usr/bin/env node
/**
 * 💥 BLAST96 (no server): every gun's kicks, pellets and what a round or a blast does to blocks, as numbers
 * (shotPattern.ts, shred.ts and gunRules.ts run as they are).
 *
 *   node tests/blast96.mjs
 */
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
const S = await import("../src/features/play/shotPattern.ts");
const R = await import("../src/features/play/shred.ts");
const G = await import("../src/features/play/gunRules.ts");

const GUNS = { olympia: "A astra96_gun_olympia_laurel.glb", "1911": "A astra96_gun_1911_onyx.glb", mp5: "A astra96_gun_mp5.glb", mp40: "A astra96_gun_mp40.glb", ak: "A astra96_gun_ak74u.glb", awm: "A awm.glb", deagle: "A deagle.glb", m16: "A m16.glb" };
const spreadOf = (name) => { const t = S.kickTable(name).map((k) => k.strength), m = t.reduce((a, b) => a + b) / t.length; return Math.sqrt(t.reduce((a, b) => a + (b - m) ** 2, 0) / t.length) / m; };
const fam = Object.fromEntries(Object.entries(GUNS).map(([k, n]) => [k, S.gunKick(n).family]));
check("1. Each gun finds its own family (olympia shotgun, 1911, MP5, MP40, AKS-74U, AWM, Deagle, M16)", fam.olympia === "shotgun" && fam["1911"] === "1911" && fam.mp5 === "mp5" && fam.mp40 === "mp40" && fam.ak === "ak" && fam.awm === "sniper" && fam.deagle === "magnum" && fam.m16 === "m16", JSON.stringify(fam));
{
  const t = S.kickTable(GUNS.olympia), distinct = new Set(t.map((k) => k.strength.toFixed(3) + k.yaw.toFixed(3))).size;
  check("2. 48 simulated kicks a gun, dozens of them different", t.length === 48 && distinct >= 40, `${t.length} kicks, ${distinct} distinct`);
}
{
  const v = Object.fromEntries(Object.entries(GUNS).map(([k, n]) => [k, Math.round(spreadOf(n) * 1000) / 1000]));
  check("3. Accurate guns barely vary (AWM, MP5, M16 under 8%); explosive ones vary most (shotgun over AWM x3)", v.awm < 0.08 && v.mp5 < 0.08 && v.m16 < 0.08 && v.olympia > v.awm * 3 && v.olympia > v.mp5 * 3, JSON.stringify(v));
}
{
  const mean = (n) => S.kickTable(n).reduce((a, k) => a + k.strength, 0) / 48;
  check("4. A more explosive round kicks harder: shotgun and magnum over the 1911, the 1911 over the MP5", mean(GUNS.olympia) > mean(GUNS["1911"]) && mean(GUNS.deagle) > mean(GUNS["1911"]) && mean(GUNS["1911"]) > mean(GUNS.mp5), [GUNS.olympia, GUNS.deagle, GUNS["1911"], GUNS.mp5].map((n) => mean(n).toFixed(2)).join(" "));
  const ak = S.kickTable(GUNS.ak).reduce((a, k) => a + k.yaw, 0) / 48, mp40 = S.kickTable(GUNS.mp40).reduce((a, k) => a + k.yaw, 0) / 48;
  check("5. Each gun's own pull to the side: the AK to the right, the MP40 to the left", ak > 0.55 && mp40 < 0.5, `ak ${ak.toFixed(2)} mp40 ${mp40.toFixed(2)}`);
}
{
  const mean = (name) => { let p = 0, r = 0; for (let i = 0; i < 48; i++) { const c = new G.Recoil(), m = S.shotMotion(name, i); c.kick(0, m.rand, m.strength, m.shape); for (let k = 0; k < 3; k++) c.step(1 / 60); p += Math.abs(c.pitch); r += Math.abs(c.roll); } return { p: p / 48, r: r / 48 }; };
  const a = mean(GUNS.awm), b = mean(GUNS.olympia), c = mean(GUNS.mp5);
  check("6. The kick's shape reaches the recoil: over 48 shots the shotgun throws the view and the roll further than the AWM, the MP5 least", b.p > a.p && b.r > a.r * 2 && c.p < a.p, `awm pitch ${a.p.toFixed(2)} roll ${a.r.toFixed(2)} · shotgun ${b.p.toFixed(2)} ${b.r.toFixed(2)} · mp5 ${c.p.toFixed(2)} ${c.r.toFixed(2)}`);
  const plain = new G.Recoil(); plain.kick(0, () => 0.5, 1); plain.step(1 / 60);
  const same = new G.Recoil(); same.kick(0, () => 0.5, 1, undefined); same.step(1 / 60);
  check("7. A kick with no shape is the kick it was (the held view's call is unchanged)", plain.pitch === same.pitch && plain.roll === same.roll);
}
{
  const p = S.shotPattern(GUNS.olympia, 5, 0), q = S.shotPattern(GUNS.olympia, 6, 0), one = S.shotPattern(GUNS["1911"], 5, 0);
  const apart = Math.min(...p.flatMap((a, i) => p.slice(i + 1).map((b) => Math.hypot(a.x - b.x, a.y - b.y))));
  check("8. The Olympia throws 9 pellets, each its own way (none on another), a new pattern each shot; the 1911 one round down the middle", p.length === 9 && apart > 0.004 && JSON.stringify(p) !== JSON.stringify(q) && one.length === 1 && one[0].x === 0 && one[0].y === 0, `min apart ${apart.toFixed(4)} rad`);
  const near = S.energyAt(GUNS.olympia, 3), mid = S.energyAt(GUNS.olympia, 14), far = S.energyAt(GUNS.olympia, 30), awmFar = S.energyAt(GUNS.awm, 30);
  check("9. Falloff: a pellet keeps its energy close, loses most by 24 blocks; the AWM's round keeps all of it at 30", near === 0.55 && mid < near && far < near * 0.2 && awmFar === S.gunKick(GUNS.awm).energy, `pellet ${near} → ${mid.toFixed(2)} → ${far.toFixed(3)}; awm at 30 ${awmFar}`);
}
{
  const d = new R.Damage(), dirt = R.materialOf("dirt"), stone = R.materialOf("stone"), pellet = 0.55;
  const r1 = d.hit("0,0,0", dirt, pellet), r2 = d.hit("0,0,0", dirt, pellet), r3 = d.hit("0,0,0", dirt, pellet);
  check("10. Pellets add up: three on the same dirt block break it, the third goes on through with what is left", !r1.broke && !r2.broke && r3.broke && r3.left > 0 && d.get("0,0,0") === 0, `after 1 ${r1.damage} · 2 ${r2.damage} · 3 broke, left ${r3.left.toFixed(3)}`);
  const s1 = d.hit("1,0,0", stone, 1);
  check("11. Material counts: one 1911 round chips stone and leaves it standing, glass and leaves go at once", !s1.broke && d.hit("2,0,0", R.materialOf("glass"), 1).broke && d.hit("3,0,0", R.materialOf("gen_leaves"), 0.55).broke && R.materialOf("bedrock").hp === Infinity);
  const small = new R.Damage(5); for (let i = 0; i < 20; i++) small.hit(`${i},0,0`, stone, 0.1);
  check("12. Damage kept is bounded (oldest forgotten) and reset clears it", small.size === 5 && small.get("0,0,0") === 0 && small.get("19,0,0") > 0 && (small.reset(), small.size === 0));
}
{
  /* a disposable test world: a 9x9x9 cube of dirt, a stone wall in it */
  const solidSet = new Set(); for (let x = -4; x <= 4; x++) for (let y = -4; y <= 4; y++) for (let z = -4; z <= 4; z++) solidSet.add(`${x},${y},${z}`);
  const kindOf = (x) => (x === 2 ? "stone" : "dirt");
  const run = (power) => { const s = new Set(solidSet), d = new R.Damage(); s.delete("0,0,0"); const res = R.propagate([0.5, 0.5, 0.5], power, (x, y, z) => s.has(`${x},${y},${z}`), (x) => kindOf(x), d); return res; };
  const res = run(6), broke = res.filter((c) => c.broke);
  const byD = res.filter((c) => c.at[0] < 2).sort((a, b) => a.d - b.d), nearE = byD[0].energy, farE = byD.at(-1).energy;
  check("13. A blast falls off with distance: the near blocks take most, the edge little", nearE > farE * 4 && broke.length >= 20, `nearest ${nearE.toFixed(2)} · farthest ${farE.toFixed(3)} · ${broke.length} broke of ${res.length} reached`);
  const behind = res.filter((c) => c.at[0] === 3), wall = res.filter((c) => c.at[0] === 2);
  const open = R.falloff(6, 2.5);
  check("14. A stone wall that holds shields what is behind it (behind gets far less than the open falloff)", wall.some((c) => !c.broke) && behind.every((c) => c.energy < open * 0.5), `wall held ${wall.filter((c) => !c.broke).length}/${wall.length}; behind max ${Math.max(0, ...behind.map((c) => c.energy)).toFixed(3)} vs open ${open.toFixed(3)}`);
  const big = run(8).filter((c) => c.broke).length;
  check("15. A bigger charge breaks more", big > broke.length, `${broke.length} → ${big}`);
  /* repeat: the same blast again goes further through the gap the first made */
  const s = new Set(solidSet), d = new R.Damage(); s.delete("0,0,0");
  const go = () => { const out = R.propagate([0.5, 0.5, 0.5], 2, (x, y, z) => s.has(`${x},${y},${z}`), (x) => kindOf(x), d); for (const c of out) if (c.broke) s.delete(c.at.join(",")); return out.filter((c) => c.broke).length; };
  const first = go(), second = go();
  check("16. Repeat hits: a second blast in the same hole adds to what the first did and breaks through", second > 0 && s.size < solidSet.size - first, `first ${first}, second ${second}`);
  const flat = R.propagate([0.5, 0.5, 0.5], 26, () => true, () => "plaster", new R.Damage(), true);
  check("17. A board blast stays in its one layer", flat.every((c) => c.at[2] === 0) && flat.some((c) => c.broke), `${flat.length} tiles reached`);
  check("18. A body behind a block takes a quarter", R.blastHurt(3, 1, true) === R.blastHurt(3, 1, false) * 0.25 && R.blastHurt(3, 99, false) === 0);
}
process.exit(done());
