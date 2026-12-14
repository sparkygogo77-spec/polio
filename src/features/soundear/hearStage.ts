"use client";
/**
 * 🔊 SOUNDEAR: the sandbox, heard. Once a frame it looks at who plays which clip and where in it (the first model, every
 * guest, the herds, the zombies, the stand-ins) and gives each its sounds at their place. It reads the stage and changes
 * nothing in it. A hit or a death that came without its clip is still heard, from the body it happened to.
 */
import * as THREE from "three";
import { useSounds } from "@/features/sound/store";
import { preyFieldOf } from "@/features/creatures/prey";
import type { ModelStage } from "../models/viewer";
import { ClipEar, setEar, setRoom } from "./ear";
import { thingOf, type Moment } from "./earRules";

/** The herds' animals by the voice they share, and how much higher each speaks (a chicken is no cow). */
const HERD: Record<string, [thing: string, rate: number]> = { cow: ["cow", 1], sheep: ["cow", 1.45], pig: ["cow", 1.3], chicken: ["cow", 2.6], wolf: ["wolf", 1.1] };
interface Beast { ear: ClipEar; hp?: number; dead?: boolean; was?: number; next: number; pace?: number }
interface Ears { beasts: Map<string, Beast>; seen: number; gun: { mag: number; reload: number } | null }
const ears = new WeakMap<ModelStage, Ears>();
const Q = new THREE.Vector3();

function beast(E: Ears, id: string, thing: string): Beast {
  let b = E.beasts.get(id);
  if (!b || b.ear.thing !== thing) { b?.ear.hush(); b = { ear: new ClipEar(thing, id), next: performance.now() / 1000 + 2 + Math.random() * 10 }; E.beasts.set(id, b); }
  return b;
}
/** The clip the first model shows most of now. */
function mainClip(st: ModelStage): { clip: string; time: number; seconds: number } | null {
  const m = st.mixer as unknown as { _actions?: THREE.AnimationAction[]; _nActiveActions?: number } | null;
  if (!m?._actions) return null;
  let best: THREE.AnimationAction | null = null, w = 0.35, n = 0;
  for (let i = 0; i < (m._nActiveActions ?? 0); i++) { const a = m._actions[i]!, k = a.enabled && !a.paused ? a.getEffectiveWeight() : 0; if (k > 0.9) n++; if (k > w) { w = k; best = a; } }
  /* a file opened by itself plays every clip it has at once: that is no one move */
  if (!best || (n > 1 && !st.life)) return null;
  const c = best.getClip();
  return { clip: c.name, time: best.time, seconds: c.duration };
}

export function hearStage(st: ModelStage, held: boolean) {
  const S = useSounds.getState(), w = st.world;
  setEar(S.inModels);
  let E = ears.get(st);
  if (!E) { E = { beasts: new Map(), seen: 0, gun: null }; ears.set(st, E); }
  if (!w) { if (!st.flyer?.on) setRoom(null); } else {
    const cam = st.camera, one = st.oneWorld();
    setRoom({
      ear: () => cam.position,
      right: () => { const e = cam.matrixWorld.elements, l = Math.hypot(e[0]!, e[2]!) || 1; return [e[0]! / l, e[2]! / l]; },
      /* the block itself: `solidAt` also calls all that is under a roof solid, and a room would be one wall */
      solid: (x, y, z) => one.solid(x, y, z),
      wet: (x, y, z) => { const top = one.waterAt(x, z); return top !== null && y < top && y > one.heightAt(x, z) - 1; },
    });
  }
  /* a sound round is up: the herds and everyone else keep quiet while he judges it */
  if (held || !S.inModels || st.rounds?.shown?.item.sound) return;
  const now = performance.now(), sec = now / 1000, here = new Set<string>();
  /* the log of the fights: what came since the last look */
  const log = st.fightLog, fresh = log.filter((e) => (e as { heard?: boolean }).heard !== true);
  for (const e of fresh) (e as { heard?: boolean }).heard = true;

  /* the first model */
  const name = `${st.mainName()} ${st.src ?? ""}`, me = thingOf(name), mc = mainClip(st);
  if (me && !isItem(me.id)) {
    here.add("main");
    const b = beast(E, "main", me.id), at = w ? Q.copy(w.base).setY(w.base.y + st.mainRadius() * 0.6).clone() : null;
    /* a sound he made himself for this clip in the studio plays instead of mine (`ClipSounds.tsx`) */
    const his = !!mc && S.sounds.some((s) => s.cues.some((c) => c.clip === mc.clip));
    if (mc) b.ear.step(mc.clip, mc.time, mc.seconds, { at, now, silent: his });
    hurts(b, st.status, at, sec);
  }
  /* everyone else */
  for (const g of st.guests) {
    const t = thingOf(`${g.name} ${g.root.name}`) ?? thingOf(g.clips[0]?.name ?? "");
    if (!t || isItem(t.id)) continue;
    here.add(g.id);
    const b = beast(E, g.id, t.id), c = g.clipNow(), at = Q.copy(g.base).setY(g.base.y + g.radius * 0.6).clone();
    if (c.clip) b.ear.step(c.clip, c.time, c.duration, { at, now });
    hurts(b, g.status, at, sec);
  }
  for (const e of fresh) if (e.kind === "hit" && !e.blocked) {
    const b = E.beasts.get(e.from);
    /* a blow with no bite in its clip */
    if (b && b.ear.since("attack") > 0.9 && b.ear.since("step") > 0.12) b.ear.say("attack", { at: { x: e.at[0], y: (st.groundAt(e.at[0], e.at[1]) ?? 0) + 1, z: e.at[1] }, skip: 0.3 });
  }
  if (w) {
    herds(st, E, here, sec);
    zombies(st, E, here);
    standins(st, E, here);
  }
  if (E.beasts.size > here.size && now - E.seen > 1000) { E.seen = now; for (const [id, b] of E.beasts) if (!here.has(id)) { b.ear.hush(); E.beasts.delete(id); } }
}
const isItem = (id: string) => id.startsWith("gun_");

/** Its health went down, or it died, and its clip said nothing of it. */
function hurts(b: Beast, s: { hp: number; dead?: boolean }, at: { x: number; y: number; z: number } | null, sec: number, rate = 1) {
  const fell = b.hp !== undefined && s.hp < b.hp - 1e-6, died = !!s.dead && b.dead === false;
  if (died) { if (b.ear.since("death") > 2) b.ear.say("death", { at, now: sec, rate }); }
  else if (fell && !s.dead && b.ear.since("hurt") > 0.45) b.ear.say("hurt", { at, now: sec, rate });
  b.hp = s.hp; b.dead = !!s.dead;
}

function herds(st: ModelStage, E: Ears, here: Set<string>, sec: number) {
  for (const p of preyFieldOf(st.scene).list) {
    const v = HERD[p.kind];
    if (!v) continue;
    here.add(p.id);
    const b = beast(E, p.id, v[0]), rate = v[1] * (p.young ? 1.35 : 1), at = p.at.clone();
    hurts(b, { hp: p.hp, dead: p.dead }, at, sec, rate);
    if (p.dead) continue;
    if (sec > b.next) { b.next = sec + 9 + Math.random() * 22; b.ear.say("idle", { at, now: sec, all: true, rate }); }
    if (p.kind === "wolf" && p.pace > 4 && b.ear.since("attack") > 2.2 && Math.random() < 0.004) b.ear.say("attack", { at, now: sec, rate });
  }
}

function zombies(st: ModelStage, E: Ears, here: Set<string>) {
  const Z = st.zombieMode;
  if (!Z?.on) { E.gun = null; return; }
  const sec = performance.now() / 1000;
  for (const z of Z.zs) {
    const id = `zombie:${z.id}`; here.add(id);
    const b = beast(E, id, "zombie"), at = { x: z.p.x, y: z.p.y + 1.5, z: z.p.z }, rate = 0.86 + ((z.id * 37) % 28) / 100;
    if (!z.alive) { if (b.dead !== true) { b.dead = true; b.ear.say("death", { at, rate }); } continue; }
    const was = b.was ?? 0; b.was = z.swipeT;
    if (z.swipeT > was + 0.3) b.ear.say("attack", { at, rate });
    if (b.hp !== undefined && z.body.hp < b.hp) b.ear.say("hurt", { at, rate });
    b.hp = z.body.hp; b.dead = false;
    if (sec > b.next && z.rise <= 0) { b.next = sec + 4 + Math.random() * 9; b.ear.say(Math.random() < 0.25 ? "roar" : "idle", { at, rate, all: true }); }
    const step = Math.floor(z.moved / 0.75); if (b.pace !== undefined && step !== b.pace) b.ear.say("step", { at, rate });
    b.pace = step;
  }
  /* the mode's own 1911, when it is that one that fires (the one in your hand speaks for itself) */
  const g = Z.gun, was = E.gun;
  if (was && !(st.flyer?.on && st.flyer.kit && (st.flyer.kit as unknown as { holdsGun?: () => boolean }).holdsGun?.())) {
    const ear = beast(E, "zombie-gun", "gun_pistol").ear, p = st.flyer?.on ? null : Z.playerAt();
    if (g.mag < was.mag) ear.say("shot", { at: p });
    if (g.reload > 0 && was.reload <= 0) for (const [m, s] of [["mag_release", 0.27], ["mag_out", 0.37], ["mag_in", 1.4]] as [Moment, number][]) window.setTimeout(() => ear.say(m, { at: p }), s * 1000);
  }
  here.add("zombie-gun");
  E.gun = { mag: g.mag, reload: g.reload };
}

function standins(st: ModelStage, E: Ears, here: Set<string>) {
  const mobs = (st.gen as unknown as { mobs?: { list: { kind: string; x: number; z: number; root: THREE.Object3D; hiss: number; doing: string }[] } } | null)?.mobs;
  mobs?.list.forEach((m, i) => {
    const id = `standin:${i}`; here.add(id);
    const b = beast(E, id, m.kind), sec = performance.now() / 1000, at = { x: m.x, y: m.root.position.y + 1.5, z: m.z };
    if (m.kind === "creeper") { if (m.hiss > 0 && !(b.was ?? 0)) b.ear.say("attack", { at }); b.was = m.hiss; return; }
    if (sec > b.next) { b.next = sec + 8 + Math.random() * 16; b.ear.say(/run/.test(m.doing) ? "hurt" : "idle", { at, all: true }); }
  });
}
