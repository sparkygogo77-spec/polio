"use client";
/**
 * ♊ NEONFIX: the icon library's memory and the one place a library icon is drawn from (rules in `iconRules.ts`).
 * `ChosenIcon` draws a slot's representative: the option and variation J picked, else the icon it shipped with.
 * Choices are kept on this PC (localStorage) and follow across tabs.
 */
import * as React from "react";
import { create } from "zustand";
import { ICONS_KEY, SHAPES_KEY, choose, filterOf, isPlain, readChoices, readShapes, shapeOf, shapeTransform, shownFor, type Choices, type IndexIcon, type NeonShelf, type Option, type Shape, type Shapes, type SlotId, type VariantId } from "./iconRules";
import { startNeon } from "./neonLink";

/** 🎨 NEONICONS: `neon` is the shelf of icons Neon drew, and the rounds it is still drawing (neonLink.ts). */
interface Lib { choices: Choices; index: IndexIcon[]; read: boolean; shapes: Shapes; neon: NeonShelf }
export const useIconLibrary = create<Lib>()(() => ({ choices: {}, index: [], read: false, shapes: {}, neon: { icons: [], asks: [] } }));

let started = false;
/** Reads the kept choices and the list of drawn icons, once per page. */
export function startIconLibrary() {
  if (started || typeof window === "undefined") return;
  started = true;
  try { useIconLibrary.setState({ choices: readChoices(window.localStorage.getItem(ICONS_KEY)), shapes: readShapes(window.localStorage.getItem(SHAPES_KEY)) }); } catch { /* no storage: the shipped icons */ }
  startNeon({ get: () => useIconLibrary.getState().neon, set: (neon) => useIconLibrary.setState({ neon }), inUse: () => Object.values(useIconLibrary.getState().choices).map((c) => c!.option) });
  window.addEventListener("storage", (e) => {
    if (e.key === ICONS_KEY) useIconLibrary.setState({ choices: readChoices(e.newValue) });
    if (e.key === SHAPES_KEY) useIconLibrary.setState({ shapes: readShapes(e.newValue) });
  });
  void fetch("/icons/index.json", { cache: "no-cache" })
    .then((r) => (r.ok ? r.json() : []))
    .then((list: unknown) => useIconLibrary.setState({ index: Array.isArray(list) ? (list as IndexIcon[]) : [], read: true }))
    .catch(() => useIconLibrary.setState({ read: true }));
}

/** The variation picked becomes the slot's representative from now on. */
export function chooseIcon(slot: SlotId, option: string, variant: VariantId) {
  const choices = choose(useIconLibrary.getState().choices, slot, option, variant);
  useIconLibrary.setState({ choices });
  try { window.localStorage.setItem(ICONS_KEY, JSON.stringify(choices)); } catch { /* kept for this page only */ }
}

/** 🔷 BOXEDIT: a slot's shape (stretch, turn, flips), kept at once; the plain shape or null puts it back. */
export function shapeIcon(slot: SlotId, shape: Shape | null) {
  const next: Shapes = { ...useIconLibrary.getState().shapes };
  const sh = shapeOf(shape);
  if (sh && !isPlain(sh)) next[slot] = sh; else delete next[slot];
  useIconLibrary.setState({ shapes: next });
  try { window.localStorage.setItem(SHAPES_KEY, JSON.stringify(next)); } catch { /* kept for this page only */ }
}

if (typeof window !== "undefined") (window as unknown as { __iconLibrary?: unknown }).__iconLibrary = { state: () => useIconLibrary.getState(), choose: chooseIcon, shape: shapeIcon };

/** 🔷 BOXEDIT: an icon drawn in its shape; the same box on the page, the drawing stretched and turned inside it. */
function Shaped({ shape, size, slot, children }: { shape: Shape | null | undefined; size: number; slot?: string; children: React.ReactNode }) {
  const t = shapeTransform(shape);
  if (!t) return <>{children}</>;
  return <span data-icon-shape={slot ?? ""} data-icon-transform={t} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: size, height: size, flex: "none" }}><span style={{ display: "inline-flex", transform: t, transformOrigin: "50% 50%" }}>{children}</span></span>;
}

type P = { size?: number; title?: string; style?: React.CSSProperties };

/** One option in one variation, at `size`. `Built` draws the shipped icon. */
export function OptionIcon({ option, variant, shape, ...p }: P & { option: Option & { shape?: Shape }; variant: VariantId; shape?: Shape | null; Built: React.ComponentType<P> }) {
  const sh = shape === undefined ? option.shape : shape;
  if (!isPlain(sh)) return <Shaped shape={sh} size={p.size ?? 24}><PlainOption option={option} variant={variant} {...p} /></Shaped>;
  return <PlainOption option={option} variant={variant} {...p} />;
}
function PlainOption({ option, variant, size = 24, title, style, Built }: P & { option: Option; variant: VariantId; Built: React.ComponentType<P> }) {
  const filter = filterOf(variant) || undefined;
  if (option.kind === "file" || option.kind === "neon") {
    /* eslint-disable-next-line @next/next/no-img-element */
    return <img data-icon-chosen={option.id} data-icon-variant={variant} src={option.kind === "neon" ? option.src : option.file} alt={title ?? ""} aria-hidden={title ? undefined : true} width={size} height={size} draggable={false} style={{ display: "block", width: size, height: size, objectFit: "contain", filter, ...style }} />;
  }
  if (option.kind === "emoji") {
    return <span data-icon-chosen={option.id} data-icon-variant={variant} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: size, height: size, fontSize: Math.round(size * 0.82), lineHeight: 1, filter, ...style }}>{option.emoji}</span>;
  }
  return filter ? <span data-icon-chosen="built" data-icon-variant={variant} style={{ display: "inline-flex", filter }}><Built size={size} title={title} style={style} /></span> : <Built size={size} title={title} style={style} />;
}

/** ♊ NEONFIX2: what J chose for a slot, for a drawer that is not a plain icon (a model's mark, a key of the line's grid); null until he picks. */
export function useChosen(slot: SlotId | null): { option: Option & { shape?: Shape }; variant: VariantId; shape?: Shape } | null {
  React.useEffect(() => startIconLibrary(), []);
  const choice = useIconLibrary((s) => (slot ? s.choices[slot] : undefined));
  const shape = useIconLibrary((s) => (slot ? s.shapes[slot] : undefined));
  const index = useIconLibrary((s) => s.index);
  const neon = useIconLibrary((s) => s.neon.icons);
  if (!slot || !choice) return null;
  const shown = shownFor(slot, { [slot]: choice }, index, neon);
  /* 🔷 BOXEDIT: the shape rides on the option, so every drawer that passes the option on draws it in its shape. */
  return shape ? { ...shown, option: { ...shown.option, shape }, shape } : shown;
}

/** A slot's representative icon. Until J picks one it is exactly the shipped icon (same markup as before). */
export function ChosenIcon({ slot, Built, ...p }: P & { slot: SlotId; Built: React.ComponentType<P> }) {
  React.useEffect(() => startIconLibrary(), []);
  const choice = useIconLibrary((s) => s.choices[slot]);
  const index = useIconLibrary((s) => s.index);
  const neon = useIconLibrary((s) => s.neon.icons);
  const shape = useIconLibrary((s) => s.shapes[slot]);
  if (!choice) return shape ? <Shaped shape={shape} size={p.size ?? 24} slot={slot}><Built {...p} /></Shaped> : <Built {...p} />;
  const shown = shownFor(slot, { [slot]: choice }, index, neon);
  return <OptionIcon option={shown.option} variant={shown.variant} shape={shape ?? null} Built={Built} {...p} />;
}
