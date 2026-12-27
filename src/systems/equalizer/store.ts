"use client";
/** 🎚 EQUALIZER: whether the floating box is open, its place, the ten sliders, A/B user slots (kept between visits) and playback state. */
import { create } from "zustand";
import { clampGain, CUSTOM_1, N } from "./bands";

export type Rect = { x: number; y: number; w: number; h: number };
/** file and beat: played here. tab: a browser tab whose sound comes through here. watch: heard elsewhere, meters only. */
export type Kind = "none" | "file" | "beat" | "tab" | "watch";
export type SlotName = "A" | "B";

type State = {
  open: boolean;
  full: boolean;
  rect: Rect | null;
  gains: number[];
  slots: Record<SlotName, number[] | null>;
  delay: number;
  on: boolean;
  solo: number | null;
  cut: number | null;
  kind: Kind;
  name: string;
  playing: boolean;
  duration: number;
  said: string;
  mapping: boolean;
  caught: number[];
  looping: boolean;
};

const KEY = "polio.equalizer";
export const useEq = create<State>(() => ({
  open: false,
  full: false,
  rect: null,
  gains: [...CUSTOM_1],
  slots: { A: null, B: null },
  delay: 0,
  on: true,
  solo: null,
  cut: null,
  kind: "none",
  name: "",
  playing: false,
  duration: 0,
  said: "",
  mapping: false,
  caught: [],
  looping: false,
}));

export function fitRect(rect: Rect, width: number, height: number): Rect {
  const w = Math.min(width, Math.max(420, rect.w));
  const h = Math.min(height, Math.max(320, rect.h));
  return { w, h, x: Math.max(0, Math.min(width - w, rect.x)), y: Math.max(0, Math.min(height - h, rect.y)) };
}

export const loadSavedEq = (): Partial<State> => {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<State>;
    const r = s.rect;
    const out: Partial<State> = {};
    if (r && [r.x, r.y, r.w, r.h].every(Number.isFinite) && r.w > 0 && r.h > 0) out.rect = r;
    if (Array.isArray(s.gains) && s.gains.length === N) out.gains = s.gains.map(clampGain);
    if (Number.isFinite(s.delay)) out.delay = Math.max(0, Math.min(500, s.delay!));
    if (s.slots && typeof s.slots === "object") {
      const A = Array.isArray(s.slots.A) && s.slots.A.length === N ? s.slots.A.map(clampGain) : null;
      const B = Array.isArray(s.slots.B) && s.slots.B.length === N ? s.slots.B.map(clampGain) : null;
      out.slots = { A, B };
    }
    return out;
  } catch {
    return {};
  }
};

const keep = () => {
  const { rect, gains, delay, slots } = useEq.getState();
  try {
    localStorage.setItem(KEY, JSON.stringify({ rect, gains, delay, slots }));
  } catch {
    /* private window */
  }
};

export const hydrateEq = () => {
  useEq.setState(loadSavedEq());
};

export const openEqualizer = () => {
  if (!useEq.getState().open) {
    useEq.setState({ ...loadSavedEq(), open: true, full: typeof window !== "undefined" && window.innerWidth < 700 });
  }
};

export const setRect = (rect: Rect) => {
  useEq.setState({ rect: fitRect(rect, window.innerWidth, window.innerHeight) });
  keep();
};
export const setGains = (gains: number[]) => { useEq.setState({ gains: gains.map(clampGain), on: true }); keep(); };
export const setGain = (i: number, v: number) => setGains(useEq.getState().gains.map((g, k) => (k === i ? v : g)));
export const setDelay = (delay: number) => { useEq.setState({ delay }); keep(); };
export const saveSlot = (slot: SlotName) => {
  const { gains, slots } = useEq.getState();
  useEq.setState({ slots: { ...slots, [slot]: [...gains] } });
  keep();
};
export const recallSlot = (slot: SlotName) => {
  const saved = useEq.getState().slots[slot];
  if (saved) setGains(saved);
};
