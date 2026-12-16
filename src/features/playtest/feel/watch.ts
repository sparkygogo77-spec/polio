/**
 * 🌪 PLAYFEEL2: what posts the feel events in the Builder's Play: the game's FeelWatch.java, read from Play's player
 * (physics.ts) once a game tick. Sprint, slide (and its steady tilt), slam, jump and land by the height fallen, swim
 * (in, strokes, under, up), fly, the super jump's charge (the lantern's charge in the game), the web, and tall
 * creatures' footfalls (`footfallAt`).
 *
 * No imports but types: tests/playfeel2.mjs runs it in Node.
 */
import type { Feel } from "./feel.ts";
import { clamp01, footfall, landing } from "./feel.ts";
import { feelSeq, postsSince } from "./bus.ts";

/** The parts of Play's player (physics.ts `Player`) the watch reads. */
type V3 = readonly [number, number, number];
export type Watched = {
  pos: V3; vel: V3; dm?: V3; yaw: number; onGround: boolean;
  sprinting: boolean; flying: boolean; superAir?: boolean;
  slide?: { state: string; dir: V3 } | null;
  landing?: { kind: string } | null;
  inWater?: boolean; eyesUnder?: boolean; swimming?: boolean;
  charge: number;
  /** 🫨 FEELPACK: gravity as a part of home's (0.16 on the moon); a landing hits by height × this. */
  gScale?: number;
  line?: { kind: string } | null; zip?: V3 | null;
};

export class FeelWatch {
  private sprint = false; private slide = false; private ground = true; private inWater = false; private under = false;
  private fly = false; private glide = false; private charging = false; private chargeFull = false;
  private peakY = NaN; private strokeTimer = 0; private landing: string | null = null;
  private web: string | null = null; private swinging = false; private zip = false;
  private last: V3 | null = null;
  /** 🫨 FEELPACK: the last post from a gun, Doom or a construct this watch has felt (bus.ts). */
  private busSeq = feelSeq();

  /** `chargeFull`: seconds of charge that make it full (physics TUNE.superFull). */
  private feel: Feel;
  private chargeFullAt: number;
  constructor(feel: Feel, chargeFullAt = 1.75) { this.feel = feel; this.chargeFullAt = chargeFullAt; }

  reset() { this.busSeq = feelSeq(); this.peakY = NaN; this.last = null; this.landing = null; this.web = null; this.swinging = this.zip = false; }

  /** One game tick of the player's state (FeelWatch.tick). */
  tick(p: Watched) {
    const F = this.feel;
    /* 🫨 FEELPACK: what a gun, a Doom power or a construct posted since the last tick. */
    const got = postsSince(this.busSeq);
    for (const e of got.posts) F.post(e.kind, e.strength, e.side);
    this.busSeq = got.last;
    if (p.sprinting !== this.sprint) F.post(p.sprinting ? "sprint_start" : "sprint_stop", 1);
    this.sprint = p.sprinting;

    const sliding = p.slide?.state === "slide";
    if (sliding !== this.slide) F.post(sliding ? "slide_start" : "slide_end", 1);
    this.slide = sliding;
    // The slide's steady tilt into the turn: steer toward the look, as SlideSlamClient does (±2.5° a tick).
    let steer = 0;
    if (sliding && p.slide) {
      const d = p.slide.dir, wx = -Math.sin(p.yaw), wz = -Math.cos(p.yaw);
      steer = Math.atan2(d[0] * wz - d[2] * wx, d[0] * wx + d[2] * wz);
    }
    F.slideTick(sliding, steer);

    // The slam: the mod's slam landing posts "slam" instead of a fixed shake.
    const lk = p.landing?.kind ?? null;
    if (lk === "slam" && this.landing !== "slam") F.post("slam", 1);
    this.landing = lk;

    // Jump and land, by the height fallen from the top of the arc (flying and water reset it).
    const y = p.pos[1], vy = p.dm ? p.dm[1] : p.vel[1] / 20;
    if (p.flying || p.inWater) this.peakY = NaN;
    else if (!p.onGround) {
      if (Number.isNaN(this.peakY) || y > this.peakY) this.peakY = y;
      if (this.ground && vy > 0.2) F.post("jump", 1);
    } else if (!this.ground && !Number.isNaN(this.peakY)) {
      const s = landing(this.peakY - y, p.gScale ?? 1, F.num("land.min_blocks", 3), F.num("land.full_blocks", 24), F.num("land.curve", 1));
      if (s > 0) F.post("land", s);
      this.peakY = NaN;
    }
    this.ground = p.onGround;

    // Swim: in, strokes while moving, under and back up.
    const nowIn = !!p.inWater, nowUnder = !!p.eyesUnder;
    const dmx = p.dm ? p.dm[0] : p.vel[0] / 20, dmz = p.dm ? p.dm[2] : p.vel[2] / 20;
    if (nowIn && !this.inWater) F.post("swim_enter", clamp01(Math.abs(vy) * 2.5 + 0.25));
    if (nowIn && nowUnder && !this.under) F.post("swim_dive", 1);
    if (nowIn && !nowUnder && this.under) F.post("swim_surface", 1);
    const stroking = nowIn && (!!p.swimming || dmx * dmx + dmz * dmz > 0.002);
    if (stroking && --this.strokeTimer <= 0) {
      F.post("swim_stroke", p.swimming ? 1 : 0.6);
      this.strokeTimer = Math.max(4, Math.round(F.num("swim.stroke_every", 14)));
    }
    if (!stroking) this.strokeTimer = 0;
    this.inWater = nowIn; this.under = nowUnder;

    // Fly and glide (the super jump's carried air is Play's glide).
    const nowGlide = !p.flying && !!p.superAir && !p.onGround;
    const nowFly = p.flying && !nowGlide;
    if (nowGlide !== this.glide) F.post(nowGlide ? "glide_start" : "glide_stop", 1);
    else if (nowFly !== this.fly) F.post(nowFly ? "fly_start" : "fly_stop", 1);
    this.glide = nowGlide; this.fly = nowFly;

    // The charge: settling in, full, and the let-go (the game's lantern charge; Play's super jump).
    const nowCharging = p.charge > 0;
    const progress = nowCharging ? p.charge / this.chargeFullAt : 0;
    if (nowCharging && !this.charging) F.post("charge_start", 1);
    if (nowCharging && progress >= 0.999 && !this.chargeFull) F.post("charge_full", 1);
    if (!nowCharging && this.charging) F.post("charge_release", this.chargeFull ? 1 : 0.5);
    this.chargeFull = nowCharging && (this.chargeFull || progress >= 0.999);
    this.charging = nowCharging;

    // The web (WEB3's states, named web_ + the state): fired, attached, swinging, zip.
    const lineKind = p.line?.kind ?? null;
    if (lineKind !== this.web) {
      if (lineKind === "flying") F.post("web_fired", 1);
      else if (lineKind === "held") F.post("web_attached", 1);
      this.swinging = false;
    }
    if (lineKind === "held" && !p.onGround && !this.swinging) { F.post("web_swinging", 1); this.swinging = true; }
    this.web = lineKind;
    const nowZip = !!p.zip;
    if (nowZip && !this.zip) F.post("web_zip", 1);
    this.zip = nowZip;

    // The wind: the feet's real move this tick.
    const moved = this.last ? Math.hypot(p.pos[0] - this.last[0], p.pos[1] - this.last[1], p.pos[2] - this.last[2]) : 0;
    this.last = [p.pos[0], p.pos[1], p.pos[2]];
    F.windTick(moved);
  }
}

/**
 * A tall creature's footfall felt by the player (FeelWatch.footfalls): `dist` blocks away, `height` blocks tall,
 * `right` > 0 when it is on the player's right (the roll leans away). Returns the strength posted (0 when none).
 */
export function footfallAt(feel: Feel, dist: number, height: number, right = 0) {
  const s = footfall(dist, feel.num("footfall.radius", 28), height, feel.num("footfall.min_height", 2.6), feel.num("footfall.full_height", 6));
  if (s > 0.02) feel.post("footfall", s, right > 0 ? -1 : 1);
  return s > 0.02 ? s : 0;
}
