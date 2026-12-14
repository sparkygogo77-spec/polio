/** 💎 LIGHTLAB: the workshop's switches, kept in this browser. */
import { create } from "zustand";

export type Tech = "round" | "lamps" | "mirror" | "sun" | "air" | "bumps";
export const TECHS: { id: Tech; name: string; gives: string }[] = [
  { id: "round", name: "Light all round", gives: "The sky's light, and colour bouncing off every block onto the next" },
  { id: "lamps", name: "Lamps and lava", gives: "Lava and lamps light what is near them, with real shadows" },
  { id: "mirror", name: "Reflections", gives: "Polished blocks and metal show the world round them" },
  { id: "sun", name: "Sun rays", gives: "Sun shadows from every block: sharp at the foot, soft far off" },
  { id: "air", name: "Light in the air", gives: "Beams of sun between trees and walls" },
  { id: "bumps", name: "Depth in textures", gives: "Pixels stand out of the block and shade each other" },
];
/** How much is drawn: "best" two rays on every dot, "half" one ray on one dot in four, "light" the fewest; "auto" steps down by itself. */
export type Tier = "best" | "half" | "light";
export const TIERS: Tier[] = ["best", "half", "light"];
export const TIER_NAME: Record<Tier, string> = { best: "Best", half: "Half", light: "Light" };

export type LabState = {
  on: boolean; tech: Record<Tech, boolean>;
  /** the split view: the left side without, the right with */ split: boolean; at: number; /** what the left side goes without: everything, or one technique */ against: "all" | Tech;
  want: "auto" | Tier;
  /** the sun turned round the world (degrees), and the sky's strength */ turn: number; sky: number;
};
const KEY = "polio.light.lab.v1";
const START: LabState = { on: false, tech: { round: true, lamps: true, mirror: true, sun: true, air: true, bumps: true }, split: false, at: 0.5, against: "all", want: "auto", turn: 0, sky: 1 };
const read = (): LabState => {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<LabState> | null; if (!v) return START; return { ...START, ...v, tech: { ...START.tech, ...(v.tech ?? {}) }, at: Math.max(0.05, Math.min(0.95, Number(v.at) || 0.5)) }; } catch { return START; }
};
export const useLab = create<LabState>()(() => (typeof window === "undefined" ? START : read()));
export function setLab(p: Partial<LabState>) {
  useLab.setState(p);
  try { const { on, tech, split, at, against, want, turn, sky } = useLab.getState(); localStorage.setItem(KEY, JSON.stringify({ on, tech, split, at, against, want, turn, sky })); } catch { /* this visit only */ }
}
export const setTech = (id: Tech, on: boolean) => setLab({ tech: { ...useLab.getState().tech, [id]: on } });

/** What the last frames cost, for the panel (read twice a second). */
export type Cost = { frame: number; fps: number; gpu: number; parts: Record<string, number>; tier: Tier; w: number; h: number; timed: boolean };

/**
 * Keeps 60 frames: slow for a second and a half goes a step down; ten easy seconds try a step up, at most once a minute
 * (so it never see-saws). Pure, so a test runs it.
 */
export class Governor {
  tier: Tier = "best"; private slow = 0; private easy = 0; private lastUp = -1e9; private fell = 0;
  step(ms: number, gpu: number, now: number): Tier {
    if (!(ms > 0) || ms > 400) return this.tier;
    /* slow, but the card is hardly busy: something else holds the page, and less light would not help */
    if (ms > 18.5 && gpu >= 0 && gpu < 9) return this.tier;
    if (ms > 18.5) { this.slow += ms; this.easy = 0; } else { this.slow = Math.max(0, this.slow - ms * 2); this.easy = gpu >= 0 && gpu < 8 ? this.easy + ms : 0; }
    const i = TIERS.indexOf(this.tier);
    if (this.slow > 1500 && i < 2) { this.tier = TIERS[i + 1]!; this.slow = 0; this.easy = 0; this.fell = now; }
    else if (this.easy > 10_000 && i > 0 && now - Math.max(this.lastUp, this.fell) > 60_000) { this.tier = TIERS[i - 1]!; this.lastUp = now; this.easy = 0; }
    return this.tier;
  }
}
