import type { Object3D } from "three";
import type { Rung } from "../select/SelectTool";
import { isPlain, parsed } from "@/core/otherTabs";

// The general picker skips groups with less than 8% volume growth. A
// fragmented gun can add several pieces without growing its bounds at all.
export function fragmentRungs(mesh: Object3D, root: Object3D, rungs: Rung[], boxOf: (obj: Object3D) => Rung["box"]) {
  const result: Rung[] = [];
  let previous = 0;
  for (let obj: Object3D | null = mesh; obj; obj = obj.parent) {
    let count = 0;
    obj.traverseVisible(node => { if ("isMesh" in node && node.isMesh) count++; });
    const known = rungs.find(r => r.obj === obj);
    if (known) result.push(known);
    else if (count > previous) {
      const name = obj.name || (count === 1 ? "piece" : `${count} pieces`);
      result.push({ obj, what: "the " + name, kind: "part", size: String(count), parts: [name], box: boxOf(obj) });
    }
    previous = count;
    if (obj === root) break;
  }
  return result;
}

export function wheelStep(at: number, count: number, delta: number) {
  return Math.max(0, Math.min(count - 1, at + Math.sign(delta)));
}

export type CamoState = { scrapped: string[]; pending: string[] };
export const emptyCamos: CamoState = { scrapped: [], pending: [] };

export function camoAction(state: CamoState, action: "scrap" | "restore" | "request" | "sent", value: string): CamoState {
  if (!value || (action === "scrap" && value === "Original")) return state;
  const key = action === "scrap" || action === "restore" ? "scrapped" : "pending";
  const remove = action === "restore" || action === "sent";
  if (state[key].includes(value) !== remove) return state;
  return { ...state, [key]: remove ? state[key].filter(v => v !== value) : [...state[key], value] };
}

export function readCamos(raw: string | null): CamoState {
  try {
    const data = JSON.parse(raw ?? "{}");
    const strings = (a: unknown) => Array.isArray(a) ? a.filter(v => typeof v === "string") : [];
    return { scrapped: strings(data.scrapped).filter(v => v !== "Original"), pending: strings(data.pending) };
  } catch { return emptyCamos; }
}

/**
 * One gun's scrapped and asked-for camos, kept in this browser. Opening only reads; a press changes that one camo in what is
 * stored now, so a panel left open in another tab puts nothing back. What a full browser refused goes with the next press.
 */
export function keptCamos(key: string) {
  type Press = [action: Parameters<typeof camoAction>[1], value: string];
  const stored = (): CamoState | undefined => {
    try { const raw = localStorage.getItem(key); return isPlain(parsed(raw)) ? readCamos(raw) : undefined; } catch { return undefined; }
  };
  let now = stored() ?? emptyCamos, unsaved: Press[] = [];
  return {
    now: () => now,
    press(...press: Press) {
      const kept = stored(), presses = [...unsaved, press];
      const next = presses.reduce((state, p) => camoAction(state, ...p), kept ?? now);
      now = next;
      /* Nothing readable there and nothing changed: nothing of J's to save. */
      if (next === kept || (!kept && next === emptyCamos)) { unsaved = []; return; }
      try { localStorage.setItem(key, JSON.stringify(next)); unsaved = []; } catch { unsaved = presses; }
    },
  };
}
