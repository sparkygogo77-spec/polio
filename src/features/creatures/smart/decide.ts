/**
 * 🧠 SMARTMOBS: what one mob does next. It looks over everything it could do, gives each a score from its needs, its
 * kind's file and what is in its mind (never from where things really are), and takes the best one; what it is doing
 * already counts a little more, so it does not dither. Each choice carries its reason in plain words.
 */
import type { Act, Mem, Mob, Order, Pace, SmartField } from "./field";

type P = [number, number];
type Opt = { score: number; act: Act; pace: Pace; goal?: P | null; target?: string | null; face?: P | null; say: string; wants?: string };
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const gap = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const at = (p: { x: number; z: number }): P => [p.x, p.z];
const away = (from: { x: number; z: number }, to: { x: number; z: number }, d: number): P => { const dx = to.x - from.x, dz = to.z - from.z, n = Math.max(1e-6, Math.hypot(dx, dz)); return [from.x + (dx / n) * d, from.z + (dz / n) * d]; };

export function decide(f: SmartField, m: Mob): Order {
  const b = m.b, N = m.needs, K = m.kind, D = K.does, t = f.t, rain = !!f.land.rain;
  const mind = [...m.mind.values()], live = mind.filter((x) => !x.dead), dist = (x: Mem) => gap(x, b) - x.r - b.r;
  const kin = live.filter((x) => x.kind.id === K.id && x.label === m.label), near = kin.filter((x) => gap(x, b) < 26);
  const mates = near.filter((x) => !x.young && x.hp > 0.35);
  const mine = f.powerOf(m) + mates.reduce((s, x) => s + f.power(x), 0);
  const out: Opt[] = [];
  const meat = K.eats === "meat" || K.eats === "both", small = b.r < 1.6, swims = m.lives === "water", fearless = K.fearless || b.mood === "enraged";
  const the = (x: Mem) => (x.kind.id === "godzilla" ? "Godzilla" : `the ${x.young ? "young " : ""}${x.label}`);
  const now = (x: Mem) => t - x.at < 1;
  const since = (k: string) => t - (m.last[k] ?? -999);
  /** Those standing with one (its own kind near it), and how strong they are together. */
  const side = (x: Mem) => live.filter((o) => o.kind.id === x.kind.id && gap(o, x) < 14).reduce((s, o) => s + f.power(o), 0);
  const dry = (w: P): P => { for (let k = 0; k < 24; k++) { const p = away({ x: w[0], z: w[1] }, b, k * 0.75); if (f.depth(p[0], p[1]) < 0.3) return p; } return at(b); };
  /** The water it knows of: looked for again every ten seconds, never the spot it was hurt at. */
  const waterAt = (): P | null => {
    if (!m.water || t - m.water.t > 10) {
      let w = f.land.nearestWater?.(b.x, b.z, swims ? b.deep ?? 2 : 0.6) ?? null;
      const unsafe = (p: P) => m.bad.some((q) => Math.hypot(q.x - p[0], q.z - p[1]) < 9) || threats.some((x) => Math.hypot(x.x - p[0], x.z - p[1]) < 10 + x.r);
      if (w && unsafe(w)) { const bad = w; w = null; for (let k = 0; k < 12 && !w; k++) { const a = (k / 12) * Math.PI * 2, o = f.land.nearestWater?.(bad[0] + Math.sin(a) * 24, bad[1] + Math.cos(a) * 24, 0.6); if (o && !unsafe(o)) w = o; } }
      m.water = { at: w, t, from: at(b) };
    }
    return m.water.at;
  };
  /** The nearest cover round a spot (a tree or a rock; for a small one tall grass too). */
  const coverNear = (reach: number, from: Mem | null, grass = small): P | null => {
    /* Looked for again every second and a half (it walks every block within reach). */
    const key = `${from?.id ?? ""}|${grass}`, had = m.spots.get(key);
    if (had && t - had.t < 1.5) return had.at;
    let best: P | null = null, c = Infinity;
    const bx = Math.floor(b.x), bz = Math.floor(b.z), R = Math.ceil(reach);
    for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) {
      const x = bx + i + 0.5, z = bz + j + 0.5, far = Math.hypot(x - b.x, z - b.z);
      if (far > reach || far + 0 >= c) continue;
      const v = f.cover(x, z);
      if (!v || (v === "grass" && !grass)) continue;
      const s = far + (v === "grass" ? 3 : 0);
      if (s >= c || (from && Math.hypot(x - from.x, z - from.z) < gap(from, b) * 0.8)) continue;
      let p: P = [x, z];
      if (v !== "grass") { const o = from ?? { x: b.x, z: b.z }; let k = 0.5; while (k < 4 && f.cover(...away({ x, z }, { x: 2 * x - o.x, z: 2 * z - o.z }, k))) k += 0.5; p = away({ x, z }, { x: 2 * x - o.x, z: 2 * z - o.z }, k + b.r); }
      if (!f.stands(m, p[0], p[1])) continue;
      c = s; best = p;
    }
    if (m.spots.size > 8) m.spots.clear();
    m.spots.set(key, { t, at: best });
    return best;
  };
  /** The highest ground round it, if it is really higher. */
  const highest = (reach: number): P | null => {
    const g0 = f.land.ground(b.x, b.z) ?? b.y; let best: P | null = null, h = g0 + 1.5;
    for (let k = 0; k < 32; k++) { const a = k * 2.4, d = 4 + (reach * k) / 32, x = b.x + Math.sin(a) * d, z = b.z + Math.cos(a) * d, g = f.land.ground(x, z); if (g !== null && g > h && f.stands(m, x, z)) { h = g; best = [x, z]; } }
    return best;
  };

  /** 🌋 A spot the giant cannot see: hills (or a thick stand of trunks) as tall as this one is. Looked for every 1.5 s. */
  const hideFrom = (g: Mem): P | null => {
    const key = `hide|${g.id}`, had = m.spots.get(key);
    if (had && t - had.t < 1.5) return had.at;
    const eye = { ...b, id: g.id, x: g.x, y: g.y, z: g.z, r: g.r }, far = gap(g, b), hidden = (p: P) => { const y = f.land.ground(p[0], p[1]) ?? b.y, dx = p[0] - g.x, dz = p[1] - g.z, n = Math.max(1, Math.hypot(dx, dz)), w = b.r * 0.6; return [0, w, -w].every((o) => !f.clear(eye, { ...b, speed: 1.5, x: p[0] - (dz / n) * o, z: p[1] + (dx / n) * o, y })); };
    /* level ground under all of it, not half up the slope it hides behind */
    const room = (p: P) => { const y = f.land.ground(p[0], p[1]), w = Math.max(1, b.r * 0.7); return y !== null && [[w, 0], [-w, 0], [0, w], [0, -w]].every(([i, k]) => Math.abs((f.land.ground(p[0] + i!, p[1] + k!) ?? 99) - y) < 1 + b.r * 0.35); };
    let spot: P | null = had?.at && hidden(had.at) ? had.at : hidden(at(b)) ? at(b) : null;
    for (let r = 5; !spot && r <= Math.min(34, far * 0.6); r += 5) for (let k = 0; k < 12 && !spot; k++) {
      const a = (k / 12) * Math.PI * 2, p: P = [b.x + Math.sin(a) * r, b.z + Math.cos(a) * r];
      if (Math.hypot(p[0] - g.x, p[1] - g.z) > Math.max(far * 0.8, g.r + b.r + 6) && f.stands(m, p[0], p[1]) && room(p) && hidden(p)) spot = p;
    }
    if (m.spots.size > 8) m.spots.clear();
    m.spots.set(key, { t, at: spot });
    return spot;
  };

  /* ---- 1. who is dangerous ---- */
  const threats = fearless ? [] : live.filter((x) => { if (x.kind.eats === "none" && x.kind.id !== "godzilla") return false; const v = f.beats(m, x); return v === "loses" || v === "avoids"; });
  const worry = (x: Mem) => 9 + x.r * 3 + (1 - K.bold) * 9 + N.fear * 8;
  const close = threats.filter((x) => dist(x) < worry(x) * (x.busy && x.busy !== m.id ? 0.4 : 1)).sort((x, y) => dist(x) - dist(y));
  const bane = close[0] ?? null;
  const young = kin.filter((x) => x.young && gap(x, b) < 30);
  if (bane) {
    N.fear = clamp(Math.max(N.fear, (1 - dist(bane) / worry(bane)) * (1.25 - K.bold)));
    /* The first to notice calls; those who hear it answer. */
    if (kin.length && bane.how !== "was warned of" && since("alarm") > 8) f.call(m, "alarm", 22 + b.r * 6, bane, 0);
    const d = Math.max(0, dist(bane)), busyElse = !!bane.busy && bane.busy !== m.id, s = 0.75 + 0.75 * clamp(1 - d / worry(bane)) * (1.3 - K.bold * 0.6);
    const theirs = side(bane), stand = (K.bold > 0.4 || N.hunger > 0.9) && mine > theirs * 1.3 && f.beats(m, bane) !== "avoids";
    const called = since("alarm") < 1.5 ? (since("answered") < 1.5 ? "answers the alarm: " : "calls the alarm: ") : "";
    /* Herds put the young in the middle and turn outward; if the herd is too weak for that it runs, close together. */
    if (D.guardYoung > 0 && (young.length || m.young) && kin.length >= 2) {
      const group = [...near, { ...at2(m), id: m.id, young: m.young }], calves = group.filter((x) => x.young), adults = group.filter((x) => !x.young).sort((x, y) => (x.id < y.id ? -1 : 1));
      const cx = mean(calves.length ? calves : group, "x"), cz = mean(calves.length ? calves : group, "z"), strong = adults.length >= 2 && (mine > theirs * 0.35 || d < 8);
      if (strong && m.young) out.push({ score: s + 0.3, act: "ring", pace: Math.hypot(cx - b.x, cz - b.z) > 1.5 ? "run" : "still", goal: [cx, cz], face: at(bane), say: `${called}stays in the middle of the herd, ${the(bane)} is near`, wants: "to stay by the grown ones" });
      else if (strong) {
        const i = adults.findIndex((x) => x.id === m.id), n = adults.length, R = Math.max(1.8 + b.r, (n * (b.r * 2 + 0.4)) / (Math.PI * 2)) + (calves[0] ? 0.8 : 0);
        const a = Math.atan2(bane.x - cx, bane.z - cz) + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * ((Math.PI * 2) / n), g: P = [cx + Math.sin(a) * R, cz + Math.cos(a) * R];
        out.push({ score: s + 0.3, act: "ring", pace: Math.hypot(g[0] - b.x, g[1] - b.z) > 1.2 ? "run" : "still", goal: g, face: at(bane), say: `${called}rings the young with the herd against ${the(bane)}`, wants: "the young safe" });
      }
    }
    if (!stand) {
      /* Runs the way that gets furthest from all of them, over ground it can stand on, with its own kind. */
      let best: P | null = null, top = -Infinity;
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2, go = 14 + b.r * 2, x = b.x + Math.sin(a) * go, z = b.z + Math.cos(a) * go;
        if (!f.stands(m, x, z) || !f.stands(m, b.x + Math.sin(a) * go * 0.4, b.z + Math.cos(a) * go * 0.4)) continue;
        let v = 0;
        for (const h of close) v += (Math.hypot(x - h.x, z - h.z) - gap(h, b)) / Math.max(2, gap(h, b));
        for (const o of near) v -= Math.hypot(x - o.x, z - o.z) * 0.006 * (D.herd + 0.2);
        for (const p of m.bad) if (Math.hypot(p.x - x, p.z - z) < 8) v -= 0.3;
        if (v > top) { top = v; best = [x, z]; }
      }
      const who = bane.how === "was warned of" ? `was warned of ${the(bane)}: runs` : busyElse ? `slips away while ${the(bane)} is busy` : `runs from ${the(bane)}`;
      /* 🌋 GODWALK (J: "running in the furthest direction from it at full pace"): from a giant, straight away when the ground lets it. */
      const giant = bane.r > b.r * 1.5 && bane.r > 4;
      if (giant && close.length === 1) { const go = 14 + b.r * 2, p = away(bane, b, gap(bane, b) + go); if (f.stands(m, p[0], p[1]) && f.stands(m, (p[0] + b.x) / 2, (p[1] + b.z) / 2)) best = p; }
      /* Or it gets out of the giant's sight: land high enough for its own size, nearer to it than the giant is. */
      if (giant && D.hide > 0) {
        const h = hideFrom(bane);
        if (h) { const there = Math.hypot(h[0] - b.x, h[1] - b.z) < 0.6; out.push({ score: s + 0.2 * D.hide, act: "hide", pace: there ? "still" : "run", goal: h, face: there ? at(bane) : null, target: bane.id, say: there ? `hides from ${the(bane)} and keeps still` : `runs to hide from ${the(bane)}`, wants: "not to be seen" }); }
      }
      if (best) out.push({ score: s + (busyElse ? 0.1 : 0), act: "flee", pace: busyElse && d > worry(bane) * 0.5 ? "walk" : "run", goal: best, target: bane.id, say: called + who, wants: "to get away" });
      if (!giant && D.hide > 0.2 && d > 5 && (bane.busy || bane.kind.hunts !== "ambush")) { const c = coverNear(Math.min(12, d), bane); if (c) { const there = Math.hypot(c[0] - b.x, c[1] - b.z) < 1.2 + b.r * 0.4; out.push({ score: s + 0.12 * D.hide - (d < 7 ? 0.4 : 0), act: "hide", pace: there ? "still" : "run", goal: c, target: bane.id, say: there ? `hides from ${the(bane)} and keeps still` : `runs to hide from ${the(bane)}`, wants: "not to be seen" }); } }
    } else if (dist(bane) < 14) {
      /* Enough of them: they drive it off together. */
      out.push({ score: 0.95, act: "attack", pace: "run", goal: at(bane), target: bane.id, say: `${mates.length + 1} against one: drives ${the(bane)} off with the others`, wants: `${the(bane)} gone` });
    }
  } else if (since("quake") < 4 && !fearless) {
    /* 🫨 FEELPACK: the ground split open near it: it runs from the split, each its own way a little (they scatter). */
    const qx = m.last.quakeX ?? b.x, qz = m.last.quakeZ ?? b.z, spread = (((m.seed % 7) - 3) / 3) * 0.6;
    const a = (Math.hypot(b.x - qx, b.z - qz) < 0.5 ? (m.seed % 628) / 100 : Math.atan2(b.x - qx, b.z - qz)) + spread;
    out.push({ score: 1.5, act: "flee", pace: "run", goal: [b.x + Math.sin(a) * 16, b.z + Math.cos(a) * 16], say: "the ground split open: scatters", wants: "solid ground" });
  } else if (N.fear > 0.6 && since("hurt") < 6 && !fearless) {
    const p = m.bad[m.bad.length - 1]; if (p) out.push({ score: 0.8, act: "flee", pace: "run", goal: away(b, { x: 2 * b.x - p.x + 0.01, z: 2 * b.z - p.z }, 12), say: "was hurt here: gets away from it", wants: "to get away" });
  }
  /* Badly hurt it breaks off a fight. */
  if (b.busy && b.hp < 0.3 && !fearless && K.bold < 0.95) { const o = m.mind.get(b.busy); if (o && o.hp > b.hp) out.push({ score: 1.7, act: "flee", pace: "run", goal: away(b, { x: 2 * b.x - o.x, z: 2 * b.z - o.z }, 16), target: o.id, say: `is badly hurt: breaks off from ${the(o)}`, wants: "to live" }); }

  /* Something goes for it and it is no weakling (or its young are there, or it is cornered): it fights back. */
  const foe = live.filter((x) => x.busy === m.id && !x.safe && now(x) && dist(x) < 5 + b.r).sort((x, y) => dist(x) - dist(y))[0];
  if (foe && since("hurt") < 5 && !m.young && b.hp >= 0.3 && (mine > side(foe) * 0.55 || K.bold > 0.8) && K.bold > 0.3) out.push({ score: 1.5, act: "attack", pace: "run", goal: at(foe), target: foe.id, say: `turns on ${the(foe)}, which went for it`, wants: `${the(foe)} off it` });

  /* ---- 2. rivals: it sizes up their numbers ---- */
  if (!fearless && K.hunts !== "none") {
    const rival = live.filter((x) => x.kind.id !== K.id && f.beats(m, x) !== "loses" && !threats.includes(x) && x.kind.hunts !== "none" && dist(x) < 14).sort((x, y) => side(y) - side(x))[0];
    if (rival && side(rival) > mine * 1.3 && rival.kind.bold > 0.2) { const n = live.filter((o) => o.kind.id === rival.kind.id && gap(o, rival) < 14).length; out.push({ score: 0.9 * (1.2 - K.bold * 0.5), act: "flee", pace: "walk", goal: away(b, { x: 2 * b.x - rival.x, z: 2 * b.z - rival.z }, 12), target: rival.id, say: n > 1 ? `counts ${n} of them: backs off` : `sizes up ${the(rival)}: backs off`, wants: "no fight it would lose" }); }
  }
  /* Its ground: whoever comes too near its home is warned, then driven off. */
  if (D.territory > 0.35 && !m.young) {
    const R = K.id === "godzilla" ? 30 : 8 + b.r * 3, mid = K.nest ? { x: m.home[0], z: m.home[1] } : b;
    const in_ = live.filter((x) => x.kind.id !== K.id && !x.safe && gap(x, mid) < R && x.r > b.r * (K.hunts === "swarm" ? 0.2 : 0.45) && !threats.includes(x) && side(x) < mine * 1.6).sort((x, y) => dist(x) - dist(y))[0];
    if (in_) {
      if (since("roar") > 14) { f.call(m, "roar", 26 + b.r * 8, null, 0); m.last.warned = t; }
      const told = since("warned") < 3;
      out.push(told ? { score: 0.7 + 0.3 * D.territory, act: "roar", pace: "still", face: at(in_), target: in_.id, say: `warns ${the(in_)} off its ground`, wants: "its ground to itself" }
        : { score: 0.62 + 0.35 * D.territory, act: "attack", pace: "run", goal: at(in_), target: in_.id, say: K.hunts === "swarm" ? `swarms ${the(in_)} near the nest` : `drives ${the(in_)} off its ground`, wants: "its ground to itself" });
    }
  }

  /* ---- 3. food that is already dead ---- */
  const hungry = K.eats !== "none" && N.hunger >= K.hungryAt;
  if (meat && N.hunger > 0.2 && (D.scavenge > 0 || hungry)) {
    for (const c of mind) {
      if (!c.dead || c.food <= 0.02 || (c.kind.id === K.id)) continue;
      if (!swims && f.depth(c.x, c.z) > 1 && m.lives !== "shore" && m.lives !== "air") continue;
      const at_ = live.filter((x) => gap(x, c) < 4 + x.r + c.r && x.id !== m.id && (x.kind.eats === "meat" || x.kind.eats === "both"));
      const boss = at_.filter((x) => x.kind.id !== K.id && side(x) > mine * 0.95).sort((x, y) => y.r - x.r)[0], weak = at_.filter((x) => x.kind.id !== K.id && side(x) <= mine * 0.95)[0];
      const d = gap(c, b), base = 0.5 + N.hunger * 0.6 + D.scavenge * 0.15 - d / 160;
      if (boss) { if (D.scavenge + D.trail + D.steal > 0.6) { const wait = 9 + boss.r * 2.2 + c.r; out.push({ score: base - 0.1, act: "wait", pace: Math.abs(d - wait) < 2.5 ? "still" : "walk", goal: away({ x: c.x, z: c.z }, b, wait), face: at(c), target: c.id, say: `waits for ${the(boss)} to leave scraps of the ${c.label}`, wants: "what is left over" }); } continue; }
      if (weak && D.steal > 0.2 && d > c.r + b.r + 1.5) { out.push({ score: base + 0.12 * D.steal, act: "goto", pace: "run", goal: at(c), target: c.id, say: `goes to take the ${c.label} from ${the(weak)}`, wants: "its meal" }); if (d < 10 && since("roar") > 8) f.call(m, "roar", 20 + b.r * 5, null, 0); continue; }
      /* Its own kind at the same kill: the hungriest and strongest first; the rest wait their turn, or squabble. */
      const eats = at_.filter((x) => x.kind.id === K.id), room = Math.max(1, Math.round((c.r * 2 + 1) / Math.max(0.5, b.r)));
      /* Places at the kill go round every few seconds. */
      const line = [m.id, ...eats.map((x) => x.id)].sort(), place = (line.indexOf(m.id) + Math.floor(t / 7)) % line.length;
      if (line.length > room && place >= room && d < c.r + b.r + 6) { const fuss = N.hunger > 0.75 && (Math.floor(t / 4) + m.seed) % 3 === 0; out.push(fuss ? { score: base + 0.05, act: "goto", pace: "run", goal: at(c), target: c.id, say: `squabbles over the ${c.label}`, wants: "its share" } : { score: base - 0.05, act: "wait", pace: d < c.r + b.r + 2 ? "walk" : "still", goal: away(c, b, c.r + b.r + 2.5), face: at(c), target: c.id, say: `waits its turn at the ${c.label}`, wants: "its share" }); continue; }
      const there = d < c.r + b.r + 1;
      out.push({ score: base + (there ? 0.15 : 0), act: "eat", pace: there ? "still" : "walk", goal: at(c), face: at(c), target: c.id, say: there ? (eats.length ? `shares the ${c.label} with its own` : `eats the ${c.label}`) : c.how === "smells" ? `smells a dead ${c.label}: follows its nose` : `found a dead ${c.label}`, wants: "food" });
    }
  }

  /* ---- 4. the hunt ---- */
  if (meat && K.hunts !== "none" && !m.young) {
    const prey = live.filter((x) => !x.safe && x.kind.id !== K.id && (f.beats(m, x) === "kills" || (K.hunts === "pack" && mates.length >= 2 && f.beats(m, x) === "even" && x.r > b.r && x.kind.eats === "plants") || (D.opportunist > 0.5 && f.beats(m, x) === "even" && !!x.busy && x.busy !== m.id && x.hp < 0.6)));
    /* A chase that gets nowhere in twelve seconds is given up for half a minute. */
    const after = m.order.target ? m.mind.get(m.order.target) : null;
    if (m.chase && (after ? after.dead || dist(after) < 2.5 || m.chase.id !== after.id : t - m.chase.t > 40)) m.chase = null;
    else if (after && !after.dead && !m.chase && (m.order.act === "attack" || m.order.act === "drive")) m.chase = { id: after.id, t };
    if (after && m.chase && !K.fearless && t - m.chase.t > 12) { m.chase = null; f.quit.set(`${m.id}>${after.id}`, t); m.last.gaveUp = t; }
    const prized = prey.filter((x) => !f.quit.has(`${m.id}>${x.id}`)).filter((x) => swims ? f.depth(x.x, x.z) > 1 : m.lives !== "land" || f.depth(x.x, x.z) < 1.2).map((x) => {
      const herd = live.filter((o) => o.id !== x.id && o.kind.id === x.kind.id && gap(o, x) < 9).length, others = live.filter((o) => o.kind.id === x.kind.id).length;
      const strayed = others >= 2 && herd === 0, theirs = side(x), risk = Math.max(0, theirs / Math.max(0.01, mine) - 0.9);
      const busy = !!x.busy && x.busy !== m.id;
      return { x, strayed, risk, busy, v: (x.young ? 0.3 : 0) + (x.old ? 0.15 : 0) + (1 - x.hp) * 0.35 + (strayed ? 0.25 : 0) + (busy ? 0.25 * D.opportunist : 0) - dist(x) / 70 - risk * 0.5 * (1.15 - N.hunger) - (now(x) ? 0 : 0.15) + (m.order.target === x.id ? 0.15 : 0) };
    }).sort((p, q) => q.v - p.v);
    const pick = prized[0];
    if (pick && (hungry || (pick.busy && pick.x.hp < 0.6 && N.hunger > 0.25 && D.opportunist > 0.4))) {
      const { x, risk } = pick, d = dist(x), score = 0.5 + N.hunger * 0.5 + pick.v * 0.35;
      const why = !now(x) ? `goes where it last ${x.how === "smells" ? "smelled" : x.how === "hears" ? "heard" : "saw"} ${the(x)}` : "", nose = x.how === "smells" ? `smells ${the(x)}${x.upwind ? " upwind" : ""}` : x.how === "hears" ? `hears ${the(x)}` : "";
      const choice = pick.busy ? "while it is busy" : x.hp < 0.6 ? "the hurt one" : x.young ? "the easy one" : pick.strayed ? "it strayed from the others" : x.old ? "the old one" : "";
      const reason = choice ? `, ${choice}` : "", hunt = (act: Act, pace: Pace, goal: P, say: string, plus = 0) => out.push({ score: score + plus, act, pace, goal, target: x.id, face: at(x), say, wants: `to eat ${the(x)}` });
      if (!now(x)) { if (gap(x, b) < 3 + b.r) { m.mind.delete(x.id); } else hunt("goto", "walk", at(x), why); }
      else if (risk > 1.2 && N.hunger < 0.85 && !pick.busy) out.push({ score: 0.45, act: "wait", pace: d < 12 ? "walk" : "still", goal: away(b, { x: 2 * b.x - x.x, z: 2 * b.z - x.z }, 8), face: at(x), target: x.id, say: `too many of them round ${the(x)}: waits for one to stray`, wants: "an easier meal" });
      else if (K.hunts === "ambush" && d > 3 + b.r * 2.5) { /* waits for it: below */ }
      else if ((K.hunts === "pack" || K.hunts === "swarm") && mates.length) {
        /* Together: one goes in at a time, the others stand round it and cut off its way; they change places. */
        const key = `${K.id}>${x.id}`, h = f.hunts.get(key) ?? { key, target: x.id, members: new Map<string, number>(), ready: null, t }; h.t = t; h.members.set(m.id, t); f.hunts.set(key, h);
        for (const [id, w] of h.members) if (t - w > 2) h.members.delete(id);
        const ids = [...h.members.keys()].sort(), n = ids.length, i = ids.indexOf(m.id), far = mates.filter((o) => gap(o, b) > 12 && gap(o, x) > 14);
        if (h.ready === null && far.length && N.hunger < 0.8 && d > 9) out.push({ score: score + 0.05, act: "wait", pace: "still", face: at(x), target: x.id, say: `${nose || `watches ${the(x)}`}, waits for the pack`, wants: `to eat ${the(x)} with the others` });
        else {
          const turn = Math.floor(t / 3) % Math.max(1, n), R = x.r + b.r + 2.5, a = x.heading + ((i + 0.5) / Math.max(1, n)) * Math.PI * 2, slot: P = [x.x + Math.sin(a) * R, x.z + Math.cos(a) * R], placed = Math.hypot(slot[0] - b.x, slot[1] - b.z) < 4;
          if (h.ready === null && (placed || n === 1) && (n > 1 || !far.length)) { m.last.placed = t; if (ids.filter((id) => t - (f.mobs.get(id)?.last.placed ?? -9) < 1.5).length >= Math.ceil(n * 0.6)) h.ready = t; }
          if (h.ready === null && d < 2 + b.r) h.ready = t;
          const alone = since("hurt") < 1.2 && K.hunts === "pack";
          const starved = N.hunger > 0.85 && far.length > 0 ? ", too hungry to wait for the pack" : "";
          if (h.ready !== null && (K.hunts === "swarm" ? (turn + i) % 2 === 0 : turn === i || x.hp < 0.3) && !alone) hunt("attack", "run", at(x), `its turn: goes in on ${the(x)}${reason}${starved}`, 0.12);
          else hunt("flank", d > 14 ? "walk" : "run", slot, alone ? `was hit: drops back to the ring round ${the(x)}` : h.ready === null ? `circles round ${the(x)} with the pack${starved}` : `closes off ${the(x)}'s way while another goes in`, 0.1);
        }
      } else {
        const trap = D.drive > 0.3 && d < 26 && (since("drove") > 25 || since("drove") < 9) ? trapBy(f, m, x, mates) : null, quiet = x.speed < 1.2 && d > 6 + b.r * 1.5 && K.hunts !== "horde";
        const behind = trap ? away(x, { x: 2 * x.x - trap.x, z: 2 * x.z - trap.z }, x.r + b.r + 4) : null;
        if (trap && d > 3 && since("drove") > 25) m.last.drove = t;
        if (trap && behind && d > 3 && Math.hypot(behind[0] - b.x, behind[1] - b.z) > 3 + b.r && sideOf(b, x, trap) < 0.5) hunt("drive", "run", behind, `gets behind ${the(x)} to run it toward ${trap.word}`, 0.08);
        else if (trap && d > 3) hunt("drive", "run", at(x), `runs ${the(x)} toward ${trap.word}`, 0.08);
        else if (quiet) { const [wx, wz] = f.land.wind ?? [1, 0], w = Math.max(0.05, Math.hypot(wx, wz)), lee: P = gap(x, b) > 14 ? [x.x + (wx / w) * 7, x.z + (wz / w) * 7] : at(x); hunt("stalk", d > 22 ? "walk" : "creep", lee, `${nose ? `${nose}: ` : ""}creeps up on ${the(x)}${gap(x, b) > 14 ? " from down the wind" : ""}${reason}`); }
        else hunt("attack", "run", at(x), K.hunts === "horde" ? `comes for ${the(x)}` : `goes for ${the(x)}${reason}`, 0.1);
      }
    }
    /* Lies in wait where they come to drink (or in cover beside it). */
    if ((K.hunts === "ambush" || D.ambushWater > 0.4) && N.hunger > K.hungryAt * 0.8) {
      const strike = 3.5 + b.r * 2.6, hit = prized.find((p) => now(p.x) && dist(p.x) < strike);
      if (hit && hungry && K.hunts === "ambush") out.push({ score: 1.15 + N.hunger * 0.2, act: "attack", pace: "run", goal: at(hit.x), target: hit.x.id, say: `${the(hit.x)} came close: bursts out at it`, wants: `to eat ${the(hit.x)}` });
      else {
        const thirsty = prized[0]?.x, w = swims ? null : (thirsty && f.land.nearestWater?.(thirsty.x, thirsty.z, 1)) || waterAt();
        const spot = w ? (m.lives === "shore" ? w : coverNear(12, null, true) ?? dry(w)) : swims && thirsty ? null : coverNear(12, null, true) ?? at(b);
        if (spot) { const there = Math.hypot(spot[0] - b.x, spot[1] - b.z) < 2 + b.r; out.push({ score: 0.42 + N.hunger * 0.3 * Math.max(D.ambushWater, 0.6), act: "ambush", pace: there ? "still" : "walk", goal: spot, face: thirsty ? at(thirsty) : null, say: there ? (w ? "lies still at the water: waits for something to come and drink" : "lies in wait") : "goes to the water to lie in wait", wants: "something to come close" }); }
        else if (thirsty && hungry) out.push({ score: 0.5 + N.hunger * 0.3, act: "stalk", pace: dist(thirsty) > 20 ? "walk" : "creep", goal: at(thirsty), target: thirsty.id, say: `comes up slowly under ${the(thirsty)}`, wants: `to eat ${the(thirsty)}` });
      }
    }
    /* Follows a bigger one's hunt for what it leaves. */
    if (D.trail > 0.3 && N.hunger > 0.3) { const big = live.find((x) => x.kind.id !== K.id && t - x.at < 15 && x.r > b.r * 1.1 && (!!x.busy || since("trail") < 15) && x.kind.hunts !== "none"); if (big && big.busy !== m.id) { if (big.busy && now(big)) m.last.trail = t; const keep = 9 + big.r * 1.8, d = gap(big, b); out.push({ score: 0.46 + N.hunger * 0.35 * D.trail, act: "follow", pace: d > keep + 4 ? "walk" : "still", goal: away(big, b, keep), face: at(big), target: big.id, say: `follows ${the(big)}'s hunt for the scraps`, wants: "what is left over" }); } }
    /* Nothing in mind to hunt: climbs to look for some. */
    if (D.highGround > 0.2 && hungry && !prey.length && since("climbed") > 45) { const h = m.order.act === "climb" && m.order.goal ? m.order.goal : highest(26); if (h) { const there = Math.hypot(h[0] - b.x, h[1] - b.z) < 1.5 + b.r * 0.5; if (there && t - m.order.since > 6 && m.order.pace === "still") m.last.climbed = t; out.push({ score: 0.4 + 0.3 * D.highGround * N.hunger, act: "climb", pace: there ? "still" : "walk", goal: h, say: there ? "looks round from high ground" : "climbs to look for prey", wants: "to find prey" }); } }
    /* The dead walk toward a noise. */
    if (K.hunts === "horde" && !prey.length && since("noise") < 12) out.push({ score: 0.5, act: "goto", pace: "walk", goal: [m.last.noiseX!, m.last.noiseZ!], say: "shambles toward the noise", wants: "whatever made that noise" });
  }

  /* ---- 🌋 4b. GODWALK: it hunts giants only, not to eat them; out of sight, it sweeps its gaze like a lighthouse ---- */
  if (K.hunts === "giants" && !m.young) {
    const big = live.filter((x) => !x.safe && x.kind.id !== K.id && f.beats(m, x) === "kills" && f.minds(m, x)).sort((x, y) => dist(x) - dist(y)), x = big.find((q) => q.id === m.order.target) ?? big[0];
    const beam: P = [b.x + Math.sin(b.heading + (m.scan ?? 0)) * 20, b.z + Math.cos(b.heading + (m.scan ?? 0)) * 20];
    if (x && now(x) && (x.how === "sees" || x.how === "feels")) out.push({ score: 1.15, act: "attack", pace: "run", goal: at(x), target: x.id, face: at(x), say: `hunts ${the(x)}`, wants: `to bring ${the(x)} down` });
    else if (x && t - x.at > 25) m.mind.delete(x.id);
    else if (x) { const there = gap(x, b) < 6 + b.r; out.push({ score: 0.92, act: "search", pace: there ? "still" : "walk", goal: at(x), target: x.id, face: beam, say: there ? `sweeps its gaze round for ${the(x)}` : `searches where it last ${x.how === "smells" ? "smelled" : x.how === "hears" ? "heard" : "saw"} ${the(x)}`, wants: `to find ${the(x)}` }); }
    /* Nothing after it and nothing to chase: houses ahead are walked round. */
    if (K.avoids === "villages" && f.land.village && !x) {
      const v = f.land.village, reach = b.r * 2 + 8, hit = (a: number) => [0.4, 0.7, 1].some((k) => v(b.x + Math.sin(a) * reach * k, b.z + Math.cos(a) * reach * k));
      if (hit(b.heading)) for (const o of [0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4, Math.PI]) { const a = b.heading + o, p: P = [b.x + Math.sin(a) * reach, b.z + Math.cos(a) * reach]; if (!hit(a) && f.stands(m, p[0], p[1])) { out.push({ score: 0.6, act: "goto", pace: "walk", goal: p, say: "walks round the village", wants: "no houses underfoot" }); break; } }
    }
  }

  /* ---- 5. water ---- */
  if (N.thirst > 0.45 && !swims) {
    const w = waterAt();
    if (w) {
      const bank = dry(w), d = Math.hypot(bank[0] - b.x, bank[1] - b.z), there = d < 1.6 + b.r * 0.6, look = there && (Math.floor(t * 0.5 + m.seed) % 3 === 0) && K.bold < 0.95;
      out.push({ score: 0.2 + N.thirst * 0.75 + (m.order.act === "drink" ? 0.15 : 0), act: "drink", pace: there ? "still" : d < 8 && K.bold < 0.8 ? "creep" : "walk", goal: bank, face: w, say: there ? (look ? "lifts its head from the water and listens" : "drinks, with an eye on the water") : d < 8 && K.bold < 0.8 ? "comes to the water warily" : m.bad.length ? "goes to drink, round where it was hurt" : "goes to the water to drink", wants: "water" });
    }
  } else if (m.order.act === "drink" && N.thirst > 0.08 && !bane && m.order.goal) out.push({ score: 0.55, act: "drink", pace: "still", goal: m.order.goal, say: "drinks, with an eye on the water", wants: "water" });

  /* ---- 6. shelter and sleep ---- */
  const offHours = K.active === "day" ? f.night : K.active === "night" ? !f.dusk : K.active === "dusk" ? !f.dusk && N.tired > 0.4 : false;
  if (D.shelter > 0.2 && (offHours || rain) && !fearless) {
    const s = K.nest ? m.home : (m.order.act === "shelter" || m.order.act === "sleep") && m.order.goal ? m.order.goal : coverNear(16, null, false) ?? null;
    if (s) { const there = Math.hypot(s[0] - b.x, s[1] - b.z) < 1.6 + b.r * 0.6; out.push({ score: (offHours ? 0.58 : 0.54) * (0.7 + 0.3 * D.shelter), act: there && offHours ? "sleep" : "shelter", pace: there ? "still" : "walk", goal: s, say: there ? (offHours ? (K.nest ? "sleeps at home until morning" : "sleeps under cover") : "shelters from the rain") : offHours ? "it gets dark: goes to shelter" : "it rains: looks for shelter", wants: offHours ? "a safe night" : "to keep dry" }); }
  }
  if (N.tired > 0.65 || (m.order.act === "sleep" && N.tired > 0.1)) { const h: P = K.nest ? m.home : at(b), there = Math.hypot(h[0] - b.x, h[1] - b.z) < 2 + b.r; out.push({ score: 0.2 + Math.max(0.35, N.tired * 0.55), act: "sleep", pace: there ? "still" : "walk", goal: h, say: there ? "sleeps" : "tired: goes home to sleep", wants: "sleep" }); }

  /* ---- 7. its own kind ---- */
  if (D.herd > 0.3 && near.length) {
    const cx = mean(near, "x"), cz = mean(near, "z"), off = Math.hypot(cx - b.x, cz - b.z), loose = 4 + b.r * 3 + near.length * 0.6;
    const adults = [m.id, ...near.filter((x) => !x.young).map((x) => x.id)].sort();
    if (D.lookout > 0.3 && !m.young && adults.length >= 3 && adults[Math.floor(t / 40) % adults.length] === m.id) {
      let spot: P | null = m.order.act === "lookout" ? m.order.goal : null, h = -Infinity;
      if (!spot) for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2, x = cx + Math.sin(a) * (loose + 2), z = cz + Math.cos(a) * (loose + 2), g = f.land.ground(x, z); if (g !== null && f.stands(m, x, z) && g - k * 0.01 > h) { h = g - k * 0.01; spot = [x, z]; } }
      if (spot) { const there = Math.hypot(spot[0] - b.x, spot[1] - b.z) < 1.5 + b.r * 0.5; out.push({ score: 0.36 + 0.1 * D.lookout, act: "lookout", pace: there ? "still" : "walk", goal: spot, face: there ? [2 * b.x - cx + Math.sin(t * 0.5) * 6, 2 * b.z - cz + Math.cos(t * 0.5) * 6] : null, say: "keeps watch while the others feed", wants: "the herd safe" }); }
    } else if (off > loose * 1.3) out.push({ score: 0.3 + Math.min(0.25, (off / loose) * 0.06) + (m.young ? 0.1 : 0), act: "herd", pace: off > loose * 3 ? "run" : "walk", goal: [cx, cz], say: "goes back to the others", wants: "company" });
  }

  /* ---- what is left: its own day (its patrol, its rests: `mind.ts`) ---- */
  const full = meat && !hungry ? live.find((x) => now(x) && f.beats(m, x) === "kills" && dist(x) < 16) : null;
  out.push({ score: 0.25, act: "free", pace: "walk", say: full ? `has eaten: lets ${the(full)} be` : since("gaveUp") < 5 ? "gave up the chase: it was too fast" : K.id === "zombie" ? "shambles about" : "", wants: full ? "nothing: it is full" : "" });

  let best = out[0]!, top = -Infinity;
  for (const o of out) { const v = o.score + (o.act === m.order.act && (o.target ?? null) === m.order.target ? 0.07 : 0); if (v > top) { top = v; best = o; } }
  return { act: best.act, pace: best.pace, goal: best.goal ?? null, via: null, face: best.face ?? null, target: best.target ?? null, say: best.say, wants: best.wants ?? "", score: Math.round(best.score * 100) / 100, since: 0 };
}

const at2 = (m: Mob) => ({ x: m.b.x, z: m.b.z });
const mean = (l: readonly { x: number; z: number }[], k: "x" | "z") => l.reduce((s, p) => s + p[k], 0) / Math.max(1, l.length);
/** 1: straight behind the prey as seen from the trap; −1: between them. */
const sideOf = (b: { x: number; z: number }, x: { x: number; z: number }, trap: { x: number; z: number }) => { const ax = x.x - trap.x, az = x.z - trap.z, bx = b.x - x.x, bz = b.z - x.z; return (ax * bx + az * bz) / Math.max(1e-6, Math.hypot(ax, az) * Math.hypot(bx, bz)); };

/** Something to run prey against: deep water, a drop, a wall or the land's edge, or one of its own lying in wait. */
function trapBy(f: SmartField, m: Mob, x: Mem, mates: readonly Mem[]): { x: number; z: number; word: string } | null {
  const mate = mates.find((o) => gap(o, x) < 24 && gap(o, x) > 5 && gap(o, m.b) > 10);
  if (mate) return { x: mate.x, z: mate.z, word: "the one waiting" };
  if (x.kind.lives !== "land") return null;
  const g0 = f.land.ground(x.x, x.z) ?? x.y;
  for (let d = 4; d <= 18; d += 3.5) for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2, px = x.x + Math.sin(a) * d, pz = x.z + Math.cos(a) * d, g = f.land.ground(px, pz);
    if (g === null || (f.land.onMap && !f.land.onMap(px, pz))) return { x: px, z: pz, word: "the edge" };
    if (f.depth(px, pz) > 1) return { x: px, z: pz, word: "the water" };
    if (g0 - g > 4) return { x: px, z: pz, word: "the cliff" };
    if (g - g0 > 3) return { x: px, z: pz, word: "the rock wall" };
  }
  return null;
}
