/** 🧩 STAGESPLIT: window.__floatModels hooks for the sandbox: its members, scenes, attacks, fish, statuses, moods, feet, a creature's world and life. Moved out of FloatModels.tsx unchanged. */
import { boundsOf, meshesOf } from "@/features/models/anvil/shape";
import { type FloatSource, useFloatModels, viewModel } from "../store";
import { wantRound } from "@/features/sandrounds/store";
import { useSandbox } from "@/features/creatures/sandbox";
import { type Scene } from "@/features/creatures/scenes";
import { sizeCalls } from "@/features/creatures/sizes";
import { spawnAsk } from "../../spawn";
import type { HookCtx } from "../FloatModels";
import { preyFieldOf } from "@/features/creatures/prey";
import { landNow, pastEdge } from "../../stage/places";
import { worldTargets } from "../../stage/targets";
import type { ModelStage } from "../../viewer";
import { hasLayeredAnatomy, getAnatomyController, resolveAnatomyRegion, snapshotAnatomyController, type AnatomyPresetId, type AnatomyRegion, type AnatomyTier } from "@/features/sandbox/anatomyLayers";
import * as THREE from "three";

function anatomyRootOf(st: ModelStage | undefined, member = "main"): THREE.Object3D | null {
  if (!st) return null;
  if (!member) return null;
  if (member === "main") return st.root;
  const exact = st.guests.find(g => g.id === member);
  if (exact) return exact.root;
  const matches = st.guests.filter(g => g.name === member);
  return matches.length === 1 ? matches[0]!.root : null;
}

export function sandboxHooks(c: HookCtx) {
  const { live, page, toSandbox } = c;
  return {
    /* 🌍 SANDWORLD (tests/sandworld.mjs): who in the sandbox your gun hits (villagers, stand-ins, zombies), and one hit on one
       of them the way a round from your gun lands (its damage at range, the wound's zone) */
    targets: (id: string) => { const st = live.get(id)?.stage; if (!st) return null; return worldTargets(st).map((t) => { const p = t.root.getWorldPosition(new THREE.Vector3()); return { id: t.id, name: t.name ?? "", alive: t.alive?.() ?? true, at: p.toArray().map((v) => Math.round(v * 100) / 100) }; }); },
    hitTarget: (id: string, target: string, damage: number, zone = "body", dir: [number, number] = [1, 0]) => {
      const st = live.get(id)?.stage;
      const t = st && worldTargets(st).find((x) => x.id === target);
      if (!t || !Number.isFinite(damage) || damage <= 0 || !Array.isArray(dir) ||
          dir.length !== 2 || !Number.isFinite(dir[0]) || !Number.isFinite(dir[1]) ||
          typeof zone !== "string" || !zone.trim() || t.alive?.() === false) return false;
      const p = t.root.getWorldPosition(new THREE.Vector3());
      p.y += zone === "head" ? 1.6 : 1;
      t.hurt(dir, zone === "head" ? 2 : 1, { point: p, damage, zone });
      if (hasLayeredAnatomy(t.root)) {
        const ctrl = getAnatomyController(t.root);
        ctrl.hit(resolveAnatomyRegion(zone, ctrl.getClassification()), damage);
        st.dirty = true;
        st.rest(false);
      }
      return true;
    },
    /* 🦴 LAYERED ANATOMY (tests/layered-anatomy-wire.mjs): live tier X-Ray & progressive regional wound peel on layered anatomy GLBs. */
    anatomyInfo: (id: string, member = "main") => {
      const root = anatomyRootOf(live.get(id)?.stage, member);
      return root ? snapshotAnatomyController(getAnatomyController(root)) : null;
    },
    anatomyLayers: (id: string, patch: Partial<Record<AnatomyTier, boolean>> & { preset?: AnatomyPresetId }, member = "main") => {
      const st = live.get(id)?.stage, root = anatomyRootOf(st, member);
      if (!st || !root || !hasLayeredAnatomy(root) || !patch || typeof patch !== "object") return null;
      const ctrl = getAnatomyController(root);
      if (patch.preset) ctrl.applyPreset(patch.preset);
      else ctrl.setTiers(patch);
      st.dirty = true; st.rest(false);
      return snapshotAnatomyController(ctrl);
    },
    anatomyPeel: (id: string, region: AnatomyRegion | string, step = 1, member = "main") => {
      const st = live.get(id)?.stage, root = anatomyRootOf(st, member);
      if (!st || !root || !hasLayeredAnatomy(root) || typeof region !== "string" || !region.trim() || !Number.isFinite(step)) return null;
      const ctrl = getAnatomyController(root);
      ctrl.peel(resolveAnatomyRegion(region, ctrl.getClassification()), step);
      st.dirty = true; st.rest(false);
      return snapshotAnatomyController(ctrl);
    },
    anatomyHit: (id: string, region: AnatomyRegion | string, damage = 25, member = "main") => {
      const st = live.get(id)?.stage, root = anatomyRootOf(st, member);
      if (!st || !root || !hasLayeredAnatomy(root) || typeof region !== "string" || !region.trim() || !Number.isFinite(damage) || damage <= 0) return null;
      const ctrl = getAnatomyController(root);
      ctrl.hit(resolveAnatomyRegion(region, ctrl.getClassification()), damage);
      st.dirty = true; st.rest(false);
      return snapshotAnatomyController(ctrl);
    },
    anatomyReset: (id: string, member = "main") => {
      const st = live.get(id)?.stage, root = anatomyRootOf(st, member);
      if (!st || !root || !hasLayeredAnatomy(root)) return null;
      const ctrl = getAnatomyController(root);
      ctrl.reset();
      st.dirty = true; st.rest(false);
      return snapshotAnatomyController(ctrl);
    },
    /* 🏠 HUB 5: the creature's own scene round it, and each clip's measured speed. */
    world: (id: string) => live.get(id)?.stage.worldState() ?? null,
    /* 👀 LOOKCURSOR (tests/lookcursor-live.mjs): each creature's look (foe, cursor or own) and the pointer's ground spot. */
    gaze: (id: string) => live.get(id)?.stage.gazeState() ?? null,
    /* 🎬 SIMONE: the size the pane set (tests). */
    size: (id: string) => live.get(id)?.stage.sizeNow() ?? null,
    shatter: (id: string) => live.get(id)?.stage.shatterState() ?? null,
    glow: (id: string) => live.get(id)?.stage.glowNow() ?? null,
    /* 🌫 SANDREAL2 (tests/sandreal2-live.mjs): the game's mobs round the creatures (by kind, alive and dead, and the nearest
       few), the light now (1 = full; under 1 while a beam is out) and the haze. */
    /* 🐺 PACKHUNT: the camera at a spot, looking at another (a filmed take). */
    lookFrom: (id: string, p: [number, number, number], t: [number, number, number]) => { const st = live.get(id)?.stage; if (!st) return false; st.camera.position.set(...p); st.controls.target.set(...t); st.camera.lookAt(...t); st.rest(false); return true; },
    /* 🐺 PACKHUNT (tests/packhunt-live.mjs): a wolf pack sent now after one creature, hunting in this style (`pack.ts` PACK_STYLES). */
    pack: (id: string, prey: string, style?: string) => { const st = live.get(id)?.stage; if (!st?.gen) return false; const gen = st.gen; return preyFieldOf(st.scene).wolves.send({ id: prey, name: "mammoth", busy: false, foe: () => st.foe(prey), turnOn: () => {} }, { ground: (x, z) => st.groundAt(x, z), water: (x, z) => gen.waterAt(x, z), onMap: (x, z) => gen.onMap(x, z) }, style); },
    mobs: (id: string) => { const st = live.get(id)?.stage; if (!st) return null; const f = preyFieldOf(st.scene), c = st.controls.target; return { census: f.census(), packs: f.wolves.state(), near: f.list.filter((p) => !p.dead).map((p) => ({ kind: p.kind, d: Math.round(Math.hypot(p.at.x - c.x, p.at.z - c.z)), x: Math.round(p.at.x), z: Math.round(p.at.z), shown: p.mesh.visible })).sort((x, y) => x.d - y.d).slice(0, 8), light: (st.scene.userData as { dimNow?: number }).dimNow ?? 1, eye: Math.round(st.camera.position.distanceTo(c)), fog: st.scene.fog ? { near: Math.round((st.scene.fog as { near?: number }).near ?? 0), far: Math.round((st.scene.fog as { far?: number }).far ?? 0) } : null }; },
    glowShown: (id: string) => live.get(id)?.stage.glowShown() ?? null,
    playOnly: (id: string, name: string) => live.get(id)?.stage.playOnly(name),
    moves: (id: string) => live.get(id)?.stage.clipMoves() ?? {},
    /* 🌊 SIMVIEW (tests/simview-live.mjs): the creature's life in its world, and the ☀ shaders. */
    life: (id: string) => live.get(id)?.stage.lifeState() ?? null,
    /* 🏮 MODELBOARD: open one in view (the C-Panel's press), step on, play / pause, the background round. */
    view: (src: FloatSource) => toSandbox(src) ?? viewModel(src, page()),
    /* 🌊 SIMVIEW2 step 0 (J: "each round just put all of the models into the same sandbox"): the first opens in view, the
       rest stand beside it in its world; the sandbox's models, where each stands and what each does (tests/simview2-live.mjs). */
    sandbox: (list: FloatSource[]) => { const [first, ...rest] = list; if (!first?.url) return null; useSandbox.getState().open(first.url, rest.filter((x) => !!x.url).map((x) => ({ name: x.name, url: x.url! }))); return viewModel(first, page()); },
    /* 🧱 SANDROUNDS: a round comes out in the sandbox in view, or in one opened on its first take (tests/sandrounds-live.mjs). */
    round: (list: FloatSource[]) => {
      const urls = list.flatMap((x) => (x.url ? [x.url] : [])); if (!urls.length) return null;
      wantRound(urls);
      const at = useSandbox.getState().view, here = useFloatModels.getState().models.find((m) => m.id === at);
      return here && live.get(here.id) ? viewModel(here, page()) : viewModel(list[0]!, page());
    },
    roundState: (id: string) => live.get(id)?.stage.rounds?.state() ?? null,
    personState: (id: string) => live.get(id)?.stage.person?.state() ?? null,
    /* 🌿 SHADELOOK (tests/shadelook.mjs): the game look's switches (a patch changes them) and what the world is drawn with */
    shadeLook: (id: string, patch?: Parameters<NonNullable<ReturnType<typeof live.get>>["stage"]["setGameLook"]>[0]) => { const st = live.get(id)?.stage; if (!st) return null; if (patch) st.setGameLook(patch); return st.shadeFacts(); },
    /* 🐾 MOBWALK (tests/mobwalk-probe.mjs): each model's highest part under the water's top (negative: out of it). */
    waterGaps: (id: string) => live.get(id)?.stage.waterGaps() ?? null,
    /* 🧠 SMARTMOBS (tests/smartmobs-live.mjs): the sandbox's brains: who does what and why. */
    smart: (id: string) => live.get(id)?.stage ?? null,
    sandboxState: (id: string) => { const st = live.get(id)?.stage; const sb = useSandbox.getState(); return st ? { main: sb.main, selected: sb.selected, members: sb.guests.map((g) => g.id), mainAt: st.whereIs("main"), mainRadius: st.mainRadius(), guests: st.guestsState() } : null; },
    /* 💾 SCENEFILE: the scene in view, the saved list, Save as / Open / rename (tests/scenefile-live.mjs). */
    sceneNow: () => { const sb = useSandbox.getState(); return { view: sb.view, scene: sb.scene() }; },
    sceneList: () => useSandbox.getState().list(),
    sceneSaveAs: (name: string) => useSandbox.getState().saveAs(name),
    sceneOpen: (sceneId: string) => useSandbox.getState().openScene(sceneId),
    sceneRename: (name: string) => useSandbox.getState().rename(name),
    sandboxAdd: (src: { name: string; url: string }) => useSandbox.getState().add(src),
    sandboxSwap: (member: string, src: { name: string; url: string }) => useSandbox.getState().swap(member, src),
    sandboxRemove: (member: string) => useSandbox.getState().remove(member),
    sandboxSelect: (member: string) => useSandbox.getState().select(member),
    walkTo: (id: string, member: string, x: number, z: number) => live.get(id)?.stage.walkTo(member, x, z) ?? false,
    guestPlay: (id: string, member: string, clip: string) => live.get(id)?.stage.guest(member)?.play(clip),
    /* 🌊 SIMVIEW3: scenario buttons, click-to-attack, the fish, what a model is up to (tests/simview3-live.mjs). */
    scene: (id: string, member: string, s: Scene, part?: string) => live.get(id)?.stage.doScene(member, s, part) ?? false,
    attack: (id: string, member: string, target: string, kind?: "fight" | "chase" | "flee") => live.get(id)?.stage.attack(member, target, kind) ?? false,
    fish: (id: string) => live.get(id)?.stage.fishState() ?? null,
    /* 🔨 ANVIL (tests/anvil-live.mjs): the anvil, what lies on it, and where a point of it is on screen. */
    anvil: (id: string) => live.get(id)?.stage.anvilState() ?? null,
    /** 🎡 PARTWHEEL: where each block of a mesh is */
    anvilBlocks: (id: string, mesh: string) => { const r = live.get(id)?.stage.anvil?.now?.root, o = r && meshesOf(r).find((x) => x.g.name === mesh); return r && o ? [...new Set(o.block)].map((b) => { const x = boundsOf(r, [{ m: mesh, b: [b] }]); return [...x.min.toArray(), ...x.max.toArray()].map((v) => v.toFixed(4)).join(); }) : null; },
    /* 🎡 PARTWHEEL: each mesh on the anvil: its size in the gun's space, and how rough it is drawn */
    anvilMeshes: (id: string) => { const r = live.get(id)?.stage.anvil?.now?.root; return r ? Object.fromEntries(meshesOf(r).map((o) => { const b = boundsOf(r, [{ m: o.g.name }]); return [o.g.name, { size: [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z].map((x) => Math.round(x * 1e4) / 1e4), rough: [o.mesh.material].flat().map((m) => Math.round((m as import("three").MeshStandardMaterial).roughness * 1000) / 1000) }]; })) : null; },
    anvilSee: (id: string, at: [number, number, number], look: [number, number, number]) => live.get(id)?.stage.setViewAt(at, look),
    anvilAt: (id: string, up = 0.5) => { const st = live.get(id)?.stage, a = st?.anvil; if (!st || !a) return null; const p = a.group.position.clone(); p.y += up; const s = st.toScreen(p); return [Math.round(s.x), Math.round(s.y)]; },
    anvilPartAt: (id: string, name: string) => { const st = live.get(id)?.stage, r = st?.anvil?.now?.root.getObjectByName(name); if (!st || !r) return null; r.updateWorldMatrix(true, true); const b = r as import("three").Mesh; b.geometry.computeBoundingBox(); const s = st.toScreen(b.geometry.boundingBox!.getCenter(st.center.clone()).applyMatrix4(b.matrixWorld)); return [Math.round(s.x), Math.round(s.y)]; },
    mainNow: (id: string) => live.get(id)?.stage.mainNow() ?? null,
    sizeCalls: () => sizeCalls(),
    ping: (id: string, member: string, x: number, z: number) => live.get(id)?.stage.ping(member, x, z) ?? 0,
    pingState: (id: string) => live.get(id)?.stage.pingState() ?? null,
    farState: (id: string) => live.get(id)?.stage.farState() ?? null,
    /* The Creatures room's statuses per model, and the world's size (tests/simview2-live.mjs). */
    status: (id: string, member = "main") => { const st = live.get(id)?.stage; return member === "main" ? st?.statusNow() ?? null : st?.guest(member)?.stateNow().status ?? null; },
    mood: (id: string, member: string, m: "calm" | "hunting" | "enraged") => { const st = live.get(id)?.stage; if (member === "main") st?.setMood(m); else st?.guest(member)?.setMood(m); },
    hurtMember: (id: string, member: string) => { const st = live.get(id)?.stage; return member === "main" ? st?.hurt() ?? false : st?.guest(member)?.hurt() ?? false; },
    revive: (id: string, member: string) => { const st = live.get(id)?.stage; if (member === "main") st?.revive(); else st?.guest(member)?.revive(); },
    spawn: (take: { name: string; url: string }, clip: string) => spawnAsk(take, clip),
    /* 🪂 SANDGROUND (tests/sandground-live.mjs): the land the creatures live on, and how far each one's middle is past its edge. */
    edgeState: (id: string) => {
      const st = live.get(id)?.stage, w = st?.world;
      if (!st || !w) return null;
      const land = landNow.call(st), r = (v: number) => Math.round(v * 10) / 10;
      return { box: land, out: Object.fromEntries([["main", r(pastEdge.call(st, w.base.x, w.base.z, 0, land))], ...st.guests.map((g) => [g.id, r(pastEdge.call(st, g.base.x, g.base.z, 0, land))])]) };
    },
    feet: (id: string) => { const st = live.get(id)?.stage; return st ? { main: st.feetNow(), guests: st.guestFeet() } : null; },
    /* 🐊 CROCWALK (tests/crocwalk-live.mjs): how high each model's root stands over the ground under it, and its heading. */
    standing: (id: string) => {
      const st = live.get(id)?.stage, w = st?.world;
      if (!st || !w || !st.root) return null;
      const r = (v: number) => Math.round(v * 100) / 100, over = (o: { position: { x: number; y: number; z: number } }) => { const g = st.groundAt(o.position.x, o.position.z); return g === null ? null : r(o.position.y - g); };
      return { paused: st.paused, swims: w.water && !st.life?.floor, main: { over: over(st.root), heading: r(st.life?.heading ?? 0), state: st.life?.state ?? null, at: [r(w.base.x), r(w.base.z)] }, guests: Object.fromEntries(st.guests.map((g) => [g.id, { over: over(g.root), heading: r(g.heading), state: g.state, at: [r(g.base.x), r(g.base.z)] }])) };
    },
  };
}
