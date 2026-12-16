/**
 * 🎡 PARTWHEEL (J, 13 Dec 2026, on the fonts' wheel): "I dont like how we have it for the fonts currently at all too many
 * sections, you can be more clever give me iterations". Four ways to hold the same controls in fewer sections, all in look E.
 * 🎛 SANDGUN2 (J, 16 Dec, round partwheel-1: B 8/10, A 3, C and D 1): B is the one, worn by default; A stays as the other;
 * C and D are gone. `polio.wheel.fonts` in the browser's storage names the one worn; none named is B.
 */
import { create } from "zustand";
import { AArrowUp, Ellipsis, GalleryHorizontalEnd, Paintbrush, Type } from "lucide-react";
import { rangeDial, type WheelKey } from "@/features/studio/radial/SmallWheel";
import type { PartLook } from "../partLook";
import { THICK_MAX, thicknessLook, thicknessOf } from "./picks";

export const FONT_WHEELS = [
  { id: "B", name: "Words or paint", why: "Two big keys: how the letters are, and what colour they are." },
  { id: "A", name: "Three and the rest", why: "Font, Size, Colour. Everything used less is one small key." },
] as const;
export const FONT_WHEEL_KEY = "polio.wheel.fonts";
const read = (): string => { try { const v = localStorage.getItem(FONT_WHEEL_KEY); return FONT_WHEELS.some((f) => f.id === v) ? v! : "B"; } catch { return "B"; } };
export const useFontWheel = create<{ id: string }>()(() => ({ id: typeof window === "undefined" ? "B" : read() }));
/** The other one, worn at once. */
const turn = (by: number) => { const i = FONT_WHEELS.findIndex((f) => f.id === useFontWheel.getState().id), id = FONT_WHEELS[(i + by + FONT_WHEELS.length) % FONT_WHEELS.length]!.id; useFontWheel.setState({ id }); try { localStorage.setItem(FONT_WHEEL_KEY, id); } catch { /* this visit only */ } };

export function fontKeys(keys: WheelKey[], look: PartLook, set: (c: PartLook) => void, layout: string): WheelKey[] {
  const get = (id: string) => keys.filter((k) => k.id === id).map((k) => ({ ...k, inner: false })), prompt = keys.filter((k) => k.whole);
  const rest = (...not: string[]): WheelKey => ({ id: "rest", label: "The rest", icon: Ellipsis, inner: true, keys: keys.filter((k) => !k.whole && !not.includes(k.id)).map((k) => ({ ...k, inner: false })).concat({ id: "layout", label: "Wheel", icon: GalleryHorizontalEnd, inner: false, stay: true, title: "The two font wheels: press for the other", act: () => turn(1), dial: { word: layout, turn } } as WheelKey & { inner: boolean }) });
  const thick = thicknessOf(look), thickKey: WheelKey = { id: "thick", label: "Thick", icon: AArrowUp, dial: rangeDial(thick, [1, THICK_MAX], 1, (v) => set(thicknessLook(v)), String(thick)) };
  if (layout === "B") return [
    { id: "letters", label: "Letters", icon: Type, keys: [...get("font"), ...get("size"), thickKey, ...get("style")] },
    { id: "paint", label: "Paint", icon: Paintbrush, swatch: look.color, keys: [...get("colour"), ...get("ground"), ...get("mark")] },
    rest("font", "size", "style", "colour", "ground", "mark"), ...prompt];
  return [...get("font"), ...get("size"), ...get("colour"), rest("font", "size", "colour"), ...prompt];
}
