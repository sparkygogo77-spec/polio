/**
 * ⚙ PHYSICS → 🎛 LIVETUNE: the six live physics settings in the shape LIVETUNE's registry takes
 * (`registerSettings(physicsTune(() => engine))`), so J changes gravity, time, grip, bounce, water lift and joint
 * stiffness in the inspector, and a chat through `window.__tune`. No imports but the contract's types.
 */
import { SETTINGS } from "./api.ts";
import type { Physics, SettingKey } from "./api.ts";

export type PhysicsTune = {
  key: string; label: string; group: string; hint: string; kind: "number"; min: number; max: number; step: number; unit: string;
  def: number; owner: string; get: () => number | null; set: (v: number | boolean | string) => void;
};

/** One entry per setting, keyed "physics.<name>". `engine` hands back the running engine, or null before it has loaded. */
export function physicsTune(engine: () => Physics | null, onSet?: (key: SettingKey, value: number) => void): PhysicsTune[] {
  return SETTINGS.map((s) => ({
    key: "physics." + s.key, label: s.label, group: "Physics", hint: s.hint, kind: "number" as const, min: s.min, max: s.max, step: s.step, unit: s.unit,
    def: s.default, owner: s.owner,
    get: () => engine()?.settings[s.key] ?? null,
    set: (v) => { const n = Number(v); if (!Number.isFinite(n)) return; engine()?.set(s.key, n); onSet?.(s.key, n); },
  }));
}
