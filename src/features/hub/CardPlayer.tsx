"use client";
/**
 * 🎬 ANIMPOLISH item 4: the Home creature card's own player. It opens on the very pose the card's picture shows
 * (`poseTile.ts` signature pose, same camera), then fades into the clip J pressed and loops it; the next press fades
 * from wherever the body is. One card plays at a time (one small renderer); the picture comes back when it stops.
 */
import * as React from "react";
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { create } from "zustand";
import { bodyBox, frameCamera, holdPose, signaturePose } from "@/features/models/poseTile";
import { FADE } from "./cardPlay";
import { sunRenderer, sunRig } from "./polish/sun";

/** Radians a second a still model turns while the pointer is on its card. */
const TURN = 0.6;

/** Which card plays which take and clip (null: every card shows its picture). `by`: a press keeps playing; a hover
 *  (🏠 HUBPOLISH 1c: "the animation loops play on hover of the entire card") stops when the pointer leaves. */
export const useCardPlay = create<{ card: string | null; url: string | null; clip: string | null; clips: string[]; by: "press" | "hover" }>(() => ({ card: null, url: null, clip: null, clips: [], by: "press" }));
export const playOnCard = (card: string, url: string, clip: string | null, by: "press" | "hover" = "press") => useCardPlay.setState((s) => ({ card, url, clip, clips: s.url === url ? s.clips : [], by }));
export const stopCard = () => useCardPlay.setState({ card: null, url: null, clip: null, clips: [], by: "press" });
/** The pointer came onto a card: its loop plays, unless another card was started by a press. */
export const hoverCard = (card: string, url: string) => { const s = useCardPlay.getState(); if (s.card === card || (s.card && s.by === "press")) return; playOnCard(card, url, null, "hover"); };
/** The pointer left a card: a hover loop stops (a pressed one keeps going). */
export const leaveCard = (card: string) => { const s = useCardPlay.getState(); if (s.card === card && s.by === "hover") stopCard(); };

const files = new Map<string, Promise<GLTF>>();
const load = (url: string) => { let p = files.get(url); if (!p) { p = new GLTFLoader().loadAsync(url); p.catch(() => files.delete(url)); files.set(url, p); } return p; };

export function CardPlayer({ url, clip }: { url: string; clip: string | null }) {
  const host = React.useRef<HTMLSpanElement>(null);
  const live = React.useRef<{ mixer: THREE.AnimationMixer; clips: THREE.AnimationClip[]; now: THREE.AnimationAction | null } | null>(null);
  const [state, setState] = React.useState<"loading" | "on" | "off">("loading");

  React.useEffect(() => {
    let gone = false, raf = 0;
    let renderer: THREE.WebGLRenderer | null = null;
    setState("loading");
    void load(url).then((gltf) => {
      if (gone || !host.current) return;
      /* A fresh copy each time: the same file may be open on another card or in the Model view. */
      const root = gltf.scene.clone(true);
      const clips = gltf.animations ?? [];
      const mixer = new THREE.AnimationMixer(root);
      const held = holdPose(mixer, signaturePose(url, root, clips));
      const box = bodyBox(root);
      if (box.isEmpty()) { setState("off"); return; }
      const scene = new THREE.Scene();
      scene.add(root);
      sunRig(scene, root, box);
      const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 1e4);
      const offset = frameCamera(root, box, cam);
      const mid = box.getCenter(new THREE.Vector3());
      try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { setState("off"); return; }
      const px = Math.max(120, Math.round(host.current.clientWidth || 300));
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      renderer.setSize(px, px, false);
      sunRenderer(renderer);
      renderer.setClearColor(0x000000, 0);
      Object.assign(renderer.domElement.style, { width: "100%", height: "100%", display: "block" });
      renderer.domElement.setAttribute("data-card-player-canvas", "");
      host.current.appendChild(renderer.domElement);
      live.current = { mixer, clips, now: held };
      useCardPlay.setState((s) => (s.url === url ? { clips: clips.map((c) => c.name) } : s));
      setState("on");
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
        renderer!.render(scene, cam);
      };
      tick();
    }).catch(() => { if (!gone) setState("off"); });
    return () => {
      gone = true;
      cancelAnimationFrame(raf);
      live.current?.mixer.stopAllAction();
      live.current = null;
      if (renderer) { renderer.domElement.remove(); renderer.dispose(); renderer.forceContextLoss(); }
    };
  }, [url]);

  /* A press: the pressed clip fades in from the pose the body is in now (the preview's on the first press), and loops. */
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
