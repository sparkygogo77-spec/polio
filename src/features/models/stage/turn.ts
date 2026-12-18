/**
 * 🧩 STAGESPLIT (🛡 BASEGREEN, 12 Dec 2026: viewer.ts had grown past its 900 lines again): one turn of the stage's loop,
 * the frame it draws, and putting the stage away. Moved out of `viewer.ts` unchanged: each function runs as a
 * ModelStage method (`this` is the stage), and ModelStage keeps a one-line stand-in that calls it.
 */
import { traces } from "./frameTrace";
import type { ModelStage } from "../viewer";
import { MOVE_TUNE } from "@/features/creatures/moveTune";
import { comfortAmount } from "@/features/playtest/feel/comfort";
import { drawAsOne } from "@/features/creatures/oneBody";
import { freeScene, giveKit } from "./kit";
import * as smart from "./smart";
import { hearStage } from "@/features/soundear/hearStage";
import { dressAlone, freeLab, labFor, labOf } from "../light/lab";
import { setHandLight } from "../light/hand";

/** One turn of the loop: `now` is the browser's clock, `dt` the turntable's step (0.1 s at most). */
export function stepTurn(this: ModelStage, now: number, dt: number) {
  const monitor = traces.get(this);
  const trace = this.world && !document.hidden ? monitor : undefined;
  monitor?.start(now, this.guests.length, !!trace);
  if (this.turntable) this.spin(this.turntableSpeed * dt);
  /* What plays keeps the clock's time even when frames come slowly (the 0.1 s cap is for the turntable's steps). */
  const clock = performance.now();
  const real = Math.min(1, (clock - (this.lastPlay || clock)) / 1000) * this.slowBy;
  this.lastPlay = clock;
  /* ⚔ FIGHTS: a replay of the last hit holds the sandbox and plays what was recorded, slowly. */
  if (this.replaying) this.stepReplay(real / this.slowBy);
  this.mainHead?.restore();
  const held = this.paused || !!this.replaying;
  if (this.mixer && !held) { this.mainBend?.undo(); this.mainStitch?.undo(); this.mixer.update(real); this.knitMain(); this.dirty = true; }
  /* 🧠 SMARTMOBS: everyone here senses and thinks before anyone moves. */
  trace?.phase(0);
  if (this.world && !held) smart.stepSmart.call(this, real);
  if (this.life && !held) { this.stepLife(real); this.stepMainTask(real); this.stepMainFall(real); }
  if (this.guests.length && !held) this.stepGuests(real);
  trace?.phase(1);
  if (this.loose.length) trace?.mark("debris");
  if (this.flyer?.on) trace?.mark("play");
  if (this.world && this.gen && !held) smart.stepGodwalk.call(this, real);
  /* 🧟 ZOMBIESAND: the Zombies mode (rounds, zombies, the 1911), when it is on. */
  if (this.zombieMode?.on && !held) { this.zombieMode.step(real); this.isDirty = true; }
  if (this.world && (this.ringIds.size || this.waves.length || this.shakeAmp > 0.001)) this.drawFightRings(held ? 0 : real);
  if (this.loose.length) this.stepLoose(this.paused ? 0 : real * (this.mixer?.timeScale ?? 1));
  if (this.charge && !this.paused) { this.charge.tick(real); this.dirty = true; }
  if (this.glowLoop && this.glowLayer && !this.paused) this.stepGlowLoop(real);
  /* 🎥 TAKEVIEW: a side take plays its climax round and round. */
  if (this.show) { const tl = this.timeline(); if (tl && (tl.time > this.show.to || tl.time < this.show.from - 0.05)) this.seek(this.show.from); this.trackShow(); }
  if (this.follow) this.ride();
  /* 🦅 PLAYIN: flying or walking in the sandbox moves the camera; everything else keeps living. */
  if (this.flyer?.on) { this.flyer.step(held ? 0 : dt, this.camera, this.controls.target, this.oneWorld()); if (this.flyer.busy()) this.isDirty = true; }
  if (this.world) { this.weighMain(); this.stepAnvil(real); this.rideWorld(this.paused ? 0 : real); }
  if (this.pingMark) this.stepPing(real);
  if (this.guests.length) this.cullFar();
  /* 🌊 SIMVIEW3: its head turns to face you (or what it fights); the fish school round it. */
  /* 🌫 SANDREAL (J, 10 Dec: "when i pause in between animations it teleports the mob? shouldnt be possible"): paused,
     the head keeps the turn it had (no time passes for it). Its turn was taken off every frame and only put back
     while playing, so on pause the head, and with it the jaw and the beam, swung back to the clip's own pose. */
  if (this.world && this.mainHead && this.life) { this.root?.updateMatrixWorld(true); const foe = this.mainTask?.foe.at(); this.mainHead.apply(this.life.heading, foe ?? this.gazeOf("main") ?? this.mainLook, this.paused ? 0 : real * MOVE_TUNE.animSpeed, this.life.baseName); if (this.mainHead.yaw) this.mainStitch?.rejoin(this.mainHead.head); }
  /* 🔊 SOUNDEAR: everyone is heard where they are, at their clip's own marks. */
  hearStage(this, held);
  if (this.thoughts) this.drawThoughts();
  if (this.world) smart.drawSmart.call(this, held ? 0 : real);
  if (this.fish && !this.paused) this.stepFishNow(real);
  /* Drawn only when something moved: a pass of two thousand meshes would otherwise hold the page every frame. */
  const moved = this.controls.update();
  if (moved) trace?.mark("camera");
  trace?.phase(2);
  /* 🔮 FABLEVIEW: new things in the scene get their shaders compiled off the main thread first; the page stays alive. */
  if ((moved || this.isDirty) && this.warmUp()) this.isDirty = true;
  else if (moved || this.isDirty) {
    this.isDirty = false;
    /* Keeps the frame rate: a view that runs slow for a while is drawn a step less sharp, and sharp again when it can. */
    /* 💎 LIGHTLAB: while the traced light steps down by itself, the picture stays sharp. */
    const eased = labOf(this)?.active && labOf(this)!.governor.tier !== "light";
    if (!eased && this.pace.tick(this.lastDrawn ? now - this.lastDrawn : 0)) { this.renderer.setPixelRatio(this.pace.ratio); this.resize(); this.isDirty = false; }
    this.lastDrawn = now;
    /* 🪶 LIGHTMOBS: each creature of the world drawn as one body, not part by part. */
    if (this.world) drawAsOne(this.scene, [...(this.root && !this.mainIsItem() ? [this.root] : []), ...this.guests.filter((g) => !g.item).map((g) => g.root)], this.camera, this.renderer.domElement.height, () => this.draw());
    else this.draw();
  } else this.lastDrawn = 0;
  trace?.phase(3);
}

/** Draws one frame: through the true light when floating. */
export function drawStage(this: ModelStage) {
  this.prepare();
  this.playDress();
  this.counts.drawn++;
  /* ⚔ FIGHTS: the camera shake, a jolt that dies away (up and down more than sideways, like a heavy footfall). */
  /* 🌪 PLAYFEEL2: motion comfort (Feel Calm halves it, Off stops it). */
  const shaking = this.shakeAmp > 0.001 && comfortAmount() > 0;
  if (shaking) {
    const a = comfortAmount() * this.shakeAmp * 0.12 * Math.max(0.5, Math.min(4, this.camera.position.distanceTo(this.controls.target) / 10)), t = this.shakeT * 38;
    this.shakeOff.set(Math.sin(t * 1.3) * a * 0.6, Math.sin(t * 1.9 + 1) * a, Math.sin(t * 1.1 + 2) * a * 0.6);
    this.camera.position.add(this.shakeOff);
  }
  this.shadeFrame();
  this.chargeFrame();
  /* 🌫 SANDREAL3: the first-person lab riding on this sandbox's Play poses its item, arm and camera, then draws its hand pass. */
  const rider = this.flyer?.on ? this.labRider() : null;
  if (rider) { rider.view3(this.camera); this.camera.updateMatrixWorld(); this.isDirty = true; }
  /* 💎 LIGHTLAB: the light of a world: traced while the workshop is on, and what is held drawn into the same picture. */
  const lab = this.world && this.light ? labFor(this) : null, held = !!this.flyer?.on;
  if (lab?.before()) this.isDirty = true;
  if (!this.world && this.light && this.shaded) dressAlone(this);
  const hand = () => { this.chargeOverlay(); rider?.overlay(this.renderer); };
  if (this.shaded && this.light) {
    this.light.lab = lab?.active ? { before: (w, h) => lab.trace(this.scene, this.camera, w, h), after: (to) => lab.after(to, this.camera), timed: (n, f) => lab.timed(n, f) } : null;
    this.light.hand = held && lab?.handReady ? hand : null;
    setHandLight(this.renderer, this.light.hand && lab ? (s, draw) => lab.dressHand(s, this.camera, draw) : null);
    this.light.render(this.scene, this.camera);
    if (this.light.hand) this.light.hand = null; else hand();
    setHandLight(this.renderer, null);
    this.light.lab = null;
  } else { this.renderer.render(this.scene, this.camera); hand(); }
  if (shaking) this.camera.position.sub(this.shakeOff);
}

export function disposeStage(this: ModelStage) {
  freeLab(this);
  this.anvil?.forge.dispose(); this.rounds?.dispose(); this.tree?.dispose(); this.person?.dispose(); smart.freeSmart(this);
  this.flyer?.end();
  this.playArm?.dispose();
  for (const d of this.labels.values()) d.remove();
  this.labels.clear();
  this.disposed = true;
  cancelAnimationFrame(this.raf);
  this.unwatch();
  /* The sun goes on with the renderer to the next view: out of this scene before the scene is freed. */
  this.sun.light.removeFromParent(); this.sun.light.target.removeFromParent(); this.sun.disc.removeFromParent();
  /* 🌊 SIMVIEW: shaders back on for the next view that borrows this sun. */
  this.sun.light.castShadow = true; this.sun.disc.visible = true;
  this.life?.layer.stopAllAction();
  for (const g of this.guests) g.dispose();
  this.guests = [];
  this.gen?.dispose(); this.gen = null;
  /* 🌿 SHADELOOK: the sun and the glow passes go on to the next view: their own colour and Standard grade back */
  this.shade?.dispose(this.sun.light); this.shade = null;
  if (this.light) this.light.game = false;
  this.aimOverlay?.dispose();
  this.mixer?.stopAllAction();
  if (this.root) this.mixer?.uncacheRoot(this.root);
  this.ro.disconnect();
  this.renderer.domElement.removeEventListener("wheel", this.onWheel, { capture: true });
  this.renderer.domElement.removeEventListener("dblclick", this.onDouble);
  this.renderer.domElement.removeEventListener("pointerup", this.onUp);
  this.renderer.domElement.removeEventListener("pointermove", this.onMove);
  this.renderer.domElement.removeEventListener("pointerleave", this.onLeave);
  this.controls.dispose();
  this.restoreLooks();
  freeScene(this.scene, this.kit.env);
  this.scene.environment = null;
  this.scene.clear();
  giveKit(this.kit);
}
