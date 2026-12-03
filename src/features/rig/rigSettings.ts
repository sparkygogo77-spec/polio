/**
 * 🦴 RIGBENCH in 🎛 LIVETUNE's list: Rig mode's own settings, so J (the Tune panel) and chats (`window.__tune`) can
 * read and change them. They act on the Rig view that is open; with Rig closed each reads as "not there".
 */
import { registerSettings, type Setting, type TuneValue } from "@/features/tune/registry";
import type { RigView } from "./rigView";

let now: RigView | null = null;
let off: (() => void) | null = null;
const OWNER = "src/features/rig/rigView.ts";

function on(s: Omit<Setting, "get" | "set" | "group" | "owner">, get: (v: RigView) => TuneValue, set: (v: RigView, x: TuneValue) => void): Setting {
  return { ...s, group: "Rig", owner: OWNER, get: () => (now ? get(now) : null), set: (x) => { if (!now) throw new Error("Press Rig on a model first."); set(now, x); now.redraw(); now.onChange(); } };
}

export function rigSettings(): Setting[] {
  return [
    on({ key: "rig.live", label: "Watch the rig live", hint: "The creature is alive and its rig moves with it.", kind: "toggle", def: false }, (v) => v.live, (v, x) => v.setLive(!!x)),
    on({ key: "rig.hitbox", label: "Show the hitbox", hint: "The solid shape of each part, as the physics takes it.", kind: "toggle", def: false }, (v) => v.showHit, (v, x) => v.setHit(!!x)),
    on({ key: "rig.dragBody", label: "Drag the model to pose", hint: "A drag on a part swings it from its joint (Pose) or pulls its limb (Reach). Off: only the dots and rings pose.", kind: "toggle", def: true }, (v) => v.dragBody, (v, x) => { v.dragBody = !!x; }),
    on({ key: "rig.mirror", label: "Mirror left and right", hint: "What you do to a left bone happens to its right twin.", kind: "toggle", def: true }, (v) => v.rig.mirror, (v, x) => { v.rig.mirror = !!x; }),
    on({ key: "rig.limits", label: "Joint limits hold", hint: "Off: every joint turns freely, limits are only drawn.", kind: "toggle", def: true }, (v) => v.rig.limitsOn, (v, x) => { v.rig.limitsOn = !!x; }),
    on({ key: "rig.handle", label: "Handle size", hint: "How big the turn, move and size handle is drawn.", kind: "number", min: 0.3, max: 2, step: 0.05, unit: "×", def: 0.75 }, (v) => v.gizmo.size, (v, x) => { v.gizmo.setSize(Number(x)); }),
    on({ key: "rig.brushSize", label: "Brush size", hint: "How wide the weights brush is, beside the model.", kind: "number", min: 0.03, max: 0.6, step: 0.01, unit: "×", def: 0.15 }, (v) => v.brush.size, (v, x) => { v.brush.size = Number(x); }),
    on({ key: "rig.brushStrength", label: "Brush strength", hint: "How much one pass of the weights brush changes.", kind: "number", min: 0.02, max: 1, step: 0.01, def: 0.25 }, (v) => v.brush.strength, (v, x) => { v.brush.strength = Number(x); }),
  ];
}

/** The Rig view the settings act on, from when Rig opens until it closes. Hands back the unbind. */
export function bindRig(v: RigView): () => void {
  now = v;
  off ??= registerSettings(rigSettings());
  return () => { if (now === v) now = null; };
}
