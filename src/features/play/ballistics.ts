import { create } from "zustand";
import { gunKick } from "./shotPattern.ts";
import { AN94, rifleDefaults } from "./rifleDefaults.ts";
import type { GunState } from "./gunRules.ts";
import { isPlain, parsed } from "../../core/otherTabs.ts";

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

const positive = (v: number) => Number.isFinite(v) && v > 0;
/** Far past any real gun, but small enough that the sums below can never reach Infinity. */
const HUGE = 1e6;
const MAX_RPM = 1200;

/** Game units. A standard 9 mm at 1× keeps the Anvil's damage and one unit of impact.
 * Velocity drives tracer travel. Damage is for the whole shot before distance and armour.
 * A broken number falls back to the gun's own (a negative power or damage to 0), so every result is a real number, 0 or more. */
export function deriveBallistics(name: string, b: Ballistics, baseDamage = 40, pellets = gunKick(name).count) {
  const kind = gunClass(name), own = defaultsFor(name);
  const bulletMm = Math.min(HUGE, Math.max(0.01, positive(b.bulletMm) ? b.bulletMm : own.bulletMm));
  const power = Math.min(HUGE, Math.max(0, Number.isFinite(b.power) ? b.power : own.power));
  const chipScale = b.chipScale !== undefined && positive(b.chipScale) ? b.chipScale : 1;
  const base = Math.min(HUGE, Math.max(0, Number.isFinite(baseDamage) ? baseDamage : 40));
  const impact = penetrationPower({ bulletMm, power });
  const strength = power * (bulletMm / 10) * chipScale;
  const eligible = kind !== "pistol" && ((bulletMm >= 11.5 && power >= 3) || (kind === "shotgun" && pellets >= 4));
  return {
    velocity: Math.round(360 * Math.sqrt(power * 9 / bulletMm)),
    impact, damage: Math.round(base * Math.sqrt(impact)),
    radius: strength >= 3.2 ? Math.min(2, 1 + Math.floor((strength - 3.2) / 3)) : 0,
    canBurst: eligible, canBreakTusk: eligible,
  };
}

/** Rounds a minute: the slowest of the limits that make sense. A broken limit is left out; with neither the cap nor the
 * gun's own rate to go by, it is the panel's top rate. */
export function cyclicRate(b: Ballistics, anvilRate: number, fireClip = 0) {
  const caps = [b.rpm, anvilRate].filter(positive);
  return Math.min(...(caps.length ? caps : [MAX_RPM]), Number.isFinite(fireClip) && fireClip > 0.8 ? 60 / fireClip : Infinity,
    b.mode === "Burst" && positive(b.gapMs) ? 60000 / b.gapMs : Infinity);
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
    else if (b.mode === "Burst") {
      const count = Number.isFinite(b.burstCount) ? Math.max(1, Math.round(b.burstCount)) : 1;
      this.remaining = press ? count - 1 : this.remaining - 1;
    }
    return result;
  }
}

function validated(name: string, input: Partial<Ballistics>): LoadedBallistics {
  const d = defaultsFor(name);
  const read = (key: Exclude<keyof Ballistics, "mode">, min: number, max: number) => {
    const n = input[key];
    // `|| 0` turns -0 into 0.
    return (typeof n === "number" && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d[key]) || 0;
  };
  return {
    kickScale: read("kickScale", .2, 3), flashScale: read("flashScale", 0, 3), chipScale: read("chipScale", .2, 3),
    handX: read("handX", -.25, .25), handY: read("handY", -.25, .25), handZ: read("handZ", -.25, .25),
    mode: input.mode === "Auto" || input.mode === "Burst" || input.mode === "Semi" ? input.mode : d.mode,
    burstCount: Math.round(read("burstCount", 2, 5)), gapMs: Math.round(read("gapMs", 0, 1000)),
    rpm: Math.round(read("rpm", 60, MAX_RPM)), bulletMm: read("bulletMm", 4, 25), power: read("power", 0.5, 6),
  };
}

const PREFIX = "polio.ballistics.v1.";
const storageKey = (id: string) => PREFIX + id;
/** What the browser holds for a gun, over how it comes; undefined when that is nothing, or not readable. */
function readSaved(id: string, name: string): LoadedBallistics | undefined {
  try {
    const kept = parsed(localStorage.getItem(storageKey(id)));
    return isPlain(kept) ? validated(name, kept as Partial<Ballistics>) : undefined;
  } catch { return undefined; }
}
/** The name each gun was loaded under: another tab's save comes with its id alone. */
const names = new Map<string, string>();
/** J's changes a full browser refused: they stay in this tab and go with the gun's next save. */
const unsaved = new Map<string, Partial<Ballistics>>();

/** `own`: J's settings. `patch`: what a preset lays over them for this session. */
type Override = { own: LoadedBallistics; patch: Partial<Ballistics> };
type Store = {
  /** What each gun fires with now: J's own settings, with any preset laid over them. */
  guns: Record<string, LoadedBallistics>;
  overrides: Record<string, Override>;
  load: (id: string, name: string) => LoadedBallistics;
  /** J's own change: saved, and it wins over a preset at once. The preset's other values are never saved. */
  update: (id: string, name: string, patch: Partial<Ballistics>) => void;
  /** A preset's values: this session only. */
  override: (id: string, name: string, patch: Partial<Ballistics>) => void;
  /** Every gun back to J's own settings. */
  clearOverrides: () => void;
};
export const useBallistics = create<Store>((set, get) => ({
  guns: {},
  overrides: {},
  load(id, name) {
    const current = get().guns[id];
    if (Object.hasOwn(get().guns, id) && current) return current;
    names.set(id, name);
    const settings = readSaved(id, name) ?? defaultsFor(name);
    set(({ guns }) => ({ guns: { ...guns, [id]: settings } }));
    return settings;
  },
  update(id, name, patch) {
    const over = Object.hasOwn(get().overrides, id) ? get().overrides[id] : undefined;
    const mine = over?.own ?? get().load(id, name);
    /* Only what J changed here goes over what the browser holds: another tab may have saved this gun's other numbers. */
    const changes = { ...unsaved.get(id), ...patch };
    const own = validated(name, { ...(readSaved(id, name) ?? mine), ...changes });
    if (over) {
      const left = Object.fromEntries(Object.entries(over.patch).filter(([key]) => !Object.hasOwn(patch, key))) as Partial<Ballistics>;
      set(({ guns, overrides }) => ({
        guns: { ...guns, [id]: validated(name, { ...own, ...left }) },
        overrides: { ...overrides, [id]: { own, patch: left } },
      }));
    } else set(({ guns }) => ({ guns: { ...guns, [id]: own } }));
    try { localStorage.setItem(storageKey(id), JSON.stringify(own)); unsaved.delete(id); }
    catch { unsaved.set(id, changes); }
  },
  override(id, name, patch) {
    const own = (Object.hasOwn(get().overrides, id) ? get().overrides[id]?.own : undefined) ?? get().load(id, name);
    set(({ guns, overrides }) => ({
      guns: { ...guns, [id]: validated(name, { ...own, ...patch }) },
      overrides: { ...overrides, [id]: { own, patch } },
    }));
  },
  clearOverrides() {
    set(({ guns, overrides }) => ({
      guns: { ...guns, ...Object.fromEntries(Object.entries(overrides).map(([id, o]) => [id, o.own])) },
      overrides: {},
    }));
  },
}));

/** Another tab saved a gun this tab has loaded: its numbers become J's own here too, under any preset. Nothing is written back. */
if (typeof window !== "undefined") window.addEventListener("storage", (e) => {
  if (!e.key?.startsWith(PREFIX)) return;
  const id = e.key.slice(PREFIX.length), name = names.get(id), { guns, overrides } = useBallistics.getState();
  if (name === undefined || !Object.hasOwn(guns, id)) return;
  /* Read now, not from the event: this tab may have saved since it was sent. */
  const saved = readSaved(id, name);
  if (!saved) return;
  const own = validated(name, { ...saved, ...unsaved.get(id) });
  const over = Object.hasOwn(overrides, id) ? overrides[id] : undefined;
  useBallistics.setState({
    guns: { ...guns, [id]: over ? validated(name, { ...own, ...over.patch }) : own },
    ...(over ? { overrides: { ...overrides, [id]: { own, patch: over.patch } } } : {}),
  });
});
