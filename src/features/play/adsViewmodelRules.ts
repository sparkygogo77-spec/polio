// Weapon-local centimetres. +X forward, +Y up, +Z right.
export type Box = { min: readonly [number, number, number]; max: readonly [number, number, number] };

function box(start: number, end: number, bottom: number, top: number, radius: number, z = 0): Box {
  return { min: [start, bottom, z - radius], max: [end, top, z + radius] };
}

// Approximate fitting envelopes. Renderers can substitute measured bounds.
function preset(label: string, scale: number, yAnchor: number, fov: number,
  length: number, width: number, magX: number, magDepth: number, supportX: number) {
  return {
    label, scale, yAnchor, fov, minClearance: 0.6,
    parts: {
      receiver: box(0, length, -3, 3, width),
      magazine: box(magX, magX + 5, -magDepth, -2, width * 0.75),
      grip: box(1, 7, -13, -2, 1.8),
    },
    hand: box(supportX - 4, supportX + 4, -9, 0, 3, -3),
  };
}

export const adsPresets = {
  m1911: preset("M1911", 2.1, -0.09, 58, 21, 1.6, 1, 14, 8),
  deagle: preset("Desert Eagle", 2, -0.11, 56, 27, 2, 2, 15, 9),
  mp5: preset("MP5", 1.87, -0.08, 54, 42, 2.4, 14, 21, 24),
  ak74u: preset("AK-74U", 1.79, -0.1, 52, 48, 2.6, 16, 22, 25),
  m16: preset("M16", 1.74, -0.07, 50, 64, 2.3, 17, 20, 31),
  awm: preset("AWM", 1.55, -0.04, 24, 80, 3, 18, 14, 35),
  olympia: preset("Olympia", 1.72, -0.12, 60, 72, 2.5, 8, 5, 30),
  raygun_pap: preset("Ray Gun PaP", 1.91, -0.14, 59, 33, 4, 3, 15, 14),
  wunderwaffe: preset("Wunderwaffe", 1.63, -0.13, 55, 60, 5, 14, 17, 28),
};
export type Gun = keyof typeof adsPresets;

/** 🎯 The name to show for the gun in hand. `gun` is only its aiming family (an AN-94 aims like an M16), so the gun's own name comes
 *  first and the family's is the fallback. `held` may carry the model's file after the name, as `GunPlay.gunName()` does. */
export function sightGunLabel(gun: Gun, held?: string | null) {
  const own = (held ?? "").replace(/\s*(?:(?:https?|blob|data):|\/)\S*.*$/i, "").replace(/\.(?:glb|gltf)$/i, "").replace(/_/g, " ").trim();
  return own || adsPresets[gun].label;
}

/** Per-model size multiplier shared by the tuning slider and the Play hand pass. */
export const defaultAdsSize = (name: string) => (/b23r/i.test(name) ? 0.72 : /1911/i.test(name) ? 0.6 : 1);

const PISTOL_ADS_RE = /b23r|1911|deagle|desert.?eagle|magnum|mag96|revolver|glock|p226|beretta|pistol|handgun|five.?seven|m9\b|ray[ _-]?gun|plasma/i;
const SNIPER_IRON_RE = /sniper|awm|awp|ballista|dsr|kar98|barrett|m82|m107|m24(?!\d)|l96|intervention|cheytac|msr|svd|dragunov|psg[-_ ]?1|wa2000|ptrs[-_ ]?41|(?:^|[^a-z0-9])(?:xpr|svu|scavenger)(?![a-z])|locus|precision.?rifle/i;

/** Minimum safe distance (metres) from the 1P camera to the rear sight so ADS never clips past the near plane. */
export const MIN_ADS_EYE_DIST = 0.14;

/** 🎯 C138 (J: "they all look bulky"): how far the rear end shrinks when no slider has been moved. An optic keeps its own picture, a pistol or
 *  ray gun takes a little (held at arm's length), a long gun's irons more, and iron-sight snipers the most so the front post stays crisp. */
export const defaultAdsPersp = (name: string, hasOptic = false) => hasOptic ? 0
  : PISTOL_ADS_RE.test(name) ? 0.42
  : SNIPER_IRON_RE.test(name) ? 0.82
  : 0.74;

/** The rear shrink a preview shows: the one set for this gun, or on a gun never tuned the same start Play gives it. One tuned in
 *  another way before this keeps the look it was tuned to. `peep`: a ring already held up to the eye starts with none, or it would be
 *  pushed away again. */
export function previewAdsPersp(tune: Readonly<Record<string, number | undefined>>, name: string, hasOptic = false, peep = false) {
  if (tune.adsPersp !== undefined) return Number.isFinite(tune.adsPersp) ? tune.adsPersp : 0;
  return peep || ["adsSize", "adsDist", "adsX", "adsY"].some((k) => tune[k] !== undefined) ? 0 : defaultAdsPersp(name, hasOptic);
}

/** Camera to rear sight in view metres. Short SMGs can measure under 50 cm; oversized pistol GLBs stay at arm's length. */
export function adsEyeDistance(gun: Gun, long: boolean, name = "") {
  if (gun === "awm") return .24;
  if (gun === "mp5" || gun === "ak74u" || gun === "m16" || gun === "olympia") return .205;
  if (gun === "deagle" || gun === "raygun_pap" || (name && PISTOL_ADS_RE.test(name))) return .62;
  return long ? .205 : .62;
}

/** Move the rear sight away twice as fast as focal length grows, so it shrinks on screen. */
export function solveAdsPerspective(baseFov: number, eyeDist: number, persp: number, aimBlend: number) {
  const base = clampTo(baseFov, 1, 179, 70);
  const amount = clampTo(persp, -0.5, 1, 0) * unit(aimBlend);
  if (!amount) return { fov: base, extraDist: 0 };
  const halfAngle = base * Math.PI / 360;
  const fov = Math.atan(Math.tan(halfAngle) / (1 + 0.4 * amount)) * 360 / Math.PI;
  return { fov, extraDist: clampTo(eyeDist, 0.02, 2, 0.2) * 0.8 * amount };
}

/** Clamp the final view-space rear-sight Z so negative adsDist or sniper lean/pull cannot clip behind the camera near plane. */
export function clampAdsRearZ(rearCamZ: number, aimBlend: number, minDist = MIN_ADS_EYE_DIST) {
  const blend = unit(aimBlend);
  if (!blend || !Number.isFinite(rearCamZ)) return 0;
  const safeMin = clampTo(minDist, 0.05, 0.5, MIN_ADS_EYE_DIST);
  const over = rearCamZ + safeMin;
  return over > 0 ? -over : 0;
}

/** Combined optical ADS solver: weapon-class eye relief, telephoto rear-sight perspective shrink, and near-plane protection. */
export function solveAdsOptics(opts: {
  baseFov: number; gun: Gun; long: boolean; name?: string; hasOptic?: boolean;
  eyeOverride?: number; adsDist?: number; adsPersp?: number; aimBlend: number; camPull?: number;
}) {
  const name = opts.name ?? "";
  const blend = unit(opts.aimBlend);
  const baseEye = typeof opts.eyeOverride === "number" && Number.isFinite(opts.eyeOverride)
    ? clampTo(opts.eyeOverride, MIN_ADS_EYE_DIST, 2, 0.205)
    : adsEyeDistance(opts.gun, opts.long, name);
  const distOffset = clampTo(opts.adsDist, -0.6, 0.6, 0);
  const requestedEye = baseEye + distOffset;
  const safeEye = Math.max(MIN_ADS_EYE_DIST, requestedEye);
  const persp = typeof opts.adsPersp === "number" && Number.isFinite(opts.adsPersp)
    ? clampTo(opts.adsPersp, -0.5, 1, 0)
    : defaultAdsPersp(name, !!opts.hasOptic);
  const { fov, extraDist } = solveAdsPerspective(opts.baseFov, safeEye, persp, blend);
  const pull = clampTo(opts.camPull, -0.3, 0.3, 0);
  const rawDist = requestedEye + extraDist - pull;
  const finalDist = Math.max(MIN_ADS_EYE_DIST, rawDist);
  return {
    eyeDist: baseEye,
    safeEye,
    persp,
    fov,
    extraDist,
    finalDist,
    clamped: rawDist < MIN_ADS_EYE_DIST,
  };
}

/** Frame-independent ease out. Snap the tail so a resting sight stops drifting. */
export function stepAim(aim: number, target: number, dt: number) {
  const remaining = (aim - target) * Math.exp(-Math.max(0, dt) * (target ? 21 : 17));
  return Math.abs(remaining) < .004 ? target : target + remaining;
}

/**
 * 🔫 C117: the breath down the sights, as degrees on the camera itself: the sights, the reticle and the round all go with it, so
 * what you see is where it lands. Up and down with the breath, across at half its pace (a slow figure of eight); running about
 * doubles it; none from the hip. A sniper's is the one you feel (`GUN_FEEL`), a pistol's you barely see.
 */
export function aimBreath(seconds: number, aim: number, b: { deg: number; hz: number }, moving = false) {
  const k = b.deg * ease(aim) * (moving ? 1.9 : 1), t = seconds * Math.PI * 2 * b.hz;
  return { pitch: k * (Math.sin(t) + 0.18 * Math.sin(t * 2.7 + 1)), yaw: k * 0.7 * Math.sin(t / 2 + 0.6) };
}

/** One rearward stroke and a softer return, in model metres. */
export function blowback(seconds: number, long: boolean) {
  if (seconds <= 0 || seconds >= .095) return 0;
  const phase = seconds < .022 ? seconds / .022 : (.095 - seconds) / .073;
  return (long ? .046 : .032) * ease(phase);
}

const unit = (v: number) => Number.isNaN(v) ? 0 : Math.max(0, Math.min(1, v));
function ease(blend: number) {
  const t = unit(blend);
  return t * t * (3 - 2 * t);
}

// Scale around the rear sight. Anchors are normalized screen coordinates, positive up.
export function solveAdsViewmodel(gun: Gun, blend: number, hipFov = 80) {
  const p = adsPresets[gun];
  const t = ease(blend);
  return {
    scale: 1 - t + p.scale * t,
    xAnchor: 0.38 * (1 - t),
    yAnchor: -0.51 * (1 - t) + p.yAnchor * t,
    fov: hipFov * (1 - t) + Math.min(hipFov, p.fov) * t,
  };
}

function displaced(hand: Box, push: number): Box {
  const move = ([x, y, z]: Box["min"]): Box["min"] => [x, y - push, z - push * 0.8];
  return { min: move(hand.min), max: move(hand.max) };
}

function gap(a: Box, b: Box) {
  const axis = (i: 0 | 1 | 2) => Math.max(0, a.min[i] - b.max[i], b.min[i] - a.max[i]);
  return Math.hypot(axis(0), axis(1), axis(2));
}

// Ease back toward the resting pose, but enforce separation immediately.
// Each correction passes one box's lower or outer face permanently. Recheck
// earlier boxes in case pushing past the receiver entered the magazine.
export function resolveLeftHandOffset(hand: Box, parts: readonly Box[], minClearance = 0.6,
  previousPush = 0, deltaSeconds = 1 / 60) {
  let push = Math.max(0, previousPush) * Math.exp(-12 * Math.max(0, deltaSeconds));
  let resolved = displaced(hand, push);
  const margin = Math.max(0, minClearance) + 1e-7;
  for (let pass = 0; pass < parts.length; pass++) {
    const hit = parts.find(part => gap(resolved, part) < margin - 5e-8);
    if (!hit) break;
    push = Math.min(hand.max[1] - hit.min[1] + margin, (hand.max[2] - hit.min[2] + margin) / 0.8);
    resolved = displaced(hand, push);
  }
  return {
    push, offset: { x: 0, y: -push, z: -0.8 * push }, hand: resolved,
    clearance: Math.min(...parts.map(part => gap(resolved, part))),
  };
}

// Apply once at the common pivot, or reuse the same transform for separate rigs.
export function sampleCoupledBreathing(seconds: number, blend: number, amplitude = 0.35) {
  const phase = seconds * Math.PI / 2;
  const strength = amplitude * (1 - 0.75 * ease(blend));
  const pose = { phase, y: strength * Math.sin(phase), z: strength * 0.4 * Math.cos(phase) };
  return { gun: pose, rightArm: pose, leftHand: pose };
}

// Feed normalized samples from one reload. Reset previous to 0 only when a
// new reload is accepted. Repeated trigger presses cannot rewind the bar.
export function stepReloadBar(previous: number, sample: number) {
  const progress = Math.max(unit(previous), unit(sample));
  const stage = progress >= 1 ? "ready" : progress >= 0.78 ? "rack" : progress >= 0.32 ? "insert" : "mag_out";
  return { progress, stage } as const;
}

/* ───────────────────────── 🎯 SIGHTS (J, 21 Dec 2026) ─────────────────────────
 * "ADS iron sights i really want to be able to customize and have a full editor so i can create, merge or swap whatever
 * iron sight as well as attachment sight i want, because desert eagle is typically boring".
 * Sight-local centimetres, the same axes as above: +X down the barrel, +Y up, +Z right. The bore line is Y = 0, Z = 0.
 * A sight is "on axis" when the rear notch's centre and the front element's centre sit on one line parallel to +X:
 * that line is where the eye looks, so the picture lines up dead centre instead of riding high or off to one side. */

export type SightKind = "iron" | "attachment";
export const FRONT_STYLES = ["post", "ring_crosshair", "tritium_3dot", "fiber_u_notch", "ghost_ring", "reflex_frame", "holo_reticle"] as const;
export type FrontStyle = typeof FRONT_STYLES[number];
export const REAR_STYLES = ["u_bracket", "square_notch", "aperture", "none"] as const;
export type RearStyle = typeof REAR_STYLES[number];
/** Styles that are glass/emitters (an optic on a rail), not metal blades. */
export const ATTACHMENT_STYLES: readonly FrontStyle[] = ["reflex_frame", "holo_reticle"];

export type CustomSightSpec = {
  id: string;
  label: string;
  kind: SightKind;
  front: { style: FrontStyle; width: number; height: number; ringRadius: number; dotSize: number };
  rear: { style: RearStyle; width: number; height: number; gap: number };
  /** Rear-to-front distance along +X, the sight's height over the bore, and the shooter's corrections. */
  radius: number;
  height: number;
  elevation: number;
  windage: number;
  glow: { color: string; intensity: number };
  /** Backup irons seen through an optic: set by mergeSightSpecs. */
  cowitness?: { front: CustomSightSpec["front"]; rear: CustomSightSpec["rear"]; height: number } | null;
  mergedFrom?: [string, string];
};

const clampTo = (v: unknown, lo: number, hi: number, fallback: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : fallback;
const HEX = /^#[0-9a-f]{6}$/i;

/** Every number in range, every style known: safe to draw, save, or load from storage. */
export type SightInput = Omit<Partial<CustomSightSpec>, "front" | "rear" | "glow"> & {
  front?: Partial<CustomSightSpec["front"]>; rear?: Partial<CustomSightSpec["rear"]>; glow?: Partial<CustomSightSpec["glow"]>;
};
export function normalizeSight(spec: SightInput): CustomSightSpec {
  const f: Partial<CustomSightSpec["front"]> = spec.front ?? {}, r: Partial<CustomSightSpec["rear"]> = spec.rear ?? {};
  const style = FRONT_STYLES.includes(f.style as FrontStyle) ? f.style as FrontStyle : "post";
  const kind: SightKind = spec.kind === "attachment" || spec.kind === "iron" ? spec.kind : ATTACHMENT_STYLES.includes(style) ? "attachment" : "iron";
  return {
    id: typeof spec.id === "string" && spec.id ? spec.id.slice(0, 64) : "custom",
    label: typeof spec.label === "string" && spec.label ? spec.label.slice(0, 64) : "Custom sight",
    kind,
    front: {
      style,
      width: clampTo(f.width, 0.05, 2, 0.3),
      height: clampTo(f.height, 0.05, 2.5, 0.6),
      ringRadius: clampTo(f.ringRadius, 0, 2, 0),
      dotSize: clampTo(f.dotSize, 0, 0.6, 0),
    },
    rear: {
      style: REAR_STYLES.includes(r.style as RearStyle) ? r.style as RearStyle : "square_notch",
      width: clampTo(r.width, 0.2, 4, 1.4),
      height: clampTo(r.height, 0.1, 2.5, 0.6),
      gap: clampTo(r.gap, 0.05, 2, 0.4),
    },
    radius: clampTo(spec.radius, 2, 60, 14),
    height: clampTo(spec.height, 0.2, 8, 1.6),
    elevation: clampTo(spec.elevation, -1, 1, 0),
    windage: clampTo(spec.windage, -1, 1, 0),
    glow: {
      color: typeof spec.glow?.color === "string" && HEX.test(spec.glow.color) ? spec.glow.color.toLowerCase() : "#7cff6b",
      intensity: clampTo(spec.glow?.intensity, 0, 1, 0),
    },
    cowitness: spec.cowitness ?? null,
    ...(spec.mergedFrom ? { mergedFrom: spec.mergedFrom } : {}),
  };
}

export const sightPresets: Record<string, CustomSightSpec> = {
  /* The Ray Gun's sight rode high and off the barrel. Now the ring's centre and the rear U-brackets' centre share
     one height over the bore and zero windage: the line they make runs straight down +X. */
  raygun_inline: normalizeSight({
    id: "raygun_inline", label: "Ray Gun True Inline", kind: "iron",
    front: { style: "ring_crosshair", width: 0.14, height: 0.9, ringRadius: 0.55, dotSize: 0.12 },
    rear: { style: "u_bracket", width: 1.8, height: 0.9, gap: 0.7 },
    radius: 16, height: 2.2, elevation: 0, windage: 0, glow: { color: "#4dff7a", intensity: 0.75 },
  }),
  /* Not boring any more: raised tritium 3-dot with a fibre insert in the front blade and a glowing deep U rear. */
  deagle_tactical: normalizeSight({
    id: "deagle_tactical", label: "Desert Eagle Custom Tactical", kind: "iron",
    front: { style: "tritium_3dot", width: 0.36, height: 0.75, ringRadius: 0, dotSize: 0.2 },
    rear: { style: "u_bracket", width: 1.9, height: 0.75, gap: 0.52 },
    radius: 22, height: 1.9, elevation: 0, windage: 0, glow: { color: "#ff7a1a", intensity: 0.9 },
  }),
  deagle_fiber: normalizeSight({
    id: "deagle_fiber", label: "Desert Eagle Fibre U-Notch", kind: "iron",
    front: { style: "fiber_u_notch", width: 0.32, height: 0.7, ringRadius: 0, dotSize: 0.18 },
    rear: { style: "u_bracket", width: 1.8, height: 0.7, gap: 0.6 },
    radius: 22, height: 1.85, elevation: 0, windage: 0, glow: { color: "#ff2e63", intensity: 0.85 },
  }),
  m1911_post: normalizeSight({
    id: "m1911_post", label: "1911 Post & Notch", kind: "iron",
    front: { style: "post", width: 0.3, height: 0.55 }, rear: { style: "square_notch", width: 1.4, height: 0.55, gap: 0.36 },
    radius: 16, height: 1.4,
  }),
  ghost_ring: normalizeSight({
    id: "ghost_ring", label: "Ghost Ring", kind: "iron",
    front: { style: "ghost_ring", width: 0.3, height: 0.8, ringRadius: 0.7, dotSize: 0.1 }, rear: { style: "aperture", width: 1.6, height: 0.9, gap: 0.9 },
    radius: 40, height: 2, glow: { color: "#ffe14d", intensity: 0.4 },
  }),
  reflex_red: normalizeSight({
    id: "reflex_red", label: "Reflex Red Dot", kind: "attachment",
    front: { style: "reflex_frame", width: 1.6, height: 1.3, ringRadius: 0.6, dotSize: 0.12 }, rear: { style: "none", width: 1.6, height: 1.3, gap: 1.2 },
    radius: 5, height: 3.1, glow: { color: "#ff2a2a", intensity: 1 },
  }),
  holo_ring: normalizeSight({
    id: "holo_ring", label: "Holo Ring Reticle", kind: "attachment",
    front: { style: "holo_reticle", width: 2.2, height: 1.6, ringRadius: 0.9, dotSize: 0.1 }, rear: { style: "none", width: 2.2, height: 1.6, gap: 1.6 },
    radius: 8, height: 3.1, glow: { color: "#ff3355", intensity: 1 },
  }),
};

/** The sight each gun starts with in the editor. */
export const defaultSightFor: Record<Gun, string> = {
  m1911: "m1911_post", deagle: "deagle_tactical", mp5: "ghost_ring", ak74u: "m1911_post", m16: "ghost_ring",
  awm: "reflex_red", olympia: "ghost_ring", raygun_pap: "raygun_inline", wunderwaffe: "raygun_inline",
};

/** Where the eye's line meets the rear and the front, and how far it tips off the bore's +X direction. */
export function sightAlignment(raw: CustomSightSpec) {
  const s = normalizeSight(raw);
  const rearCentre = { x: 0, y: s.height, z: 0 };
  const frontCentre = { x: s.radius, y: s.height + s.elevation, z: s.windage };
  const dy = frontCentre.y - rearCentre.y, dz = frontCentre.z - rearCentre.z;
  const offAxisDeg = Math.atan2(Math.hypot(dy, dz), s.radius) * 180 / Math.PI;
  const dir = { x: s.radius, y: dy, z: dz }, len = Math.hypot(dir.x, dir.y, dir.z);
  return {
    rearCentre, frontCentre, offAxisDeg,
    direction: { x: dir.x / len, y: dir.y / len, z: dir.z / len },
    onAxis: offAxisDeg < 0.05,
  };
}

/** Merge: the optic in front, the iron sight's blades behind it as a co-witness on the same line (absolute co-witness). */
export function mergeSightSpecs(iron: CustomSightSpec, attachment: CustomSightSpec): CustomSightSpec {
  const a = normalizeSight(attachment), i = normalizeSight(iron);
  const optic = a.kind === "attachment" ? a : swapSightKind(a);
  const height = Math.max(optic.height, i.height);
  return normalizeSight({
    ...optic,
    id: `${i.id}+${optic.id}`.slice(0, 64),
    label: `${optic.label} over ${i.label}`.slice(0, 64),
    kind: "attachment",
    height, elevation: 0, windage: 0,
    rear: { ...i.rear },
    cowitness: { front: { ...i.front }, rear: { ...i.rear }, height },
    mergedFrom: [i.id, optic.id],
    glow: { color: optic.glow.color, intensity: Math.max(optic.glow.intensity, i.glow.intensity) },
  });
}

const swapMap: Partial<Record<FrontStyle, FrontStyle>> = {
  post: "reflex_frame", tritium_3dot: "reflex_frame", fiber_u_notch: "reflex_frame",
  ring_crosshair: "holo_reticle", ghost_ring: "holo_reticle",
  reflex_frame: "post", holo_reticle: "ring_crosshair",
};

/** Swap: the same sight as an optic, or the optic as iron blades, keeping its colour and its line. */
export function swapSightKind(raw: CustomSightSpec): CustomSightSpec {
  const s = normalizeSight(raw);
  const toAttachment = s.kind === "iron";
  const style = swapMap[s.front.style] ?? (toAttachment ? "reflex_frame" : "post");
  return normalizeSight({
    ...s,
    id: `${s.id}~${toAttachment ? "optic" : "iron"}`.slice(0, 64),
    label: `${s.label} (${toAttachment ? "optic" : "irons"})`.slice(0, 64),
    kind: toAttachment ? "attachment" : "iron",
    front: { ...s.front, style, ringRadius: s.front.ringRadius || (toAttachment ? 0.6 : 0), dotSize: s.front.dotSize || 0.12 },
    rear: toAttachment ? { ...s.rear, style: "none" } : { ...s.rear, style: "u_bracket" },
    cowitness: null,
    glow: { ...s.glow, intensity: toAttachment ? Math.max(0.8, s.glow.intensity) : s.glow.intensity },
  });
}

export type SightShape =
  | { type: "rect"; x: number; y: number; w: number; h: number; role: string; glow?: boolean }
  | { type: "circle"; cx: number; cy: number; r: number; role: string; fill: boolean; glow?: boolean }
  | { type: "line"; x1: number; y1: number; x2: number; y2: number; role: string; glow?: boolean };

/**
 * The sight picture as the eye sees it at full ADS, in a `size`-wide square, screen Y down. The rear is drawn at
 * its true size; the front shrinks with distance (radius). The aim point is where the front's centre lands:
 * dead centre for an on-axis sight. Pure: the panel draws it as SVG, tests measure it.
 */
export function sightPicture(raw: CustomSightSpec, size = 200) {
  const s = normalizeSight(raw);
  const c = size / 2, px = size / 6; // 1 cm of rear blade = px pixels
  const far = Math.max(0.3, 10 / (10 + s.radius)) * 1.6; // nearer fronts look bigger
  const fx = c + s.windage * px * far * 3, fy = c - s.elevation * px * far * 3;
  const out: SightShape[] = [];
  const drawRear = (rear: CustomSightSpec["rear"], dy = 0) => {
    const half = rear.width / 2 * px, gap = rear.gap / 2 * px, h = rear.height * px, top = c + dy;
    if (rear.style === "none") return;
    if (rear.style === "aperture") {
      out.push({ type: "circle", cx: c, cy: top, r: gap, role: "rear", fill: false });
      out.push({ type: "circle", cx: c, cy: top, r: gap + rear.height * px * 0.5, role: "rear", fill: false });
      return;
    }
    out.push({ type: "rect", x: c - half, y: top, w: half - gap, h, role: "rear" });
    out.push({ type: "rect", x: c + gap, y: top, w: half - gap, h, role: "rear" });
    if (rear.style === "u_bracket") out.push({ type: "rect", x: c - gap, y: top + h * 0.72, w: gap * 2, h: h * 0.28, role: "rear" });
    if (s.glow.intensity > 0 && s.front.style === "tritium_3dot")
      for (const side of [-1, 1]) out.push({ type: "circle", cx: c + side * (gap + (half - gap) / 2), cy: top + px * 0.18, r: s.front.dotSize * px * 0.8, role: "rear_dot", fill: true, glow: true });
  };
  drawRear(s.rear);
  if (s.cowitness) {
    const w = s.cowitness;
    out.push({ type: "rect", x: c - w.front.width / 2 * px * far, y: c, w: w.front.width * px * far, h: w.front.height * px * far, role: "cowitness_front" });
  }
  const fw = s.front.width * px * far, fh = s.front.height * px * far, ring = s.front.ringRadius * px * far;
  const dot = Math.max(1, s.front.dotSize * px * far);
  switch (s.front.style) {
    case "post": case "tritium_3dot": case "fiber_u_notch":
      out.push({ type: "rect", x: fx - fw / 2, y: fy, w: fw, h: fh, role: "front" });
      if (s.front.style !== "post") out.push({ type: "circle", cx: fx, cy: fy + dot, r: dot, role: "front_dot", fill: true, glow: s.glow.intensity > 0 });
      break;
    case "ring_crosshair": case "ghost_ring":
      out.push({ type: "circle", cx: fx, cy: fy, r: ring, role: "front_ring", fill: false, glow: s.glow.intensity > 0 });
      out.push({ type: "line", x1: fx - ring, y1: fy, x2: fx + ring, y2: fy, role: "front_cross" });
      if (s.front.style === "ring_crosshair") out.push({ type: "line", x1: fx, y1: fy - ring, x2: fx, y2: fy + ring, role: "front_cross" });
      out.push({ type: "rect", x: fx - fw / 2, y: fy + ring, w: fw, h: fh, role: "front_stem" });
      out.push({ type: "circle", cx: fx, cy: fy, r: dot, role: "front_dot", fill: true, glow: s.glow.intensity > 0 });
      break;
    case "reflex_frame": case "holo_reticle": {
      const bw = s.front.width * px * 1.2, bh = s.front.height * px * 1.2;
      out.push({ type: "rect", x: c - bw / 2, y: c - bh / 2, w: bw, h: bh, role: "optic_frame" });
      if (s.front.style === "holo_reticle") out.push({ type: "circle", cx: fx, cy: fy, r: ring, role: "front_ring", fill: false, glow: true });
      out.push({ type: "circle", cx: fx, cy: fy, r: dot, role: "front_dot", fill: true, glow: true });
      break;
    }
  }
  return { size, aim: { x: fx, y: fy }, centre: { x: c, y: c }, shapes: out, spec: s };
}

export const SIGHT_STORAGE_KEY = "polio:ads-sights:v1";
/** J's sights and which one each gun wears, as saved. Bad or missing data comes back as the defaults. */
export function parseSightStore(text: string | null | undefined): { custom: CustomSightSpec[]; worn: Partial<Record<Gun, string>> } {
  try {
    const raw = JSON.parse(text ?? "null") as { custom?: unknown; worn?: unknown } | null;
    const custom = Array.isArray(raw?.custom) ? raw!.custom.slice(0, 64).filter(x => x && typeof x === "object").map(x => normalizeSight(x as CustomSightSpec)) : [];
    const worn: Partial<Record<Gun, string>> = {};
    if (raw?.worn && typeof raw.worn === "object")
      for (const [gun, id] of Object.entries(raw.worn as Record<string, unknown>))
        if (gun in adsPresets && typeof id === "string") worn[gun as Gun] = id;
    return { custom, worn };
  } catch { return { custom: [], worn: {} }; }
}

/* ─────────────── 🧩 FLOATING ATTACHMENTS (J: "make the attachment float separation better") ─────────────── */
export type Vec3 = [number, number, number];

/**
 * Spreads exploded-view pull vectors so no two parts end up crowding: scale them out, then walk any part that lands
 * within `minGap` (a share of the mean pull) of another further along its own direction (or sideways if it has none).
 */
export function spreadAttachmentPulls(pulls: readonly Vec3[], factor = 1.6, minGapShare = 0.55): Vec3[] {
  const out = pulls.map(p => p.map(v => v * factor) as Vec3);
  const lens = out.map(p => Math.hypot(...p));
  const mean = lens.length ? lens.reduce((a, b) => a + b, 0) / lens.length : 0;
  const minGap = Math.max(1e-6, mean * minGapShare);
  const dist = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  for (let i = 1; i < out.length; i++) {
    for (let guard = 0; guard < 32 && out.slice(0, i).some(o => dist(o, out[i]!) < minGap); guard++) {
      const p = out[i]!, l = Math.hypot(...p);
      const dir: Vec3 = l > 1e-9 ? [p[0] / l, p[1] / l, p[2] / l] : [0, 0, 1];
      // Fan: alternate a sideways step so stacked parts open like a hand of cards, not a column.
      const side = (i + guard) % 2 ? 1 : -1;
      out[i] = [p[0] + dir[0] * minGap * 0.5, p[1] + dir[1] * minGap * 0.5, p[2] + dir[2] * minGap * 0.5 + side * minGap * 0.25];
    }
  }
  return out;
}

/** Label badges beside floating parts, nudged down so no two overlap. Input/output in screen pixels. */
export function layoutPartLabels(spots: readonly { name: string; x: number; y: number }[], lineHeight = 20, minWidth = 90) {
  const placed: { name: string; x: number; y: number; ax: number; ay: number }[] = [];
  for (const s of [...spots].sort((a, b) => a.y - b.y || a.x - b.x)) {
    let y = s.y - lineHeight / 2;
    const x = s.x + 14;
    for (let guard = 0; guard < 64 && placed.some(p => Math.abs(p.x - x) < minWidth && Math.abs(p.y - y) < lineHeight); guard++) y += lineHeight;
    placed.push({ name: s.name, x, y, ax: s.x, ay: s.y });
  }
  return placed;
}
