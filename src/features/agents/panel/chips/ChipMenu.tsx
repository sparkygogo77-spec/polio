"use client";
/**
 * 🏷 CHIPSNEXT: a right press on any chip: its nine looks, each drawn as the chip itself, for this kind of chip or for every
 * chip; its colour; and, last and nearest the chip, "Take it out" (J, 11 Dec: "right click delete images and chips"; a
 * second right press on the chip does the same). A look is worn at once and kept; the menu stays so he can try another.
 * Esc or a press elsewhere shuts it. Words being typed keep their caret.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { create } from "zustand";
import { CHIP_LOOKS, CHIP_OF, inkOf, lookOf, withInk, withLook, type ChipKind } from "./look";
import { Chip, setChipPrefs, useChipPrefs } from "./Chip";

export interface ChipMenuAt { el: HTMLElement; kind: ChipKind; word: string; ink: string; x: number; y: number; out: (() => void) | null }
export const useChipMenu = create<{ menu: ChipMenuAt | null }>(() => ({ menu: null }));
const shut = () => useChipMenu.setState({ menu: null });

export function ChipMenu() {
  const menu = useChipMenu((s) => s.menu);
  return menu ? createPortal(<Menu key={`${menu.kind}:${menu.x}:${menu.y}`} at={menu} />, document.body) : null;
}

function Menu({ at }: { at: ChipMenuAt }) {
  const prefs = useChipPrefs();
  const [every, setEvery] = React.useState(false);
  const me = React.useRef<HTMLDivElement>(null);
  const [place, setPlace] = React.useState<{ left: number; top: number } | null>(null);
  const { kind } = at, of = CHIP_OF[kind], own = kind === "note";

  React.useLayoutEffect(() => {
    const r = me.current!.getBoundingClientRect();
    /* Just over the chip (under it where there is no room), so he sees the look he tries on the chip itself. */
    const chip = [...at.el.getClientRects()].find((c) => at.y >= c.top - 2 && at.y <= c.bottom + 2) ?? new DOMRect(at.x, at.y, 0, 0);
    const up = chip.top - r.height - 4;
    setPlace({ left: Math.max(6, Math.min(window.innerWidth - r.width - 6, at.x - 40)), top: up >= 6 ? up : Math.max(6, Math.min(window.innerHeight - r.height - 6, chip.bottom + 4)) });
  }, [at]);
  React.useEffect(() => {
    const down = (e: PointerEvent) => { if (!me.current?.contains(e.target as Node) && e.button !== 2) shut(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); } shut(); };
    window.addEventListener("pointerdown", down, true); window.addEventListener("keydown", key, true);
    return () => { window.removeEventListener("pointerdown", down, true); window.removeEventListener("keydown", key, true); };
  }, []);

  const on = every ? prefs.all : lookOf(prefs, kind);
  const word = at.word.length > 11 ? `${at.word.slice(0, 10)}…` : at.word || of.one;
  return (
    <div ref={me} className="pchip-menu" data-chip-menu={kind} role="dialog" aria-label={`How ${of.many} look`} style={{ left: place?.left ?? at.x, top: place?.top ?? at.y, visibility: place ? "visible" : "hidden" }}
      onMouseDown={(e) => { if (!(e.target instanceof HTMLInputElement)) e.preventDefault(); }}
      onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); if (at.out) { at.out(); shut(); } }}>
      <div className="pchip-menu-row">
        <button type="button" data-chip-scope="kind" aria-pressed={!every} onClick={() => setEvery(false)}>{of.many[0]!.toUpperCase() + of.many.slice(1)}</button>
        <button type="button" data-chip-scope="every" aria-pressed={every} onClick={() => setEvery(true)}>Every chip</button>
        {own ? null : (
          <label className="pchip-menu-ink" title={`The colour of ${of.many}`} style={{ background: inkOf(prefs, kind) }}>
            <input type="color" data-chip-ink={kind} aria-label={`The colour of ${of.many}`} value={inkOf(prefs, kind)} onChange={(e) => setChipPrefs(withInk(prefs, kind, e.target.value))} />
          </label>
        )}
      </div>
      <div className="pchip-menu-looks">
        {CHIP_LOOKS.map((l) => (
          <button key={l.key} type="button" data-chip-look-pick={l.key} aria-pressed={on === l.key} aria-label={l.name} title={`${l.name}. ${l.why}`} onClick={() => setChipPrefs(withLook(prefs, l.key, every ? undefined : kind))}>
            <Chip kind={kind} look={l.key} ink={own && at.ink ? at.ink : undefined}>{word}</Chip>
          </button>
        ))}
      </div>
      {at.out ? <button type="button" className="pchip-menu-out" data-chip-menu-out="" onClick={() => { at.out?.(); shut(); }}>Take it out</button> : null}
    </div>
  );
}
