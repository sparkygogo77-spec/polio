"use client";
/**
 * 🎬 ANIMPOLISH item 4: the Home creature card's own player. It opens on the very pose the card's picture shows
 * (`poseTile.ts` signature pose, same camera). A hover loops that very clip from that moment; a press fades into the
 * pressed clip and loops it. One card plays at a time (one small renderer); the still is hidden while it draws.
 * 🧯 C117: one renderer for every card, handed from card to card (each hover used to make a 3D picture of its own, and the
 * browser took the main view's away to make room: the page went white).
 * 🔁 HUBLOOPS (J, 7 Dec): moving off freezes the card on that frame; the next hover goes on from it.
 */
import * as React from "react";
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { create } from "zustand";
import { bodyBox, frameCamera, holdPose, signaturePose } from "@/features/models/poseTile";
import { FADE } from "./cardPlay";
import { sunRenderer, sunRig } from "./polish/sun";
import { watchContext } from "./floor/contextCare";

/** Radians a second a still model turns while the pointer is on its card. */
const TURN = 0.6;

/** Where a card stopped: its picture of that frame, and what the next play needs to go on from it. */
export type Frozen = { url: string; img: string; clip: string | null; time: number; offset: number[]; mid: number[] };
/** Which card plays which take and clip (null: no card plays). `by`: a press keeps playing; a hover
 *  (🏠 HUBPOLISH 1c: "the animation loops play on hover of the entire card") stops when the pointer leaves.
 *  `drawn`: the file the player has on screen (the still hides); `frozen`: each stopped card's last frame. */
export const useCardPlay = create<{ card: string | null; url: string | null; clip: string | null; clips: string[]; by: "press" | "hover"; drawn: string | null; frozen: Record<string, Frozen> }>(() => ({ card: null, url: null, clip: null, clips: [], by: "press", drawn: null, frozen: {} }));
/** The one player's "keep this frame" (null while nothing is drawn). */
let keep: (() => Frozen | null) | null = null;
const kept = (card: string | null) => { const s = useCardPlay.getState(), now = card && keep && s.drawn ? keep() : null; return card && now ? { ...s.frozen, [card]: now } : s.frozen; };
export const playOnCard = (card: string, url: string, clip: string | null, by: "press" | "hover" = "press") => {
  const s = useCardPlay.getState();
  useCardPlay.setState({ card, url, clip, clips: s.url === url ? s.clips : [], by, drawn: s.card === card && s.url === url ? s.drawn : null, frozen: s.card !== card ? kept(s.card) : s.frozen });
};
/** Stop: back to the card's own picture. */
export const stopCard = () => useCardPlay.setState((s) => { const frozen = { ...s.frozen }; if (s.card) delete frozen[s.card]; return { card: null, url: null, clip: null, clips: [], by: "press", drawn: null, frozen }; });
/** The pointer came onto a card: its loop plays, unless another card was started by a press. */
export const hoverCard = (card: string, url: string) => { const s = useCardPlay.getState(); if (s.card === card || (s.card && s.by === "press")) return; playOnCard(card, url, null, "hover"); };
/** The pointer left a card: a hover loop freezes on the frame it is on (a pressed one keeps going). */
export const leaveCard = (card: string) => { const s = useCardPlay.getState(); if (s.card === card && s.by === "hover") useCardPlay.setState({ card: null, url: null, clip: null, clips: [], by: "press", drawn: null, frozen: kept(card) }); };

const files = new Map<string, Promise<GLTF>>();
/** 🏠 HOMEFLOAT (NEONHOME): the last few files only; an older one is let go, its pictures and shapes with it. */
const KEEP = 4;
function drop(g: GLTF) {
  g.scene.traverse((o) => {
    const m = o as THREE.Mesh;
    m.geometry?.dispose();
    for (const x of m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : []) { for (const v of Object.values(x)) if (v instanceof THREE.Texture) v.dispose(); x.dispose(); }
  });
}
const load = (url: string) => {
  const p = files.get(url) ?? new GLTFLoader().loadAsync(url);
  if (!files.has(url)) p.catch(() => files.delete(url));
  files.delete(url); files.set(url, p);
  for (const [old, f] of files) { if (files.size <= KEEP) break; files.delete(old); void f.then(drop, () => {}); }
  return p;
};

/** The one renderer the cards share. It stays ready between two hovers and is given back a while after the last one. */
const IDLE_MS = 8_000;
let shared: THREE.WebGLRenderer | null = null, idle: ReturnType<typeof setTimeout> | undefined;
function letShared() { const r = shared; shared = null; if (r) { r.dispose(); r.forceContextLoss(); } }
function takeShared(): THREE.WebGLRenderer {
  clearTimeout(idle);
  if (shared?.getContext().isContextLost()) letShared();
  if (!shared) {
    shared = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    sunRenderer(shared);
    shared.setClearColor(0x000000, 0);
    Object.assign(shared.domElement.style, { width: "100%", height: "100%", display: "block" });
    shared.domElement.setAttribute("data-card-player-canvas", "");
  }
  return shared;
}
function giveShared(r: THREE.WebGLRenderer) {
  r.domElement.remove();
  r.renderLists.dispose();
  clearTimeout(idle);
  if (r === shared) idle = setTimeout(letShared, IDLE_MS);
}
/** What a card's scene made for itself (its sun's shadow, the ground under it); the model's own shapes stay in `files`. */
function freeScene(scene: THREE.Scene) {
  scene.traverse((o) => {
    if ((o as THREE.DirectionalLight).isDirectionalLight) (o as THREE.DirectionalLight).dispose();
    if (o.name === "hub-sun-ground") { const m = o as THREE.Mesh; m.geometry.dispose(); (m.material as THREE.Material).dispose(); }
  });
}

export function CardPlayer({ url, clip }: { url: string; clip: string | null }) {
  const host = React.useRef<HTMLSpanElement>(null);
  const live = React.useRef<{ mixer: THREE.AnimationMixer; clips: THREE.AnimationClip[]; now: THREE.AnimationAction | null } | null>(null);
  const [state, setState] = React.useState<"loading" | "on" | "off">("loading");

  React.useEffect(() => {
    let gone = false, raf = 0;
    let renderer: THREE.WebGLRenderer | null = null;
    let undo: (() => void) | null = null;
    setState("loading");
    void load(url).then((gltf) => {
      if (gone || !host.current) return;
      /* A fresh copy each time: the same file may be open on another card or in the Model view. */
      const root = gltf.scene.clone(true);
      const clips = gltf.animations ?? [];
      const mixer = new THREE.AnimationMixer(root);
      /* The card's still is framed on the signature pose; a frozen card goes on from where it stopped. */
      const pose = signaturePose(url, root, clips);
      let held = holdPose(mixer, pose);
      const box = bodyBox(root);
      if (box.isEmpty()) { setState("off"); return; }
      const scene = new THREE.Scene();
      scene.add(root);
      sunRig(scene, root, box);
      const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 1e4);
      const offset = frameCamera(root, box, cam, !clips.length);
      const mid = box.getCenter(new THREE.Vector3());
      const from = Object.values(useCardPlay.getState().frozen).find((f) => f.url === url);
      if (from) {
        mixer.stopAllAction();
        held = holdPose(mixer, { clip: clips.find((c) => c.name === from.clip) ?? pose.clip, time: from.time });
        offset.fromArray(from.offset);
        mid.fromArray(from.mid);
      }
      /* The whole clip, round and round, from the frame it starts on. */
      if (held) held.paused = false;
      try { renderer = takeShared(); } catch { setState("off"); return; }
      const px = Math.max(120, Math.round(host.current.clientWidth || 300));
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      renderer.setSize(px, px, false);
      host.current.appendChild(renderer.domElement);
      /* Taken away by the browser: the card's own picture shows again until it is back. */
      const care = watchContext(renderer.domElement, {
        onLost: () => useCardPlay.setState((s) => (s.drawn === url ? { drawn: null } : s)),
        onRestored: () => useCardPlay.setState((s) => (s.url === url ? { drawn: url } : s)),
      });
      undo = () => { care.stop(); freeScene(scene); };
      live.current = { mixer, clips, now: held };
      useCardPlay.setState((s) => (s.url === url ? { clips: clips.map((c) => c.name) } : s));
      const clock = new THREE.Clock();
      let n = 0;
      const up = new THREE.Vector3(0, 1, 0);
      const tick = () => {
        raf = requestAnimationFrame(tick);
        const dt = Math.min(clock.getDelta(), 0.1);
        mixer.update(dt);
        /* A model with no moves (a lantern, a ring) turns slowly in the sun instead: its loop. */
        if (!clips.length) { offset.applyAxisAngle(up, dt * TURN); }
        /* The camera keeps its angle and follows the body along the ground (a walk would leave the square). */
        if (n++ % 4 === 0) { const b = bodyBox(root); if (!b.isEmpty()) { const c = b.getCenter(new THREE.Vector3()); mid.x += (c.x - mid.x) * 0.5; mid.z += (c.z - mid.z) * 0.5; } }
        cam.position.copy(mid).add(offset);
        if (!clips.length) cam.lookAt(mid);
        if (!care.lost()) renderer!.render(scene, cam);
      };
      tick();
      keep = () => {
        if (care.lost()) return null;
        renderer!.render(scene, cam);
        const now = live.current?.now ?? null;
        return { url, img: renderer!.domElement.toDataURL("image/png"), clip: now?.getClip().name ?? null, time: now?.time ?? 0, offset: offset.toArray(), mid: mid.toArray() };
      };
      setState("on");
      useCardPlay.setState((s) => (s.url === url ? { drawn: url } : s));
    }).catch(() => { if (!gone) setState("off"); });
    return () => {
      gone = true;
      keep = null;
      cancelAnimationFrame(raf);
      useCardPlay.setState((s) => (s.drawn === url ? { drawn: null } : s));
      live.current?.mixer.stopAllAction();
      live.current = null;
      undo?.();
      if (renderer) giveShared(renderer);
    };
  }, [url]);

  /* A press: the pressed clip fades in from the pose the body is in now, and loops. */
  React.useEffect(() => {
    const l = live.current;
    if (!l || state !== "on" || !clip) return;
    const c = l.clips.find((x) => x.name === clip);
    if (!c) return;
    const next = l.mixer.clipAction(c);
    /* The clip the picture is posed in: it simply goes on from that moment. */
    if (next === l.now) { next.setLoop(THREE.LoopRepeat, Infinity); next.paused = false; return; }
    next.reset().setLoop(THREE.LoopRepeat, Infinity).setEffectiveWeight(1).play();
    if (l.now) next.crossFadeFrom(l.now, FADE, false);
    l.now = next;
  }, [clip, state]);

  return <span ref={host} data-card-player={state} data-card-clip={clip ?? ""} style={{ position: "relative", display: "block", width: "100%", aspectRatio: "1 / 1", borderRadius: 12, overflow: "hidden", background: state === "on" ? "radial-gradient(circle at 50% 42%, rgba(120,140,190,0.28), rgba(10,12,24,0.9) 72%)" : "transparent" }} />;
}
