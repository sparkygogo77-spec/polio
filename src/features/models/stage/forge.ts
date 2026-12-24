/**
 * 🔨 ANVILFORGE: the smith at work beside J's anvil (J, 12 Dec 2026: "a villager performing the task of pulling it out
 * with those metal pincer looking things and using his own anvil to merge something before new models are placed in my
 * anvil … if each attachment was made one at a time as soon as it was done … id want the villager to give them to me
 * instantly").
 *
 * What goes on J's anvil for the first time comes out of the lava: the smith reaches in with his tongs, lifts the piece
 * glowing, beats it on his own anvil and sets it on J's. Then its parts, one by one. Any press on Skip has it all there.
 *
 * The parts stay live after: `pull` draws them off the gun, `wear` puts each on or takes it off, `tune` gives each the
 * numbers J set (a torch's light in the world, a part's shine …).
 */
import * as THREE from "three";
import { baseName, itemKind } from "../anvil/items";
import type { Anvil } from "./anvil";
import { HeatSkin, LavaPicture, LONG, Smith, Sparks, makeLavaAnvil } from "../anvil/forgeModels";
import { blows, forgeAt, forgePlan, groupOf, hammerAt, heatAt, slotOf, startOf, type PartKind, type Values } from "../anvil/forgeRules";
import { makeAnvil } from "../anvil/pixels";
import { bumpAnvil } from "../anvil/store";
import { beamFor, lampFor } from "../anvil/partLook";
import { wearShape } from "../anvil/shape";
import { partKey, partOff, partValues, partWords } from "../anvil/tune";
import type { ModelStage } from "../viewer";

/** One thing that comes off: its bones (a grip has two), where they rest, and how far apart they are pulled now. */
export type Part = { group: string; kind: PartKind; nodes: { o: THREE.Object3D; rest: THREE.Vector3; pull: THREE.Vector3 }[]; on: boolean; out: number; /** hidden: the smith still has it */ owed: boolean };
type Job = { what: string; t: number; speed: number; started: boolean; show: THREE.Object3D | null; skin: HeatSkin | null };

const SEEN = "polio.anvil.seen.v1";
const readSeen = (): string[] => { try { const v = JSON.parse(localStorage.getItem(SEEN) ?? "[]") as unknown; return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []; } catch { return []; } };
const keepSeen = (list: string[]) => { try { localStorage.setItem(SEEN, JSON.stringify(list.slice(-400))); } catch { /* this visit only */ } };

/** The layout round J's anvil, which is at 0, the view's side +z. */
const STAND = new THREE.Vector3(-1.3, 0, -0.45), POOL = new THREE.Vector3(-2.45, 0, -0.3), OWN = new THREE.Vector3(-1.45, 0, 0.72);
const q2 = new THREE.Vector3(), v = new THREE.Vector3(), w = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion();
/** From where he is seen at work (the view's middle, and the eye), and the way a gun points. */
const LOOK_AT = new THREE.Vector3(-0.85, 1.05, 0), LOOK_FROM = new THREE.Vector3(-0.35, 1.95, 3.5), AHEAD = new THREE.Vector3(1, 0, 0);
const ease = (k: number) => k * k * (3 - 2 * k);

export class Forge {
  readonly group = new THREE.Group();
  readonly smith = new Smith();
  private lava = new LavaPicture();
  private pool = makeLavaAnvil(this.lava);
  private own = makeAnvil();
  private sparks = new Sparks();
  private turn = 0;
  private placedAt = new THREE.Vector3(NaN, 0, 0);
  private jobs: Job[] = [];
  private tip = new THREE.Vector3();
  private clock = 0;
  private wasK = 0;
  private cooling: { skin: HeatSkin; left: number }[] = [];
  private view: { p: THREE.Vector3; t: THREE.Vector3; back: boolean; k: number } | null = null;
  /** The parts of what is on the anvil now. */
  parts: Part[] = [];
  private forRoot: THREE.Object3D | null = null;
  apart = 0;
  private apartTo = 0;
  private lamp: THREE.SpotLight | null = null;
  private beam: THREE.Mesh | null = null;
  /** The last gun he was given in this round (another option of it brings only its new part). */
  private lastRound = "";
  private cut: { name: string; steps: string[]; t: number; at: number } | null = null;
  private making = "";
  strikes = 0;
  given = 0;
  /* 💍 ITEMFIX: the polish. How far in the hammer arm is (0 at rest … 1 swinging: no pop into or out of the blows), how
     open the tongs are now (eased), where the swing is moved so the head lands on the work (learnt as he works, kept),
     the glow at the hit and how far the last blow landed from the work. */
  private armW = 0;
  private openNow = 0.3;
  private aimFix = new THREE.Vector3();
  private hitGlow = 0;
  private jolt = 0;
  private glow = hitGlow();
  /* 💍 ITEMFIX: he stood 1.2 blocks from his own anvil and his arm and hammer reach 1.1: no blow could land. He steps in
     for the blows and back out after, his feet walking (where he stands, how far in he is now, how fast he goes). */
  private home = new THREE.Vector3(NaN, 0, 0);
  private stepIn = 0;
  private stepSpeed = 0;
  /** How much nearer still he has had to come where the ground puts his anvil out of reach, and what the aim still missed by. */
  private inMore = 0;
  private short = 0;
  miss = NaN;
  /* Working values, written over all the time (a frame of his work makes no new ones): each is one function's own answer,
     good until that function is asked again, never kept. */
  private box = new THREE.Box3();
  private headOut = new THREE.Vector3();
  private spotOut = new THREE.Vector3();
  private aim = { want: new THREE.Vector3(), got: new THREE.Vector3(), keep: new THREE.Vector3() };
  private way = { high: new THREE.Vector3(), deep: new THREE.Vector3(), own: new THREE.Vector3(), goal: new THREE.Vector3(), wait: new THREE.Vector3() };
  private body = { at: new THREE.Vector3(), fist: new THREE.Vector3(), work: new THREE.Vector3(), jaw: new THREE.Vector3() };
  private look = { at: new THREE.Vector3(), from: new THREE.Vector3() };
  private disposed = false;

  constructor(readonly st: ModelStage, readonly a: Anvil) {
    this.group.name = "forge";
    this.group.add(this.pool, this.own);
    this.group.visible = false;
    this.smith.body.root.visible = false;
    st.scene.add(this.group, this.smith.body.root, this.sparks.mesh, this.glow);
    st.sun.dress(this.pool); st.sun.dress(this.own); st.sun.dress(this.smith.body.root);
  }

  /* ---------------------------------------------------------------------------------------------- where it all stands */

  /** Of eight ways round, the one with the flattest ground under the smith and his two blocks. */
  private settle() {
    const g = this.a.group.position;
    if (this.placedAt.distanceToSquared(g) < 1e-6 && !this.inTheWay()) return;
    this.placedAt.copy(g);
    let best = Infinity;
    /* on the far side from where he looks: the smith never stands between J and the gun */
    const c = this.st.camera.position, look = Math.atan2(c.x - g.x, c.z - g.z);
    for (let i = 0; i < 8; i++) {
      const turn = (i * Math.PI) / 4;
      const off = turn - look; let cost = 0.6 * Math.abs(Math.atan2(Math.sin(off), Math.cos(off)));
      for (const s of [STAND, POOL, OWN]) { const p = this.spot(s, turn); cost += Math.abs((this.st.groundAt(p.x, p.z) ?? g.y - 3) - g.y); }
      if (cost < best - 1e-6) { best = cost; this.turn = turn; }
    }
    const put = (o: THREE.Object3D, s: THREE.Vector3) => { const p = this.spot(s, this.turn); o.position.set(p.x, this.level(p.x, p.z), p.z); o.rotation.y = this.turn; };
    put(this.pool, POOL); put(this.own, OWN); put(this.smith.body.root, STAND);
    this.home.copy(this.smith.body.root.position); this.stepIn = 0; this.inMore = 0;
    this.own.rotation.y += Math.PI / 2;
    this.over(this.pool, 0.35, this.tip);
    this.group.updateMatrixWorld(true);
    this.st.sun.stale = true;
  }
  /** J has gone round to the smith's side since: he sets up on the far side again. */
  private inTheWay() { const g = this.a.group.position, c = this.st.camera.position, d = Math.atan2(c.x - g.x, c.z - g.z) - this.turn; return this.a.state === "up" && Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) > 1.2; }
  /** Where J stands with the gun in his hand: before his anvil, clear of the smith. */
  standAt(): THREE.Vector3 | null { return this.group.visible ? this.spot(new THREE.Vector3(1.1, 0, 2), this.turn) : null; }
  private spot(s: THREE.Vector3, turn: number, out = new THREE.Vector3()) { return out.copy(s).applyAxisAngle(UP, turn).add(this.a.group.position); }
  /** The ground there, when it is near the anvil's own; else the anvil's (a forge is never down a hole or up a tree). */
  private level(x: number, z: number) { const y = this.a.group.position.y, g = this.st.groundAt(x, z); return g !== null && Math.abs(g - y) < 0.6 ? g : y; }
  private over(o: THREE.Object3D, h: number, out: THREE.Vector3) { return out.set(o.position.x, o.position.y + 1 + h, o.position.z); }
  /** What you cannot walk through. */
  solids(): THREE.Vector3[] { return this.group.visible ? [this.pool.position, this.own.position] : []; }

  /* ------------------------------------------------------------------------------------------------------- the parts */

  private read() {
    const root = this.a.now?.root ?? null;
    if (root === this.forRoot) return;
    /* the same model set down again while he is at it (a round puts its own copy there): he goes on where he was */
    if (this.jobs.length) this.cut = { name: this.making, steps: this.jobs.map((j) => j.what), t: this.jobs[0]!.t, at: performance.now() };
    const view = this.view && !this.view.back ? { ...this.view } : null;
    this.finish(false);
    this.together();
    this.forRoot = root; this.parts = []; this.lampOff();
    if (!root || !this.a.now) { bumpAnvil(); return; }
    const url = this.a.now.url, size = Math.max(this.a.now.dims.x, this.a.now.dims.y, this.a.now.dims.z);
    root.updateMatrixWorld(true);
    const off = partOff(url);
    root.traverse((o) => {
      const s = slotOf(o.name);
      if (!s) return;
      const group = groupOf(s.slot);
      /* the pull is in the gun's axes: turned into the bone's parent's */
      const dir = new THREE.Vector3(...s.pull).multiplyScalar(size);
      const rot = root.getWorldQuaternion(new THREE.Quaternion()), par = o.parent!.getWorldQuaternion(new THREE.Quaternion()).invert();
      dir.applyQuaternion(par.multiply(rot));
      let p = this.parts.find((x) => x.group === group);
      if (!p) { p = { group, kind: s.kind, nodes: [], on: !off.includes(group), out: 0, owed: false }; this.parts.push(p); }
      p.nodes.push({ o, rest: new THREE.Vector3(), pull: dir });
    });
    /* rails hold a light or a laser: the bone's own pieces say which */
    for (const p of this.parts) if (p.group === "rail" && p.nodes.some((n) => { let beam = false; n.o.traverse((c) => { if (/^a_beam/i.test(c.name)) beam = true; }); return beam; })) p.kind = "Laser";
    const cut = this.cut && this.cut.name === baseName(url) && performance.now() - this.cut.at < 20_000 ? this.cut : null;
    this.cut = null;
    if (cut) { this.make(cut.steps, false); this.jobs[0]!.t = Math.min(cut.t, startOf("pull")); if (view) this.view = view; else if (cut.steps[0] === "whole" && this.a.state === "up") this.stepBack(); if (this.st.rounds?.id) this.lastRound = this.st.rounds.id; } else this.plan(url);
    for (const p of this.parts) this.show(p);
    this.tune();
    bumpAnvil();
  }
  /** Which of it the smith still has to make. */
  private plan(url: string) {
    const a = this.a, kind = itemKind(a.now!.name, url);
    if (kind !== "gun" && kind !== "lantern") return;
    const name = baseName(url), seen = readSeen(), had = seen.includes(name), round = a.now!.id.startsWith("round:");
    const roundId = round ? this.st.rounds?.id ?? "" : "", same = round && roundId === this.lastRound;
    this.lastRound = roundId;
    const steps = forgePlan({ seen: had, sameGun: same, groups: this.parts.filter((p) => p.on).map((p) => p.group) });
    if (!had) keepSeen([...seen, name]);
    if (steps.length) this.make(steps, steps[0] === "whole");
  }
  /** Makes it all again, from the lava. */
  again() { if (!this.a.now) return; this.finish(false); this.together(); this.make(["whole", ...this.parts.filter((p) => p.on).map((p) => p.group)], true); }
  private make(steps: string[], wide: boolean) {
    /* 🔊 SOUNDEAR: a round of sounds: his hammer would be heard over what is being judged */
    if (this.st.rounds?.shown?.item.sound) return;
    this.settle();
    this.making = baseName(this.a.now!.url);
    this.group.visible = this.smith.body.root.visible = true;
    for (const p of this.parts) if (steps.includes(p.group)) { p.owed = true; this.show(p); }
    this.jobs = steps.map((what) => ({ what, t: 0, speed: what === "whole" ? 1 : 1.9, started: false, show: null, skin: null }));
    if (wide && this.a.state === "up") this.stepBack();
    this.st.wakeFights(); bumpAnvil();
  }
  /** The view goes back far enough to see him work, and comes in again after. */
  private stepBack() {
    const st = this.st, c = st.controls;
    if (st.flyer?.on) return;
    this.view = { p: st.camera.position.clone(), t: c.target.clone(), back: false, k: 0 };
  }
  private moveView(dt: number) {
    const s = this.view;
    if (!s) return;
    const st = this.st;
    if (st.flyer?.on || this.a.state !== "up") { this.view = null; return; }
    s.k = Math.min(1, s.k + dt / 0.6);
    const k = 1 - Math.exp(-dt * 7);
    const t = s.back ? s.t : this.spot(LOOK_AT, this.turn, this.look.at);
    const p = s.back ? s.p : this.spot(LOOK_FROM, this.turn, this.look.from);
    st.controls.target.lerp(t, k); st.camera.position.lerp(p, k);
    st.controls.update();
    if (s.back && (s.k >= 1 && st.camera.position.distanceToSquared(s.p) < 1e-4)) this.view = null;
  }
  get busy() { return this.jobs.length > 0; }
  /** What he is making now, for the strip. */
  get doing(): string | null { return this.jobs[0]?.what ?? null; }
  get left() { return this.jobs.length; }

  /** All of it there at once (Skip, or another model goes on). */
  /** 🔊 SOUNDEAR: his view of the smith let go where it is (a round of sounds sets its own). */
  letView() { this.view = null; }
  finish(say = true) {
    for (const j of this.jobs) this.drop(j);
    const had = this.jobs.length > 0;
    this.jobs = [];
    for (const p of this.parts) if (p.owed) { p.owed = false; this.show(p); }
    if (this.view) { this.view.back = true; this.view.k = 0; }
    if (had && say) { this.st.wakeFights(); bumpAnvil(); }
  }
  private drop(j: Job) { j.skin?.off(); j.skin = null; if (j.show && j.what !== "whole") j.show.removeFromParent(); j.show = null; }

  /* ------------------------------------------------------------------------------------------------- one piece, made */

  /** True while the whole model is in the tongs (the anvil does not move it then). */
  get holdsWhole() { return this.jobs[0]?.what === "whole"; }
  private begin(j: Job) {
    j.started = true; this.wasK = 0;
    const now = this.a.now!;
    if (j.what === "whole") { j.show = now.root; j.skin = new HeatSkin(now.root); return; }
    const part = this.parts.find((p) => p.group === j.what);
    if (!part) return;
    /* a copy of the part, its middle at 0, in the world's size: the tongs carry that */
    const g = new THREE.Group(), inner = new THREE.Group();
    g.name = "forge_piece";
    this.a.holder.updateMatrixWorld(true);
    const k = this.a.holder.getWorldScale(new THREE.Vector3()).x, hq = this.a.holder.quaternion.clone().invert();
    for (const n of part.nodes) {
      const c = n.o.clone(true); c.visible = true;
      c.traverse((x) => { if (/^(a_)?beam/i.test(x.name)) x.visible = false; });
      n.o.matrixWorld.decompose(c.position, c.quaternion, c.scale);
      c.position.sub(this.a.holder.position).applyQuaternion(hq); c.quaternion.premultiply(hq);
      inner.add(c);
    }
    inner.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(inner, true);
    if (!b.isEmpty()) inner.position.copy(b.getCenter(v)).negate();
    g.userData.home = inner.position.clone().negate(); g.userData.k = k;
    g.add(inner); this.st.scene.add(g);
    this.st.sun.dress(g);
    j.show = g; j.skin = new HeatSkin(g);
  }
  /** Where this piece ends up: on J's anvil, or at its place on the gun. */
  private goal(j: Job, out: THREE.Vector3): THREE.Vector3 {
    if (j.what === "whole") { out.copy(this.a.top); out.y += this.a.state === "up" ? 0.34 : 0.1; return out; }
    const home = j.show?.userData.home as THREE.Vector3 | undefined;
    return (home ? out.copy(home) : out.set(0, 0, 0)).applyQuaternion(this.a.holder.quaternion).add(this.a.holder.position);
  }
  /** Round the smith from one place to another: his arm's sweep, not a straight line through his belly. */
  private sweep(from: THREE.Vector3, to: THREE.Vector3, k: number, out: THREE.Vector3) {
    const s = this.smith.body.root.position, a0 = Math.atan2(from.x - s.x, from.z - s.z), r0 = Math.hypot(from.x - s.x, from.z - s.z);
    let d = Math.atan2(to.x - s.x, to.z - s.z) - a0; d = Math.atan2(Math.sin(d), Math.cos(d));
    const a = a0 + d * k, r = r0 + (Math.hypot(to.x - s.x, to.z - s.z) - r0) * k;
    return out.set(s.x + Math.sin(a) * r, from.y + (to.y - from.y) * k + Math.sin(k * Math.PI) * 0.12, s.z + Math.cos(a) * r);
  }
  private work(dt: number) {
    const j = this.jobs[0];
    if (!j) return;
    if (!j.started) this.begin(j);
    j.t += dt * j.speed;
    const { step, k } = forgeAt(j.t), e = ease(k);
    const at = this.way, high = this.over(this.pool, 0.35, at.high), deep = this.over(this.pool, -0.12, at.deep), own = this.over(this.own, 0.07, at.own);
    let open = 0.15, hammer = -1, hit = false;
    this.walkIn(step === "turn" ? e : step === "strike" ? 1 : step === "carry" ? 1 - e : 0, dt);
    switch (step) {
      case "reach": this.tip.lerp(high, 1 - Math.exp(-dt * 12)); open = 0.8; break;
      case "dip": this.tip.lerpVectors(high, deep, e); open = 0.8 * (1 - e); break;
      case "pull": this.tip.lerpVectors(deep, high, e); break;
      /* 💍 ITEMFIX: the hammer comes up as he turns to his anvil, so the first blow starts from it raised */
      case "turn": this.sweep(high, own, e, this.tip); if (k > 0.3) hammer = 1; break;
      case "strike": {
        /* 💍 ITEMFIX: the piece is held still in the jaws (no bob, no slide); each blow knocks it a hair down */
        this.tip.copy(own); this.tip.y -= 0.008 * this.jolt; hammer = hammerAt(k);
        /* the frame of a blow shows the hammer down on the work, however long the frame was */
        if (blows(this.wasK, k) > 0) { hit = true; hammer = 0; }
        this.wasK = k; break;
      }
      case "carry": this.sweep(own, this.goal(j, at.goal), e, this.tip); break;
      case "set": this.goal(j, this.tip); open = 0.5 * e; break;
      default: this.sweep(this.goal(j, at.goal), this.over(this.own, 0.3, at.wait), e, this.tip); open = 0.5;
    }
    /* the piece itself: in the lava it is out of sight, then in the jaws, then set */
    const held = j.t >= startOf("dip") + 0.3 && j.t < startOf("back");
    if (j.show) {
      if (j.what === "whole") { this.a.holder.visible = held; if (held) { this.a.holder.position.copy(this.tip); this.a.holder.quaternion.slerp(this.a.turn, 1 - Math.exp(-dt * 6)); this.a.holder.updateMatrixWorld(true); } }
      else { j.show.visible = held; j.show.position.copy(this.tip); j.show.quaternion.copy(this.a.holder.quaternion); }
    }
    /* 💍 ITEMFIX: each blow brightens the piece for a moment */
    if (j.skin) j.skin.heat = Math.min(1, heatAt(j.t) + this.hitGlow * 0.3);
    this.pose(this.tip, open, hammer, own, dt);
    if (hit) {
      const head = this.headAt();
      this.miss = head.distanceTo(this.strikeSpot(own));
      this.sparks.burst(head.y > own.y + 0.3 ? own : head.setY(own.y + 0.03), 0.45);
      this.glow.position.copy(own).y += 0.04;
      this.hitGlow = 1; this.jolt = 1; this.strikes++;
      clang(this.st.camera.position.distanceTo(own));
    }
    if (j.t >= startOf("back") && j.show) this.hand(j);
    if (step === "done") { this.jobs.shift(); if (!this.jobs.length) { if (this.view) { this.view.back = true; this.view.k = 0; } this.st.sun.stale = true; } bumpAnvil(); }
  }
  /** It is on: the last of its heat leaves it there. */
  private hand(j: Job) {
    this.given++;
    const part = this.parts.find((p) => p.group === j.what);
    if (part) { part.owed = false; this.show(part); }
    j.skin?.off(); j.skin = null;
    if (j.what !== "whole") j.show?.removeFromParent();
    else this.a.holder.visible = true;
    const on = j.what === "whole" ? [j.show!] : (part?.nodes.map((n) => n.o) ?? []);
    for (const o of on) { const s = new HeatSkin(o); s.heat = 0.25; this.cooling.push({ skin: s, left: 1 }); }
    j.show = null;
    bumpAnvil();
  }
  /** His body: he turns to the tongs' end, the right fist behind it, the left one with the hammer. */
  private pose(tip: THREE.Vector3, open: number, hammer: number, own: THREE.Vector3, dt: number) {
    const b = this.smith.body, r = b.root, yaw = Math.atan2(tip.x - r.position.x, tip.z - r.position.z);
    let d = yaw - r.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
    r.rotation.y += d * (1 - Math.exp(-dt * 14));
    b.walk(Math.min(1.2, Math.max(Math.abs(d) * 2, this.stepSpeed * 2.2)), dt);
    r.updateMatrixWorld(true);
    const at = b.upper.worldToLocal(this.body.at.copy(tip)), shoulder = v.set(-6 / 16, 1.3, 0.1), dir = w.copy(at).sub(shoulder), far = dir.length();
    dir.normalize();
    const fist = this.body.fist.copy(at).addScaledVector(dir, -Math.min(LONG / 0.9375, Math.max(0.25, far - 0.12)));
    b.right.reach(fist, 1);
    this.smith.tongs.root.position.copy(fist);
    this.smith.tongs.root.quaternion.setFromUnitVectors(v.set(0, 0, 1), this.body.jaw.copy(at).sub(fist).normalize());
    /* 💍 ITEMFIX: the jaws ease open and shut (they jumped between steps) */
    this.openNow += (open - this.openNow) * (1 - Math.exp(-dt * 14));
    this.smith.tongs.open(this.openNow);
    /* 💍 ITEMFIX: the hammer arm comes in and goes out over a moment instead of jumping to the work; while it swings it
       follows the blow exactly, and its aim is moved by what the head missed by at the last landings */
    this.armW += ((hammer >= 0 ? 1 : 0) - this.armW) * (1 - Math.exp(-dt * 9));
    if (hammer >= 0) {
      const o = b.upper.worldToLocal(this.body.work.copy(own)), fast = this.armW > 0.97 ? 1 : 1 - Math.exp(-dt * 16);
      /* where the head would be, down on the work, worked out before the blow (the arm's pose put back after) */
      if (this.armW > 0.3) this.probeAim(o, own);
      b.left.reach(v.set(o.x + 0.2, o.y + 0.28 + hammer * 0.5, Math.max(0.25, o.z - 0.35)).add(this.aimFix), fast);
      const angle = Math.PI / 2 + 0.5 - hammer * 0.9;
      this.smith.hammer.rotation.x += (angle - this.smith.hammer.rotation.x) * fast;

    } else { b.rest(Math.min(1, dt * 9), "left"); this.smith.hammer.rotation.x *= Math.exp(-dt * 6); }
    const h = b.head; h.rotation.x += (Math.max(-0.1, Math.min(0.55, 1.6 - at.y)) * 0.6 - h.rotation.x) * Math.min(1, dt * 8); h.rotation.y *= 0.9;
  }

  /** 💍 ITEMFIX: toward his own anvil (`want` 0 at his place … 1 in reach of the work), eased so he never jumps. */
  private walkIn(want: number, dt: number) {
    if (!Number.isFinite(this.home.x)) { this.stepSpeed = 0; return; }
    const r = this.smith.body.root, to = w.copy(this.own.position).sub(this.home).setY(0), far = to.length();
    /* in for the blows and still short of the work: a shuffle nearer, never into the anvil */
    if (want > 0.4 && this.stepIn > 0.4 && this.armW > 0.3 && this.short > 0.04) this.inMore = Math.min(0.3, this.inMore + dt * 1.2);
    const reach = Math.max(0, Math.min(far - 0.5, far - 0.78 + this.inMore));
    const was = this.stepIn;
    this.stepIn += (want - this.stepIn) * (1 - Math.exp(-dt * 6));
    if (Math.abs(want - this.stepIn) < 1e-3) this.stepIn = want;
    const k = ease(this.stepIn);
    r.position.copy(this.home).addScaledVector(to.normalize(), reach * k);
    r.position.y = this.level(r.position.x, r.position.z);
    this.stepSpeed = dt > 0 ? (Math.abs(this.stepIn - was) * reach) / dt : 0;
  }
  /** 💍 ITEMFIX: the middle of the hammer's head in the world (a working value: read it before asking again). */
  private headAt(): THREE.Vector3 {
    const head = this.smith.hammer.children[1] ?? this.smith.hammer;
    this.smith.body.root.updateMatrixWorld(true);
    return this.box.setFromObject(head).getCenter(this.headOut);
  }
  /** 💍 ITEMFIX: where the head's middle is when it sits on the work: half its own height over the piece (a working value too). */
  private strikeSpot(own: THREE.Vector3) { const b = this.box.setFromObject(this.smith.hammer.children[1] ?? this.smith.hammer); return this.spotOut.copy(own).setY(own.y + Math.max(0.03, (b.max.y - b.min.y) / 2)); }
  /** 💍 ITEMFIX: the arm is put down on the work as it would be at the blow, the head's miss moves the swing's aim (in the
   *  smith's own space), twice, and the arm and hammer are put back as they were. */
  private probeAim(o: THREE.Vector3, own: THREE.Vector3) {
    const b = this.smith.body, arm = b.left as unknown as { at: THREE.Vector3 }, keep = this.aim.keep.copy(arm.at), turn = this.smith.hammer.rotation.x;
    const want = this.strikeSpot(own);
    for (let i = 0; i < 2; i++) {
      b.left.reach(q2.set(o.x + 0.2, o.y + 0.28, Math.max(0.25, o.z - 0.35)).add(this.aimFix), 1);
      this.smith.hammer.rotation.x = Math.PI / 2 + 0.5;
      const d = b.upper.worldToLocal(this.aim.want.copy(want)).sub(b.upper.worldToLocal(this.aim.got.copy(this.headAt())));
      this.aimFix.addScaledVector(d, 0.8);
      if (this.aimFix.length() > 1.2) this.aimFix.setLength(1.2);
    }
    this.short = this.headAt().distanceTo(want);
    arm.at.copy(keep); this.smith.hammer.rotation.x = turn;
  }

  /* ------------------------------------------------------------------------------------------- live: apart, on, numbers */

  private show(p: Part) { for (const n of p.nodes) n.o.visible = p.on && !p.owed; }
  setApart(on: boolean) { this.apartTo = on ? 1 : 0; this.st.wakeFights(); bumpAnvil(); }
  get isApart() { return this.apartTo === 1; }
  wear(group: string, on: boolean) {
    const p = this.parts.find((x) => x.group === group);
    if (!p || p.on === on) return;
    p.on = on; this.show(p); this.tune();
    /* put back on, it comes in from where it hangs when the gun is apart */
    p.out = on ? 1 : p.out;
    this.st.sun.stale = true; this.st.wakeFights(); bumpAnvil();
  }
  private together() { for (const p of this.parts) { for (const n of p.nodes) { const last = n.o.userData.forgeAt as THREE.Vector3 | undefined; if (last && last.distanceToSquared(n.o.position) <= 1e-14) n.o.position.sub(n.rest); n.rest.set(0, 0, 0); delete n.o.userData.forgeAt; } p.out = 0; } this.apart = this.apartTo = 0; }
  /** Bones a clip moves are set again by it every frame: only what this added is taken off and put on. */
  private spread(dt: number): boolean {
    let moving = false;
    for (const p of this.parts) {
      const to = this.apartTo, was = p.out;
      p.out += (to - p.out) * (1 - Math.exp(-dt * 7));
      if (Math.abs(to - p.out) < 0.002) p.out = to;
      if (p.out !== was) moving = true;
      for (const n of p.nodes) {
        const now = v.copy(n.pull).multiplyScalar(ease(p.out));
        const last = n.o.userData.forgeAt as THREE.Vector3 | undefined;
        /* the clip wrote it since: what it holds now is its own place */
        if (!last || last.distanceToSquared(n.o.position) > 1e-14) n.rest.set(0, 0, 0);
        n.o.position.sub(n.rest).add(now);
        n.rest.copy(now);
        (n.o.userData.forgeAt = last ?? new THREE.Vector3()).copy(n.o.position);
      }
    }
    return moving;
  }
  /** The numbers J set on each part, on the model. */
  tune() {
    const now = this.a.now;
    if (!now || this.disposed) return;
    const url = now.url;
    wearShape(now.root, url);
    const light = this.parts.find((p) => p.kind === "Light" && p.on);
    if (light) this.lampOn(light, partValues(url, light.group)); else this.lampOff();
    const laser = this.parts.filter((p) => p.kind === "Laser");
    for (const p of laser) for (const n of p.nodes) beamFor(n.o, partValues(url, p.group));
    this.st.dirty = true;
  }
  private lampOn(p: Part, val: Values) {
    if (!this.lamp) { this.lamp = new THREE.SpotLight(0xffffff, 0, 40, 0.4, 0.5, 1.6); this.lamp.name = "forge_lamp"; this.st.scene.add(this.lamp, this.lamp.target); }
    if (!this.beam) { this.beam = new THREE.Mesh(); this.beam.name = "__forge_beam"; this.beam.raycast = () => {}; this.st.scene.add(this.beam); }
    lampFor(this.lamp, this.beam, val, partWords(this.a.now!.url, p.group));
    this.lamp.userData.part = p;
  }
  private lampOff() { if (this.lamp) this.lamp.intensity = 0; if (this.beam) this.beam.visible = false; }
  private aimLamp() {
    const l = this.lamp, p = l?.userData.part as Part | undefined, root = this.a.now?.root;
    if (!l || !p || !root || l.userData.full === undefined) return;
    const on = p.on && !p.owed && this.a.holder.visible && this.a.state === "up" && !this.holdsWhole;
    l.intensity = on ? (l.userData.full as number) : 0;
    this.beam!.visible = on;
    if (!on) return;
    const dir = v.set(1, 0, 0).applyQuaternion(root.getWorldQuaternion(q));
    const at = p.nodes[0]!.o.getWorldPosition(w).addScaledVector(dir, 0.05);
    l.position.copy(at); l.target.position.copy(at).add(dir); l.target.updateMatrixWorld();
    this.beam!.position.copy(at); this.beam!.quaternion.setFromUnitVectors(AHEAD, dir);
  }

  /** The part under a ray (a press, the pointer), or null. */
  partAt(mesh: THREE.Object3D): Part | null {
    for (let o: THREE.Object3D | null = mesh; o; o = o.parent) { const p = this.parts.find((x) => x.nodes.some((n) => n.o === o)); if (p) return p; }
    return null;
  }
  /** The middle of a part in the world (the strip's line, the light). */
  spotOf(group: string): THREE.Vector3 | null {
    const p = this.parts.find((x) => x.group === group);
    if (!p) return null;
    const b = new THREE.Box3();
    for (const n of p.nodes) b.union(new THREE.Box3().setFromObject(n.o));
    return b.isEmpty() ? null : b.getCenter(new THREE.Vector3());
  }

  step(dt: number) {
    if (this.disposed) return;
    this.read();
    /* a time that is no time (NaN once in a sum never leaves it), none, or backwards: nothing moves */
    if (!Number.isFinite(dt) || dt <= 0) return;
    this.clock += dt;
    let moving = false;
    if (this.group.visible) { if (this.lava.draw(this.clock)) moving = true; if (!this.jobs.length) this.idle(dt); }
    if (this.jobs.length) { this.work(Math.min(dt, 0.1)); moving = true; }
    if (this.view) { this.moveView(dt); moving = true; }
    if (this.parts.length && this.spread(dt)) { moving = true; this.st.sun.stale = true; }
    if (this.cooling.length) {
      let kept = 0;
      for (let i = 0; i < this.cooling.length; i++) {
        const c = this.cooling[i]!;
        c.left -= dt; c.skin.heat = Math.max(0, c.left) * 0.25;
        if (c.left <= 0) c.skin.off(); else this.cooling[kept++] = c;
      }
      this.cooling.length = kept; moving = true;
    }
    if (this.sparks.step(dt)) moving = true;
    /* 💍 ITEMFIX: the glow at the hit fades; the knock settles */
    if (this.hitGlow > 0.002 || this.jolt > 0.002) {
      this.hitGlow *= Math.exp(-dt * 9); this.jolt *= Math.exp(-dt * 22);
      this.glow.visible = this.hitGlow > 0.02; this.glow.scale.setScalar(0.25 + this.hitGlow * 0.5);
      (this.glow.material as THREE.SpriteMaterial).opacity = Math.min(1, this.hitGlow * 1.2);
      moving = true;
    } else if (this.glow.visible) this.glow.visible = false;
    this.aimLamp();
    if (moving) this.st.dirty = true;
  }
  private idle(dt: number) {
    const b = this.smith.body, c = this.st.camera.position;
    if (!this.st.flyer?.on && this.inTheWay()) this.settle();
    if (c.distanceToSquared(b.root.position) > 400) return;
    const rest = this.over(this.own, 0.25 + Math.sin(this.clock * 1.5) * 0.008, this.way.own);
    this.walkIn(0, dt);
    this.tip.lerp(rest, 1 - Math.exp(-dt * 5));
    this.pose(this.tip, 0.3, -1, rest, dt);
  }
  state() {
    return {
      busy: this.busy, doing: this.doing, left: this.left, step: this.jobs[0] ? forgeAt(this.jobs[0].t).step : null, strikes: this.strikes, miss: Number.isFinite(this.miss) ? Math.round(this.miss * 1000) / 1000 : null, aim: this.aimFix.toArray().map((x) => Math.round(x * 100) / 100), reach: this.smith.body.left.miss(this.headAt()), glow: Math.round(this.hitGlow * 100) / 100, arm: Math.round(this.armW * 100) / 100, given: this.given, apart: this.isApart, shown: this.group.visible,
      parts: this.parts.map((p) => ({ group: p.group, kind: p.kind, on: p.on, owed: p.owed, visible: p.nodes.every((n) => n.o.visible), out: Math.round(p.out * 100) / 100 })),
      lamp: this.lamp ? Math.round(this.lamp.intensity * 100) / 100 : 0, key: this.a.now ? partKey(this.a.now.url) : null,
      tongs: this.jobs[0] ? Math.round(this.smith.tongs.root.getWorldPosition(new THREE.Vector3()).distanceTo(this.tip) * 1000) / 1000 : null,
    };
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.finish(false); this.lampOff();
    for (const c of this.cooling) c.skin.off();
    this.cooling.length = 0;
    this.lamp?.target.removeFromParent(); this.lamp?.removeFromParent(); this.lamp?.dispose(); this.lamp = null;
    if (this.beam) {
      this.beam.removeFromParent(); this.beam.geometry.dispose();
      for (const m of [this.beam.material].flat()) m.dispose();
      this.beam = null;
    }
    this.sparks.mesh.geometry.dispose(); (this.sparks.mesh.material as THREE.Material).dispose(); this.sparks.mesh.dispose();
    for (const o of [this.group, this.smith.body.root, this.sparks.mesh, this.glow]) o.removeFromParent();
    this.lava.tex.dispose(); this.glow.material.map?.dispose(); this.glow.material.dispose();
  }
}

/** 💍 ITEMFIX: the flash where the hammer lands: a soft orange glow facing the eye (no light added, so nothing in the
 *  world has to be drawn again a new way). */
function hitGlow(): THREE.Sprite {
  const c = typeof document === "undefined" ? null : document.createElement("canvas");
  let map: THREE.Texture | null = null;
  if (c) {
    c.width = c.height = 32;
    const g = c.getContext("2d");
    if (g) { const r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, "rgba(255,240,190,1)"); r.addColorStop(0.35, "rgba(255,150,40,0.75)"); r.addColorStop(1, "rgba(255,80,0,0)"); g.fillStyle = r; g.fillRect(0, 0, 32, 32); }
    map = new THREE.CanvasTexture(c);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: 0xffb060, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0 }));
  s.name = "forge hit glow"; s.visible = false; s.raycast = () => {};
  return s;
}

/* ---- the blow, made here (no file): a short ring of metal ---- */
let audio: AudioContext | null = null;
function clang(d: number) {
  if (typeof window === "undefined" || d > 24 || !(navigator.userActivation?.hasBeenActive ?? true)) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") void audio.resume();
    const t = audio.currentTime, out = audio.createGain();
    out.gain.value = 0.13 * Math.max(0, 1 - d / 24); out.connect(audio.destination);
    for (const [f, a, s] of [[2140, 1, 0.35], [3310, 0.6, 0.22], [5230, 0.35, 0.12], [420, 0.7, 0.06]] as const) {
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = f < 500 ? "square" : "sine"; o.frequency.value = f * (0.98 + Math.random() * 0.04);
      g.gain.setValueAtTime(a, t); g.gain.exponentialRampToValueAtTime(0.001, t + s);
      o.connect(g).connect(out); o.start(t); o.stop(t + s);
    }
  } catch { /* no sound here */ }
}
