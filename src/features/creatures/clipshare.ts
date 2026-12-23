/**
 * 🕷 MOBSET (J, 2 Dec ~20:30: "i clicked this one type of spider and it only has one animation which is a blunder they
 * all need to be capable of all types of movement this one should be swimming"): every variant of a species gets the
 * species' whole movement set. A file missing a kind of move borrows it from a sibling file of the same species with
 * the same rig (its tracks retargeted by part name), else one is made here from its parts (a leg gait for walk, run and
 * climb; a body wave and leg paddle for swim). Where each clip came from is kept for the pane ("own", "from X", "made").
 *
 * Called from `Guest.load` with the file's own clips; returns them with the borrowed and made ones added.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { useModelList, readModelList } from "@/features/agents/coordpanel/files/data";
import { noseWay } from "./gait";
import { kindOfName, KINDS, type MoveKind } from "./movekinds";

export { KINDS, kindOfName, type MoveKind };
export type ClipFrom = { from: "own" | "borrowed" | "made"; donor?: string; kind: MoveKind | null };

const sources = new Map<string, Map<string, ClipFrom>>();
/** Where each of a file's clips came from (by clip name), once it has been filled. */
export const clipSources = (url: string): Map<string, ClipFrom> | undefined => sources.get(url);
/** The siblings it looked at and how well each one's rig fits (1 = the same parts), for tests and the handover. */
export const donorsTried = new Map<string, string[]>();
if (typeof window !== "undefined") (window as unknown as { __clipshare?: object }).__clipshare = { donorsTried, sources };

const sane = (n: string) => THREE.PropertyBinding.sanitizeNodeName(n);
/** A part's name without its file's prefix ("spider_legL1_femur" → "legl1_femur", "T1_R2_head" → "head"). */
export function partKey(name: string): string {
  let n = sane(name).toLowerCase();
  for (let i = 0; i < 4; i++) { const m = /^([a-z]\d+|spider|spiderlegs|mega|megalodon|shark|crab\d*|mammoth|orangutan|kraken|titanoboa)_(.+)$/.exec(n); if (!m) break; n = m[2]!; }
  return n;
}

type Rig = { names: Map<string, string>; rest: Map<string, THREE.Object3D>; motion: string; body: THREE.Object3D; size: number };
function rigOf(scene: THREE.Object3D): Rig {
  const names = new Map<string, string>(), rest = new Map<string, THREE.Object3D>();
  scene.traverse((o) => { if (o === scene || !o.name) return; const s = sane(o.name); rest.set(s, o); if (!names.has(partKey(o.name))) names.set(partKey(o.name), s); });
  /* The same body and motion node `Guest` finds. */
  let look: THREE.Object3D | null = null;
  scene.traverse((o) => { if (!look && /_(root|body)$/i.test(o.name)) look = o; });
  const body: THREE.Object3D = look ?? scene.children[0] ?? scene;
  const prefix = (body.name.split("_")[0] ?? "").toLowerCase();
  let motion: THREE.Object3D | null = null;
  if (prefix) scene.traverse((o) => { if (!motion && o.name.toLowerCase() === `${prefix}_motion`) motion = o; });
  if (!motion) { let o: THREE.Object3D = body; while (o.parent && o.parent !== scene) o = o.parent; motion = o; }
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(body);
  const s = box.isEmpty() ? new THREE.Vector3(1, 1, 1) : box.getSize(new THREE.Vector3());
  /* In the motion node's units (the clip's), not the world's. */
  const wscale = (motion as THREE.Object3D).parent ? (motion as THREE.Object3D).parent!.getWorldScale(new THREE.Vector3()).x || 1 : 1;
  return { names, rest, motion: sane((motion as THREE.Object3D).name), body, size: Math.max(0.2, Math.max(s.x, s.z) / wscale) };
}

/** A sibling's clips moved onto this rig: tracks of parts it has (by name), positions kept relative to each rest pose. */
export function retarget(clip: THREE.AnimationClip, from: Rig, to: Rig): THREE.AnimationClip | null {
  const tracks: THREE.KeyframeTrack[] = [];
  for (const t of clip.tracks) {
    const dot = t.name.lastIndexOf(".");
    const node = t.name.slice(0, dot), prop = t.name.slice(dot + 1);
    const target = node === from.motion ? to.motion : to.names.get(partKey(node));
    if (!target) continue;
    const nt = t.clone();
    nt.name = `${target}.${prop}`;
    if (prop === "position" && node !== from.motion) {
      const a = from.rest.get(node)?.position, b = to.rest.get(target)?.position;
      if (a && b) { const v = nt.values.slice(); for (let i = 0; i + 2 < v.length; i += 3) { v[i] = v[i]! - a.x + b.x; v[i + 1] = v[i + 1]! - a.y + b.y; v[i + 2] = v[i + 2]! - a.z + b.z; } nt.values = v; }
    }
    tracks.push(nt);
  }
  return tracks.length ? new THREE.AnimationClip(clip.name, clip.duration, tracks) : null;
}

/** How much of a sibling's animated parts this rig has (1 = the same rig). */
export function rigMatch(clips: readonly THREE.AnimationClip[], from: Rig, to: Rig): number {
  const moved = new Set<string>();
  for (const c of clips) for (const t of c.tracks) { const n = t.name.slice(0, t.name.lastIndexOf(".")); if (n !== from.motion) moved.add(n); }
  if (!moved.size) return 0;
  let hit = 0;
  for (const n of moved) if (to.names.has(partKey(n))) hit++;
  /* Over the smaller side: a sibling's props (silk, spiderlings, prey) are parts this file never had. */
  return hit / Math.max(1, Math.min(moved.size, to.names.size));
}

const loaded = new Map<string, Promise<{ scene: THREE.Object3D; clips: THREE.AnimationClip[] } | null>>();
const loadDonor = (url: string) => {
  let p = loaded.get(url);
  if (!p) { p = new GLTFLoader().loadAsync(url).then((g) => ({ scene: g.scene, clips: g.animations ?? [] }), () => { /* ♊ NEONSAND (🌋 GODWALK): a failed read is tried again next time */ loaded.delete(url); return null; }); loaded.set(url, p); }
  return p;
};

/** The species' other files with clips (newest list from the Helper), most clips first. */
async function siblings(url: string): Promise<{ url: string; name: string }[]> {
  let u: URL;
  try { u = new URL(url); } catch { return []; }
  const path = u.searchParams.get("path") ?? "", project = u.searchParams.get("project") ?? "";
  const species = path.split("/").slice(0, 2).join("/") + "/";
  if (!path.startsWith("creatures/")) return [];
  if (!useModelList.getState().list) await readModelList().catch(() => undefined);
  const groups = useModelList.getState().list?.projects.find((p) => p.id === project)?.groups ?? [];
  const files = groups.flatMap((g) => g.models as { name: string; path: string; ext: string; stats?: { clips?: number } }[])
    .filter((m) => m.ext === "glb" && m.path.startsWith(species) && m.path !== path && (m.stats?.clips ?? 0) >= 3 && !/\/env_|^env_/i.test(m.path));
  files.sort((a, b) => (b.stats?.clips ?? 0) - (a.stats?.clips ?? 0));
  return files.slice(0, 4).map((m) => { const d = new URL(url); d.searchParams.set("path", m.path); return { url: d.toString(), name: m.name }; });
}

const SWIM = /swim|paddle|glide|cruise|jet|propel|drift/i;
/** A walker in deep water with a swim swims there (off the bed, in mid water) instead of walking the bottom. */
export const swimsHere = (moves: readonly string[], inWater: boolean): boolean => inWater && moves.some((n) => SWIM.test(n));
/** How far a swimmer rises and sinks over time (blocks): slow, about a fifth of its size. */
export const swimBob = (time: number, radius: number): number => Math.sin(time * 0.9) * Math.max(0.4, Math.min(2.5, radius * 0.25));

/* ── Made moves: from the rig's own parts ───────────────────────────────────────────────────────────────────────── */

const LEG = /leg|femur|thigh|upper|fin|flipper|arm|tentacle|tent_|paddle|pincer|claw/i;
type Limb = { name: string; rest: THREE.Quaternion; side: number; phase: number };
function limbsOf(rig: Rig): Limb[] {
  const top: THREE.Object3D[] = [];
  rig.body.traverse((o) => { if (o !== rig.body && LEG.test(o.name) && !/_mesh$|silk|stone|hair|prop|chunk/i.test(o.name) && !(o.parent && LEG.test(o.parent.name))) top.push(o); });
  return top.slice(0, 16).map((o, i) => {
    const n = o.name;
    const side = /(^|[^a-z])(l\d?|left)([^a-z]|$)|L\d|_l$|-1/.test(n) ? 1 : /(^|[^a-z])(r\d?|right)([^a-z]|$)|R\d|_r$|\+1/.test(n) ? -1 : i % 2 ? -1 : 1;
    const idx = Number(/(\d+)/.exec(n)?.[1] ?? i);
    /* An alternating tetrapod (spiders) or a trot: neighbours and opposite sides out of step. */
    return { name: sane(n), rest: o.quaternion.clone(), side, phase: (idx % 2 ? Math.PI : 0) + (side < 0 ? Math.PI : 0) };
  });
}

const FPS = 24;
function qTrack(name: string, rest: THREE.Quaternion, dur: number, f: (t: number) => [number, number, number]): THREE.QuaternionKeyframeTrack {
  const n = Math.max(2, Math.round(dur * FPS) + 1), times: number[] = [], vals: number[] = [];
  const e = new THREE.Euler(), q = new THREE.Quaternion();
  for (let i = 0; i < n; i++) { const t = (i / (n - 1)) * dur; const [x, y, z] = f(t); q.copy(rest).multiply(new THREE.Quaternion().setFromEuler(e.set(x, y, z))); times.push(t); vals.push(q.x, q.y, q.z, q.w); }
  return new THREE.QuaternionKeyframeTrack(`${name}.quaternion`, times, vals);
}
function pTrack(name: string, rest: THREE.Vector3, dur: number, f: (t: number) => [number, number, number]): THREE.VectorKeyframeTrack {
  const n = Math.max(2, Math.round(dur * FPS) + 1), times: number[] = [], vals: number[] = [];
  for (let i = 0; i < n; i++) { const t = (i / (n - 1)) * dur; const [x, y, z] = f(t); times.push(t); vals.push(rest.x + x, rest.y + y, rest.z + z); }
  return new THREE.VectorKeyframeTrack(`${name}.position`, times, vals);
}

/** One made clip of a kind, for a rig: legs, body and travel from sines (a fallback, never a crafted move). */
export function makeClip(kind: MoveKind, rig: Rig, fwd: THREE.Vector3, speed: number): THREE.AnimationClip {
  const limbs = limbsOf(rig);
  const body = rig.rest.get(sane(rig.body.name)) ?? rig.body, motion = rig.rest.get(rig.motion);
  const bq = body.quaternion.clone(), mp = motion?.position.clone() ?? new THREE.Vector3();
  const h = rig.size;
  const tracks: THREE.KeyframeTrack[] = [];
  const W = Math.PI * 2;
  const gait = (dur: number, swing: number, lift: number, cycles = 1) => { for (const l of limbs) tracks.push(qTrack(l.name, l.rest, dur, (t) => { const p = (W * cycles * t) / dur + l.phase; return [lift * Math.max(0, Math.sin(p + Math.PI / 2)) * -1, swing * Math.sin(p) * l.side, 0]; })); };
  const travel = (dur: number, v: number, bob = 0, up = 0) => { if (motion) tracks.push(pTrack(rig.motion, mp, dur, (t) => [fwd.x * v * t, bob * Math.sin((W * 2 * t) / dur) + up * (t / dur), fwd.z * v * t])); };
  const bodyRot = (dur: number, f: (t: number) => [number, number, number]) => tracks.push(qTrack(sane(body.name), bq, dur, f));
  let dur = 1;
  switch (kind) {
    case "idle": dur = 3; bodyRot(dur, (t) => [0.03 * Math.sin((W * t) / dur), 0, 0]); gait(dur, 0.03, 0.02); break;
    case "walk": dur = 1.2; gait(dur, 0.35, 0.25, 1); travel(dur, speed, h * 0.01); bodyRot(dur, (t) => [0, 0, 0.03 * Math.sin((W * 2 * t) / dur)]); break;
    case "run": dur = 0.7; gait(dur, 0.55, 0.4, 1); travel(dur, speed * 2.2, h * 0.03); break;
    case "turn": dur = 1.2; gait(dur, 0.3, 0.25); bodyRot(dur, (t) => [0, Math.sin((Math.PI * t) / dur) * 0.6, 0]); break;
    case "climb": dur = 1.6; gait(dur, 0.45, 0.45, 1); bodyRot(dur, () => [-0.9, 0, 0]); if (motion) tracks.push(pTrack(rig.motion, mp, dur, (t) => [0, h * 1.2 * (t / dur) + 1.6, 0])); break;
    case "swim": dur = 1.6; for (const l of limbs) tracks.push(qTrack(l.name, l.rest, dur, (t) => { const p = (W * t) / dur + (l.phase > 0 ? 0.6 : 0); return [0.45 * Math.sin(p), 0.35 * Math.cos(p) * l.side, 0]; }));
      bodyRot(dur, (t) => [0.12 * Math.sin((W * t) / dur), 0.06 * Math.sin((W * t) / dur + 1), 0]); travel(dur, speed * 0.8, h * 0.06); break;
    case "jump": dur = 1.1; gait(dur, 0.2, 0.5); if (motion) tracks.push(pTrack(rig.motion, mp, dur, (t) => [fwd.x * speed * t * 1.5, Math.sin((Math.PI * t) / dur) * h * 0.8, fwd.z * speed * t * 1.5])); break;
    case "attack": dur = 0.9; bodyRot(dur, (t) => [-0.35 * Math.sin((Math.PI * t) / dur) ** 2, 0, 0]); gait(dur, 0.15, 0.3); break;
    case "hurt": dur = 0.7; bodyRot(dur, (t) => [0.25 * Math.sin((Math.PI * t) / dur), 0, 0.15 * Math.sin((W * 2 * t) / dur)]); break;
    case "die": dur = 2; bodyRot(dur, (t) => [0, 0, Math.min(1, t / (dur * 0.6)) * Math.PI * 0.5]); gait(dur, 0, 0.6 * 1); break;
    case "eat": dur = 2; bodyRot(dur, (t) => [0.25 + 0.08 * Math.sin((W * 3 * t) / dur), 0, 0]); break;
    case "sleep": dur = 4; bodyRot(dur, (t) => [0.04 * Math.sin((W * t) / dur), 0, 0]); for (const l of limbs) tracks.push(qTrack(l.name, l.rest, dur, () => [-0.35, 0, 0])); if (motion) tracks.push(pTrack(rig.motion, mp, dur, () => [0, -h * 0.08, 0])); break;
  }
  return new THREE.AnimationClip(MADE_NAME[kind], dur, tracks);
}
/** Names the brain reads (life.ts sorts by name: walk, run and swim travel; eat, strike act; death, hurt as named). */
const MADE_NAME: Record<MoveKind, string> = { idle: "made_idle", walk: "made_walk", run: "made_run", turn: "made_turn", climb: "made_climb", swim: "made_swim", jump: "made_leap", attack: "made_strike", hurt: "made_hurt", die: "made_death", eat: "made_eat", sleep: "made_sleep" };

/** The direction and pace of a clip's travel on the motion node (units of the clip), or null when it stands. */
function travelOf(c: THREE.AnimationClip, motion: string): { dir: THREE.Vector3; v: number } | null {
  const v = c.tracks.find((t) => t.name === `${motion}.position`)?.values;
  if (!v || v.length < 6 || c.duration <= 0) return null;
  const d = new THREE.Vector3(v[v.length - 3]! - v[0]!, 0, v[v.length - 1]! - v[2]!);
  const far = d.length();
  return far > 0.5 ? { dir: d.normalize(), v: far / c.duration } : null;
}

/**
 * The file's clips with the species' other moves added: borrowed from a same-rig sibling where one has the kind, made
 * from its parts where none has. `own` are the file's clips (parts already merged).
 */
export async function fillClips(url: string, scene: THREE.Object3D, own: THREE.AnimationClip[]): Promise<THREE.AnimationClip[]> {
  const from = new Map<string, ClipFrom>();
  for (const c of own) from.set(c.name, { from: "own", kind: kindOfName(c.name) });
  const have = new Set<MoveKind>(own.map((c) => kindOfName(c.name)).filter((k): k is MoveKind => !!k));
  const out = [...own];
  const to = rigOf(scene);
  let donors: { url: string; name: string }[] = [];
  try { donors = await siblings(url); } catch { donors = []; }
  const tried: string[] = [];
  donorsTried.set(url, tried);
  for (const d of donors) {
    if (KINDS.every((k) => have.has(k))) break;
    const g = await loadDonor(d.url);
    if (!g || !g.clips.length) continue;
    const rig = rigOf(g.scene);
    const fit = rigMatch(g.clips, rig, to);
    tried.push(`${d.name} ${fit.toFixed(2)}`);
    if (fit < 0.5) continue;
    const got = new Set<MoveKind>();
    for (const c of g.clips) {
      const k = kindOfName(c.name);
      if (!k || have.has(k) || out.some((x) => x.name === c.name)) continue;
      const r = retarget(c, rig, to);
      if (!r) continue;
      out.push(r); got.add(k);
      from.set(r.name, { from: "borrowed", donor: d.name, kind: k });
    }
    for (const k of got) have.add(k);
  }
  /* Made moves: travel the way its own (or borrowed) moves go, at their pace; else Blender's +Y (glTF −Z). */
  const ways = out.map((c) => travelOf(c, to.motion)).filter((x): x is NonNullable<typeof x> => !!x).sort((a, b) => a.v - b.v);
  const nose = ways.length ? null : noseWay(scene); /* 🦖 C129FIGHT: some bosses look along X: they walked sideways */
  const fwd = ways[0]?.dir ?? (nose ? new THREE.Vector3(nose[0], 0, nose[1]) : new THREE.Vector3(0, 0, -1));
  const speed = ways[0]?.v ?? to.size * 0.6;
  for (const k of KINDS) {
    if (have.has(k)) continue;
    const c = makeClip(k, to, fwd, speed);
    out.push(c);
    from.set(c.name, { from: "made", kind: k });
  }
  sources.set(url, from);
  return out;
}
