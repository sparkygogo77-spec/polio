"use client";
/**
 * 🖱 RIGHTMENU3 (J, 9 Dec: "find a way to put these buttons properly in the right click menu within but these are more
 * unimportant, just icon buttons are fine, ctrl scroll could send things forward or back").
 *
 * The More tray's actions as icon keys in the wheel's own blue, always there under the wheel: no tab to hover open, no
 * row of words. Each says what it does on its tooltip and to a screen reader. Rows of at most eight; the block is kept
 * inside the window. Same `data-tray` / `data-tray-item` hooks the old tray had, so a check finds an action the same way.
 */
import * as React from "react";
import { play } from "@/core/audio/engine";
import type { TrayItem } from "../RingConsole";
import type { Pt } from "../menuGeometry";
import { BLUE_FACE, BLUE_RIM } from "./popupPlace";

/** Eight keys of 28 px and their gaps: a row a hand can read, never a bar across the screen. */
const PER_ROW = 8;
const KEY = 28;
const GAP = 4;
const PAD = 8;

export function IconTray({ at, items, testId }: { at: Pt; items: TrayItem[]; testId: string }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [nudge, setNudge] = React.useState<Pt>([0, 0]);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const left = r.left - nudge[0], top = r.top - nudge[1];
    const into = (lo: number, size: number, room: number) =>
      lo < PAD ? PAD - lo : lo + size > room - PAD ? Math.max(PAD - lo, room - PAD - lo - size) : 0;
    const next: Pt = [into(left, r.width, window.innerWidth), into(top, r.height, window.innerHeight)];
    if (next[0] !== nudge[0] || next[1] !== nudge[1]) setNudge(next);
  });
  const cols = Math.min(PER_ROW, Math.max(1, items.length));
  return (
    <div
      ref={ref}
      data-tray={testId}
      data-icon-tray=""
      role="toolbar"
      aria-label="More"
      className="pointer-events-auto absolute grid -translate-x-1/2 rounded-[10px] p-1"
      style={{
        left: at[0] + nudge[0],
        top: at[1] + nudge[1],
        gridTemplateColumns: `repeat(${cols}, ${KEY}px)`,
        gap: GAP,
        background: "oklch(0.17 0.04 235)",
        border: `2px solid ${BLUE_RIM}`,
        boxShadow: "0 0 10px oklch(0.7 0.16 205 / 0.35), 0 3px 8px oklch(0 0 0 / 0.55)",
      }}
    >
      {items.map((it) => (
        <button
          key={it.id}
          type="button"
          data-tray-item={it.id}
          aria-label={it.label}
          title={it.label}
          disabled={it.disabled}
          onClick={() => { play(it.primary ? "confirm" : "tap"); it.onClick(); }}
          className="flex items-center justify-center rounded-[7px] transition-[filter,transform] enabled:hover:brightness-125 enabled:active:translate-y-px focus-visible:brightness-125 disabled:opacity-35 [&>svg]:size-[15px]"
          style={{
            width: KEY,
            height: KEY,
            background: it.primary ? "oklch(0.74 0.17 205)" : BLUE_FACE,
            color: "oklch(0.99 0 0)",
            border: `1.5px solid ${BLUE_RIM}`,
            filter: "drop-shadow(0 1px 1px oklch(0.25 0.08 205 / 0.6))",
          }}
        >
          {it.icon ?? <span className="text-[11px] font-bold">{it.label.slice(0, 1)}</span>}
        </button>
      ))}
    </div>
  );
}
