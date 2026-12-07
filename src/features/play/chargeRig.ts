/**
 * 🏮 CHARGE: the lantern charging in the sandbox. The first-person lab's rig (`fplab/stage.ts` LabRig: the game's arms,
 * ring, lantern, lamps and the 3rd-person body) hosted by the sandbox stage instead of the old PlayStage. While you only
 * hold the lantern, your swaying Play hand stays and the rig just lights the world; while it charges, or seen over the
 * shoulder, the rig is the hand.
 */
import * as THREE from "three";
import { LabRig, type PlayHost } from "@/features/fplab/stage";
import type { Take } from "@/features/fplab/clip";
import clip from "@/features/fplab/clips/lantern-charge.json";
import grips from "@/features/fplab/grips.json";
import { EYE } from "../world/player.ts";
import { chargeHeld } from "../playtest/controls.ts";
import type { Flyer } from "../models/fly.ts";
import type { PlayKit } from "./kit.ts";
import { Charger, chargeSettings, onCharge, poseAt, shoulderCam, times } from "./charge.ts";

export const TAKES = (clip as unknown as { takes: Take[] }).takes;
export const MODELS = [
  { id: "dark_lantern", label: "Dark Lantern" },
  { id: "dark_lantern_g3", label: "G3" },
  { id: "dark_lantern_L1", label: "L1" },
  { id: "dark_lantern_glow", label: "Glow" },
];
type Grip = { p: [number, number, number]; r: [number, number, number]; s: number };
const GRIPS = grips as unknown as Record<string, { fp: Grip; tp: Grip }>;

export class ChargeRig {
  readonly charger = new Charger();
  private host: PlayHost;
  private rig: LabRig;
  private model = "";
  private kitItem = "";
  private takeId = "";
  private last = 0;
  private holding = false;
  private dirty = true;
  private shown = false;
  private on = false;
  private off: () => void;
  wake: () => void = () => {};

  constructor(scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    this.host = { scene3: scene, camera, player: { pos: [0, 0, 0] }, input: { pitch: 0 }, rider: null };
    this.rig = new LabRig(this.host);
    this.off = onCharge(() => { this.dirty = true; this.wake(); });
  }

  get take(): Take { return TAKES.find((t) => t.id === chargeSettings().take) ?? TAKES[0]!; }

  /** 🏊 SAMEFEEL2: a mouse button went down or up; `buttons` is what is held now. The game's control
   *  (playtest/controls.ts): a lantern in hand charges on left + right held together; letting either go lets go. True
   *  when the press was the charge's (a right press with a lantern in hand waits for the left: also taken). */
  button(down: boolean, buttons: { left: boolean; right: boolean } = { left: true, right: down }): boolean {
    if (!down || !chargeHeld(buttons)) {
      if (this.holding) { this.holding = false; this.charger.release(); this.wake(); return true; }
      return down && this.on && buttons.right && !buttons.left;
    }
    if (!this.on) return false;
    this.holding = true;
    this.charger.press();
    this.last = 0;
    this.wake();
    return true;
  }

  /** One drawn frame, before the world is drawn. Returns true while something moves. */
  frame(ctx: { kit: PlayKit; flyer: Flyer; motes: THREE.Points | null } | null): boolean {
    const held = ctx?.kit.hotbar.held;
    this.on = !!ctx && held?.kind === "lantern";
    if (!ctx || !held || !this.on) {
      if (this.charger.active) this.charger.stop();
      this.holding = false;
      this.hide();
      return false;
    }
    const s = chargeSettings(), { kit, flyer } = ctx;
    this.syncModel(kit, held.id);
    const take = this.take;
    if (take.id !== this.takeId) { this.takeId = take.id; this.rig.setTake(take); this.dirty = true; }
    const now = performance.now(), dt = this.last ? Math.min(0.25, (now - this.last) / 1000) : 0;
    this.last = now;
    this.charger.step(dt, take, s);
    const pose = this.charger.pose(take, s);

    const outside = s.view === "shoulder";
    this.shown = outside || this.charger.active;
    if (this.dirty) this.dress();
    const cam = this.host.camera;
    if (outside) {
      /* The rig reads the player's heading from the camera: put it back on the eye before it moves behind. */
      cam.position.copy(flyer.pos);
      cam.lookAt(flyer.pos.clone().add(flyer.dir()));
      cam.updateMatrixWorld();
    }
    /* 🏊 SAMEFEEL2: the eye sits lower crouched or swimming (the player's own eyeLift), so the feet are under it by that. */
    this.host.player.pos = [flyer.pos.x, flyer.pos.y - (flyer.player.eyeLift ?? EYE), flyer.pos.z];
    this.rig.setView(outside ? "tp" : "fp");
    this.rig.camAt = shoulderCam(s.dist, s.side);
    this.rig.glowStrength = 1;
    this.rig.pose(pose);
    this.rig.setConstruct(0, 0, 0);
    this.rig.view3(cam);
    /* Reach: how far the lamp falls off, and brighter with it so the far blocks really light. */
    this.rig.light.distance = s.reach;
    this.rig.light.intensity *= (s.reach / 14) ** 2;
    kit.hand.visible = !this.shown;
    this.motesFor(ctx.motes, s.motes, Math.min(1, pose.glow / 5));
    return this.charger.mode !== "idle" && this.charger.mode !== "paused";
  }

  overlay(renderer: THREE.WebGLRenderer) { if (this.on && this.shown) this.rig.overlay(renderer); }

  private syncModel(kit: PlayKit, heldId: string) {
    const s = chargeSettings();
    if (s.model !== this.model) {
      /* The pane picked (or the first frame): load it into the rig and put it in your hand. */
      this.model = s.model;
      const url = `/models/${s.model}.glb`;
      kit.hotbar.pick(s.model);
      this.kitItem = kit.hotbar.held.id;
      kit.setItem({ id: s.model, label: s.model, kind: "lantern", url });
      void this.rig.setItem(url).then(() => { this.dirty = true; this.wake(); }, () => {});
    } else if (heldId !== this.kitItem) {
      this.kitItem = heldId;
      this.dirty = true;
    }
  }

  /** Grip and colour from the sliders, on top of the item's own grip. */
  private dress() {
    const s = chargeSettings(), base = GRIPS[s.model] ?? GRIPS.dark_lantern!;
    const move = (g: Grip): Grip => ({ p: [g.p[0] + s.gripX, g.p[1] + s.gripY, g.p[2] + s.gripZ], r: [g.r[0], g.r[1] + s.turn, g.r[2]], s: g.s });
    const left = this.take.itemHand === "L";
    this.rig.setGrip("fp", left ? base.fp : move(base.fp));
    this.rig.setGrip("tp", move(base.tp));
    this.rig.nudge.p.set(s.gripX, s.gripY, s.gripZ);
    this.rig.nudge.turn = s.turn;
    this.rig.tint(s.colour);
    this.dirty = false;
  }

  private motesFor(motes: THREE.Points | null, amount: number, level: number) {
    if (!motes) return;
    const all = motes.geometry.attributes.position!.count;
    const n = this.charger.active ? Math.round(all * amount * level) : 0;
    /* With nothing charging the look's own motes switch stands. */
    motes.geometry.setDrawRange(0, this.charger.active ? n : all);
    if (n > 0) motes.visible = true;
  }

  private hide() {
    this.shown = false;
    this.rig.setView("fp");
    this.rig.light.intensity = 0;
    this.rig.handLight.intensity = 0;
  }

  /** The pane and tests. */
  state() {
    const s = chargeSettings(), take = this.take;
    const r = (n: number) => Math.round(n * 1000) / 1000;
    const p = this.charger.pose(take, s);
    return {
      mode: this.charger.mode, at: r(this.charger.at), progress: r(this.charger.progress(take, s)), seconds: r(times(take, s).total),
      glow: r(p.glow), rest: r(poseAt(take, s, 0).glow), light: r(this.rig.light.intensity), reach: this.rig.light.distance,
      on: this.on, shown: this.shown, view: s.view, take: take.id, model: this.model, item: this.on ? this.rig.itemOnScreen() : null,
      camera: this.host.camera.position.toArray().map(r), player: this.host.player.pos.map(r),
    };
  }

  dispose() { this.off(); this.rig.dispose(); }
}
