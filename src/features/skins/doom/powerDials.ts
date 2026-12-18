/**
 * 🔦 LABFIX (J, 16 Dec 2026: "why do i only have settings for the beam instead of the power im on?"): each Doom power its
 * own dials, beside the feel it wears. The gauntlet and twin beams: reach and how fast the light runs out. The sphere:
 * how long it gathers, how big, how fast it flies, how big it bursts. The burst (nova): how long it gathers, how wide,
 * how hard it throws. Kept in this browser, per power. The pure part (lists, `dialsOf`) runs in node tests.
 */
export type PowerId = "gauntlet" | "twin" | "sphere" | "nova";
export interface PowerDial { id: string; label: string; min: number; max: number; step: number; value: number; unit: string }

const reach: PowerDial = { id: "reach", label: "Reach", min: 10, max: 120, step: 1, value: 72, unit: "" };
const run: PowerDial = { id: "run", label: "Light runs out", min: 20, max: 300, step: 5, value: 95, unit: "" };
const gather: PowerDial = { id: "gather", label: "Gather time", min: 0.3, max: 4, step: 0.1, value: 1.4, unit: "s" };

export const POWER_DIALS: Record<PowerId, PowerDial[]> = {
  gauntlet: [reach, run],
  twin: [reach, run],
  sphere: [{ ...gather, value: 1.2 }, { id: "size", label: "Sphere size", min: 0.3, max: 3, step: 0.05, value: 1, unit: "×" }, { id: "speed", label: "Flies at", min: 8, max: 90, step: 1, value: 32, unit: "" }, { id: "blast", label: "Blast", min: 0.3, max: 3, step: 0.05, value: 1, unit: "×" }],
  nova: [{ ...gather, value: 1.8 }, { id: "radius", label: "Burst width", min: 0.3, max: 3, step: 0.05, value: 1, unit: "×" }, { id: "push", label: "Throw", min: 0, max: 3, step: 0.05, value: 1, unit: "×" }],
};
export const POWER_NAMES: Record<PowerId, string> = { gauntlet: "Gauntlet beam", twin: "Twin beam", sphere: "Sphere", nova: "Burst" };
/** What the feel is called for this power: a beam's look, or the light the held ones gather. */
export const feelLabel = (p: PowerId) => (p === "gauntlet" || p === "twin" ? "Feel of the beam" : `Feel of the ${p === "sphere" ? "sphere" : "burst"}`);
export const isPower = (p: string): p is PowerId => p in POWER_DIALS;

/** The dials of one power: kept values clamped into range, the made value for any not kept. */
export function dialsOf(power: string, kept: Record<string, number> | undefined): Record<string, number> {
  const list = isPower(power) ? POWER_DIALS[power] : [], out: Record<string, number> = {};
  for (const d of list) { const v = kept?.[d.id]; out[d.id] = typeof v === "number" && Number.isFinite(v) ? Math.min(d.max, Math.max(d.min, v)) : d.value; }
  return out;
}

const KEY = "polio.doom.powerdials.v1";
let store: Record<string, Record<string, number>> | null = null;
const listeners = new Set<() => void>();
const all = () => { if (store) return store; try { store = typeof localStorage === "undefined" ? {} : (JSON.parse(localStorage.getItem(KEY) ?? "null") ?? {}); } catch { store = {}; } return store!; };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(all())); } catch { /* this visit */ } for (const l of listeners) l(); };
export const powerDials = (p: string) => dialsOf(p, all()[p]);
export function setPowerDial(p: string, id: string, v: number) { all()[p] = { ...(all()[p] ?? {}), [id]: v }; save(); }
export function resetPowerDials(p: string) { delete all()[p]; save(); }
export function onPowerDials(f: () => void) { listeners.add(f); return () => { listeners.delete(f); }; }
