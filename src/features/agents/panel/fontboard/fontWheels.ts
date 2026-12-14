/**
 * 🎡 PARTWHEEL (J, 13 Dec 2026, on the fonts' wheel): "I dont like how we have it for the fonts currently at all too many
 * sections, you can be more clever give me iterations". Four ways to hold the same controls in fewer sections, all in look E.
 * `polio.wheel.fonts` in the browser's storage names the one worn; none named is A.
 */
import { create } from "zustand";
import { AArrowUp, Captions, Ellipsis, GalleryHorizontalEnd, Heading1, Paintbrush, Pilcrow, Type } from "lucide-react";
import { rangeDial, type WheelKey } from "@/features/studio/radial/SmallWheel";
import type { PartLook } from "../partLook";
import { THICK_MAX, thicknessLook, thicknessOf } from "./picks";

export const FONT_WHEELS = [
  { id: "A", name: "Three and the rest", why: "Font, Size, Colour. Everything used less is one small key." },
  { id: "B", name: "Words or paint", why: "Two big keys: how the letters are, and what colour they are." },
  { id: "C", name: "Ready looks", why: "Press Title, Body or Quiet and it is worn; Tune holds the rest." },
  { id: "D", name: "Scroll only", why: "Four slices you scroll: font, size, thickness, colour. No panel opens." },
] as const;
export const FONT_WHEEL_KEY = "polio.wheel.fonts";
const read = (): string => { try { const v = localStorage.getItem(FONT_WHEEL_KEY); return FONT_WHEELS.some((f) => f.id === v) ? v! : "A"; } catch { return "A"; } };
export const useFontWheel = create<{ id: string }>()(() => ({ id: typeof window === "undefined" ? "A" : read() }));
/** The next of the four, worn at once. */
const turn = (by: number) => { const i = FONT_WHEELS.findIndex((f) => f.id === useFontWheel.getState().id), id = FONT_WHEELS[(i + by + FONT_WHEELS.length) % FONT_WHEELS.length]!.id; useFontWheel.setState({ id }); try { localStorage.setItem(FONT_WHEEL_KEY, id); } catch { /* this visit only */ } };

const hueOf = (hex?: string) => { const m = /^#(..)(..)(..)$/.exec(hex ?? ""); if (!m) return 0; const [r, g, b] = m.slice(1).map((x) => parseInt(x, 16) / 255) as [number, number, number], hi = Math.max(r, g, b), d = hi - Math.min(r, g, b); return d ? Math.round((((hi === r ? (g - b) / d : hi === g ? 2 + (b - r) / d : 4 + (r - g) / d) * 60) + 360) % 360) : 0; };
const hexOf = (h: number) => `#${[0, 8, 4].map((n) => { const k = (n + h / 30) % 12; return Math.round(255 * (0.72 - 0.28 * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, "0"); }).join("")}`;

export function fontKeys(keys: WheelKey[], look: PartLook, set: (c: PartLook) => void, layout: string): WheelKey[] {
  const get = (id: string) => keys.filter((k) => k.id === id).map((k) => ({ ...k, inner: false })), prompt = keys.filter((k) => k.whole);
  const rest = (...not: string[]): WheelKey => ({ id: "rest", label: "The rest", icon: Ellipsis, inner: true, keys: keys.filter((k) => !k.whole && !not.includes(k.id)).map((k) => ({ ...k, inner: false })).concat({ id: "layout", label: "Wheel", icon: GalleryHorizontalEnd, inner: false, stay: true, title: "The four font wheels: press for the next", act: () => turn(1), dial: { word: layout, turn } } as WheelKey & { inner: boolean }) });
  const thick = thicknessOf(look), thickKey: WheelKey = { id: "thick", label: "Thick", icon: AArrowUp, dial: rangeDial(thick, [1, THICK_MAX], 1, (v) => set(thicknessLook(v)), String(thick)) };
  const scrolled = (id: string) => get(id).map((k) => ({ ...k, panel: undefined }));
  if (layout === "B") return [
    { id: "letters", label: "Letters", icon: Type, keys: [...get("font"), ...get("size"), thickKey, ...get("style")] },
    { id: "paint", label: "Paint", icon: Paintbrush, swatch: look.color, keys: [...get("colour"), ...get("ground"), ...get("mark")] },
    rest("font", "size", "style", "colour", "ground", "mark"), ...prompt];
  if (layout === "C") {
    const ready = (id: string, label: string, icon: WheelKey["icon"], size: number, t: number, color: string): WheelKey => ({ id: `ready-${id}`, label, icon, stay: true, act: () => set({ size, scale: undefined, color, ...thicknessLook(t) }) });
    return [ready("title", "Title", Heading1, 20, 8, "#ffffff"), ready("body", "Body", Pilcrow, 14, 4, "#f1ecff"), ready("quiet", "Quiet", Captions, 12, 4, "#a9b6c8"), { ...rest(), id: "tune", label: "Tune" }, ...prompt];
  }
  if (layout === "D") return [...scrolled("font"), ...scrolled("size"), thickKey,
    { id: "hue", label: "Colour", icon: Paintbrush, swatch: look.color, dial: rangeDial(hueOf(look.color), [0, 359], 1, (v) => set({ color: hexOf(v) }), look.color ?? "its own") },
    rest("font", "size"), ...prompt];
  return [...get("font"), ...get("size"), ...get("colour"), rest("font", "size", "colour"), ...prompt];
}
