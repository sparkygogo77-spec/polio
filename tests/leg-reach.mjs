/**
 * LIVE-21: the leg bender (legReach.ts) works in reused scratch objects and brings each matrix up to date once, and
 * still puts every part exactly where the plain way does. The plain way (a new vector for every step, the whole model
 * updated after every move) is written out below as the yardstick. Made-up models only: no page, no files of J's.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/leg-reach.mjs
 *
 * Covers: src/features/creatures/legReach.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { LegReach, LegStand, findLegs, footOf, jointsOf } from "../src/features/creatures/legReach.ts";

const UP = new T.Vector3(0, 1, 0), DT = 1 / 60, V = (...a) => new T.Vector3(...a);

/** Eight legs of three parts: a chain of joints, or loose parts side by side under the body. */
function model(chain) {
  const body = new T.Group();
  body.add(new T.Mesh(new T.BoxGeometry(1, 0.4, 1)));
  for (const [side, x] of [["L", 1], ["R", -1]]) for (let n = 1; n < 5; n++) {
    const yaw = (x > 0 ? 0 : Math.PI) + (n - 2.5) * 0.4, z = (n - 2.5) * 0.3;
    let over = body;
    ["up", "lo", "tip"].forEach((part, i) => {
      const o = new T.Mesh(new T.BoxGeometry(0.8, 0.1, 0.1).translate(0.4, 0, 0));
      o.name = `b_${side}${n}_${part}`;
      if (chain && i) { o.position.x = 0.8; o.rotation.z = -0.7; }
      else {
        const out = [0, 0.7, 1.48][i];
        o.position.set(x * 0.5 + Math.cos(yaw) * out, [0, 0.38, 0.22][i], z - Math.sin(yaw) * out);
        o.rotation.set(0, yaw, [0.5, -0.2, -0.9][i], "YZX");
      }
      over.add(o); if (chain) over = o;
    });
  }
  const root = new T.Group(), top = new T.Group();
  root.add(body); top.add(root); top.scale.setScalar(1.3); top.rotation.y = 0.3;
  const all = []; top.traverse((o) => all.push(o));
  return { top, root, all, rest: all.map((o) => ({ p: o.position.clone(), q: o.quaternion.clone() })) };
}
/** Frame i of a walk: the clip writes every part's pose, with a jolt now and then, as a loop seam does. */
function clip(m, i) {
  const t = i * 0.12 + (i % 15 > 9 ? 0.5 : 0);
  m.all.forEach((o, k) => {
    o.position.copy(m.rest[k].p); o.quaternion.copy(m.rest[k].q);
    if (/^b_/.test(o.name)) o.quaternion.multiply(new T.Quaternion().setFromAxisAngle(V(0, 0, 1), 0.15 * Math.sin(t + k)));
  });
  m.root.position.set(0, 1, i * 0.02); m.root.quaternion.setFromAxisAngle(UP, Math.sin(i * 0.1) * 0.4);
}

/* ---- the plain way ---- */
const inverse = (o) => o.matrixWorld.clone().invert();
function plainFabrik(from, to, len) {
  const p = from.map((v) => v.clone()), base = p[0].clone(), toward = (a, b, l) => b.clone().addScaledVector(a.clone().sub(b).normalize(), l);
  if (base.distanceTo(to) >= len.reduce((s, l) => s + l, 0)) { for (let i = 1; i < p.length; i++) p[i] = p[i - 1].clone().addScaledVector(to.clone().sub(base).normalize(), len[i - 1]); return p; }
  for (let it = 0; it < 24 && (it === 0 || p.at(-1).distanceTo(to) > 1e-4); it++) {
    p[p.length - 1] = to.clone(); for (let i = p.length - 2; i >= 0; i--) p[i] = toward(p[i], p[i + 1], len[i]);
    p[0] = base.clone(); for (let i = 1; i < p.length; i++) p[i] = toward(p[i], p[i - 1], len[i - 1]);
  }
  return p;
}
class Plain {
  last = new Map(); calm = new Map(); feetWas = null; liftWas = [];
  constructor(m) { this.m = m; this.legs = findLegs(m.root); }
  fresh() { this.m.top.updateMatrixWorld(true); }
  feet() { this.fresh(); return this.legs.map(footOf); }
  reach(targets, dt) {
    if (dt === undefined) { this.last.clear(); this.calm.clear(); }
    this.legs.forEach((leg, i) => {
      const nodes = leg.segs.map((s) => s.node), to = targets[i];
      if (!to) { this.last.delete(leg); nodes.forEach((o) => this.calm.delete(o)); return; }
      if (dt !== undefined) for (const o of nodes) {
        const was = this.calm.get(o), a = 1 - Math.exp(-dt / 0.08);
        if (was) { o.quaternion.copy(was.q.clone().slerp(o.quaternion, a)); o.position.copy(was.p.clone().lerp(o.position, a)); }
        this.calm.set(o, { q: o.quaternion.clone(), p: o.position.clone() });
      }
      this.fresh();
      const was = jointsOf(leg), space = nodes[0].parent, kept = dt !== undefined && this.last.get(leg);
      const seed = kept ? was.map((p, n) => (n ? kept[n].clone().applyMatrix4(space.matrixWorld).lerp(p, 1 - Math.exp(-dt / 0.12)) : p.clone())) : was;
      const now = plainFabrik(seed, to, was.slice(1).map((p, n) => p.distanceTo(was[n])));
      if (dt !== undefined) this.last.set(leg, now.map((p) => p.clone().applyMatrix4(inverse(space))));
      const before = nodes.map((o) => { const p = V(), q = new T.Quaternion(); o.matrixWorld.decompose(p, q, V()); return { p, q }; });
      nodes.forEach((o, k) => {
        const from = was[k + 1].clone().sub(was[k]).normalize(), want = now[k + 1].clone().sub(now[k]).normalize();
        const turn = new T.Quaternion().setFromUnitVectors(from, want), j = k === nodes.length - 1 ? k + 1 : k;
        const pos = before[k].p.clone().sub(was[j]).applyQuaternion(turn).add(now[j]), size = V();
        o.matrixWorld.decompose(V(), new T.Quaternion(), size);
        new T.Matrix4().compose(pos, turn.clone().multiply(before[k].q), size).premultiply(inverse(o.parent)).decompose(o.position, o.quaternion, V());
        this.fresh();
      });
    });
  }
  stand(ground, dt) {
    const { root } = this.m, clipFeet = this.feet(), floor = Math.min(...clipFeet.map((p) => p.y)), mid = (ps) => ps.reduce((s, p) => s.add(p), V()).divideScalar(ps.length);
    let lift = clipFeet.map((p) => Math.max(0, p.y - floor));
    const under = (p) => ground(p.x, p.z), known = clipFeet.filter((p) => under(p) !== null);
    if (known.length < 3) return null;
    const c = mid(known), gm = known.reduce((s, p) => s + under(p), 0) / known.length, sum = (f) => known.reduce((s, p) => s + f(p.x - c.x, p.z - c.z, under(p) - gm), 0);
    const xx = sum((x) => x * x), xz = sum((x, z) => x * z), zz = sum((x, z) => z * z), xy = sum((x, z, y) => x * y), zy = sum((x, z, y) => z * y), det = xx * zz - xz * xz;
    const n = V(-(xy * zz - zy * xz) / det, 1, -(zy * xx - xy * xz) / det).normalize(), ang = Math.min(0.6, UP.angleTo(n));
    if (ang > 1e-4) {
      root.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(UP.clone().cross(n).normalize(), ang));
      const now = mid(this.feet()), was = mid(clipFeet); root.position.x += was.x - now.x; root.position.z += was.z - now.z;
    }
    const up = this.feet().map((p, i) => (under(p) === null ? null : under(p) + lift[i] - p.y)).filter((y) => y !== null);
    if (up.length) root.position.y += up.reduce((s, y) => s + y, 0) / up.length;
    let feet = this.feet();
    if (dt !== undefined) {
      const a = 1 - Math.exp(-dt / 0.08);
      if (this.feetWas) { feet = feet.map((p, i) => this.feetWas[i].clone().lerp(p.clone().applyMatrix4(inverse(root)), a).applyMatrix4(root.matrixWorld)); lift = lift.map((l, i) => this.liftWas[i] + (l - this.liftWas[i]) * a); }
      this.feetWas = feet.map((p) => p.clone().applyMatrix4(inverse(root))); this.liftWas = lift;
    }
    this.reach(feet.map((p, i) => (under(p) === null ? null : V(p.x, under(p) + lift[i], p.z))), dt);
    return Math.max(0, ...this.feet().map((p, i) => (under(p) !== null && lift[i] < 0.05 ? Math.abs(p.y - under(p)) : 0)));
  }
}

const grounds = { slope: (x, z) => 0.45 * x + 0.2 * z, bumps: (x, z) => 0.5 * Math.sin(x * 0.7) + 0.4 * Math.cos(z * 0.9), "half missing": (x, z) => (x > 0.8 ? null : 0.1 * z) };
/** How far apart two models stand: the most any number of any part's world matrix differs. */
const apart = (a, b) => { let d = 0; a.all.forEach((o, k) => o.matrixWorld.elements.forEach((e, n) => { const x = Math.abs(e - b.all[k].matrixWorld.elements[n]); if (!(x <= d)) d = x; })); return d; };
/** Counts the calls of a method while `f` runs. */
function calls(on, name, f) { const was = on[name], own = Object.hasOwn(on, name); let n = 0; on[name] = function (...a) { n++; return was.apply(this, a); }; try { f(); } finally { if (own) on[name] = was; else delete on[name]; } return n; }

for (const chain of [true, false]) {
  const kind = chain ? "chain" : "loose parts";
  for (const [name, ground] of Object.entries(grounds)) for (const dt of [undefined, DT]) test(`${kind}, ${name}, ${dt ? "eased" : "not eased"}: every part where the plain way puts it, no matrix left stale`, () => {
    const a = model(chain), b = model(chain), st = new LegStand(a.root), plain = new Plain(b);
    assert.equal(st.reach.legs.length, 8); assert.ok(st.reach.legs.every((l) => l.segs.length === 3));
    let bent = 0;
    for (let i = 0; i < 40; i++) {
      st.undo(a.root); clip(a, i); clip(b, i);
      const gap = st.stand(a.root, ground, dt), want = plain.stand(ground, dt);
      assert.ok(gap !== null && want !== null); assert.ok(Math.abs(gap - want) < 1e-6, `frame ${i}: gap ${gap}, plain ${want}`);
      const off = apart(a, b); assert.ok(off < 1e-6, `frame ${i}: ${off} apart`);
      const seen = { all: a.all.map((o) => ({ matrixWorld: o.matrixWorld.clone() })) };
      a.top.updateMatrixWorld(true); const stale = apart(a, seen); assert.ok(stale < 1e-9, `frame ${i}: ${stale} stale`);
      clip(b, i); b.top.updateMatrixWorld(true); bent = Math.max(bent, apart(a, b));
    }
    assert.ok(bent > 0.05, "the legs were really bent");
  });

  test(`${kind}: no matrix is copied, and a hard bend makes no more vectors than an easy one`, () => {
    const m = model(chain), st = new LegStand(m.root);
    for (const dt of [undefined, DT, DT]) { st.undo(m.root); clip(m, 3); assert.equal(calls(T.Matrix4.prototype, "clone", () => st.stand(m.root, grounds.slope, dt)), 0); }
    const reach = new LegReach(findLegs(m.root)), cost = (pull) => {
      clip(m, 0); m.top.updateMatrixWorld(true);
      const to = reach.legs.map((l) => { const j = jointsOf(l); return j.at(-1).clone().lerp(j[0], pull); }), given = to.map((p) => p.clone());
      let steps = 0; const made = calls(T.Vector3.prototype, "clone", () => { steps = calls(T.Vector3.prototype, "normalize", () => reach.reach(to)); });
      assert.deepEqual(to, given, "the spots asked for are left as given"); reach.undo(); return { made, steps };
    };
    const easy = cost(0), hard = cost(0.7);
    assert.ok(hard.steps > easy.steps, `the hard bend takes more passes (${hard.steps}, ${easy.steps})`); assert.equal(hard.made, easy.made);
  });

  test(`${kind}: the whole model is brought up to date once a stand`, () => {
    const m = model(chain), st = new LegStand(m.root);
    clip(m, 5); assert.equal(calls(m.root, "updateMatrixWorld", () => assert.notEqual(st.stand(m.root, grounds.slope), null)), 1);
    st.undo(m.root); assert.equal(calls(m.root, "updateMatrixWorld", () => assert.equal(st.stand(m.root, () => null), null)), 1);
  });

  test(`${kind}: two creatures in turn do not disturb each other, and feet given out stay put`, () => {
    const [a, b, alone] = [model(chain), model(chain), model(chain)], [sa, sb, s1] = [a, b, alone].map((m) => new LegStand(m.root));
    for (let i = 0; i < 20; i++) {
      for (const [m, s] of [[a, sa], [alone, s1]]) { s.undo(m.root); clip(m, i); s.stand(m.root, grounds.slope, DT); }
      const feet = sa.reach.feet(), was = feet.map((p) => p.clone());
      sb.undo(b.root); clip(b, i + 7); sb.stand(b.root, grounds.bumps, DT);
      assert.deepEqual(feet, was); assert.equal(apart(a, alone), 0);
    }
  });
}
