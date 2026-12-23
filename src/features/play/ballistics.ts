import { create } from "zustand";
import { gunKick } from "./shotPattern.ts";
import { AN94, rifleDefaults } from "./rifleDefaults.ts";
import type { GunState } from "./gunRules.ts";

export type FireMode = "Semi" | "Burst" | "Auto";
const tuningDefaults = { kickScale: 1, flashScale: 1, chipScale: 1, handX: 0, handY: 0, handZ: 0 };
export type Ballistics = {
  mode: FireMode;
  burstCount: number;
  gapMs: number;
  rpm: number;
  bulletMm: number;
  power: number;
} & Partial<typeof tuningDefaults>;
type LoadedBallistics = Required<Ballistics>;

function gunClass(name: string) {
  const family = gunKick(name).family;
  if (/barrett|m82|m107/i.test(name)) return "sniper";
  if (/an-?94|m14|scar[-_ ]?h/i.test(name)) return "rifle";
  if (family === "1911" || family === "magnum") return "pistol";
  return family;
}

export function defaultsFor(name: string): LoadedBallistics {
  const sizes: Record<string, [number, number]> = {
    mp5: [9, 1.1], mp40: [/thompson|vector/i.test(name) ? 11.4 : 9, 1.1],
    rifle: [7.62, 2.6], ak: [7.62, 2.6], m16: [5.56, 2.4],
    shotgun: [18.5, 2], sniper: [12.7, 4], railgun: [20, 5],
  };
  const [bulletMm, power] = sizes[gunClass(name)] ?? [9, 1];
  const burst = AN94.test(name);
  return { ...tuningDefaults, mode: burst ? "Burst" : "Semi", burstCount: burst ? 2 : 3,
    gapMs: burst ? 100 : 120, rpm: rifleDefaults(name)?.rate ?? 1200, bulletMm: burst ? 5.45 : bulletMm, power };
}

/** One penetration unit for a standard 9 mm shot. */
export function penetrationPower(b: Pick<Ballistics, "bulletMm" | "power">) {
  return b.power * b.bulletMm / 9;
}

/** Game units. A standard 9 mm at 1× keeps the Anvil's damage and one unit of impact.
 * Velocity drives tracer travel. Damage is for the whole shot before distance and armour. */
export function deriveBallistics(name: string, b: Ballistics, baseDamage = 40, pellets = gunKick(name).count) {
  const kind = gunClass(name);
  const impact = penetrationPower(b);
  const strength = b.power * (b.bulletMm / 10) * (b.chipScale ?? 1);
  const eligible = kind !== "pistol" && ((b.bulletMm >= 11.5 && b.power >= 3) || (kind === "shotgun" && pellets >= 4));
  return {
    velocity: Math.round(360 * Math.sqrt(b.power * 9 / b.bulletMm)),
    impact, damage: Math.round(baseDamage * Math.sqrt(impact)),
    radius: strength < 3.2 ? 0 : Math.min(2, 1 + Math.floor((strength - 3.2) / 3)),
    canBurst: eligible, canBreakTusk: eligible,
  };
}

export function cyclicRate(b: Ballistics, anvilRate: number, fireClip = 0) {
  return Math.min(b.rpm, anvilRate, fireClip > 0.8 ? 60 / fireClip : Infinity,
    b.mode === "Burst" && b.gapMs ? 60000 / b.gapMs : Infinity);
}

/** The magazine clock owns all cooldowns, including the gap before the next burst.
 * A burst is committed on a successful press. Only Auto needs continued pressure. */
export class FireControl {
  private held = false;
  private remaining = 0;
  private mode: FireMode = "Semi";
  get active() { return this.remaining > 0 || (this.held && this.mode === "Auto"); }
  cancel() { this.held = false; this.remaining = 0; }
  release() { this.held = false; }

  tick(gun: GunState, b: Ballistics, press = false) {
    if (gun.busy() || b.mode !== this.mode) this.cancel();
    this.mode = b.mode;
    if (gun.busy()) return;
    if (press) {
      if (this.held) return;
      this.held = true;
      if (this.remaining) return;
    } else if (!this.active) return;
    const result = gun.pull(cyclicRate(b, gun.w.rpm_max, gun.len.g_fire));
    if (result === "wait") return;
    if (result !== "shot") this.cancel();
    else if (b.mode === "Burst") this.remaining = press ? b.burstCount - 1 : this.remaining - 1;
    return result;
  }
}

function validated(name: string, input: Partial<Ballistics>): LoadedBallistics {
  const d = defaultsFor(name);
  const read = (key: Exclude<keyof Ballistics, "mode">, min: number, max: number) => {
    const n = input[key];
    return typeof n === "number" && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d[key];
  };
  return {
    kickScale: read("kickScale", .2, 3), flashScale: read("flashScale", 0, 3), chipScale: read("chipScale", .2, 3),
    handX: read("handX", -.25, .25), handY: read("handY", -.25, .25), handZ: read("handZ", -.25, .25),
    mode: input.mode === "Auto" || input.mode === "Burst" || input.mode === "Semi" ? input.mode : d.mode,
    burstCount: Math.round(read("burstCount", 2, 5)), gapMs: Math.round(read("gapMs", 0, 1000)),
    rpm: Math.round(read("rpm", 60, 1200)), bulletMm: read("bulletMm", 4, 25), power: read("power", 0.5, 6),
  };
}

const storageKey = (id: string) => "polio.ballistics.v1." + id;
type Store = {
  guns: Record<string, LoadedBallistics>;
  load: (id: string, name: string) => LoadedBallistics;
  update: (id: string, name: string, patch: Partial<Ballistics>) => void;
};
export const useBallistics = create<Store>((set, get) => ({
  guns: {},
  load(id, name) {
    const current = get().guns[id];
    if (Object.hasOwn(get().guns, id) && current) return current;
    let settings = defaultsFor(name);
    try { settings = validated(name, JSON.parse(localStorage.getItem(storageKey(id)) ?? "{}")); }
    catch { /* Defaults still work with unavailable or corrupt storage. */ }
    set(({ guns }) => ({ guns: { ...guns, [id]: settings } }));
    return settings;
  },
  update(id, name, patch) {
    const settings = validated(name, { ...get().load(id, name), ...patch });
    set(({ guns }) => ({ guns: { ...guns, [id]: settings } }));
    try { localStorage.setItem(storageKey(id), JSON.stringify(settings)); } catch { /* session only */ }
  },
}));
