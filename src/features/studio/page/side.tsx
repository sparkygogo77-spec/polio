"use client";
import * as React from "react";
import { ToggleGroup } from "radix-ui";
import { Blocks, Clapperboard, Image as ImageIcon, Layers, Palette as PaletteIcon, Sparkles } from "lucide-react";
import { cn } from "@/core/lib/cn";
import { Button } from "@/core/ui/button";
import { play } from "@/core/audio/engine";
import { useInterfaceOpen } from "../interface/onBoard";

/** The side tabs that belong to a site: an Interface build has no Look, Motion, Pages or Site (J, 18 and 19 Nov 2026: "the interface only"). */
export const SITE_ONLY_TABS: readonly string[] = ["look", "motion", "pages", "format", "system"];

/**
 * The side panel's tabs: one set, in one order, always all six.
 *
 * They used to appear and disappear with the selection — Element, Format and
 * Pages only while something was held — which meant the strip you were
 * reaching for was a different strip depending on what you had just clicked.
 */
/*
 * A HUE EACH, because a strip of six identical marks is a strip of no marks.
 *
 * Measured on the deploy: all six read at chroma 0.016 or 0.008 on hue 288 —
 * the void the panels are built from — so the icon was doing no work and the
 * one visible label was carrying the whole strip. That is the same fault the
 * settings groups had, and it takes the same fix: the mark says which panel
 * this is.
 *
 * The hues are not invented where the app already has one. Motion is 170,
 * which is the Motion category's own hue in the parts catalogue; Pages sits
 * beside Navigation at 230. Element, Format, Look and Pictures take the rest of
 * the wheel, none closer than 30 degrees to a neighbour — the spacing rule
 * the twelve categories were re-cut to obey, because below about 20 the
 * difference is not one a person can see.
 */
/*
 * SIX TITLES, IN J'S WORDS (side-panel lane, 2026-11-08; handovers/open/side-panel/sections.md).
 *
 * Seven tabs of equal weight read as a grey strip; three of them were about
 * the whole site. Now: Parts (was Element), Look, Motion, Pages, Site and
 * Draw (was Pictures). Site holds the two whole-site panels, Format and
 * System, as a pair of pills inside it, so System is still one press away
 * and `setLeftPanel("system")` still lands on it. The panel ids never
 * changed: everything that asks for a panel by id (the board's `wanted`,
 * `studio:panel`, the tour) works as before.
 */
export const SIDE_TABS = [
  { value: "inspector", label: "Parts", icon: <Sparkles />, hue: 265 },
  { value: "look", label: "Look", icon: <PaletteIcon />, hue: 320 },
  { value: "motion", label: "Motion", icon: <Clapperboard />, hue: 170 },
  { value: "pages", label: "Pages", icon: <Layers />, hue: 230 },
  /* Format (whole-site features and the brief) and System (tokens and components) together: both are about the whole site. */
  { value: "format", label: "Site", icon: <Blocks />, hue: 95, also: ["system"] },
  /* The drawing tool on a tab of its own (PicturesPanel.tsx). It spent a while
     folded at the foot of each part's Element panel, where with nothing picked
     it could not be found at all; his words: "give the ai image generator its
     own section/display panel option". */
  { value: "pictures", label: "Draw", icon: <ImageIcon />, hue: 50 },
] as const;

/** The two whole-site panels inside Site, as pills. Their ids are the panel ids they always had. */
export const SITE_TABS = [
  { value: "format", label: "Whole site" },
  { value: "system", label: "System" },
] as const;

/** The tab a panel id lights: System lights Site. */
export const tabOf = (panel: string) => SIDE_TABS.find((t) => t.value === panel || ("also" in t && (t.also as readonly string[]).includes(panel)))?.value ?? panel;

/*
 * THE STRIP IS THE WHEEL'S PIECES (design C, picked 2026-11-08).
 *
 * Six rounded pieces in the wheel's own neon blue, three to a row, inside a
 * void ring with a lit rim; the one you are on is the second level's green.
 * Every piece says its word and wears its icon at every width, so there is
 * nothing to learn. Still a radio group (one tab on at a time), so a test
 * or a screen reader finds a tab by its name.
 */
export function SideTabs({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const lit = tabOf(value);
  const iface = useInterfaceOpen();
  return (
    <ToggleGroup.Root
      type="single"
      value={lit}
      onValueChange={(v) => { if (!v) return; play("select"); onChange(v); }}
      aria-label="Side panel"
      data-side-tabs=""
      className="grid grid-cols-3 gap-1 rounded-[18px] border border-border-strong bg-elevated p-1 shadow-[inset_0_1px_0_oklch(0.5_0.08_var(--void-h)/0.45),0_2px_8px_oklch(0_0_0/0.4)]"
    >
      {SIDE_TABS.filter((t) => !iface || !SITE_ONLY_TABS.includes(t.value)).map((t) => (
        <ToggleGroup.Item
          key={t.value}
          value={t.value}
          title={t.label}
          aria-label={t.label}
          data-side-tab={t.value}
          className={cn(
            "tactile flex h-8 min-w-0 items-center justify-center gap-1.5 rounded-xl px-1 text-small font-semibold",
            "bg-[oklch(0.74_0.17_205)] text-[oklch(0.17_0.05_205)] shadow-[inset_0_1px_0_oklch(1_0_0/0.35)] hover:bg-[oklch(0.8_0.17_205)]",
            "data-[state=on]:bg-[oklch(0.76_0.18_148)] data-[state=on]:text-[oklch(0.17_0.05_148)] data-[state=on]:shadow-[inset_0_1px_0_oklch(1_0_0/0.4),0_0_12px_oklch(0.76_0.18_148/0.55)]",
            "[&_svg]:size-3.5 [&_svg]:shrink-0",
          )}
        >
          {t.icon}
          <span data-tab-word="" className="truncate whitespace-nowrap">{t.label}</span>
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}

/*
 * One side, two shapes.
 *
 * Wide, the panel is the column it always was. Below 768 px it is a sheet
 * over the foot of the board, because a phone has no room for a column
 * and used to get nothing at all: no Element, no Look, no Pages. Same
 * element, same tabs, same hooks; only where it stands changes.
 */
/* The panel is the void too (docs/DESIGN.md "The chrome is the void too"): a dark purple-blue ground with the lit line on its edge, never a half-clear grey. */
export const SHEET = "relative flex flex-col border-border-strong bg-[linear-gradient(180deg,oklch(0.15_0.045_var(--void-h)),oklch(0.12_0.035_var(--void-h)))] fixed inset-x-0 bottom-0 z-40 max-h-[62dvh] border-t shadow-pop md:relative md:inset-auto md:z-auto md:max-h-none md:w-[300px] md:shrink-0 md:border-t-0 md:border-r md:shadow-none";

/*
 * THE PANEL'S WIDTH IS THE PERSON'S.
 *
 * It was 228px on every screen: on a 1992px monitor a column of squeezed
 * words beside a board with room to spare. Its edge drags now, from 228 to
 * about half the window, and the width is kept in this browser (it is how
 * this person likes their screen, not something about the site). The
 * content reflows: every panel in it is a flex column, and at a width with
 * room the tabs say all their names.
 */
export const SIDE_MIN = 228;
/* Where it starts: wide enough for a name, a value and a Change on one line. */
export const SIDE_DEFAULT = 300;
export const SIDE_KEY = "builder.sidePanelWidth";
export const sideMax = () => Math.max(SIDE_MIN, Math.round((typeof window === "undefined" ? 1440 : window.innerWidth) * 0.5));
export const clampSide = (w: number) => Math.round(Math.min(sideMax(), Math.max(SIDE_MIN, w)));

export function useSideWidth(): [number, (w: number) => void] {
  const [w, setW] = React.useState(SIDE_DEFAULT);
  React.useEffect(() => {
    try {
      const kept = Number(localStorage.getItem(SIDE_KEY));
      if (Number.isFinite(kept) && kept > 0) setW(clampSide(kept));
    } catch { /* storage refused: the default stands */ }
    const fit = () => setW((was) => clampSide(was));
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  const set = React.useCallback((next: number) => {
    const v = clampSide(next);
    setW(v);
    try { localStorage.setItem(SIDE_KEY, String(v)); } catch { /* kept for this visit only */ }
  }, []);
  return [w, set];
}

/** The panel's edge, to drag. Arrow keys move it too; a double press puts it back to the width it starts at (SIDE_DEFAULT, 300px). */
export function SideEdge({ width, onWidth, min = SIDE_MIN, max, dflt = SIDE_DEFAULT, label = "Side panel width" }: { width: number; onWidth: (w: number) => void; min?: number; max?: number; dflt?: number; label?: string }) {
  const [dragging, setDragging] = React.useState(false);
  const start = React.useRef<{ x: number; w: number } | null>(null);
  const frame = React.useRef(0);
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={width}
      aria-valuemin={min}
      aria-valuemax={max ?? sideMax()}
      tabIndex={0}
      data-side-edge=""
      title="Drag to widen the panel. Double press to put it back to where it started."
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        start.current = { x: e.clientX, w: width };
        setDragging(true);
        e.preventDefault();
      }}
      onPointerMove={(e) => {
        if (!start.current) return;
        /* One width per frame, however fast the hand moves: the board refits behind it. */
        const next = start.current.w + e.clientX - start.current.x;
        cancelAnimationFrame(frame.current);
        frame.current = requestAnimationFrame(() => onWidth(next));
      }}
      onPointerUp={(e) => {
        start.current = null;
        setDragging(false);
        try { (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId); } catch { /* already let go */ }
      }}
      onDoubleClick={() => onWidth(dflt)}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          onWidth(width + (e.key === "ArrowRight" ? 1 : -1) * (e.shiftKey ? 64 : 16));
        }
      }}
      className={cn(
        "absolute inset-y-0 -right-1 z-20 hidden w-2 cursor-col-resize touch-none md:block",
        "after:absolute after:inset-y-0 after:left-1/2 after:w-px after:-translate-x-1/2 after:transition-colors hover:after:bg-accent focus-visible:after:bg-accent focus-visible:outline-none",
        dragging && "after:bg-accent",
      )}
    />
  );
}

/** The sheet's own way out, drawn only while it is a sheet. */
export function SheetHandle({ narrow, onClose }: { narrow: boolean; onClose: () => void }) {
  if (!narrow) return null;
  return (
    <div className="flex h-7 shrink-0 items-center justify-between border-b border-border px-2">
      <span className="h-1 w-8 rounded-full bg-border" aria-hidden />
      <Button variant="ghost" size="xs" data-side-sheet-close="" aria-label="Close the side panel" onClick={onClose}>Close</Button>
    </div>
  );
}
