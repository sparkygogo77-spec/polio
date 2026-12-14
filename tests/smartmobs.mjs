#!/usr/bin/env node
/**
 * 🧠 SMARTMOBS (J, 12 Dec 2026: "I also want intelligent intelligent mobs, the most smart behavior based activites
 * involving their environment, surrounding mobs and opportunities"). No page: the real brain in a small world. One
 * block per numbered line of the brief; each sets the scene and checks the behaviour happens.
 *
 *   node tests/smartmobs.mjs
 *
 * Covers: src/features/creatures/smart/field.ts, src/features/creatures/smart/decide.ts, src/features/creatures/smart/kinds.ts
 */
import "./lib/node-ts.mjs";
import { readdirSync, readFileSync } from "node:fs";
import { checker } from "./header-lib.mjs";
import { Sim } from "./lib/smart-sim.mjs";

const { check, done } = checker();
const F = await import(new URL("../src/features/creatures/smart/field.ts", import.meta.url).href);
const K = await import(new URL("../src/features/creatures/smart/kinds.ts", import.meta.url).href);
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const only = process.env.ONLY;
const part = (n, f) => { if (!only || only.split(",").includes(n)) f(); };
const FED = { hunger: 0.05, thirst: 0, tired: 0 }, STARVED = { hunger: 0.95, thirst: 0, tired: 0 }, HUNGRY = { hunger: 0.65, thirst: 0, tired: 0 };
/** A lake: water where x > 20, half a block to 5 deep. */
const LAKE = { ground: (x) => (x > 20 ? -Math.min(5, (x - 20) * 0.5) - 0.5 : 0), water: (x) => (x > 20 ? -0.1 : null), nearestWater: (x, z, deep = 1) => [Math.max(x, 20.5 + deep * 2), z] };

/* 1. senses */
part("1", () => {
  const at = (land, me, it) => { const s = new Sim(F, land); const a = s.add("villager", 0, 0, { heading: 0, still: true, ...me }), b = s.add(it.name ?? "zombie", it.x, it.z, { still: true, ...it }); s.step(0.1); b.speed = it.speed ?? 0; const m = s.mob(a); return { how: s.f.noticed(m, b), s, a, b, m }; };
  const no = { wind: [0, 0] };
  const front = at(no, {}, { x: 0, z: 7 }).how, back = at(no, {}, { x: 0, z: -7 }).how;
  const wall = at({ ...no, ground: (x, z) => (z >= 3 && z < 4 ? 4 : 0) }, {}, { x: 0, z: 7 }).how, tree = at({ ...no, cover: (x, z) => (z >= 3 && z < 4 ? "tree" : null) }, {}, { x: 0, z: 7 }).how;
  check("1a. it sees in a cone: in front yes, behind its back no, behind a hill or a tree no", front === "sees" && !back && !wall && !tree, `front ${front} · behind ${back} · hill ${wall} · tree ${tree}`);
  const loud = (it) => at(no, { heading: Math.PI }, it).how;
  const far = { trex: loud({ name: "trex", x: 0, z: 24, speed: 6 }), cow: loud({ name: "cow", x: 0, z: 24, speed: 1 }), trexStill: loud({ name: "trex", x: 0, z: 24, speed: 0 }) };
  check("1b. louder things are heard from further: a running T-rex 24 blocks behind it yes, a walking cow or a still T-rex no", far.trex === "hears" && !far.cow && !far.trexStill, JSON.stringify(far));
  const nose = (z, wind) => at({ wind }, { name: "wolf", heading: z > 0 ? Math.PI : 0 }, { name: "cow", x: 0, z }).how;
  check("1c. it smells what the wind brings: the same cow upwind yes, downwind no", nose(25, [0, -1.5]) === "smells" && nose(25, [0, 1.5]) === null, `upwind ${nose(25, [0, -1.5])} · downwind ${nose(25, [0, 1.5])}`);
  /* It goes where it last sensed it, not where it is. */
  const s = new Sim(F, no), w = s.add("trex", 0, 0, { needs: STARVED }), c = s.add("cow", 0, 19, { still: true });
  s.run(0.4); const saw = [c.x, c.z]; c.x = 400; c.z = 400;
  let went = Infinity, lost = null; s.run(20, () => { went = Math.min(went, Math.hypot(w.x - saw[0], w.z - saw[1])); if (!s.mob(w).mind.has(c.id) && lost === null) lost = s.t; });
  check("1d. it acts on what it sensed: the cow gone, it walks to where it last saw it, finds nothing and gives up", went < 8 && s.did(w, "goto", /last saw/) && lost !== null, `came within ${went.toFixed(1)} of the spot · forgot it at ${lost?.toFixed(1)} s`);
});

/* 2. needs */
part("2", () => {
  const meet = (needs) => { const s = new Sim(F), w = s.add("trex", 0, 0, { needs }), c = s.add("cow", 4, 14, { still: true }); let near = 99; s.run(12, () => { near = Math.min(near, gap(w, c)); }); return { s, w, c, near }; };
  const fed = meet(FED), starved = meet(STARVED);
  check("2a. a fed T-rex walks past the cow; a hungry one kills it", !fed.c.dead && !fed.s.log.some((l) => l.id === fed.w.id && ["attack", "stalk", "drive"].includes(l.act)) && fed.s.did(fed.w, "free", /has eaten: lets the cow be/) && starved.c.dead, `fed: cow ${fed.c.dead ? "dead" : "alive"}, says "${fed.w.said}" · hungry: cow ${starved.c.dead ? "dead" : "alive"}`);
  const risk = (h) => { const s = new Sim(F); s.harmless = true; const w = s.add("wolf", 0, 0, { needs: { hunger: h, thirst: 0, tired: 0 } }); for (let i = 0; i < 5; i++) s.add("pig", 8 + i, 8, { still: true, r: 1.3 }); let went = false; s.run(8, () => { if (["attack", "stalk", "drive"].includes(s.order(w).act)) went = true; }); return went; };
  check("2b. a lone wolf leaves a strong group alone until it is starving, then takes the risk", risk(0.5) === false && risk(0.97) === true, `half hungry goes in: ${risk(0.5)} · starving goes in: ${risk(0.97)}`);
  const s = new Sim(F, LAKE), v = s.add("cow", 0, 0, { needs: { hunger: 0.2, thirst: 0.9, tired: 0 } }); s.run(60); const drank = s.mob(v).needs.thirst;
  const z = new Sim(F), t = z.add("trex", 0, 0, { needs: { hunger: 0.1, thirst: 0, tired: 0.95 } }); z.run(5);
  check("2c. thirst takes it to water until it has drunk; a tired one sleeps", s.did(v, "drink", /^drinks/) && drank < 0.3 && z.order(t).act === "sleep", `thirst 0.90 → ${drank.toFixed(2)} · tired T-rex: ${z.order(t).say}`);
  const h = new Sim(F), m = h.add("wolf", 0, 0, { needs: HUNGRY }), d = h.add("cow", 0, 3, { still: true, r: 1 }); h.run(2); m.hp = 0.2; m.busy = d.id; h.run(1.2);
  check("2d. badly hurt it breaks off the fight", h.did(m, "flee", /badly hurt/), m.said);
});

/* 3. the land */
part("3", () => {
  const s = new Sim(F, LAKE), c = s.add("cow", 4, 0, { needs: { hunger: 0.1, thirst: 0.8, tired: 0 } }); let crept = false, wet = 0; s.run(40, () => { const o = s.order(c); if (o.act === "drink" && o.pace === "creep") crept = true; wet = Math.max(wet, s.f.depth(c.x, c.z)); });
  check("3a. it drinks at the water's edge, comes to it warily and looks up between sips", crept && s.did(c, "drink", /lifts its head/) && s.did(c, "drink", /warily/) && wet <= 0.6, `stands at x ${c.x.toFixed(1)} (water from 20), deepest ${wet.toFixed(1)}`);
  const h = new Sim(F, { cover: (x, z) => (Math.hypot(x + 8, z) < 1 ? "tree" : null) }), v = h.add("villager", 0, 0), t = h.add("trex", 14, 0, { heading: -Math.PI / 2, still: true, busy: "x" }); h.run(6);
  check("3b. it hides behind a tree, the tree between it and the T-rex", h.did(v, "hide", /keeps still/) && v.x < -8 && !h.f.clear(t, v), `stands at ${v.x.toFixed(1)}, ${v.z.toFixed(1)} (tree at -8, 0)`);
  const g = new Sim(F, { ground: (x, z) => Math.max(0, 8 - Math.hypot(x - 14, z) * 0.6) }), w = g.add("theropod", 0, 0, { needs: HUNGRY }); g.run(25);
  check("3c. with nothing to hunt in mind it climbs to high ground to look round", g.did(w, "climb", /looks round from high ground/), `stood ${Math.max(0, 8 - Math.hypot(w.x - 14, w.z) * 0.6).toFixed(1)} up`);
  const trap = (x0) => { const s2 = new Sim(F, LAKE); s2.harmless = true; const l = s2.add("trex", x0 - 3, 16, { needs: STARVED }), p = s2.add("sheep", x0, 0); l.heading = Math.PI; s2.run(9); return { s2, l, p, x0 }; };
  const dr = trap(6);
  check("3d. it gets behind its prey and runs it toward the water", dr.s2.did(dr.l, "drive", /behind the sheep to run it toward the water/) && dr.s2.did(dr.l, "drive", /^runs the sheep toward the water/), `sheep from x ${dr.x0} to ${dr.p.x.toFixed(1)} (water at 20)`);
    const LZ = { ...LAKE, nearestWater: (x, z, d = 1) => [20.5 + d * 2, z] };
  const b2 = new Sim(F, LZ), cow2 = b2.add("cow", 19, 0, { needs: { hunger: 0, thirst: 0, tired: 0 } }); b2.step(0.1); cow2.hp = 0.7; b2.step(0.1); cow2.x = 2; b2.run(8); b2.mob(cow2).needs = { hunger: 0, thirst: 0.95, tired: 0, fear: 0 }; b2.mob(cow2).water = null; cow2.x = 2; cow2.z = 0; let near2 = 99; b2.run(60, () => { near2 = Math.min(near2, Math.hypot(cow2.x - 19, cow2.z)); });
  check("3e. it keeps off ground it was hurt on: drinks somewhere else along the shore", near2 > 5 && b2.did(cow2, "drink", /^drinks/), `closest it came to the bad spot ${near2.toFixed(1)} blocks, drank at z ${cow2.z.toFixed(1)}`);
  const n = new Sim(F, { hour: 22, cover: (x, z) => (Math.hypot(x - 8, z) < 1 ? "tree" : null) }), sh = n.add("sheep", 0, 0, { needs: FED }), v2 = n.add("villager", 20, 20); n.step(0.1); v2.x = 32; n.run(30);
  const rn = new Sim(F, { rain: true, cover: (x, z) => (Math.hypot(x - 8, z) < 1 ? "tree" : null) }), sh2 = rn.add("sheep", 0, 0, { needs: FED }); rn.run(20);
  check("3f. at night the sheep sleeps under a tree and the villager at home; in rain it shelters", n.order(sh).act === "sleep" && Math.hypot(sh.x - 8, sh.z) < 5 && n.order(v2).act === "sleep" && Math.hypot(v2.x - 20, v2.z - 20) < 3 && rn.did(sh2, "shelter", /shelters from the rain/), `${sh.said} · ${v2.said} · ${sh2.said}`);
  const wood = { cover: (x, z) => (z > 8 && z < 10 && Math.abs(x) < 4 ? "tree" : null) };
  const through = (name) => { const s3 = new Sim(F, wood); s3.harmless = true; const a = s3.add(name, 0, 0, { needs: STARVED }); s3.step(0.1); const m = s3.mob(a); let side = 0; for (let i = 0; i < 200 && a.z < 18; i++) { const v3 = s3.f.route(m, [0, 20]); const d = Math.hypot(v3[0] - a.x, v3[1] - a.z) || 1; a.x += ((v3[0] - a.x) / d) * 0.3; a.z += ((v3[1] - a.z) / d) * 0.3; side = Math.max(side, Math.abs(a.x)); } return { side, z: a.z }; };
  const big = through("trex"), lit = through("villager");
  check("3g. a T-rex pushes straight through trees a villager goes round", big.side < 0.5 && big.z > 17 && lit.side > 3.5 && lit.z > 17, `T-rex ${big.side.toFixed(1)} aside · villager ${lit.side.toFixed(1)} aside`);
});

/* 4. other mobs */
part("4", () => {
  const b = (a, ra, c, rc) => K.beats(K.kindFor(a), ra, K.kindFor(c), rc);
  K.useApex((x, y) => (x === "villager" && y === "trex" ? "kills" : null)); const chart = b("villager", 0.5, "trex", 3.5); K.useApex(null);
  check("4a. who kills whom: the kinds' lists, and J's apex chart over them once it is there", b("trex", 3.5, "cow", 0.6) === "kills" && b("cow", 0.6, "trex", 3.5) === "loses" && b("villager", 0.5, "zombie", 0.5) === "loses" && chart === "kills", `T-rex/cow ${b("trex", 3.5, "cow", 0.6)} · with a chart that says so villager/T-rex ${chart}`);
  const many = new Sim(F), th = many.add("theropod", 0, 0, { needs: { hunger: 0.2, thirst: 0, tired: 0 } }); for (let i = 0; i < 6; i++) many.add("grizzly", -3 + i * 1.5, 11, { still: true, r: 1.2, needs: FED }); many.run(3);
  check("4b. it counts them and backs off from a bigger group", many.did(th, "flee", /counts \d of them: backs off/), th.said);
  const weak = new Sim(F); weak.harmless = true; const l = weak.add("trex", 0, 0, { needs: STARVED }); const herd = [weak.add("cow", -2, 13, { still: true }), weak.add("cow", 0, 13, { still: true }), weak.add("cow_calf", 2, 13, { still: true, young: true, id: "calf" })]; weak.run(1.5); const t1 = weak.order(l).target;
  const str = new Sim(F); str.harmless = true; const l2 = str.add("trex", 0, 0, { needs: STARVED }); for (let i = 0; i < 4; i++) str.add("sheep", -10 + i, 10, { still: true }); str.add("sheep", 10, 12, { still: true, id: "strayed" }); str.run(1.5); const t2 = str.order(l2).target;
  const hurt = new Sim(F); hurt.harmless = true; const l3 = hurt.add("trex", 0, 0, { needs: STARVED }); hurt.add("cow", -3, 12, { still: true }); hurt.add("cow", 3, 12, { still: true, hp: 0.4, id: "hurt" }); hurt.run(1.5); const t3 = hurt.order(l3).target;
  check("4c. it picks the young one, the one that strayed, the hurt one", t1 === "calf" && t2 === "strayed" && t3 === "hurt", `${t1} · ${t2} · ${t3} (${herd.length} in the herd)`);
  const r = new Sim(F); r.harmless = true; const ad = []; for (let i = 0; i < 5; i++) ad.push(r.add("mammoth", i * 5 - 10, (i % 2) * 5, { needs: FED })); const calf = r.add("mammoth_calf", 0, 9, { young: true, r: 1.2, needs: FED }); r.run(2); const rex = r.add("trex", 0, 34, { heading: Math.PI, still: true, needs: FED }); r.run(14);
  const ang = ad.map((a) => Math.atan2(a.x - calf.x, a.z - calf.z)).sort((p, q) => p - q), widest = Math.max(...ang.map((a, i) => (i ? a - ang[i - 1] : a - ang[ang.length - 1] + Math.PI * 2)));
  check("4d. the mammoths ring their young against a T-rex", ad.filter((a) => r.order(a).act === "ring").length >= 4 && r.order(calf).act === "ring" && widest < Math.PI, `${ad.filter((a) => r.order(a).act === "ring").length} of 5 in the ring, widest gap ${((widest * 180) / Math.PI).toFixed(0)}° · calf: ${calf.said}`);
  check("4e. one calls the alarm and the others answer", r.log.some((x) => /calls the alarm/.test(x.say)) && r.log.some((x) => /answers the alarm/.test(x.say)), r.log.filter((x) => /alarm/.test(x.say)).slice(0, 3).map((x) => x.say).join(" · "));
  const lk = new Sim(F), hd = []; for (let i = 0; i < 5; i++) hd.push(lk.add("cow", i * 1.5, (i % 2) * 2, { needs: FED })); lk.run(12); const on = hd.filter((h) => lk.order(h).act === "lookout");
  check("4f. a feeding herd posts one lookout, which turns and looks all round", on.length === 1 && lk.f.fovOf(lk.mob(on[0])) === Math.PI, on[0]?.said ?? "none");
  const p = new Sim(F), ws = []; for (let i = 0; i < 4; i++) ws.push(p.add("wolf", i * 2, 0, { needs: STARVED })); const prey = p.add("cow", 3, 12, { still: true, r: 1.4 }); const sides = new Set(), struck = new Set(); let most = 0;
  p.run(60, () => { const go = ws.filter((w) => p.order(w).act === "attack"); for (const w of go) struck.add(w.id); if (!prey.dead) { if (prey.hp >= 0.3) most = Math.max(most, go.length); for (const w of ws) if (gap(w, prey) < 6) sides.add(Math.floor(((Math.atan2(w.x - prey.x, w.z - prey.z) + Math.PI) / (Math.PI * 2)) * 4) % 4); } return prey.dead; });
  check("4g. the wolves ring the cow from every side and take turns going in", prey.dead && sides.size === 4 && struck.size >= 2 && most <= 2 && p.log.some((x) => /^closes off/.test(x.say)), `${struck.size} of 4 went in, at most ${most} at once, from ${sides.size} sides`);
  p.run(25); const eat = ws.filter((w) => p.log.some((x) => x.id === w.id && /shares the cow|eats the cow/.test(x.say))), wait = p.log.filter((x) => /waits its turn|squabbles/.test(x.say));
  check("4h. then they share the kill", eat.length >= 2 && p.log.some((x) => /shares the cow/.test(x.say)), `${eat.length} ate · ${wait.length ? wait[0].say : "room for all"}`);
  const sq = new Sim(F), dead = sq.add("chicken", 0, 10, { dead: true, r: 0.5, hp: 0 }); for (let i = 0; i < 5; i++) sq.add("wolf", i - 2, 0, { needs: STARVED, r: 1 }); sq.run(16);
  check("4i. too many for a small kill: some wait their turn, some squabble", sq.log.some((x) => /waits its turn/.test(x.say)) && sq.log.some((x) => /squabbles/.test(x.say)), `${dead.id}: ${[...new Set(sq.log.map((x) => x.say))].filter((x) => /turn|squab/.test(x)).join(" · ")}`);
});

/* 5. chances */
part("5", () => {
  const s = new Sim(F, { wind: [0, -1.5] }), w = s.add("wolf", 0, 0, { heading: Math.PI, needs: HUNGRY }), c = s.add("cow", 0, 30, { dead: true, hp: 0 }); s.run(40);
  check("5a. a wolf smells a kill down the wind, finds it and eats", s.did(w, "eat", /follows its nose/) && s.did(w, "eat", /^eats the cow/) && gap(w, c) < 3, w.said);
  const st = new Sim(F), g = st.add("grizzly", 0, 14, { heading: Math.PI, r: 1.7, needs: HUNGRY }), wf = st.add("wolf", 0.5, 1, { needs: HUNGRY }), k = st.add("cow", 0, 0, { dead: true, hp: 0 }); st.run(25);
  check("5b. a bear takes the kill from a wolf, which leaves it", st.did(g, "goto", /take the cow from the wolf/) && st.did(g, "eat", /^eats the cow/) && gap(wf, k) > 5, `${g.said} · wolf ${gap(wf, k).toFixed(0)} blocks off: ${wf.said}`);
  const tr = new Sim(F), rex = tr.add("trex", 0, 0, { needs: STARVED }), cow = tr.add("cow", 0, 19, { still: true }), th = tr.add("theropod", -14, -10, { heading: 0.6, needs: { hunger: 0.4, thirst: 0, tired: 0 } }); let close = 99; tr.run(100, () => { if (!rex.dead) close = Math.min(close, gap(th, rex)); return tr.did(th, "eat", /^eats/); }); if (process.env.LOG) console.log(tr.log.map((x) => `${x.t.toFixed(1)} ${x.id} ${x.act} ${x.say}`).join("\n"), tr.f.food);
  check("5c. a theropod follows the T-rex's hunt at a distance, waits, and gets the scraps", tr.did(th, "follow", /hunt for the scraps/) && cow.dead && tr.did(th, null, /waits for the T-rex/) && tr.did(th, "eat"), [...new Set(tr.log.filter((x) => x.id === th.id).map((x) => x.say))].join(" → ").slice(0, 300));
  const am = new Sim(F, LAKE), cr = am.add("croc", 24, 0, { heading: -Math.PI / 2, needs: HUNGRY }); am.run(8); const lay = am.did(cr, "ambush", /lies still at the water/); const dr = am.add("cow", 2, 0, { needs: { hunger: 0, thirst: 0.95, tired: 0 } }); let when = null; am.run(60, () => { if (when === null && am.order(cr).act === "attack") when = gap(cr, dr); return dr.dead; });
  check("5d. the croc lies still at the water until a cow comes to drink, then bursts out", lay && when !== null && when < 12 && dr.dead, `struck from ${when?.toFixed(1)} blocks · cow ${dr.dead ? "killed" : "alive"}`);
  const op = new Sim(F); op.harmless = true; const t = op.add("theropod", 0, 0, { needs: { hunger: 0.35, thirst: 0, tired: 0 } }); op.add("snake", 0, 12, { id: "a", still: true, hp: 0.4, busy: "b", r: 1.6 }); op.add("bigcat", 3, 14, { id: "b", still: true, hp: 0.5, r: 1.5 }); op.list.find((x) => x.id === "b").name = "tiger"; const step = op.step.bind(op); op.step = (d) => { step(d); op.list[1].busy = "b"; op.list[2].busy = "a"; }; op.run(5);
  check("5e. two others fight: it attacks the hurt one while it is busy", op.log.some((x) => x.id === t.id && /while it is busy/.test(x.say)), t.said);
  const sl = new Sim(F), v = sl.add("villager", 0, 0), big = sl.add("trex", 0, 13, { heading: 0, still: true }); const st2 = sl.step.bind(sl); sl.step = (d) => { st2(d); big.busy = "other"; }; sl.run(4);
  check("5f. it slips away while the big one is busy elsewhere", sl.did(v, null, /slips away while the T-rex is busy/), v.said);
});

/* 6. each kind */
part("6", () => {
  const need = ["trex", "theropod", "mammoth", "wolf", "croc", "lizardman", "wasp", "megalodon", "kraken", "godzilla", "zombie", "villager"], dir = new URL("../src/features/creatures/smart/kinds/", import.meta.url);
  const files = readdirSync(dir).filter((f) => f.endsWith(".json")), data = Object.fromEntries(files.map((f) => [f.slice(0, -5), JSON.parse(readFileSync(new URL(f, dir), "utf8"))]));
  /* 🌋 GODWALK: two words only a giant's file has */ const keys = (d) => Object.keys(d).filter((k) => k !== "notices" && k !== "avoids").sort().join(), shape = keys(data.trex), same = Object.values(data).every((d) => keys(d) === shape && Object.keys(d.does).length === 14), mix = new Set(need.map((k) => JSON.stringify({ ...data[k], id: 0, label: 0, match: 0 })));
  check("6a. a plain data file for each of the twelve kinds, all the same shape, no two the same mix", need.every((k) => data[k]?.id === k) && same && mix.size === need.length, `${files.length} files`);
  const names = { "trex_r1_t3": "trex", "1280_mammoth_t1_woolly_bull": "mammoth", "croc_r1_t1": "croc", "crab5_reef": "crab", "zombie_A": "zombie", "bluevillager_butcher": "villager", "1270_shark_t1": "megalodon", "kraken_t6": "kraken", "lizardman_t2": "lizardman", "wasp_t1": "wasp", "spider_orb": "spider", cow: "grazer" };
  check("6b. J's own model files find their kind by name", Object.entries(names).every(([n, k]) => K.kindFor(n).id === k), Object.keys(names).length + " names");
  const z = new Sim(F); z.harmless = true; const zo = z.add("zombie", 0, 0), vi = z.add("villager", 0, 10); z.run(4);
  const n = new Sim(F), wa = n.add("wasp", 0, 0, { needs: FED }), wb = n.add("wasp", 1, 1, { needs: FED }), wc = n.add("wasp", 1, -1, { needs: FED }), v2 = n.add("villager", 0, 7, { still: true }); n.harmless = true; n.run(8);
  const go = new Sim(F); go.harmless = true; const gz = go.add("godzilla", 0, 0), tx = go.add("trex", 0, 26, { heading: Math.PI, needs: STARVED, r: 7 }); go.run(9);
  check("6c. the zombie comes on without fear and the villager runs; wasps swarm whoever nears the nest; Godzilla drives a T-rex off", z.did(zo, "attack", /comes for the villager/) && z.did(vi, null, /from the zombie/) && n.log.some((x) => /swarms the villager/.test(x.say)) && go.did(gz, null, /off its ground|hunts the T-rex/) && go.did(tx, null, /from Godzilla/), `${zo.said} · ${vi.said} · ${wa.said} · ${gz.said} · ${tx.said}`);
  const sea = { ground: () => -40, water: () => 0, nearestWater: (x, zz) => [x, zz] }, mg = new Sim(F, sea), me = mg.add("megalodon", 0, 0, { heading: Math.PI, y: -15, needs: HUNGRY }), kr = new Sim(F, sea), kk = kr.add("kraken", 0, 0, { y: -20, needs: HUNGRY }); mg.land.wind = [0, -1]; mg.add("cod", 0, 60, { dead: true, hp: 0, r: 1.5, y: -15 }); mg.run(30); kr.harmless = true; kr.add("megalodon", 0, 38, { y: -15, still: true, hp: 0.8 }); kr.run(20);
  check("6d. the megalodon follows blood from far; the kraken comes up slowly under its prey, then strikes", mg.did(me, "eat", /follows its nose/) && kr.did(kk, "stalk", /comes up slowly under/) && kr.did(kk, "attack"), `${me.said} · ${kk.said}`);
  const li = new Sim(F, LAKE); li.harmless = true; const ls = [0, 1, 2].map((i) => li.add("lizardman", i * 2, 0, { needs: STARVED })); li.add("villager", 2, 14, { still: true }); li.run(12);
  check("6e. lizardmen hunt as a band", ls.some((l) => li.did(l, "flank")) && ls.some((l) => li.did(l, "attack", /its turn/)), ls[0].said);
});

/* 7. why */
part("7", () => {
  const s = new Sim(F, { wind: [0, -1.5] }), w = s.add("wolf", 0, 0, { heading: 0, needs: { hunger: 0.6, thirst: 0, tired: 0 } }), w2 = s.add("wolf", -13, 4, { needs: { hunger: 0.6, thirst: 0, tired: 0 } }), m = s.add("cow", 0, 20, { still: true, r: 1.5 }); w.still = w2.still = true; s.run(2);
  const r = s.f.report(w.id);
  check("7a. in plain words: what it senses, wants and does", /wolf/.test(r.senses.join()) && r.senses.some((x) => /cow/.test(x)) && /cow/.test(r.wants) && r.does.length > 8 && !/\d\.\d|→|#/.test(r.does + r.wants + r.senses.join()), JSON.stringify({ does: r.does, wants: r.wants, senses: r.senses }));
  s.mob(w).needs.hunger = 0.95; s.run(1);
  check("7b. J's own example: too hungry to wait for the pack", /too hungry to wait for the pack/.test(s.f.report(w.id).does), s.f.report(w.id).does + ` (${m.id})`);
});

/* 8. it runs */
part("8", () => {
  const s = new Sim(F, { ...LAKE, cover: (x, z) => ((Math.floor(x) * 73 + Math.floor(z) * 31) % 41 === 0 ? "tree" : (Math.floor(x) * 7 + Math.floor(z) * 13) % 5 === 0 ? "grass" : null) }), names = ["trex", "theropod", "mammoth", "wolf", "croc", "lizardman", "wasp", "zombie", "villager", "cow"];
  for (let i = 0; i < 40; i++) s.add(names[i % 10], ((i * 37) % 60) - 42, ((i * 53) % 70) - 35);
  s.harmless = true; const all = []; s.run(5, null, 1 / 60); s.run(20, () => { all.push(s.f.cost.last); }, 1 / 60); all.sort((a, b) => a - b);
  const mean = all.reduce((a, b) => a + b, 0) / all.length, p99 = all[Math.floor(all.length * 0.99)];
  check("8. 40 mobs thinking at 60 frames a second cost little of a frame (16.7 ms)", s.list.length === 40 && mean < 3 && p99 < 10, `mean ${mean.toFixed(2)} ms · 99 in 100 under ${p99.toFixed(2)} ms · ${(s.f.cost.thoughts / 25).toFixed(0)} thoughts a second`);
});
process.exit(done());
