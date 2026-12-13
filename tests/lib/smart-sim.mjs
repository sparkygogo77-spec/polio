/**
 * 🧠 SMARTMOBS: a small world for the mobs' brain (`creatures/smart/field.ts`) with no page: bodies that walk where
 * their orders say, at their own speed, and hurt what they reach. `land` gives the ground, water, trees, hour, wind.
 */
export const SPEED = { trex: [2, 6.5], theropod: [2.2, 7], mammoth: [1.4, 5], wolf: [2, 7.2], croc: [0.8, 6], lizardman: [1.6, 5], wasp: [3, 7], megalodon: [3, 9], kraken: [1.5, 7], godzilla: [2, 4], zombie: [1, 2.2], villager: [1.2, 4], cow: [1, 3.6], pig: [1, 3.2], sheep: [1, 3.4], cod: [1, 4] };
export const SIZE = { trex: 3.5, theropod: 1.6, mammoth: 3, wolf: 0.65, croc: 2, lizardman: 0.8, wasp: 0.7, megalodon: 6, kraken: 7, godzilla: 14, zombie: 0.5, villager: 0.5, cow: 0.6, pig: 0.5, sheep: 0.6, cod: 0.3 };
export class Sim {
  constructor(F, land = {}) {
    this.f = new F.SmartField(); this.list = []; this.t = 0; this.log = [];
    this.land = { ground: () => 0, water: () => null, hour: 12, rain: false, wind: [1, 0], ...land };
  }
  add(name, x, z, o = {}) {
    const kind = name.replace(/[_\d].*$/, ""), id = o.id ?? `${name}#${this.list.length}`;
    const b = { id, name, x, z, y: this.land.ground(x, z) ?? 0, heading: 0, r: SIZE[kind] ?? 1, speed: 0, hp: 1, dead: false, busy: null, kind, ...o };
    delete b.needs; this.list.push(b); b.want = o.needs; return b;
  }
  order(b) { return this.f.mobs.get(b.id)?.order; }
  mob(b) { return this.f.mobs.get(b.id); }
  step(dt = 0.1) {
    this.t += dt;
    this.f.step(dt, this.list, this.land);
    for (const b of this.list) {
      const m = this.f.mobs.get(b.id);
      if (!m || b.dead) { b.speed = 0; continue; }
      if (b.want) { Object.assign(m.needs, b.want); b.want = null; }
      const o = m.order;
      if (b.said !== o.say) { b.said = o.say; this.log.push({ t: this.t, id: b.id, act: o.act, say: o.say }); }
      b.busy = ["attack", "flank", "drive"].includes(o.act) || (o.act === "eat" && o.pace === "still") ? o.target : null;
      b.resting = o.act === "sleep";
      if (b.still) { b.speed = 0; continue; }
      const [walk, run] = SPEED[b.kind] ?? [1, 3], to = o.via ?? o.goal, v = o.pace === "still" || !to ? 0 : o.pace === "run" ? run : o.pace === "creep" ? walk * 0.6 : walk;
      const tgt = to ?? o.face;
      if (tgt) { const want = Math.atan2(tgt[0] - b.x, tgt[1] - b.z), turn = ((want - b.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI; b.heading += Math.max(-5 * dt, Math.min(5 * dt, turn)); }
      const far = to ? Math.hypot(to[0] - b.x, to[1] - b.z) : 0, go = Math.min(v * dt, far);
      b.speed = go / dt;
      if (go > 0) { b.x += ((to[0] - b.x) / far) * go; b.z += ((to[1] - b.z) / far) * go; b.y = this.land.ground(b.x, b.z) ?? b.y; }
      b.hitIn = (b.hitIn ?? 0) - dt;
      const foe = o.act === "attack" ? this.list.find((x) => x.id === o.target && !x.dead) : null;
      if (foe) { const d = Math.hypot(foe.x - b.x, foe.z - b.z), need = foe.r + b.r; if (d < need) { b.x = foe.x + ((b.x - foe.x) / Math.max(d, 1e-6)) * need; b.z = foe.z + ((b.z - foe.z) / Math.max(d, 1e-6)) * need; } if (d < need + 0.8 && b.hitIn <= 0 && !this.harmless) { b.hitIn = 1; foe.hp -= Math.min(0.6, (0.12 * this.f.powerOf(m)) / Math.max(0.1, Math.pow(foe.r, 1.5))); foe.hitBy = b.id; if (foe.hp <= 0) { foe.hp = 0; foe.dead = true; foe.speed = 0; this.log.push({ t: this.t, id: foe.id, act: "dies", say: `killed by ${b.id}` }); } } }
    }
  }
  run(seconds, each, dt = 0.1) { for (let t = 0; t < seconds; t += dt) { this.step(dt); if (each?.(this) === true) return true; } return false; }
  did(b, act, re) { return this.log.some((l) => l.id === b.id && (!act || l.act === act) && (!re || re.test(l.say))); }
}
