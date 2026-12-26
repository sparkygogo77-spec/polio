import { fileOf } from "../creatures/behave.ts";

export const sights = { iron: "Iron", red_dot: "Red dot", acog: "ACOG", sniper_scope: "Scope" };
export type Sight = keyof typeof sights;

// Label, minimum, maximum, increment, display unit. Also bounds stored values.
export const controls = {
  fov: ["Field of view", 5, 110, 1, "°"],
  pull: ["Pull in", -6, 8, .5, " cm"],
  lean: ["Eye forward", -4, 5, .5, " cm"],
  enter: ["Aim in", 0, 1500, 10, " ms"],
  exit: ["Aim out", 0, 1500, 10, " ms"],
  vignette: ["Edge shade", 0, 100, 1, "%"],
  blur: ["Edge blur", 0, 16, .5, " px"],
  ambient: ["Brass dampening", 0, 100, 1, "%"],
  heartbeat: ["Heartbeat", 0, 200, 5, "%"],
  breath: ["Breathing", 0, 200, 5, "%"],
  handling: ["Action gain", -100, 100, 1, "%"],
  shot: ["Shot gain", -100, 100, 1, "%"],
  walk: ["Walk speed", .2, 1.5, .05, "×"],
  slide: ["Slide speed", .2, 1.5, .05, "×"],
  tilt: ["Tilt", -45, 45, 1, "°"],
  x: ["X · right", -10, 10, .5, " cm"],
  y: ["Y · up", -10, 10, .5, " cm"],
  z: ["Z · toward eye", -10, 10, .5, " cm"],
} as const;
export type Profile = Record<keyof typeof controls, number>;
export type Preset = "Standard" | "Quick" | "Steady";

export function preset(sight: Sight, mode: Preset = "Standard"): Profile {
  const [fov, pull, lean, enter, exit, vignette, blur, walk, slide] = ({
    iron: [60, 0, 0, 160, 120, 10, 0, .85, .95],
    red_dot: [48, 1, .5, 180, 130, 18, 1, .8, .9],
    acog: [28, 2, 1, 250, 170, 42, 3, .65, .8],
    sniper_scope: [14, 3, 2, 340, 220, 75, 5, .45, .65],
  } as const)[sight];
  const base = { fov, pull, lean, enter, exit, vignette, blur, walk, slide,
    ambient: 30, heartbeat: 0, breath: 0, handling: 0, shot: 0, tilt: 0, x: 0, y: 0, z: 0 };
  if (mode === "Quick") return { ...base, enter: 110, exit: 90, walk: .95, slide: 1, blur: 0, fov: fov + 8 };
  if (mode === "Steady") return { ...base, enter: 420, exit: 240, fov: fov - 5, walk: .35, slide: .5, ambient: 85, shot: 15, heartbeat: 60, breath: 80 };
  return base;
}

export function restoreProfile(sight: Sight, saved: unknown): Profile {
  const p = preset(sight);
  if (saved && typeof saved === "object") for (const key of Object.keys(controls) as (keyof Profile)[]) {
    const value = (saved as Partial<Profile>)[key];
    const [, min, max] = controls[key];
    if (typeof value === "number" && Number.isFinite(value)) p[key] = Math.max(min, Math.min(max, value));
  }
  return p;
}

export function sniperSight(name: string, optic: string, dot: boolean, hasOptic?: boolean): Sight | null {
  // The held gun passes a label followed by a Helper URL. Ignore collection and folder names.
  name = (name ?? "").replace(/(?:https?:\/\/|[A-Z]:[\\/]|\/)[^ ]*$/i, url => fileOf(url));
  if (!/sniper|awm|awp|barrett|m82|m107|m24(?!\d)|l96|ballista|intervention|cheytac|msr|dsr|kar98|svd|dragunov|psg[-_ ]?1|wa2000|ptrs[-_ ]?41|(?:^|[^a-z0-9])(?:xpr(?:50)?|svu|locus|scavenger)(?![a-z])|precision.?rifle/i.test(name)) return null;
  if (optic === "off") return "iron";
  const words = optic || name;
  if (/acog/i.test(words)) return "acog";
  if (/red.?dot|reflex|holo/i.test(words)) return "red_dot";
  if (/iron/i.test(words)) return "iron";
  if (hasOptic === false && !dot && !/scope/i.test(optic)) return "iron";
  return dot && !/scope/i.test(words) ? "red_dot" : "sniper_scope";
}

// Keep linear travel separate from the eased sample so reversing never jumps.
export function advanceAds(progress: number, aiming: boolean, ms: number, p: Profile) {
  const duration = aiming ? p.enter : p.exit;
  const step = duration ? Math.max(0, ms) / duration : 1;
  const next = progress + (aiming ? step : -step);
  return next < 1e-9 ? 0 : next > 1 - 1e-9 ? 1 : next;
}

export function sampleAds(p: Profile, progress: number, lens: number) {
  const a = progress * progress * (3 - 2 * progress);
  const mix = (target: number) => 1 + (target - 1) * a;
  const cm = a / 100;
  return {
    aim: a, zoom: mix(p.fov / lens), pull: p.pull * cm, lean: p.lean * cm,
    x: p.x * cm, y: p.y * cm, z: p.z * cm, tilt: p.tilt * a * Math.PI / 180,
    vignette: p.vignette * cm, blur: p.blur * a,
    ambient: 1 - p.ambient * cm, handling: 1 + p.handling * cm, shot: 1 + p.shot * cm,
    heartbeat: p.heartbeat * cm, breath: p.breath * cm,
    walk: mix(p.walk), slide: mix(p.slide),
  };
}
