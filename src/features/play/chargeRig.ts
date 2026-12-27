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
import gameNumbers from "@/features/fplab/clips/game-numbers.json";
import { EYE } from "../world/player.ts";
import { chargeHeld, type LanternAt } from "../playtest/controls.ts";
import type { Flyer } from "../models/fly.ts";
import type { PlayKit } from "./kit.ts";
import { ITEMS } from "./hotbar.ts";
import { HeldMan } from "../models/held/man";
import { HeldCopy, loadHeld } from "../models/held/item";
import { partValues } from "../models/anvil/tune";
import { Charger, camInPlayerSpace, chargeSettings, onCharge, poseAt, setCharge, playCamera, times } from "./charge.ts";

export const TAKES = (clip as unknown as { takes: Take[] }).takes;
export const MODELS = [
  { id: "dark_lantern", label: "Dark Lantern" },
  { id: "dark_lantern_g3", label: "G3" },
  { id: "dark_lantern_L1", label: "L1" },
  { id: "dark_lantern_glow", label: "Glow" },
];
type Grip = { p: [number, number, number]; r: [number, number, number]; s: number };
/** 🎭 SKINFIT: a lantern from a round has its own file; one this browser no longer knows is the Dark Lantern again. */
const fileOf = (id: string) => ITEMS.find((i) => i.id === id)?.url ?? `/models/${MODELS.some((m) => m.id === id) ? id : "dark_lantern"}.glb`;
const GRIPS = grips as unknown as Record<string, { fp: Grip; tp: Grip }>;
/** RingTuning lantern_summon (0.6 s): the summoned lantern floats in / breaks up over this. */
const SUMMON_S = (gameNumbers as unknown as { numbers: Record<string, { value: number }> }).numbers.lantern_summon!.value;

export class ChargeRig {
  readonly charger = new Charger();
  private host: PlayHost;
  private rig: LabRig;
  /** 🔫 GUNHAND: the lantern as it is drawn in both views. */
  itemRoots(): THREE.Object3D[] { return [this.rig.gripFp, this.rig.gripTp]; }
  private model = "";
  private kitItem = "";
  private takeId = "";
  private last = 0;
  private holding = false;
  private dirty = true;
  private shown = false;
  private on = false;
  /** 🎥 THIRDVIEW: over the shoulder with no lantern in hand: the body alone (its grips emptied), and the yaw last drawn. */
  private bare = false;
  private yaw = 0;
  /** 🎭 SKINFIT: you, in the skin you wear, with what you hold in both hands. */
  private man: HeldMan | null = null;
  private manUrl = "";
  private manStarts = -1;
  private manClip = "";
  private manAt = new THREE.Vector3(NaN, 0, 0);
  private manLast = 0;
  private manSpeed = 0;
  /** 🏊 SAMEFEEL3 (J, 6 Dec 2026: "changing it from the floating to the one in the hand? the floating one"): where the
   *  lantern is. It starts summoned, floating, as J plays the game; Shift + R dismisses it to the off hand (the game puts
   *  it in its slot; the Builder keeps it in hand so the two-button charge stays testable) and summons it again. */
  at: LanternAt = "float";
  /** 0..1 formed (LanternSlotFx.appear), and which way it is going. */
  private appear = 1;
  private appearTo: 0 | 1 = 1;
  private off: () => void;
  wake: () => void = () => {};

  constructor(scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    this.host = { scene3: scene, camera, player: { pos: [0, 0, 0] }, input: { pitch: 0 }, rider: null };
    this.rig = new LabRig(this.host);
    this.off = onCharge(() => { this.dirty = true; this.wake(); });
  }

  get take(): Take {
    if (this.at === "float") return TAKES.find((t) => t.id === (chargeSettings().model === "dark_lantern_g3" ? "game-float-g3" : "game-float")) ?? TAKES[0]!;
    const picked = TAKES.find((t) => t.id === chargeSettings().take);
    return picked && picked.lantern?.at !== "float" ? picked : TAKES[0]!;
  }

  /** 🏊 SAMEFEEL3: Shift + R (C/LanternKeyInput.java:30-35): summon the lantern to float, or dismiss it (breaking up
   *  over 0.6 s; a running charge stops, M/LanternSlot.java:146-148). True when it took the key. */
  lanternKey(): boolean {
    if (!this.on) return false;
    if (this.at === "float" && this.appearTo === 1) {
      this.appearTo = 0;
      if (this.charger.active) this.charger.stop();
      this.holding = false;
    } else {
      if (this.at !== "float") this.appear = 0;
      this.at = "float";
      this.appearTo = 1;
      if (this.charger.active) this.charger.stop();
      this.holding = false;
    }
    this.last = 0;
    this.wake();
    return true;
  }

  /** 🏊 SAMEFEEL2: a mouse button went down or up; `buttons` is what is held now. The game's control
   *  (playtest/controls.ts): a lantern in hand charges on left + right held together; letting either go lets go. True
   *  when the press was the charge's (a right press with a lantern in hand waits for the left: also taken). */
  button(down: boolean, buttons: { left: boolean; right: boolean } = { left: true, right: down }): boolean {
    /* 🏊 SAMEFEEL3: the summoned lantern charges on right alone (M/LanternCharge.java:131-157); not while it breaks up. */
    const floating = this.at === "float" && this.appearTo === 1;
    if (!down || !chargeHeld(buttons, floating ? "float" : "hand")) {
      if (this.holding) { this.holding = false; this.charger.release(); this.wake(); return true; }
      return down && this.on && buttons.right && !buttons.left && !floating;
    }
    if (!this.on) return false;
    if (this.holding) return true;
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
    /* 🎥 THIRDVIEW: over the shoulder is Play's view, not the lantern's: with a block (or anything) in hand you still
       stand there seen from behind your right shoulder. */
    if (ctx && held && !this.on && chargeSettings().view !== "fp") return this.bareFrame(ctx);
    if (!ctx || !held || !this.on) {
      if (this.charger.active) this.charger.stop();
      this.holding = false;
      this.hide();
      if (ctx) this.manAway(ctx.kit); else if (this.man) this.man.root.visible = false;
      return false;
    }
    const s = chargeSettings(), { kit, flyer } = ctx;
    this.manAway(kit);
    this.syncModel(kit, held.id);
    if (this.bare) { this.bare = false; const url = held.url ?? fileOf(this.model); void this.rig.setItem(url).then(() => { this.dirty = true; this.wake(); }, () => {}); }
    const take = this.take;
    if (take.id !== this.takeId) { this.takeId = take.id; this.rig.setTake(take); this.dirty = true; }
    const now = performance.now(), dt = kit.frozen ? 0 : this.last ? Math.min(0.25, (now - this.last) / 1000) : 0;
    this.last = now;
    if (this.appear !== this.appearTo) {
      this.appear = this.appearTo ? Math.min(1, this.appear + dt / SUMMON_S) : Math.max(0, this.appear - dt / SUMMON_S);
      if (this.appear <= 0 && !this.appearTo) { this.at = "hand"; this.dirty = true; }
    }
    this.charger.step(dt, take, s);
    const pose = this.charger.pose(take, s);

    const outside = s.view !== "fp";
    /* Floating, the rig draws the lantern (and your ring arm) at all times: no hand ever holds it. */
    const floating = this.at === "float";
    this.shown = outside || this.charger.active || floating;
    this.rig.summon = floating ? this.appear : 1;
    if (this.dirty) this.dress();
    const cam = this.host.camera;
    this.yaw = flyer.yaw;
    if (outside) {
      /* The rig reads the player's heading from the camera: put it back on the eye before it moves behind. */
      cam.position.copy(flyer.pos);
      cam.lookAt(flyer.pos.clone().add(flyer.dir()));
      cam.updateMatrixWorld();
    }
    /* 🏊 SAMEFEEL2: the eye sits lower crouched or swimming (the player's own eyeLift), so the feet are under it by that. */
    this.host.player.pos = [flyer.pos.x, flyer.pos.y - (flyer.player.eyeLift ?? EYE), flyer.pos.z];
    this.rig.setView(outside ? "tp" : "fp");
    this.rig.camAt = playCamera(s, flyer.pitch, flyer.player.eyeLift ?? EYE);
    this.rig.glowStrength = 1;
    this.rig.pose(pose);
    this.rig.setConstruct(0, 0, 0);
    this.rig.view3(cam);
    /* Reach: how far the lamp falls off, and brighter with it so the far blocks really light. */
    this.rig.light.distance = s.reach;
    this.rig.light.intensity *= (s.reach / 14) ** 2;
    kit.hand.visible = !this.shown;
    this.motesFor(ctx.motes, s.motes, Math.min(1, pose.glow / 5));
    return (this.charger.mode !== "idle" && this.charger.mode !== "paused") || (floating && this.appear !== this.appearTo);
  }

  overlay(renderer: THREE.WebGLRenderer) { if (this.on && this.shown) this.rig.overlay(renderer); }

  private syncModel(kit: PlayKit, heldId: string) {
    // A slot change wins over the pane's last lantern. Only a fresh pane pick may equip one.
    const s = chargeSettings();
    if (heldId !== this.kitItem && heldId !== s.model) setCharge({ model: heldId });
    else if (heldId === this.kitItem && s.model !== this.model) {
      const choice = MODELS.find(x => x.id === s.model);
      if (choice) kit.equip({ ...choice, kind: "lantern", url: fileOf(choice.id) });
    }
    const item = kit.hotbar.held;
    this.kitItem = item.id;
    if (item.id === this.model) return;
    this.model = item.id;
    this.dirty = true;
    void this.rig.setItem(item.url ?? fileOf(item.id)).then(() => { this.dirty = true; this.wake(); }, () => {});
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

  /** 🎥 THIRDVIEW: the body over the shoulder with nothing of the lantern's: no item, no lamp, the take's rest pose. */
  private bareFrame(ctx: { kit: PlayKit; flyer: Flyer }): boolean {
    const s = chargeSettings(), { kit, flyer } = ctx, cam = this.host.camera;
    if (this.charger.active) this.charger.stop();
    this.holding = false;
    if (!this.bare) { this.bare = true; void this.rig.setItem(null); }
    this.shown = true;
    this.yaw = flyer.yaw;
    cam.position.copy(flyer.pos);
    cam.lookAt(flyer.pos.clone().add(flyer.dir()));
    cam.updateMatrixWorld();
    this.host.player.pos = [flyer.pos.x, flyer.pos.y - (flyer.player.eyeLift ?? EYE), flyer.pos.z];
    this.rig.setView("tp");
    this.rig.camAt = playCamera(s, flyer.pitch, flyer.player.eyeLift ?? EYE);
    this.rig.summon = 1;
    const rest = TAKES.find((t) => t.lantern?.at !== "float") ?? TAKES[0]!;
    if (rest.id !== this.takeId) { this.takeId = rest.id; this.rig.setTake(rest); }
    this.rig.pose(poseAt(rest, s, 0));
    this.rig.setConstruct(0, 0, 0);
    this.rig.view3(cam);
    this.rig.light.intensity = 0;
    this.rig.handLight.intensity = 0;
    kit.hand.visible = false;
    this.rig.hideBody();
    return this.manFrame(kit, flyer);
  }

  /** 🎭 SKINFIT (J, 12 Dec 2026: "third person views of steve or a villager skinned player doing the animations"): the body is
   *  yours, in your skin, its fists on what you hold, playing the clips your first person hands play. */
  private manFrame(kit: PlayKit, flyer: Flyer): boolean {
    const now = performance.now(), dt = kit.frozen ? 0 : this.manLast ? Math.min(0.1, (now - this.manLast) / 1000) : 0, at = this.host.player.pos, feet = new THREE.Vector3(...at);
    this.manLast = now;
    if (!this.man) { this.man = new HeldMan(); this.host.scene3.add(this.man.root); }
    const man = this.man, m = kit.mirror(), dir = flyer.dir();
    man.root.visible = true;
    if ((m?.url ?? "") !== this.manUrl) {
      this.manUrl = m?.url ?? ""; man.hold(null); this.manStarts = -1;
      if (m) { const url = m.url; void loadHeld(url, m.name).then((x) => { if (this.manUrl === url && this.man) { this.man.hold(new HeldCopy(x)); this.manStarts = -1; this.wake(); } }, () => {}); }
    }
    const shot = man.item?.shot;
    if (m && shot && (this.manStarts !== m.starts || this.manClip !== m.clip)) { this.manStarts = m.starts; this.manClip = m.clip; if (m.clip) shot.play(m.clip, m.loop); else shot.rest(); }
    shot?.step(dt);
    if (dt > 0 && !Number.isNaN(this.manAt.x)) { const v = Math.hypot(feet.x - this.manAt.x, feet.z - this.manAt.z) / dt; this.manSpeed += (Math.min(6, v) - this.manSpeed) * (1 - Math.exp(-dt * 10)); }
    this.manAt.copy(feet);
    man.root.position.copy(feet); man.root.rotation.y = Math.atan2(dir.x, dir.z);
    const tp = m?.url ? partValues(m.url, "gun") : {};
    man.pose({ dt, slide: kit.slideBlend, hop: kit.hopBody, speed: this.manSpeed, aim: m?.aim ?? 0, pitch: Math.asin(Math.max(-1, Math.min(1, dir.y))), swing: m?.swing || (kit.pose?.swing ?? 0), tpScale: tp.tpScale, tpWidth: tp.tpWidth });
    /* The pose has just brought this gun's matrices up to date; one that came into his hands since has not been posed. */
    let fresh = man.item?.m.gun ? man.item : null;
    kit.gun.outside = (p) => {
      const c = man.item;
      if (!c || c.kind !== "gun") return null;
      if (c !== fresh) { man.root.updateMatrixWorld(true); fresh = c; }
      const at = c.follow.now([p[0], p[1], p[2]], false);
      /* Through its parent: asking the gun itself would move its matrix on without its parts', and spoil the next answer. */
      c.root.updateMatrix();
      return c.root.parent!.localToWorld(at.applyMatrix4(c.root.matrix));
    };
    return !!shot || this.manSpeed > 0.02 || kit.hopBody.push > 0 || kit.hopBody.tuck > 0;
  }
  /** Back in first person (or a lantern in hand, whose rig has its own body): he steps out of sight. */
  private manAway(kit: PlayKit) { if (this.man) this.man.root.visible = false; kit.gun.outside = null; this.manLast = 0; }

  private hide() {
    this.shown = false;
    /* 🎥 THIRDVIEW: leaving over the shoulder, the body goes (it is only hidden when drawn in first person). */
    const was = this.rig.view === "tp";
    this.rig.setView("fp");
    if (was) this.rig.view3(this.host.camera);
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
      on: this.on, shown: this.shown, lantern: this.at, appear: r(this.appear), float: this.rig.floatState(), view: s.view, take: take.id, model: this.model, item: this.on ? this.rig.itemOnScreen() : null,
      camera: this.host.camera.position.toArray().map(r), player: this.host.player.pos.map(r),
      /* 🎥 THIRDVIEW: the view and its offset, the camera in the player's space (x right, y up from the feet, z behind),
         and the body's right shoulder as the clip has it (degrees). */
      third: { on: s.view !== "fp" && this.shown, bare: this.bare, you: this.man?.root.visible ? { skin: this.man.body.worn, holds: this.man.item?.m.url ?? null, kind: this.man.item?.kind ?? null, clip: this.man.item?.shot.now ?? "", right: r(this.man.miss.right), left: r(this.man.miss.left) } : null, side: s.side, dist: s.dist, at: camInPlayerSpace(this.host.camera.position.toArray() as [number, number, number], this.host.player.pos, this.yaw).map(r), shoulder: this.rig.armTransform().sh.map(r) },
    };
  }

  dispose() { this.off(); this.man?.dispose(); this.rig.dispose(); }
}
