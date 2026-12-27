/**
 * A sandbox that changes its first model for another version keeps everything else: the world, the camera, Play, the
 * hotbar, the placed blocks and the mobs. `ModelStage.load` puts a model in as if it were alone (it frames it, and the
 * world goes on pointing at the body that left); this stands the new one where the old one stood and gives J his view back.
 */
import * as THREE from "three";
import type { ModelStage } from "../viewer";
import { blockProps } from "@/features/creatures/blockprops";
import { HeadLook, bodyRadius, footGap, mergeParts, setPieces } from "@/features/creatures/guest";
import { wearJSpider } from "@/features/creatures/looks";
import { savedSettings, savedSize } from "@/features/creatures/sizes";
import { simFor } from "@/features/hub/hubData";
import { dropHelpers } from "@/features/hub/mob/mobKnobs";
import { glowUrl } from "@/features/hub/glow";
import { standing } from "@/features/sizechart/measure";
import { heldFor } from "../stage/anvil";

function look(st: ModelStage) {
  const { camera: c, controls: o, whole: w } = st;
  return {
    carry: st.carryView(), at: c.position.clone(), turn: c.quaternion.clone(), aim: o.target.clone(),
    near: c.near, far: c.far, fov: c.fov, min: o.minDistance, max: o.maxDistance, enabled: o.enabled,
    middle: w.center.clone(), radius: w.radius, turntable: st.turntable,
  };
}
type View = ReturnType<typeof look>;

/** The view as it stood the moment the last model was put in: J may have moved while its file loaded. */
const before = new WeakMap<ModelStage, { view: View | null }>();
/** Call before `load`: from then on the stage notes its view each time a model goes in. */
export function watchSwap(st: ModelStage) {
  if (before.has(st)) return;
  const kept: { view: View | null } = { view: null };
  before.set(st, kept);
  const put = st.setModel.bind(st);
  st.setModel = (...a: Parameters<ModelStage["setModel"]>) => { kept.view = look(st); return put(...a); };
}

/** The model just loaded takes the old one's place. */
export function seatMain(st: ModelStage, url: string) {
  const view = before.get(st)?.view, root = st.root, w = st.world;
  if (!root || st.disposed || !view) return;
  dropHelpers(st, "main");
  if (!w) { st.applyView(view.carry); return; }
  const sim = simFor(url), item = st.mainIsItem(), scenery = st.mainIsScenery(), floor = sim?.world.floor ?? true;
  if (st.status.dead) st.revive();
  root.position.copy(w.base);
  root.updateMatrixWorld(true);
  const ends = sim?.world.look ?? "_root";
  let body: THREE.Object3D = root;
  root.traverse((o) => { if (body === root && o.name.toLowerCase().endsWith(ends)) body = o; });
  const prefix = body.name.split("_")[0] ?? "", props: THREE.Object3D[] = [];
  if (prefix) {
    const prop = new RegExp(`^${prefix}_(prey|chunk|crab|splash|fish|boulder|wolf)`, "i");
    root.traverse((o) => { if (o !== body && prop.test(o.name) && !(o.parent && prop.test(o.parent.name))) props.push(o); });
  }
  const clips = [...st.allClips, ...st.clips];
  if (!item) {
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) for (const mat of [m.material].flat()) if (mat && mat.side !== THREE.FrontSide) { mat.side = THREE.FrontSide; mat.needsUpdate = true; }
    });
    blockProps(root, clips);
    for (const p of setPieces(root, body, clips)) p.visible = false;
    wearJSpider(root as unknown as Parameters<typeof wearJSpider>[0]);
  }
  const at = body.getWorldPosition(new THREE.Vector3()), box = new THREE.Box3().setFromObject(root), span = box.getSize(new THREE.Vector3());
  const long = Math.max(span.x, span.z);
  Object.assign(w, {
    look: body, props, clips: mergeParts(st.clips), moves: {}, reds: new Map(), hurtAt: -1, back: null,
    last: at.clone(), follow: at.toArray(), margin: Math.min(6, Math.max(1, long * 0.35)),
    low: Math.max(0.2, Math.min(at.y - box.min.y, span.y * 0.5)), sway: Math.min(6, Math.max(1.5, Math.max(long, span.y) * 0.4)),
  });
  st.mainHead = item ? null : new HeadLook(body);
  st.mainR = bodyRadius(body, props);
  st.mainBend = null; st.mainLegs = null; st.mainMind = null; st.mainTask = null; st.fallMain = null;
  st.life = null;
  if (!item) st.startLife(floor);
  st.footLift = 0;
  if (!item && floor && st.mixer) { st.mixer.update(0); root.position.copy(w.base); st.footLift = -footGap(root, body, props); }
  if (!st.life) {
    const rest = w.clips.find((c) => (item || scenery ? /idle|rest|ambient|loop/i : /swim|walk|idle|roam|crawl/i).test(c.name)) ?? (item && !scenery ? undefined : w.clips[0]);
    if (rest) st.playOnly(rest.name);
    else if (item) st.mixer?.stopAllAction();
  }
  const block = item && !scenery && st.mainIsBlock(), a = st.anvil;
  if (a) {
    const old = a.shelf.find((x) => x.id === "main");
    a.shelf = a.shelf.filter((x) => x.id !== "main");
    if (item && !scenery && !block) {
      if (old) sameSlot(st, old.url, { name: st.name, url: st.src ?? url });
      a.shelf.unshift({ id: "main", name: st.name, url: st.src ?? url });
      /* another item J put on the anvil since stays there */
      if (!a.now || a.now.id === "main") void a.show("main");
    } else if (a.now?.id === "main") a.clear();
  }
  if (block) st.blockMain();
  else if (st.src) {
    const was = savedSize(url, () => standing(root, st.allClips)?.dims ?? null), size = was && item && !scenery ? Math.max(0.5, Math.min(2, was)) : was, kept = savedSettings(url);
    if (size && Math.abs(st.sizeNow() - size) > 1e-3) st.setSize(size);
    if (kept.pace !== undefined) st.setPace(kept.pace);
    if (kept.glow !== undefined && st.glowNow() !== null) st.setGlow(kept.glow);
  }
  giveBack(st, view);
  const glow = glowUrl(url);
  if (glow) void st.addGlow(glow).catch(() => {});
  st.sun.stale = true;
  st.isDirty = true;
}

/** The old version's place on the hotbar is the new one's; every other slot, and the slot he is on, stay. */
function sameSlot(st: ModelStage, old: string, next: { name: string; url: string }) {
  const kit = st.playKit(), bar = kit?.hotbar, i = bar ? bar.slots.findIndex((x) => x?.url === old) : -1;
  if (!kit || !bar || i < 0 || old === next.url || bar.slots.some((x) => x?.url === next.url)) return;
  const inHand = bar.held === bar.slots[i], item = heldFor(next);
  bar.slots[i] = item;
  bar.collected.set(next.url, item);
  if (inHand) kit.setItem(item);
}

/** J's own view again: nothing about it belonged to the model that left. */
function giveBack(st: ModelStage, v: View) {
  const { camera: c, controls: o } = st;
  st.whole.center.copy(v.middle); st.whole.radius = v.radius;
  o.minDistance = v.min; o.maxDistance = v.max;
  if (v.carry.follow) st.setFollow(v.carry.follow);
  else {
    c.position.copy(v.at); c.quaternion.copy(v.turn); o.target.copy(v.aim);
    c.near = v.near; c.far = v.far; c.fov = v.fov;
    c.updateProjectionMatrix(); c.updateMatrixWorld();
  }
  o.enabled = v.enabled;
  st.turntable = v.turntable;
}
