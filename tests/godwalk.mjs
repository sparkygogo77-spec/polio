#!/usr/bin/env node
/**
 * 🌋 GODWALK (J, 13 Dec 2026: "gozilla only hunts giants"; "a lighthouse searching style eyesight cone"; "running in the
 * furthest direction from it at full pace"; "hiding from it … if it can escape the eye line"). No page: the real brain.
 *
 *   node tests/godwalk.mjs
 *
 * Covers: src/features/creatures/smart/field.ts, src/features/creatures/smart/decide.ts, src/features/sizechart/chart.ts
 */
import "./lib/node-ts.mjs";
import { checker } from "./header-lib.mjs";
import { Sim } from "./lib/smart-sim.mjs";
const { check, done } = checker();
const at = (p) => import(new URL(`../src/features/${p}`, import.meta.url).href);
const F = await at("creatures/smart/field.ts"), K = await at("creatures/smart/kinds.ts"), C = await at("sizechart/chart.ts");
const FED = { hunger: 0.05, thirst: 0, tired: 0 }, gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), calm = { wind: [0, 0] };
const sim = (land) => { const s = new Sim(F, { ...calm, ...land }); s.harmless = true; return s; };

{ const s = sim(), g = s.add("godzilla", 0, 0), c = s.add("cow", 0, 22, { still: true, needs: FED }); s.run(8);
  check("1. a cow right in front of Godzilla: it never enters his mind", !s.mob(g).mind.has(c.id) && !s.log.some((l) => l.id === g.id && /cow/.test(l.say)));
  const u = sim(), h = u.add("godzilla", 0, 0), t = u.add("trex", 0, 34, { still: true, needs: FED }); u.run(8);
  check("2. a T-rex there instead: he hunts it", u.did(h, "attack", /hunts the T-rex/), u.log.filter((l) => l.id === h.id).map((l) => l.say).slice(0, 4).join(" | ")); void t; }
{ const pick = (is) => C.withPick(C.EMPTY, "godzilla", "trex", is && { is, why: "J" });
  K.useApex((a, b) => C.handPick(pick("avoids"), a, b));
  const u = sim(), h = u.add("godzilla", 0, 0); u.add("trex", 0, 34, { still: true, needs: FED }); u.run(8);
  K.useApex(null);
  check("3. J picks \"avoids\" by hand in the size chart: he leaves the T-rex be", !u.did(h, "attack", /hunts/) && C.handPick(pick("kills"), "trex", "godzilla") === "loses"); }
{ const s = sim(), g = s.add("godzilla", 0, 0, { still: true }), seen = []; s.run(12, () => { const m = s.mob(g); if (m) seen.push(m.scan); });
  const lo = Math.min(...seen), hi = Math.max(...seen);
  check("4. nothing in sight: his gaze sweeps to both sides like a lighthouse", lo < -1 && hi > 1, `${lo.toFixed(2)} to ${hi.toFixed(2)}`);
  const wall = { ground: (x, z) => (z > 24 && z < 28 ? 60 : 0) }, w = sim(wall), a = w.add("godzilla", 0, 0, { still: true }), b = w.add("trex", 0, 50, { still: true, needs: FED }); let saw = false; w.run(12, () => { saw ||= w.mob(a)?.mind.get(b.id)?.how === "sees"; });
  const o = sim(), a2 = o.add("godzilla", 0, 0, { still: true }), b2 = o.add("trex", 0, 50, { still: true, needs: FED }); let saw2 = false; o.run(12, () => { saw2 ||= o.mob(a2)?.mind.get(b2.id)?.how === "sees"; });
  check("5. a hill between them stops the beam; open ground does not", !saw && saw2, `hill ${saw} · open ${saw2}`); }
{ const s = sim(), g = s.add("godzilla", 0, 0), t = s.add("trex", 0, 40, { heading: Math.PI, needs: FED }); s.run(5, () => { if (s.order(t)?.act === "flee" && !s.first) s.first = { ...s.order(t), gx: g.x, gz: g.z, x: t.x, z: t.z }; });
  const f = s.first, off = f && Math.abs(F.turnBetween(Math.atan2(f.x - f.gx, f.z - f.gz), Math.atan2(f.goal[0] - f.x, f.goal[1] - f.z)));
  check("6. the T-rex runs straight away from him at full pace", !!f && f.pace === "run" && off < 0.1 && gap(g, t) > 40, f ? `${((off * 180) / Math.PI).toFixed(1)}° off straight, ${gap(g, t).toFixed(0)} blocks away after 5 s` : "never ran"); }
{ const hill = { ground: (x, z) => (Math.abs(x - 16) < 9 && Math.abs(z - 46) < 3 ? 6 : 0) };
  const go = (r) => { const s = sim(hill), g = s.add("godzilla", 0, 0, { still: true }), t = s.add("trex", 4, 44, { heading: Math.PI, needs: FED, r }); let hid = false; s.run(14, () => { const o = s.order(t); hid ||= o?.act === "hide" && o.pace === "still" && !s.f.clear(g, { ...t, speed: 2 }); }); return hid; };
  const near = go(3.5), flat = (() => { const s = sim(), t = (s.add("godzilla", 0, 0), s.add("trex", 4, 44, { needs: FED })); s.run(10); return s.did(t, "hide"); })(), giant = go(8);
  check("7. it hides behind a hill that covers it; on flat land, or when it is too big for that hill, it does not", near && !flat && !giant, `hill ${near} · flat ${flat} · twice the size ${giant}`); }
{ const s = sim({ village: (x, z) => Math.abs(x) < 16 && z > 24 && z < 72 }), g = s.add("godzilla", 0, 0); s.run(6, () => { s.trod ||= Math.abs(g.x) < 16 && g.z > 24; });
  const o = s.order(g); check("8. houses ahead and nothing to chase: he walks round the village", s.did(g, "goto", /walks round the village/) && !s.trod, `${o.act} at ${g.x.toFixed(0)}, ${g.z.toFixed(0)}`);
  const t = s.add("trex", 0, 52, { needs: FED, still: true }); s.run(15, () => s.order(g).act === "attack"); check("9. a T-rex in the village: he goes in after it", s.order(g).act === "attack" && s.order(g).target === t.id, s.order(g).say); }
done();
